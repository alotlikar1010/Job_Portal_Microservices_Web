# Portal database and API rollout

Auth, Job, User and Payment use the same PostgreSQL database and JWT_SEC. The Utils service consumes Kafka mail and handles Cloudinary uploads. Keep secrets in each service's local environment.

## Local PostgreSQL

Install shared dependencies with `npm ci --prefix services/database`. The four services use the shared pool adapter in client.cjs, with up to five connections per process. Copy .env.example to services/database/.env on a new machine. Put the local role password there, URL-encoded. This ignored file takes precedence over DATABASE_URL in the environment.

For a fresh installation, use psql as a local administrator from services/database. Skip database or role creation if already provisioned.

```sql
CREATE DATABASE "JobPortal";
\connect JobPortal
\set ON_ERROR_STOP on
\i 001_portal.sql
ALTER TABLE jobs VALIDATE CONSTRAINT jobs_valid_openings;
CREATE ROLE job_portal_app LOGIN;
\password job_portal_app
GRANT CONNECT ON DATABASE "JobPortal" TO job_portal_app;
GRANT USAGE ON SCHEMA public TO job_portal_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON users, skills, user_skills, companies, jobs, applications, password_resets, subscription_orders TO job_portal_app;
GRANT USAGE ON SEQUENCE users_user_id_seq, skills_skill_id_seq, companies_company_id_seq, jobs_job_id_seq, applications_application_id_seq TO job_portal_app;
```

## Upgrade

1. Back up the target database. Finish outstanding checkouts first. The new payment verifier requires an order recorded by the new checkout endpoint. Existing subscriptions remain unchanged.
2. On an existing portal database, use the following read-only queries to find potential conflicts. Skip missing tables on partially initialized installations.

```sql
SELECT array_agg(user_id) AS conflicting_accounts FROM users
GROUP BY lower(btrim(email)) HAVING count(*) > 1;
SELECT company_id FROM companies WHERE recruiter_id NOT IN (SELECT user_id FROM users);
SELECT job_id FROM jobs WHERE posted_by_recuriter_id NOT IN (SELECT user_id FROM users);
SELECT application_id FROM applications WHERE applicant_id NOT IN (SELECT user_id FROM users);
SELECT job_id FROM jobs WHERE openings NOT BETWEEN 1 AND 99 OR openings <> trunc(openings);
```

3. Review conflicting accounts and orphaned references before migrating. No records are automatically merged or deleted. Run [001_portal.sql](001_portal.sql) as one script on a local test copy first. It can also initialize an empty database. Index creation and foreign key checks can block writes. Schedule the production upgrade accordingly. If an error leaves the transaction open, run `ROLLBACK;` before retrying.
4. After reviewing legacy openings, run `ALTER TABLE jobs VALIDATE CONSTRAINT jobs_valid_openings;`. The check already covers new writes. The existing NUMERIC(3,1) storage limits whole openings to 99. The original posted_by_recuriter_id spelling is retained for compatibility.
5. Deploy the services after the migration. Auth and Job now check for tables at startup. They no longer create tables. Roll back code and restore the backup if a committed migration needs to be reversed.

## Authentication

Registration and profile changes accept names up to 250 characters and ten-digit mobile numbers. An optional +91 prefix and formatting are removed before storage. Email addresses are limited to 160 characters.

Login and the current profile return googleloginyn (Y or N) and has_signed_in_with_google (boolean). A positive value in either stored field preserves earlier sign-in history. Only a verified Google callback should write these fields together. Google OAuth is pending.

Send JSON to POST /api/auth/register with name, email, tel (or phoneNumber), password and role. The UI roles job-seeker and hiring-manager map to jobseeker and recruiter. Both database names are accepted too. Upload resumes later through PUT /api/user/update/resume with the bearer token and multipart file field. Registration no longer accepts multipart requests.

POST /api/auth/login takes email and password. Send role to enforce the selected portal. Omitting it preserves legacy login. Registration returns registerUser and login returns userObject, each alongside token. New passwords must fit within bcrypt's 72-byte input limit.

Reset links are single-use and expire after 15 minutes. Old Redis reset links need to be requested again. Configure FRONTEND_URL in Auth and KAFKA_BROKERS in Auth and Utils (comma-separated, default localhost:9092). Provision the send-mail topic if auto-creation is disabled. The frontend reset page is still pending.

PUT /api/job/application/update/:id takes a JSON status of Submitted, Hired or Rejected. Only the posting recruiter can update an application. Status changes are stored without sending email.

## Local checks

Use Node.js 24+ and installed service dependencies. From the repository root in PowerShell run

```powershell
foreach ($service in 'auth','job','user','payment','utils') {
  Push-Location "services/$service"
  node node_modules/typescript/bin/tsc
  Pop-Location
  if ($LASTEXITCODE) { throw "Build failed for $service" }
}
npm.cmd ci --prefix services/database
npm.cmd test --prefix services/database
```

The tests load compiled service routes with a local PGlite database, simulated Kafka publishing and simulated Razorpay responses. They do not require a database URL or production credentials.
