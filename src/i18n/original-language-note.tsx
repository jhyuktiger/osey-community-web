import {originalLanguageNotes,type SiteLocale} from './locales';
export function OriginalLanguageNote({locale}:{locale:SiteLocale}){
 return locale==='ko'?null:<p className="original-language-note" lang={locale}>{originalLanguageNotes[locale]}</p>;
}
