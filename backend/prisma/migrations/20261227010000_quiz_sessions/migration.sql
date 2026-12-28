CREATE TABLE "quiz_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quiz_id" TEXT NOT NULL REFERENCES "quizzes"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "started_at" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3),
    "snapshot" JSONB NOT NULL
);
CREATE UNIQUE INDEX "quiz_sessions_quiz_id_user_id_key" ON "quiz_sessions"("quiz_id","user_id");
CREATE INDEX "quiz_sessions_expires_at_idx" ON "quiz_sessions"("expires_at");

-- Old attempts have no reliable historical question set. Preserve them as-is.
ALTER TABLE "quiz_attempts"
    ADD COLUMN "quiz_snapshot" JSONB,
    ADD COLUMN "total_questions" INTEGER,
    ADD COLUMN "correct_count" INTEGER;
