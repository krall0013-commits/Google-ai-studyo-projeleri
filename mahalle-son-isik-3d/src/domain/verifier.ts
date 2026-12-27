import { RunStatus, VerificationStatus } from './rules.js';

export interface VerificationInput {
  startedAtUtcMs: number;
  expiresAtUtcMs: number;
  serverNowUtcMs: number;
  requestedOutcome: RunStatus.EXTRACTED | RunStatus.COLLAPSED;
  checkpointSeqs: number[];
  eventCount: number;
}

export interface VerificationResult {
  finalStatus: RunStatus.EXTRACTED | RunStatus.COLLAPSED | RunStatus.EXPIRED;
  verificationStatus: VerificationStatus;
  flags: string[];
}

export function verifyRunFinish(input: VerificationInput): VerificationResult {
  const flags: string[] = [];

  if (input.serverNowUtcMs >= input.expiresAtUtcMs) {
    flags.push('RUN_TTL_EXCEEDED');
    return {
      finalStatus: RunStatus.EXPIRED,
      verificationStatus: VerificationStatus.UNVERIFIED,
      flags,
    };
  }

  if (input.serverNowUtcMs < input.startedAtUtcMs) {
    flags.push('CLOCK_REGRESSION_DETECTED');
    return {
      finalStatus: input.requestedOutcome,
      verificationStatus: VerificationStatus.REJECTED,
      flags,
    };
  }

  const sortedSeqs = [...input.checkpointSeqs].sort((a, b) => a - b);
  let hasGap = false;
  for (let i = 0; i < sortedSeqs.length; i += 1) {
    if (sortedSeqs[i] !== i) {
      hasGap = true;
      break;
    }
  }

  if (hasGap) {
    flags.push('CHECKPOINT_SEQ_GAP');
    return {
      finalStatus: input.requestedOutcome,
      verificationStatus: VerificationStatus.UNVERIFIED,
      flags,
    };
  }

  if (input.requestedOutcome === RunStatus.EXTRACTED && sortedSeqs.length === 0) {
    flags.push('NO_CHECKPOINTS_FOR_EXTRACTION');
    return {
      finalStatus: input.requestedOutcome,
      verificationStatus: VerificationStatus.UNVERIFIED,
      flags,
    };
  }

  return {
    finalStatus: input.requestedOutcome,
    verificationStatus: VerificationStatus.VERIFIED,
    flags,
  };
}
