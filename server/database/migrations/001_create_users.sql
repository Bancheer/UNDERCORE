CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         TEXT NOT NULL CHECK (email LIKE '%_@_%'),
  -- A bcrypt hash always starts with $2 and has 60 characters.
  -- This check makes it impossible to store a plain password by mistake.
  password_hash TEXT NOT NULL CHECK (password_hash LIKE '$2%' AND length(password_hash) = 60),
  full_name     TEXT NOT NULL CHECK (btrim(full_name) <> ''),
  role          TEXT NOT NULL CHECK (role IN ('admin', 'media_buyer')),
  is_active     BOOLEAN NOT NULL DEFAULT true,
  -- Increased on password change or deactivation, which cancels old login tokens
  token_version INTEGER NOT NULL DEFAULT 1 CHECK (token_version > 0),
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Nina@example.com and nina@example.com are the same address
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

-- One row per user: the primary key is also the reference to users
CREATE TABLE notification_settings (
  user_id                 BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE RESTRICT,
  negative_profit_enabled BOOLEAN NOT NULL DEFAULT true,
  budget_exceeded_enabled BOOLEAN NOT NULL DEFAULT true,
  low_roi_enabled         BOOLEAN NOT NULL DEFAULT true,
  sync_result_enabled     BOOLEAN NOT NULL DEFAULT true,
  min_roi_percent         NUMERIC(6, 2) NOT NULL DEFAULT 10,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_preferences (
  user_id            BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE RESTRICT,
  theme              TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  timezone           TEXT NOT NULL DEFAULT 'UTC',
  default_date_range TEXT NOT NULL DEFAULT 'last30'
    CHECK (default_date_range IN ('today', 'yesterday', 'last7', 'last30')),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
