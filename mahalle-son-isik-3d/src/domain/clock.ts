export interface Clock {
  nowUtcMs(): number;
}

export class SystemClock implements Clock {
  nowUtcMs(): number {
    return Date.now();
  }
}

export class FixedClock implements Clock {
  private currentMs: number;

  constructor(initialUtcMs: number) {
    if (!Number.isFinite(initialUtcMs)) {
      throw new Error('initialUtcMs must be a finite number');
    }
    this.currentMs = Math.trunc(initialUtcMs);
  }

  nowUtcMs(): number {
    return this.currentMs;
  }

  advanceMs(deltaMs: number): void {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new Error('deltaMs must be a non-negative finite number');
    }
    this.currentMs += Math.trunc(deltaMs);
  }
}
