import { PGlite } from "@electric-sql/pglite";
import { registerHooks } from "node:module";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

test("portal lifecycle on disposable PostgreSQL", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = await readFile(new URL("001_portal.sql", import.meta.url), "utf8");
  await db.exec(schema);

  // Replace external transports before importing service modules. Never read a real database URL.
  const query = async (sql, params) => (await db.query(sql, params)).rows;
  globalThis.testSql = Object.assign((parts, ...values) =>
    query(parts.reduce((text, part, i) => text + "$" + i + part), values), { query });
  const hooks = registerHooks({
    load(url, context, next) {
      let source;
      if (url.endsWith("/dist/utils/db.js")) source = "export const sql = globalThis.testSql";
      if (url.endsWith("/auth/dist/producer.js")) source = "export async function publishToTopic(topic, msg){globalThis.mail = msg}";
      if (url.endsWith("/payment/dist/index.js")) source = "export const instance = {payments:{fetch: async () => globalThis.receipt}, orders:{create: async () => ({id:'order1'})}}";
      return source ? { format: "module", source, shortCircuit: true } : next(url, context);
    },
  });
  t.after(() => hooks.deregister());
  process.env.JWT_SEC = "test-only";
  process.env.Razorpay_Secret = "test-only";
  process.env.FRONTEND_URL = "http://localhost:3000";
  const { default: app } = await import("../auth/dist/app.js");
  app.use((await import("../job/dist/app.js")).default);
  app.use("/api/user", (await import("../user/dist/routes/user.js")).default);
  app.use("/api/payment", (await import("../payment/dist/routes/payment.js")).default.default);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  async function request(path, body, status, token, method = "POST") {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, status, path + " " + (result.message ?? ""));
    assert.ok(!JSON.stringify(result).includes('"password":'));
    return result;
  }

  const candidate = { name: "Sam", tel: "+91 98765 43210", email: "Sam@Example.com", password: "test-password", role: "job-seeker" };
  const seeker = await request("auth/register", { ...candidate, googleloginyn: "Y", has_signed_in_with_google: true }, 201);
  assert.equal(seeker.registerUser.resume, null);
  assert.equal(seeker.registerUser.googleloginyn, "N");
  assert.equal(seeker.registerUser.phone_number, "9876543210");
  for (const invalid of [{ name: "a".repeat(251) }, { email: "a".repeat(155) + "@x.com" },
    { tel: "12345678901" }, { tel: "123456789" }]) {
    await request("auth/register", { ...candidate, ...invalid }, 400);
  }
  const profile = (body, status) => request("user/update/profile", body, status, seeker.token, "PUT");
  await profile({ name: "a".repeat(251) }, 400);
  await profile({ phoneNumber: "12345678901" }, 400);
  assert.equal((await profile({ phoneNumber: "+91 98765-43210" }, 200)).updatedUser.phone_number, "9876543210");
  assert.equal(seeker.registerUser.has_signed_in_with_google, false);
  await db.exec(schema);
  await request("auth/register", { ...candidate, email: "sam@example.com" }, 409);
  await request("auth/register", { ...candidate, role: "other" }, 400);
  await request("auth/register", { ...candidate, tel: "bad" }, 400);
  assert.equal((await request("auth/login", candidate, 200)).userObject.has_signed_in_with_google, false);
  // Simulate a prior verified Google login. Password sign-in must preserve the history.
  await query("UPDATE users SET has_signed_in_with_google = true WHERE user_id = $1", [seeker.registerUser.user_id]);
  assert.equal((await request("auth/login", candidate, 200)).userObject.has_signed_in_with_google, true);
  assert.equal((await request("user/me", undefined, 200, seeker.token, "GET")).has_signed_in_with_google, true);
  assert.equal((await request("user/me", undefined, 200, seeker.token, "GET")).googleloginyn, "Y");
  await query("UPDATE users SET googleloginyn = 'Y', has_signed_in_with_google = false WHERE user_id = $1", [seeker.registerUser.user_id]);
  const googleUser = (await request("auth/login", candidate, 200)).userObject;
  assert.equal(googleUser.googleloginyn, "Y");
  assert.equal(googleUser.has_signed_in_with_google, true);
  const manager = { ...candidate, role: "hiring-manager" };
  await request("auth/login", manager, 401);
  const owner = await request("auth/register", { ...manager, email: "owner@example.com" }, 201);
  const other = await request("auth/register", { ...manager, email: "other@example.com" }, 201);
  await query("INSERT INTO companies(name, description, website, logo, logo_public_id, recruiter_id) VALUES ('Demo','Test','example.com','logo','1',$1)", [owner.registerUser.user_id]);
  const job = { title: "Engineer", role: "Developer", company_id: 1, openings: 2, salary: 50000,
    location: "Delhi", description: "Test", job_type: "Full-time", work_location: "Hybrid" };
  await request("job/new", job, 404, other.token);
  await request("job/new", job, 200, owner.token);
  assert.equal((await request("job/all?title=Eng", undefined, 200, null, "GET")).length, 1);
  const apply = status => request("user/apply/job", { job_id: 1 }, status, seeker.token);
  await apply(400);
  await db.exec("UPDATE users SET resume='resume.pdf' WHERE role='jobseeker'");
  const application = (await apply(200)).application;
  assert.equal(application.status, "Submitted");
  await apply(409);
  const update = (token, status, code) => request("job/application/update/" + application.application_id, { status }, code, token, "PUT");
  await update(other.token, "Hired", 404);
  await update(seeker.token, "Hired", 403);
  await update(owner.token, "Unknown", 400);
  assert.equal((await update(owner.token, "Hired", 200)).updatedApplication.status, "Hired");

  await request("auth/forgot", { email: candidate.email }, 200);
  const reset = "auth/reset/" + globalThis.mail.html.match(/reset\/([a-f0-9]{64})/)[1];
  await request(reset, { password: "changed" }, 200);
  await request(reset, { password: "again" }, 400);
  await request("auth/login", candidate, 401);
  await request("auth/login", { ...candidate, password: "changed" }, 200);

  await request("payment/checkout", {}, 201, seeker.token);
  const payment = { razorpay_order_id: "order1", razorpay_payment_id: "payment1",
    razorpay_signature: createHmac("sha256", "test-only").update("order1|payment1").digest("hex") };
  globalThis.receipt = { order_id: "order1", status: "authorized", currency: "INR", amount: 11900 };
  await request("payment/verify", payment, 409, seeker.token);
  globalThis.receipt.status = "captured";
  await request("payment/verify", payment, 409, owner.token);
  await request("payment/verify", payment, 200, seeker.token);
  await request("payment/verify", payment, 409, seeker.token);
});

test("legacy email conflicts roll back the upgrade without losing rows", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = await readFile(new URL("001_portal.sql", import.meta.url), "utf8");
  await db.exec(`
    CREATE TABLE users (user_id SERIAL PRIMARY KEY, email TEXT UNIQUE);
    INSERT INTO users(email) VALUES ('sam@example.com'), ('Sam@example.com');
  `);
  await assert.rejects(db.exec(schema), { code: "23505" });
  await db.exec("ROLLBACK");
  const { rows } = await db.query("SELECT count(*)::int AS total, to_regclass('jobs') AS jobs FROM users");
  assert.deepEqual(rows, [{ total: 2, jobs: null }]);
});
