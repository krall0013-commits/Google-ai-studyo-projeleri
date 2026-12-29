import {
  DEFAULT_PLAYER_BAG_CAPACITY,
  LostBagStatus,
  RunStatus,
  VerificationStatus,
} from '../domain/rules.js';

export interface RunRecord {
  run_id: string;
  player_id: string;
  district_id: string;
  status: RunStatus;
  verification_status: VerificationStatus | null;
  started_at_utc_ms: number;
  expires_at_utc_ms: number;
  finished_at_utc_ms: number | null;
  verification_flags: string[];
}

export interface CheckpointRecord {
  run_id: string;
  seq: number;
  payload_hash: string;
  payload: Record<string, unknown>;
  recorded_at_utc_ms: number;
}

export interface RunEventRecord {
  run_id: string;
  event_id: string;
  event_type: string;
  payload_hash: string;
  payload: Record<string, unknown>;
  recorded_at_utc_ms: number;
}

export interface FinishRequestRecord {
  finish_request_id: string;
  run_id: string;
  payload_hash: string;
  response: {
    run: RunRecord;
    flags: string[];
  };
  recorded_at_utc_ms: number;
}

export interface EchoRecord {
  echo_id: string;
  district_id: string;
  owner_hash: string;
  memory_key: string;
  created_at_utc_ms: number;
}

export interface LostBagRecord {
  bag_id: string;
  district_id: string;
  item_count: number;
  status: LostBagStatus;
  recovered_by: string | null;
  recovered_at_utc_ms: number | null;
  created_at_utc_ms: number;
}

export interface RecoveryRequestRecord {
  recovery_request_id: string;
  bag_id: string;
  player_id: string;
  payload_hash: string;
  response: Record<string, unknown>;
  recorded_at_utc_ms: number;
}

const redisStore = new Map<string, string | number>();

export const redisMock = {
  async get(key: string): Promise<string | number | null> {
    return redisStore.get(key) ?? null;
  },
  async set(key: string, value: string | number): Promise<'OK'> {
    redisStore.set(key, value);
    return 'OK';
  },
  async del(key: string): Promise<boolean> {
    return redisStore.delete(key);
  },
  async incr(key: string): Promise<number> {
    const current = Number(redisStore.get(key) ?? 0);
    const next = current + 1;
    redisStore.set(key, next);
    return next;
  },
};

export interface InMemoryDatabase {
  runs: Map<string, RunRecord>;
  checkpoints: Map<string, CheckpointRecord>;
  events: Map<string, RunEventRecord>;
  finishRequests: Map<string, FinishRequestRecord>;
  echoes: Map<string, EchoRecord>;
  lostBags: Map<string, LostBagRecord>;
  recoveryRequests: Map<string, RecoveryRequestRecord>;
  playerBagCounts: Map<string, number>;
  playerBagCapacities: Map<string, number>;
}

export const db: InMemoryDatabase = {
  runs: new Map(),
  checkpoints: new Map(),
  events: new Map(),
  finishRequests: new Map(),
  echoes: new Map(),
  lostBags: new Map(),
  recoveryRequests: new Map(),
  playerBagCounts: new Map(),
  playerBagCapacities: new Map(),
};

export function checkpointKey(runId: string, seq: number): string {
  return `${runId}:${seq}`;
}

export function eventKey(runId: string, eventId: string): string {
  return `${runId}:${eventId}`;
}

export function getPlayerBagCapacity(playerId: string): number {
  return db.playerBagCapacities.get(playerId) ?? DEFAULT_PLAYER_BAG_CAPACITY;
}

export function getPlayerBagCount(playerId: string): number {
  return db.playerBagCounts.get(playerId) ?? 0;
}

export function listRunCheckpoints(runId: string): CheckpointRecord[] {
  const results: CheckpointRecord[] = [];
  for (const record of db.checkpoints.values()) {
    if (record.run_id === runId) {
      results.push(record);
    }
  }
  return results.sort((a, b) => a.seq - b.seq);
}

export function listRunEvents(runId: string): RunEventRecord[] {
  const results: RunEventRecord[] = [];
  for (const record of db.events.values()) {
    if (record.run_id === runId) {
      results.push(record);
    }
  }
  return results.sort((a, b) => a.recorded_at_utc_ms - b.recorded_at_utc_ms);
}
