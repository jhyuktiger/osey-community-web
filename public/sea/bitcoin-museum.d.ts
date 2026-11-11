export type MuseumSection = 'network' | 'blocks' | 'history';
export type MuseumTourState = { section: MuseumSection; step: number; playing: boolean; reducedMotion: boolean };
export type MuseumBookmark = { version: 1; section: MuseumSection; step: number; blockIndex: number; fieldIndex: number };
export type MuseumTourOptions = {
  initialSection?: unknown;
  initialStep?: unknown;
  bookmark?: unknown;
  reducedMotion?: boolean;
  onChange?: (state: MuseumTourState) => void;
  onBookmarkChange?: (bookmark: MuseumBookmark) => void;
};
export function normalizeMuseumBookmark(value: unknown): MuseumBookmark;
export function museumSectionForExhibit(id: unknown): MuseumSection;
export function createMuseumTour(options?: MuseumTourOptions): {
  getState(): MuseumTourState;
  getBookmark(): MuseumBookmark;
  restoreBookmark(value: unknown, options?: { section?: unknown }): boolean;
  setSection(value: unknown): boolean;
  selectStep(value: unknown): boolean;
  selectBlock(value: unknown): boolean;
  selectField(value: unknown): boolean;
  play(): boolean;
  stop(): boolean;
  setReducedMotion(value: boolean): boolean;
  dispose(): void;
};
export function createBitcoinMuseum(options: {
  document: Document;
  initialSection?: unknown;
  initialStep?: unknown;
  bookmark?: unknown;
  reducedMotion?: boolean;
  onSectionChange?: (section: MuseumSection) => void;
  onBookmarkChange?: (bookmark: MuseumBookmark) => void;
}): {
  element: HTMLDivElement;
  getBookmark(): MuseumBookmark;
  restoreBookmark(value: unknown, options?: { section?: unknown }): boolean;
  /** Stops any active replay immediately when the host's media preference changes. */
  setReducedMotion(value: boolean): void;
  dispose(): void;
};
