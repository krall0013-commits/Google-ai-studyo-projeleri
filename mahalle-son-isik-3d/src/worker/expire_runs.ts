import { Clock } from '../domain/clock.js';
import { RunStatus, VerificationStatus } from '../domain/rules.js';
import { db, RunRecord } from '../db/store.js';

export interface ExpireRunsSummary {
  checked_at_utc_ms: number;
  expired_count: number;
  expired_run_ids: string[];
}

export function expireOverdueRuns(clock: Clock): ExpireRunsSummary {
  const nowUtcMs = clock.nowUtcMs();
  const expiredIds: string[] = [];

  for (const run of db.runs.values()) {
    if (run.status === RunStatus.ACTIVE && nowUtcMs >= run.expires_at_utc_ms) {
      const updated: RunRecord = {
        ...run,
        status: RunStatus.EXPIRED,
        verification_status: VerificationStatus.UNVERIFIED,
        finished_at_utc_ms: nowUtcMs,
        verification_flags: [...run.verification_flags, 'TTL_EXPIRED_BY_WORKER'],
      };
      db.runs.set(run.run_id, updated);
      expiredIds.push(run.run_id);
    }
  }

  return {
    checked_at_utc_ms: nowUtcMs,
    expired_count: expiredIds.length,
    expired_run_ids: expiredIds,
  };
}
