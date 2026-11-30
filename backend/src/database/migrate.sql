-- Idempotent migration: safe to run repeatedly on new or existing databases.

  BEGIN;

  CREATE OR REPLACE FUNCTION set_updated_at()
  RETURNS TRIGGER AS $$
  BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

  CREATE TABLE IF NOT EXISTS roles (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(50) NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS users (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name           VARCHAR(120) NOT NULL,
    email          VARCHAR(190) NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    family_id   UUID NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS courses (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title       VARCHAR(190) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS lessons (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id   BIGINT NOT NULL,
    title       VARCHAR(190) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS quizzes (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id   BIGINT NOT NULL,
    title       VARCHAR(190) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quiz_id  BIGINT NOT NULL,
    question TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS lesson_progress (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    lesson_id  BIGINT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_results (
    id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id  BIGINT NOT NULL,
    quiz_id  BIGINT NOT NULL,
    score    INT NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS translations (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    word            VARCHAR(120) NOT NULL,
    normalized_word VARCHAR(120) NOT NULL,
    translation     VARCHAR(240) NOT NULL,
    description     TEXT,
    category        VARCHAR(100) NOT NULL DEFAULT 'Umum',
    status          VARCHAR(20) NOT NULL DEFAULT 'active',
    sign_image      VARCHAR(500),
    sign_video      VARCHAR(500),
    aliases         TEXT[] NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  ALTER TABLE translations ADD COLUMN IF NOT EXISTS word            VARCHAR(120);
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS normalized_word VARCHAR(120);
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS translation     VARCHAR(240);
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS description     TEXT;
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS category        VARCHAR(100) DEFAULT 'Umum';
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS status          VARCHAR(20) DEFAULT 'active';
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS sign_image      VARCHAR(500);
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS sign_image_public_id VARCHAR(500);
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS sign_video      VARCHAR(500);
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS aliases         TEXT[] DEFAULT '{}';
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE translations ADD COLUMN IF NOT EXISTS updated_at      TIMESTAMPTZ DEFAULT NOW();

  ALTER TABLE users ADD COLUMN IF NOT EXISTS role_id               INT;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS phone                 VARCHAR(30);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar                VARCHAR(500);
  ALTER TABLE users ALTER COLUMN avatar TYPE VARCHAR(500);
  ALTER TABLE users ALTER COLUMN avatar SET DEFAULT 'luna';
  UPDATE users SET avatar = 'luna' WHERE avatar IS NULL OR BTRIM(avatar) = '';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_public_id      VARCHAR(500);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE users ALTER COLUMN email_verified_at DROP DEFAULT;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS profile               VARCHAR(50) DEFAULT 'general';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS status                VARCHAR(20) DEFAULT 'active';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_version          INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts SMALLINT    DEFAULT 0;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until          TIMESTAMPTZ;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS join_date             DATE        DEFAULT CURRENT_DATE;
  ALTER TABLE users ALTER COLUMN join_date
    SET DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date);
  ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at            TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at            TIMESTAMPTZ DEFAULT NOW();
  UPDATE users
     SET join_date = (created_at AT TIME ZONE 'Asia/Jakarta')::date
   WHERE created_at IS NOT NULL
     AND join_date IS DISTINCT FROM (created_at AT TIME ZONE 'Asia/Jakarta')::date;

  ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMPTZ;
  ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
  ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS remember_me BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS user_agent VARCHAR(255);
  ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS ip_address INET;

  ALTER TABLE password_reset_tokens ADD COLUMN IF NOT EXISTS used_at TIMESTAMPTZ;

  ALTER TABLE courses ADD COLUMN IF NOT EXISTS title_en        VARCHAR(190);
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS category        VARCHAR(100);
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS level           VARCHAR(20)  DEFAULT 'Pemula';
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS description     TEXT;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS thumbnail       VARCHAR(500);
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS thumbnail_public_id VARCHAR(500);
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS total_lessons   INT          DEFAULT 0;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS estimated_hours NUMERIC(4,1) DEFAULT 0;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_locked       BOOLEAN      DEFAULT FALSE;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS sort_order      INT          DEFAULT 0;
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ  DEFAULT NOW();
  ALTER TABLE courses ADD COLUMN IF NOT EXISTS updated_at      TIMESTAMPTZ  DEFAULT NOW();

  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS description TEXT;
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS duration    VARCHAR(30);
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS video_url   VARCHAR(500);
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS sort_order  INT         DEFAULT 0;
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS is_locked   BOOLEAN     DEFAULT FALSE;
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS created_at  TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE lessons ADD COLUMN IF NOT EXISTS updated_at  TIMESTAMPTZ DEFAULT NOW();

  ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS lesson_id         BIGINT;
  ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS total_questions   INT         DEFAULT 0;
  ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS min_passing_score INT         DEFAULT 70;
  ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS duration_seconds  INT         DEFAULT 300;
  ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS created_at        TIMESTAMPTZ DEFAULT NOW();
  ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS updated_at        TIMESTAMPTZ DEFAULT NOW();

  ALTER TABLE password_reset_tokens ADD COLUMN IF NOT EXISTS attempts SMALLINT NOT NULL DEFAULT 0;

  ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS question_type VARCHAR(30) DEFAULT 'multiple-choice';
  ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS options       JSONB       DEFAULT '[]'::jsonb;
  ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS correct_index INT         DEFAULT 0;
  ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS sort_order    INT         DEFAULT 0;
  ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS answer_text   VARCHAR(190);

  ALTER TABLE quiz_questions DROP CONSTRAINT IF EXISTS quiz_questions_question_type_check;
  ALTER TABLE quiz_questions DROP CONSTRAINT IF EXISTS chk_question_answer_shape;
  ALTER TABLE quiz_questions ADD  CONSTRAINT quiz_questions_question_type_check
    CHECK (question_type IN ('multiple-choice', 'camera-spell'));
  ALTER TABLE quiz_questions ADD  CONSTRAINT chk_question_answer_shape CHECK (
    (question_type = 'multiple-choice' AND jsonb_array_length(options) >= 2)
    OR
    (question_type = 'camera-spell'
     AND answer_text IS NOT NULL
     AND answer_text ~ '^[A-Z]+( [A-Z]+)*$')
  );

  ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS status       VARCHAR(20) DEFAULT 'not_started';
  ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
  ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS updated_at   TIMESTAMPTZ DEFAULT NOW();

  ALTER TABLE quiz_results ADD COLUMN IF NOT EXISTS passed   BOOLEAN     DEFAULT FALSE;
  ALTER TABLE quiz_results ADD COLUMN IF NOT EXISTS answers  JSONB;
  ALTER TABLE quiz_results ADD COLUMN IF NOT EXISTS taken_at TIMESTAMPTZ DEFAULT NOW();

  ALTER TABLE courses
    ALTER COLUMN estimated_hours TYPE NUMERIC(4,1)
    USING COALESCE(estimated_hours, 0)::NUMERIC(4,1);

  INSERT INTO roles (name) VALUES ('admin'), ('user')
  ON CONFLICT (name) DO NOTHING;

  UPDATE users
    SET role_id = (SELECT id FROM roles WHERE name = 'user')
  WHERE role_id IS NULL;

  UPDATE courses SET level      = 'Pemula' WHERE level IS NULL;
  UPDATE courses SET sort_order = 0        WHERE sort_order IS NULL;
  UPDATE users   SET status     = 'active' WHERE status IS NULL;
  UPDATE users   SET profile    = 'general' WHERE profile IS NULL;

  DO $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_users_role') THEN
      ALTER TABLE users ADD CONSTRAINT fk_users_role
        FOREIGN KEY (role_id) REFERENCES roles(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_refresh_user') THEN
      ALTER TABLE refresh_tokens ADD CONSTRAINT fk_refresh_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_reset_user') THEN
      ALTER TABLE password_reset_tokens ADD CONSTRAINT fk_reset_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_lessons_course') THEN
      ALTER TABLE lessons ADD CONSTRAINT fk_lessons_course
        FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_quizzes_course') THEN
      ALTER TABLE quizzes ADD CONSTRAINT fk_quizzes_course
        FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_questions_quiz') THEN
      ALTER TABLE quiz_questions ADD CONSTRAINT fk_questions_quiz
        FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_progress_user') THEN
      ALTER TABLE lesson_progress ADD CONSTRAINT fk_progress_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_progress_lesson') THEN
      ALTER TABLE lesson_progress ADD CONSTRAINT fk_progress_lesson
        FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_user_lesson') THEN
      ALTER TABLE lesson_progress ADD CONSTRAINT uq_user_lesson
        UNIQUE (user_id, lesson_id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_results_user') THEN
      ALTER TABLE quiz_results ADD CONSTRAINT fk_results_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_results_quiz') THEN
      ALTER TABLE quiz_results ADD CONSTRAINT fk_results_quiz
        FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_profile') THEN
      ALTER TABLE users ADD CONSTRAINT chk_users_profile
        CHECK (profile IN ('parent', 'deaf', 'general'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_status') THEN
      ALTER TABLE users ADD CONSTRAINT chk_users_status
        CHECK (status IN ('active', 'inactive', 'suspended'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_courses_level') THEN
      ALTER TABLE courses ADD CONSTRAINT chk_courses_level
        CHECK (level IN ('Pemula', 'Menengah', 'Lanjutan'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_progress_status') THEN
      ALTER TABLE lesson_progress ADD CONSTRAINT chk_progress_status
        CHECK (status IN ('not_started', 'in_progress', 'completed'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_translations_status') THEN
      ALTER TABLE translations ADD CONSTRAINT chk_translations_status
        CHECK (status IN ('active', 'inactive'));
    END IF;
  END $$;

  ALTER TABLE users   ALTER COLUMN role_id    SET NOT NULL;
  ALTER TABLE users   ALTER COLUMN status     SET NOT NULL;
  ALTER TABLE users   ALTER COLUMN profile    SET NOT NULL;
  ALTER TABLE courses ALTER COLUMN level      SET NOT NULL;
  ALTER TABLE courses ALTER COLUMN sort_order SET NOT NULL;

  CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower  ON users (LOWER(email));
  CREATE INDEX IF NOT EXISTS idx_users_role         ON users (role_id);
  CREATE INDEX IF NOT EXISTS idx_users_status       ON users (status);
  CREATE INDEX IF NOT EXISTS idx_refresh_user       ON refresh_tokens (user_id);
  CREATE INDEX IF NOT EXISTS idx_refresh_family     ON refresh_tokens (family_id);
  CREATE INDEX IF NOT EXISTS idx_refresh_expires    ON refresh_tokens (expires_at);
  CREATE INDEX IF NOT EXISTS idx_reset_user         ON password_reset_tokens (user_id);
  CREATE INDEX IF NOT EXISTS idx_courses_sort       ON courses (sort_order);
  CREATE INDEX IF NOT EXISTS idx_lessons_course     ON lessons (course_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_quizzes_course     ON quizzes (course_id);
  CREATE INDEX IF NOT EXISTS idx_questions_quiz     ON quiz_questions (quiz_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_progress_user      ON lesson_progress (user_id);
  CREATE INDEX IF NOT EXISTS idx_results_user       ON quiz_results (user_id, taken_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS uq_translations_normalized ON translations (normalized_word);
  CREATE INDEX IF NOT EXISTS idx_translations_status_word ON translations (status, normalized_word);
  CREATE INDEX IF NOT EXISTS idx_translations_category ON translations (category);
  CREATE INDEX IF NOT EXISTS idx_translations_aliases ON translations USING GIN (aliases);

  DROP TRIGGER IF EXISTS trg_users_updated_at   ON users;
  DROP TRIGGER IF EXISTS trg_courses_updated_at ON courses;
  DROP TRIGGER IF EXISTS trg_lessons_updated_at ON lessons;
  DROP TRIGGER IF EXISTS trg_quizzes_updated_at ON quizzes;
  DROP TRIGGER IF EXISTS trg_translations_updated_at ON translations;

  CREATE TRIGGER trg_users_updated_at   BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_courses_updated_at BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_lessons_updated_at BEFORE UPDATE ON lessons
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_quizzes_updated_at BEFORE UPDATE ON quizzes
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_translations_updated_at BEFORE UPDATE ON translations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

  CREATE TABLE IF NOT EXISTS subscription_plans (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL, price NUMERIC(12,2) NOT NULL CHECK(price>=0),
    duration_days INT NOT NULL CHECK(duration_days>0),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id BIGINT NOT NULL REFERENCES subscription_plans(id),
    start_date TIMESTAMPTZ,end_date TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','expired','cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS payments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subscription_id BIGINT NOT NULL REFERENCES subscriptions(id),
    order_id VARCHAR(100) NOT NULL UNIQUE,amount NUMERIC(12,2) NOT NULL,
    provider VARCHAR(30) NOT NULL DEFAULT 'midtrans',
    payment_method VARCHAR(80),transaction_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    transaction_id VARCHAR(120),snap_token TEXT,redirect_url TEXT,
    paid_at TIMESTAMPTZ,processed_at TIMESTAMPTZ,raw_notification JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider VARCHAR(30) NOT NULL DEFAULT 'midtrans';
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='chk_payments_provider') THEN
      ALTER TABLE payments ADD CONSTRAINT chk_payments_provider CHECK(provider IN ('mock','midtrans'));
    END IF;
  END $$;
  CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    attempts SMALLINT NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS lesson_quiz_sessions (
    id UUID PRIMARY KEY,user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_id BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    question_ids BIGINT[] NOT NULL CHECK(array_length(question_ids,1)=5),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK(status IN ('active','submitted','expired')),
    expires_at TIMESTAMPTZ NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),submitted_at TIMESTAMPTZ
  );
  CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id,end_date DESC);
  CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id,created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_email_verification_user ON email_verification_tokens(user_id,created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_lesson_quiz_sessions_user ON lesson_quiz_sessions(user_id,created_at DESC);
  INSERT INTO subscription_plans(name,price,duration_days,status)
  SELECT 'Premium',29000,30,'active'
  WHERE NOT EXISTS(SELECT 1 FROM subscription_plans WHERE name='Premium' AND duration_days=30);
  DROP TRIGGER IF EXISTS trg_plans_updated_at ON subscription_plans;
  DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON subscriptions;
  DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
  CREATE TRIGGER trg_plans_updated_at BEFORE UPDATE ON subscription_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

  COMMIT;

  SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'courses'
  ORDER BY ordinal_position;
