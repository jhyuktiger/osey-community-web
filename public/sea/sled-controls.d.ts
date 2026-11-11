export function bindSledSteering(options: {
  target: EventTarget;
  buttons: Array<EventTarget & { dataset: { steer?: string } }>;
  onSteer: (direction: number) => void;
}): { setEnabled(value: boolean): void; destroy(): void };
