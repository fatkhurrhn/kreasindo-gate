CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    gender VARCHAR(20) NOT NULL DEFAULT '',
    birth_date DATE,
    city VARCHAR(120) NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    balance BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    user_agent TEXT NOT NULL DEFAULT '',
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE session_revocations (
    token_hash TEXT PRIMARY KEY,
    reason VARCHAR(50) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id BIGINT,
    actor_name VARCHAR(150) NOT NULL DEFAULT 'system',
    action VARCHAR(50) NOT NULL,
    target VARCHAR(255) NOT NULL DEFAULT '',
    detail TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE system_time (
    id INT PRIMARY KEY DEFAULT 1,
    override_time TIMESTAMPTZ,
    CONSTRAINT system_time_singleton CHECK (id = 1)
);

INSERT INTO system_time (id, override_time) VALUES (1, NULL);

CREATE TABLE attendance_settings (
    id INT PRIMARY KEY DEFAULT 1,
    checkin_start TIME NOT NULL DEFAULT '07:30',
    checkin_end TIME NOT NULL DEFAULT '08:30',
    late_end TIME NOT NULL DEFAULT '17:00',
    checkout_start TIME NOT NULL DEFAULT '17:00',
    checkout_end TIME NOT NULL DEFAULT '23:59:59',
    late_checkout_cutoff TIME NOT NULL DEFAULT '18:00',
    work_days VARCHAR(20) NOT NULL DEFAULT '1,2,3,4,5',
    CONSTRAINT attendance_settings_singleton CHECK (id = 1)
);

INSERT INTO attendance_settings (id) VALUES (1);

CREATE TABLE attendances (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    check_in_at TIMESTAMPTZ,
    check_in_photo TEXT NOT NULL DEFAULT '',
    check_in_lat DOUBLE PRECISION,
    check_in_lng DOUBLE PRECISION,
    check_in_note TEXT NOT NULL DEFAULT '',
    check_in_status VARCHAR(20) NOT NULL DEFAULT '',
    check_out_at TIMESTAMPTZ,
    check_out_photo TEXT NOT NULL DEFAULT '',
    check_out_lat DOUBLE PRECISION,
    check_out_lng DOUBLE PRECISION,
    check_out_note TEXT NOT NULL DEFAULT '',
    check_out_status VARCHAR(20) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, attendance_date)
);

CREATE TABLE balance_transactions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount BIGINT NOT NULL,
    reason VARCHAR(50) NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX idx_session_revocations_expires_at ON session_revocations(expires_at);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_attendances_user_date ON attendances(user_id, attendance_date DESC);
CREATE INDEX idx_attendances_date ON attendances(attendance_date DESC);
CREATE INDEX idx_balance_transactions_user ON balance_transactions(user_id, created_at DESC);