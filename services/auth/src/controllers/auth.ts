import { normalizeName, normalizePhone, googleHistory } from "../../../database/user-fields.cjs";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { tryCatch } from "../utils/TryCatch.js";
import ErrorHandler from "../utils/errorHandler.js";
import { sql } from "../utils/db.js";
import { publishToTopic } from "../producer.js";
import { forgotPasswordTemplate } from "../template.js";

function emailAddress(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (Array.from(email).length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErrorHandler(400, "Invalid email");
  }
  return email;
}

function accountRole(role: unknown) {
  if (role === "job-seeker" || role === "jobseeker") return "jobseeker";
  if (role === "hiring-manager" || role === "recruiter") return "recruiter";
  throw new ErrorHandler(400, "Invalid account role");
}

function newPassword(value: unknown) {
  if (typeof value !== "string" || !value.trim() || Buffer.byteLength(value) > 72) {
    throw new ErrorHandler(400, "Password is required and must fit within 72 bytes");
  }
  return bcrypt.hash(value, 10);
}

function session(id: number) {
  return jwt.sign({ id }, process.env.JWT_SEC!, { expiresIn: "15d" });
}

export const registerUser = tryCatch(async (req, res) => {
  const body = req.body ?? {};
  const name = normalizeName(body.name);
  if (!name) throw new ErrorHandler(400, "Enter a name of up to 250 characters");
  const email = emailAddress(body.email);
  const role = accountRole(body.role);
  const phone = normalizePhone(body.phoneNumber ?? body.tel ?? body.phone_number);
  if (!phone) throw new ErrorHandler(400, "Enter a 10-digit mobile number");

  const password = await newPassword(body.password);
  const [user] = await sql`
    INSERT INTO users (name, email, password, phone_number, role)
    VALUES (${name}, ${email}, ${password}, ${phone}, ${role})
    ON CONFLICT DO NOTHING
    RETURNING user_id, name, email, phone_number, role, googleloginyn, has_signed_in_with_google, bio, resume, profile_pic, subscription, created_at
  `;
  if (!user) throw new ErrorHandler(409, "Email already registered");
  user.skills = [];
  res.status(201).json({ message: "Account created", registerUser: user, token: session(user.user_id) });
});

export const loginUser = tryCatch(async (req, res) => {
  const { password, role } = req.body ?? {};
  const email = emailAddress(req.body?.email);
  const expectedRole = role === undefined ? undefined : accountRole(role);
  if (typeof password !== "string" || !password) throw new ErrorHandler(400, "Password required");

  const [user] = await sql`
    SELECT u.user_id, u.name, u.email, u.password, u.phone_number, u.role, u.googleloginyn, u.has_signed_in_with_google,
           u.bio, u.resume, u.profile_pic, u.subscription,
           ARRAY(SELECT s.name FROM user_skills us JOIN skills s USING (skill_id)
                 WHERE us.user_id = u.user_id ORDER BY s.name) AS skills
    FROM users u WHERE lower(btrim(u.email)) = ${email}
  `;
  if (!user || !(await bcrypt.compare(password, user.password)) ||
      (expectedRole && expectedRole !== user.role)) {
    throw new ErrorHandler(401, "Invalid credentials");
  }
  delete user.password;
  Object.assign(user, googleHistory(user));
  res.json({ message: "Logged in", userObject: user, token: session(user.user_id) });
});

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const forgotPassword = tryCatch(async (req, res) => {
  const email = emailAddress(req.body?.email);
  const token = randomBytes(32).toString("hex");
  const [reset] = await sql`
    INSERT INTO password_resets (user_id, token_hash, expires_at)
    SELECT user_id, ${digest(token)}, now() + interval '15 minutes'
    FROM users WHERE lower(btrim(email)) = ${email}
    ON CONFLICT (user_id) DO UPDATE SET
      token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at
    RETURNING user_id
  `;
  if (reset) {
    const link = `${process.env.FRONTEND_URL}/reset/${token}`;
    void publishToTopic("send-mail", {
      to: email, subject: "Reset your HireHeaven password", html: forgotPasswordTemplate(link),
    }).catch(() => console.error("Password reset email could not be queued"));
  }
  res.json({ message: "If that email exists, we have sent a reset link" });
});

export const resetPassword = tryCatch(async (req, res) => {
  const token = String(req.params.token);
  const invalid = new ErrorHandler(400, "Invalid or expired reset link");
  if (!/^[a-f0-9]{64}$/.test(token)) throw invalid;
  const password = await newPassword(req.body?.password);
  const [updated] = await sql`
    WITH consumed AS (
      DELETE FROM password_resets WHERE token_hash = ${digest(token)} AND expires_at > now()
      RETURNING user_id
    )
    UPDATE users SET password = ${password} FROM consumed
    WHERE users.user_id = consumed.user_id RETURNING users.user_id
  `;
  if (!updated) throw invalid;
  res.json({ message: "Password changed successfully" });
});
