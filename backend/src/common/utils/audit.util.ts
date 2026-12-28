import type { Prisma, UserAuditAction } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma.service.js';
import type { AuthenticatedUser } from '../decorators/current-user.decorator.js';

function auditActor(actor: AuthenticatedUser) {
  return { actorId: actor.id, actorName: actor.fullName, actorEmail: actor.email };
}

export function accountAudit(
  actor: AuthenticatedUser,
  user: { id: string; fullName: string; email: string; employeeCode?: string | null },
) {
  return {
    ...auditActor(actor),
    targetId: user.id,
    targetName: user.fullName,
    targetEmail: user.email,
    employeeCode: user.employeeCode,
  };
}

type Resource = { id: string; title: string; code?: string } | { id: string; name: string };
type ResourceAction = Exclude<UserAuditAction,
  'CREATE' | 'PROFILE_UPDATE' | 'ROLE_CHANGE' | 'LOCK' | 'UNLOCK' | 'DELETE' |
  'ENROLL' | 'DEADLINE_CHANGE' | 'UNENROLL'>;
type Log = (action: ResourceAction, target: Resource, change?: {
  changedFields?: string[];
  previousValue?: string | null;
  newValue?: string | null;
}) => Promise<void>;

// Use the caller's transaction for both the business write and its audit snapshot.
export function withAudit<T>(
  db: PrismaService,
  actor: AuthenticatedUser,
  write: (tx: Prisma.TransactionClient, log: Log) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    const log: Log = async (action, target, change) => {
      const targetName = 'name' in target ? target.name
        : [target.code, target.title].filter(Boolean).join(' · ');
      await tx.userAuditLog.create({
        data: { ...auditActor(actor), action, targetId: target.id, targetName, ...change },
      });
    };
    return write(tx, log);
  });
}

// Only pass explicitly allowed, non-sensitive settings. Never serialize request bodies.
export function settingsChange(
  before: Record<string, string>,
  after: Record<string, string>,
) {
  const changedFields = Object.keys(before).filter(key => before[key] !== after[key]);
  if (!changedFields.length) return null;
  const values = (row: Record<string, string>) => changedFields.map(key => row[key]).join(' · ');
  return { changedFields, previousValue: values(before), newValue: values(after) };
}
