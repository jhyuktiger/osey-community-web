export type DockPosition = { x?: number; z?: number; nearDock?: boolean };
export type DockComposeIntent = { useMiningGlow: boolean };
export function createDockGuidance(options: { onOpen: (intent: DockComposeIntent) => void }): {
  restore(position: DockPosition): void;
  suppress(): void;
  request(intent?: Partial<DockComposeIntent>): void;
  setTarget(position: DockPosition): boolean;
  moveStarted(): void;
  observe(position: DockPosition, options?: { stopped?: boolean; canOpen?: boolean; action?: string }): boolean;
  arrive(position: DockPosition, options?: { useMiningGlow?: boolean; canOpen?: boolean; action?: string }): boolean;
  isWalkingToDock(): boolean;
};
