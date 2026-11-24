export type ReturnSummaryCountState =
  | { status: 'pending' }
  | { status: 'ready'; count: number }
  | { status: 'unavailable' };
export type ReturnSummaryState = {
  visible: boolean;
  replies: ReturnSummaryCountState;
  sled: ReturnSummaryCountState;
  title: string;
  message: string;
  actions: { action: 'boat-replies' | 'sled-inbox' | 'sled-records'; label: string }[];
};
export function createReturnSummary(options?: { arrivalKind?: string }): {
  update(counts?: { replies?: ReturnSummaryCountState; sled?: ReturnSummaryCountState }): void;
  dismiss(): void;
  getState(options?: { blocked?: boolean }): ReturnSummaryState;
};
