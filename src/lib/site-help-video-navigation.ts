/** A same-page section jump keeps the visitor's current query/selection. */
export function siteHelpDestinationHref(pathname: string, destination: string): string {
  return destination.startsWith(`${pathname}#`) ? destination.slice(pathname.length) : destination;
}
