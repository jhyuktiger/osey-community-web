export const foreignLocales: string[];
export function translateData(value: unknown, locale: string, dictionary: Record<string,string>): unknown;
export function translateSource(source: string, options: {locale:string;file:string;dictionary?:Record<string,string>;resolveImports?:boolean}): string;
export function prepareLocalizedSource(directory:string,selected?:string[]):Promise<void>;
export function collectSourceCatalog(root:string):Promise<Record<string,string[]>>;
