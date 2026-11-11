type Point = { x: number; z: number; zone?: string };
type Destination = 'sled' | 'mining' | 'bench' | 'evening' | 'dock' | 'shore' | 'skipping';

export function projectHarborMap(point?: Point | null): { x: number; y: number } | null;
export function createHarborMap(options: {
  position?: Point | null;
  zone?: string;
  benchId?: string;
  onDestination: (destination: Destination) => void;
  document?: Document;
}): { element: HTMLDivElement; setPosition(position?: Point | null, zone?: string, benchId?: string): void };
