ALTER TABLE "users" ADD COLUMN "oauth_identity" TEXT;
CREATE UNIQUE INDEX "users_oauth_identity_key" ON "users"("oauth_identity");

CREATE TABLE "auth_sessions" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "expires_at" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions"("user_id");
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");
