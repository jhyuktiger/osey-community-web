'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { startGa4Tracking, trackGa4Route } from './ga4-client';

export function Ga4Tracker() {
  const pathname = usePathname();
  useEffect(() => startGa4Tracking(), []);
  useEffect(() => { trackGa4Route(pathname); }, [pathname]);
  return null;
}
