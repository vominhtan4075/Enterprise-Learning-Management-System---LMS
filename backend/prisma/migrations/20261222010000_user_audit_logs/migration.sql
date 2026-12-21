CREATE TYPE "UserAuditAction" AS ENUM ('CREATE', 'PROFILE_UPDATE', 'ROLE_CHANGE', 'LOCK', 'UNLOCK', 'DELETE');

CREATE TABLE "user_audit_logs" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "action" "UserAuditAction" NOT NULL,
    "actor_id" TEXT NOT NULL,
    "actor_name" TEXT NOT NULL,
    "actor_email" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "target_name" TEXT NOT NULL,
    "target_email" TEXT NOT NULL,
    "employee_code" TEXT,
    "previous_value" TEXT,
    "new_value" TEXT,
    "changed_fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    CONSTRAINT "user_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "user_audit_logs_created_at_id_idx" ON "user_audit_logs"("created_at", "id");
CREATE INDEX "user_audit_logs_action_created_at_id_idx" ON "user_audit_logs"("action", "created_at", "id");
