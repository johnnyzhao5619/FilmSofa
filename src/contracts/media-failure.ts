import type { ErrorCode } from './index.ts';
export type MediaFailurePhase = 'source' | 'prepare' | 'playback' | 'seek' | 'control' | 'protocol';
export interface MediaFailure { phase: MediaFailurePhase; reason: ErrorCode }
