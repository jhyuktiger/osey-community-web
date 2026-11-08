'use client';

import { useEffect } from 'react';
import { installGameReturnBridge } from '@/i18n/game-return';

export function GameReturnBridge() {
  useEffect(() => installGameReturnBridge(window, document), []);
  return null;
}
