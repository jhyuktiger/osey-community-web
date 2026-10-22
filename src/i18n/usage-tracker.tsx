'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { createUsageCollector } from './usage-client';

export function UsageTracker() {
  const pathname = usePathname();
  const collector = useRef<ReturnType<typeof createUsageCollector> | null>(null);
  useEffect(() => {
    collector.current = createUsageCollector();
    return () => { collector.current?.stop(); collector.current = null; };
  }, []);
  useEffect(() => { collector.current?.route(pathname); }, [pathname]);
  return null;
}
