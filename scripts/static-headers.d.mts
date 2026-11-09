export function createStaticHeaders(baseHeaders: string, files: string[], siteUrl?: string, mode?: string): string;
export function parseStaticHeaderRules(text: string): { pattern: string; headers: [string, string | null][] }[];
export function staticHeaderValue(headers: string, pathname: string, name: string): string | null;
