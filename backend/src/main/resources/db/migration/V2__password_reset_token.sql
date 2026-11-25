-- Links for setting a new password (docs/06-api-specification.md, section 8). As with refresh
-- tokens, only the SHA-256 hash of the token is kept; the token itself is in the email alone.
CREATE TABLE password_reset_token (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    bigint      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    token_hash varchar(64) NOT NULL,
    expires_at timestamptz NOT NULL,
    used_at    timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_password_reset_token_hash UNIQUE (token_hash)
);

CREATE INDEX ix_password_reset_token_user ON password_reset_token (user_id);
