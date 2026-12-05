import type { DatabaseSync } from 'node:sqlite';

export function logAdminActivity(
  db: DatabaseSync,
  params: {
    adminUserId: number;
    action: string;
    targetType: string;
    targetId?: number | null;
    summary: string;
  }
): void {
  db.prepare(
    `INSERT INTO admin_activity_logs (admin_user_id, action, target_type, target_id, summary)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    params.adminUserId,
    params.action,
    params.targetType,
    params.targetId ?? null,
    params.summary
  );
}
