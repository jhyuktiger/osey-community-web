export function getActiveNavigationHref(pathname: string, hrefs: readonly string[], homeHref: string): string | undefined {
  let current: string | undefined;
  for (const href of hrefs) {
    const matches = pathname === href || href !== homeHref && pathname.startsWith(`${href}/`);
    if (matches && (!current || href.length > current.length)) current = href;
  }
  return current;
}
