/** What the app itself is written in. */
export type Language = 'zh' | 'en' | 'es' | 'fr' | 'ja' | 'ko';
export type ErrorCode = 'invalid' | 'cancelled' | 'timeout' | 'network' | 'login' | 'permission' | 'unsupported' | 'unknown';
export class DomainError extends Error {
  constructor(public readonly code: ErrorCode, public readonly retryable = false) { super(code); this.name = 'DomainError'; }
}
export const coded = (error: unknown): ErrorCode => error instanceof DomainError ? error.code : 'unknown';
export function finite(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new DomainError('invalid');
  return value;
}
export interface MediaSource { url: string; kind: 'vod' | 'live'; }
export type PlayerState = 'idle' | 'preparing' | 'ready' | 'playing' | 'paused' | 'error';
export interface PlayerBackend {
  /** True only for a backend that honours `startMs` in prepare; others are prepared at 0 and then seek. */
  readonly startsAt?: boolean;
  prepare(source: MediaSource, onTime: (timeMs: number) => void, onEnd: () => void, onError: () => void, startMs?: number): Promise<void>;
  play(): void;
  pause(): void;
  /** A failed seek is retryable only after a finished SDK operation and a known unchanged active state. */
  seek(timeMs: number): Promise<void>;
  /** Acknowledges a real backend command, never a measured effective rate. */
  setRate?(rate: import('./rates.ts').VodRate): 'accepted' | 'unsupported' | 'busy' | 'failed';
  close(): void;
  screensaver(active: boolean): void;
}
