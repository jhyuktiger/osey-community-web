type PrivacySignals = {
  doNotTrack?: string | null;
  windowDoNotTrack?: string | null;
  globalPrivacyControl?: boolean;
};

/** Legacy DNT values and the window fallback carry the same opt-out meaning. */
export function hasTrackingOptOut(signals: PrivacySignals): boolean {
  const enabled = (value: string | null | undefined) => value === '1' || value?.toLowerCase() === 'yes';
  return enabled(signals.doNotTrack) || enabled(signals.windowDoNotTrack) || !!signals.globalPrivacyControl;
}

export function requestTrackingOptOut(request: Request): boolean {
  return hasTrackingOptOut({ doNotTrack: request.headers.get('DNT'), globalPrivacyControl: request.headers.get('Sec-GPC') === '1' });
}
