ALTER TYPE "UserAuditAction" ADD VALUE 'ENROLL';
ALTER TYPE "UserAuditAction" ADD VALUE 'DEADLINE_CHANGE';
ALTER TYPE "UserAuditAction" ADD VALUE 'UNENROLL';
ALTER TABLE "user_audit_logs" ADD COLUMN "enrollment" JSONB;
ALTER TABLE "quiz_attempts" ADD COLUMN "version_id" TEXT;
CREATE INDEX "quiz_attempts_quiz_id_version_id_idx" ON "quiz_attempts"("quiz_id","version_id");
