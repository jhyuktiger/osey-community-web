import type {SiteLocale} from './locales';
import {academyCountSummary,readingCountText} from './count-labels';
export function AcademyCountSummary({locale,lessons,videos}:{locale:SiteLocale;lessons:number;videos:number}){
 return academyCountSummary(locale,lessons,videos);
}
export function AcademyReadingLabel({locale,read,total}:{locale:SiteLocale;read:number;total:number}){
 const text=readingCountText(locale,read,total);const count=`${read}/${total}`+(locale==='ko'?'편':'');
 return <><strong>{count}</strong>{text.slice(count.length)}</>;
}
