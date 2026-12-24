import { apiGet } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/api.types';

export type AuditAction =
  'CREATE' | 'PROFILE_UPDATE' | 'ROLE_CHANGE' | 'LOCK' | 'UNLOCK' | 'DELETE';

export interface AuditEntry {
  id: string;
  createdAt: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  targetId: string;
  targetName: string;
  targetEmail: string;
  employeeCode: string | null;
  action: AuditAction;
  previousValue: string | null;
  newValue: string | null;
  changedFields: string[];
}

export type AuditQuery = {
  page: number;
  limit: number;
  search: string;
  action: AuditAction | '';
  from: string;
  to: string;
};

export function getAuditLogs(query: AuditQuery) {
  return apiGet<PaginatedResponse<AuditEntry>>('/users/audit-logs', query);
}
