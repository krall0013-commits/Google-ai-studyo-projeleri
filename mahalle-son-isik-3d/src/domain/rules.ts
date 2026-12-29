import { createHash } from 'node:crypto';

export enum RunStatus {
  ACTIVE = 'ACTIVE',
  EXTRACTED = 'EXTRACTED',
  COLLAPSED = 'COLLAPSED',
  EXPIRED = 'EXPIRED',
}

export enum VerificationStatus {
  VERIFIED = 'VERIFIED',
  UNVERIFIED = 'UNVERIFIED',
  REJECTED = 'REJECTED',
}

export enum LostBagStatus {
  AVAILABLE = 'AVAILABLE',
  RECOVERED = 'RECOVERED',
}

export const DEFAULT_RUN_TTL_MS = 10 * 60 * 1000;
export const MAX_CHECKPOINTS_PER_RUN = 500;
export const MAX_EVENTS_PER_RUN = 1000;
export const DEFAULT_PLAYER_BAG_CAPACITY = 4;

export function isTerminalRunStatus(status: RunStatus): boolean {
  return status !== RunStatus.ACTIVE;
}

export function validateRunVerificationInvariant(
  status: RunStatus,
  verificationStatus: VerificationStatus | null,
): string | null {
  if (status === RunStatus.ACTIVE && verificationStatus !== null) {
    return 'ACTIVE runs must have verification_status = null';
  }
  if (isTerminalRunStatus(status) && verificationStatus === null) {
    return `Terminal run status ${status} requires a non-null verification_status`;
  }
  return null;
}

export function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

export function computePayloadHash(payload: unknown): string {
  const canonicalJson = JSON.stringify(canonicalizeValue(payload));
  return createHash('sha256').update(canonicalJson).digest('hex');
}

export function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function parseNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
