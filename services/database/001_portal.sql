BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('jobseeker', 'recruiter');
  END IF;
END$$;

CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  name VARCHAR(250) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone_number VARCHAR(10) NOT NULL,
  role user_role NOT NULL,
  googleloginyn VARCHAR(2) NOT NULL DEFAULT 'N',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS skills (
  skill_id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS user_skills (
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(skill_id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, skill_id)
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'job_type') THEN
    CREATE TYPE job_type AS ENUM ('Full-time', 'Part-time', 'Contract', 'Internship');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'work_location') THEN
    CREATE TYPE work_location AS ENUM ('On-site', 'Remote', 'Hybrid');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'application_status') THEN
    CREATE TYPE application_status AS ENUM ('Submitted', 'Rejected', 'Hired');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS companies (
  company_id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  website VARCHAR(255) NOT NULL,
  logo VARCHAR(255) NOT NULL,
  logo_public_id VARCHAR(255) NOT NULL,
  recruiter_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jobs (
  job_id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  salary NUMERIC(10,2),
  location VARCHAR(255),
  job_type job_type NOT NULL,
  openings NUMERIC(3,1) NOT NULL,
  role VARCHAR(255) NOT NULL,
  work_location work_location NOT NULL,
  company_id INTEGER NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
  posted_by_recuriter_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS applications (
  application_id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  applicant_id INTEGER NOT NULL,
  applicant_email VARCHAR(255) NOT NULL,
  status application_status NOT NULL DEFAULT 'Submitted',
  resume VARCHAR(255) NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  subscribed BOOLEAN,
  UNIQUE (job_id, applicant_id)
);

-- Preserve existing rows. Conflicting addresses abort the transaction for manual review.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_normalized ON users (lower(btrim(email)));
CREATE INDEX IF NOT EXISTS companies_owner ON companies (recruiter_id);
CREATE INDEX IF NOT EXISTS jobs_company ON jobs (company_id);
CREATE INDEX IF NOT EXISTS jobs_active_recent ON jobs (created_at DESC) WHERE is_active;
CREATE INDEX IF NOT EXISTS applications_candidate ON applications (applicant_id, applied_at DESC);
CREATE INDEX IF NOT EXISTS applications_queue ON applications (job_id, subscribed DESC, applied_at);

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'companies'::regclass AND conname = 'companies_recruiter_fk') THEN
    ALTER TABLE companies ADD CONSTRAINT companies_recruiter_fk FOREIGN KEY (recruiter_id) REFERENCES users(user_id);
  END IF;
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'jobs'::regclass AND conname = 'jobs_owner_fk') THEN
    ALTER TABLE jobs ADD CONSTRAINT jobs_owner_fk FOREIGN KEY (posted_by_recuriter_id) REFERENCES users(user_id);
  END IF;
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'applications'::regclass AND conname = 'applications_candidate_fk') THEN
    ALTER TABLE applications ADD CONSTRAINT applications_candidate_fk FOREIGN KEY (applicant_id) REFERENCES users(user_id);
  END IF;
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'jobs'::regclass AND conname = 'jobs_valid_openings') THEN
    ALTER TABLE jobs ADD CONSTRAINT jobs_valid_openings CHECK (openings BETWEEN 1 AND 99 AND openings = trunc(openings)) NOT VALID;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS password_resets (
  user_id INTEGER PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS subscription_orders (
  order_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id),
  payment_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at TIMESTAMPTZ
);

COMMIT;
