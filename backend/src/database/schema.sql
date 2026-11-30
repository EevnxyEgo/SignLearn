-- Destructive: drops and recreates every table. Prefer migrate.sql on existing data.

BEGIN;

DROP TABLE IF EXISTS quiz_results          CASCADE;
DROP TABLE IF EXISTS lesson_quiz_sessions  CASCADE;
DROP TABLE IF EXISTS payments              CASCADE;
DROP TABLE IF EXISTS subscriptions         CASCADE;
DROP TABLE IF EXISTS subscription_plans    CASCADE;
DROP TABLE IF EXISTS lesson_progress       CASCADE;
DROP TABLE IF EXISTS quiz_questions        CASCADE;
DROP TABLE IF EXISTS quizzes               CASCADE;
DROP TABLE IF EXISTS lessons               CASCADE;
DROP TABLE IF EXISTS courses               CASCADE;
DROP TABLE IF EXISTS password_reset_tokens CASCADE;
DROP TABLE IF EXISTS refresh_tokens        CASCADE;
DROP TABLE IF EXISTS users                 CASCADE;
DROP TABLE IF EXISTS roles                 CASCADE;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE roles (
  id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,           -- 'admin' | 'user'
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role_id        INT NOT NULL REFERENCES roles(id),
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  phone          VARCHAR(30),
  avatar         VARCHAR(500) DEFAULT 'luna',
  avatar_public_id VARCHAR(500),
  email_verified_at TIMESTAMPTZ,
  profile        VARCHAR(50) NOT NULL DEFAULT 'general'
                 CHECK (profile IN ('parent', 'deaf', 'general')),
  status         VARCHAR(20) NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active', 'inactive', 'suspended')),
  auth_version   INTEGER NOT NULL DEFAULT 0,

  failed_login_attempts SMALLINT NOT NULL DEFAULT 0,
  locked_until          TIMESTAMPTZ,

  join_date      DATE NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_role   ON users (role_id);
CREATE INDEX idx_users_status ON users (status);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE refresh_tokens (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  token_hash  CHAR(64) NOT NULL UNIQUE,

  family_id   UUID NOT NULL,

  expires_at  TIMESTAMPTZ NOT NULL,
  rotated_at  TIMESTAMPTZ,          -- terisi saat token ditukar
  revoked_at  TIMESTAMPTZ,          -- terisi saat dicabut paksa
  remember_me BOOLEAN NOT NULL DEFAULT FALSE,
  user_agent  VARCHAR(255),
  ip_address  INET,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_user    ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_family  ON refresh_tokens (family_id);
CREATE INDEX idx_refresh_expires ON refresh_tokens (expires_at);

CREATE TABLE password_reset_tokens (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  attempts    SMALLINT NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reset_user ON password_reset_tokens (user_id);

CREATE TABLE email_verification_tokens (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  attempts    SMALLINT NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_email_verification_user
  ON email_verification_tokens (user_id, created_at DESC);

CREATE TABLE courses (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title            VARCHAR(190) NOT NULL,
  title_en         VARCHAR(190),
  category         VARCHAR(100),
  level            VARCHAR(20) NOT NULL DEFAULT 'Pemula'
                   CHECK (level IN ('Pemula', 'Menengah', 'Lanjutan')),
  description      TEXT,
  thumbnail        VARCHAR(500),
  thumbnail_public_id VARCHAR(500),
  total_lessons    INT NOT NULL DEFAULT 0,
  estimated_hours  NUMERIC(4,1) NOT NULL DEFAULT 0,
  is_locked        BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order       INT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_courses_sort ON courses (sort_order);

CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE lessons (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id   BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title       VARCHAR(190) NOT NULL,
  description TEXT,
  duration    VARCHAR(30),
  video_url   VARCHAR(500),
  sort_order  INT NOT NULL DEFAULT 0,
  is_locked   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lessons_course ON lessons (course_id, sort_order);

CREATE TRIGGER trg_lessons_updated_at
  BEFORE UPDATE ON lessons
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE quizzes (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id         BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id         BIGINT REFERENCES lessons(id) ON DELETE SET NULL,
  title             VARCHAR(190) NOT NULL,
  total_questions   INT NOT NULL DEFAULT 0,
  min_passing_score INT NOT NULL DEFAULT 70,     -- KKM
  duration_seconds  INT NOT NULL DEFAULT 300,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quizzes_course ON quizzes (course_id);

CREATE TRIGGER trg_quizzes_updated_at
  BEFORE UPDATE ON quizzes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE quiz_questions (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id       BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question      TEXT NOT NULL,
  question_type VARCHAR(30) NOT NULL DEFAULT 'multiple-choice'
                CHECK (question_type IN ('multiple-choice', 'camera-spell')),
  options       JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_index INT NOT NULL DEFAULT 0,
  answer_text   VARCHAR(190),
  sort_order    INT NOT NULL DEFAULT 0,
  CONSTRAINT chk_question_answer_shape CHECK (
    (question_type = 'multiple-choice' AND jsonb_array_length(options) >= 2)
    OR
    (question_type = 'camera-spell'
     AND answer_text IS NOT NULL
     AND answer_text ~ '^[A-Z]+( [A-Z]+)*$')
  )
);

CREATE INDEX idx_questions_quiz ON quiz_questions (quiz_id, sort_order);

CREATE TABLE lesson_progress (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id    BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status       VARCHAR(20) NOT NULL DEFAULT 'not_started'
               CHECK (status IN ('not_started', 'in_progress', 'completed')),
  completed_at TIMESTAMPTZ,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_lesson UNIQUE (user_id, lesson_id)
);

CREATE INDEX idx_progress_user ON lesson_progress (user_id);

CREATE TABLE quiz_results (
  id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id  BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  score    INT NOT NULL,
  passed   BOOLEAN NOT NULL DEFAULT FALSE,
  answers  JSONB,
  taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_results_user ON quiz_results (user_id, taken_at DESC);

CREATE TABLE lesson_quiz_sessions (
  id UUID PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_ids BIGINT[] NOT NULL CHECK(array_length(question_ids,1)=5),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK(status IN ('active','submitted','expired')),
  expires_at TIMESTAMPTZ NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),submitted_at TIMESTAMPTZ
);
CREATE INDEX idx_lesson_quiz_sessions_user ON lesson_quiz_sessions(user_id,created_at DESC);

CREATE TABLE subscription_plans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  duration_days INT NOT NULL CHECK (duration_days > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE subscriptions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id BIGINT NOT NULL REFERENCES subscription_plans(id),
  start_date TIMESTAMPTZ, end_date TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','expired','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id BIGINT NOT NULL REFERENCES subscriptions(id),
  order_id VARCHAR(100) NOT NULL UNIQUE, amount NUMERIC(12,2) NOT NULL,
  provider VARCHAR(30) NOT NULL DEFAULT 'midtrans'
           CONSTRAINT chk_payments_provider CHECK (provider IN ('mock','midtrans')),
  payment_method VARCHAR(80), transaction_status VARCHAR(30) NOT NULL DEFAULT 'pending',
  transaction_id VARCHAR(120), snap_token TEXT, redirect_url TEXT,
  paid_at TIMESTAMPTZ, processed_at TIMESTAMPTZ, raw_notification JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_subscriptions_user ON subscriptions(user_id,end_date DESC);
CREATE INDEX idx_payments_user ON payments(user_id,created_at DESC);
CREATE TRIGGER trg_plans_updated_at BEFORE UPDATE ON subscription_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
INSERT INTO subscription_plans(name,price,duration_days,status) VALUES('Premium',29000,30,'active');

CREATE TABLE translations (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  word            VARCHAR(120) NOT NULL,
  normalized_word VARCHAR(120) NOT NULL UNIQUE,
  translation     VARCHAR(240) NOT NULL,
  description     TEXT,
  category        VARCHAR(100) NOT NULL DEFAULT 'Umum',
  status          VARCHAR(20) NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'inactive')),
  sign_image      VARCHAR(500),
  sign_image_public_id VARCHAR(500),
  sign_video      VARCHAR(500),
  aliases         TEXT[] NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_translations_status_word ON translations (status, normalized_word);
CREATE INDEX idx_translations_category ON translations (category);
CREATE INDEX idx_translations_aliases ON translations USING GIN (aliases);

CREATE TRIGGER trg_translations_updated_at
  BEFORE UPDATE ON translations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO roles (name) VALUES ('admin'), ('user')
ON CONFLICT (name) DO NOTHING;

COMMIT;
