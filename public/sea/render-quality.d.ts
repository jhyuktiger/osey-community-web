export type SeaQualityMode = 'auto' | 'clear' | 'save';
export interface SeaQualityReport {
  mode: SeaQualityMode;
  pixelRatio: number;
  fps: number | null;
  sampleDurationMs: number;
  sampleCount: number;
  status: 'warming' | 'measuring' | 'paused';
  /** Possible browser cadence limit, inferred conservatively from local timing. */
  cadenceLimited: boolean;
  /** This is not GPU, temperature, power or battery telemetry. */
  estimate: 'browser-frame-timing';
}
export function createRenderQuality(options?: {
  devicePixelRatio?: number;
  onReport?: (report: SeaQualityReport) => void;
}): {
  setMode(mode: unknown): boolean;
  setActive(active: boolean): void;
  /** Returns true when the renderer's pixel ratio needs to change. */
  recordFrame(timestamp: number, workMs: number): boolean;
  getReport(): SeaQualityReport;
  getMode(): SeaQualityMode;
  getPixelRatio(): number;
};
