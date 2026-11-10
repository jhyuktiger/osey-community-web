import { exactSearchURL, searchOriginDetail } from './search-origin.ts';
import { getLearningTopicFromUrl, hasLearningPathContext } from '../lib/learning-path-context.ts';
import { academyCategoryForLanguage } from './academy-category.ts';
import { translateBitcoinTopicOrigin } from './bitcoin-topic-origin.ts';
import { translateBitcoinTopicBasicOrigin } from './bitcoin-topic-basic-origin.ts';

export const LOCALES = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;
export type SiteLocale = typeof LOCALES[number];
export const localeNames: Record<SiteLocale, string> = {ko:'한국어',en:'English','zh-CN':'简体中文',ja:'日本語',es:'Español',id:'Bahasa Indonesia',vi:'Tiếng Việt'};
export const localeShort: Record<SiteLocale, string> = {ko:'KO',en:'EN','zh-CN':'简',ja:'JA',es:'ES',id:'ID',vi:'VI'};
export const languageLabels: Record<SiteLocale, string> = {ko:'언어 선택',en:'Choose language','zh-CN':'选择语言',ja:'言語を選択',es:'Elegir idioma',id:'Pilih bahasa',vi:'Chọn ngôn ngữ'};
export const originalLanguageNotes: Record<SiteLocale, string> = {
 ko:'',en:'The learning text is translated from Korean. Videos and source documents remain in their original language.',
 'zh-CN':'学习内容译自韩语。视频和原始资料保留其原文语言。',
 ja:'学習テキストは韓国語からの翻訳です。動画と原資料は元の言語で提供しています。',
 es:'El contenido de aprendizaje está traducido del coreano. Los vídeos y documentos conservan su idioma original.',
 id:'Materi pembelajaran diterjemahkan dari bahasa Korea. Video dan dokumen sumber tetap dalam bahasa aslinya.',
 vi:'Nội dung học được dịch từ tiếng Hàn. Video và tài liệu nguồn giữ nguyên ngôn ngữ gốc.',
};
export function stripLocale(pathname: string): string {
 const parts=pathname.split('/');
 if (LOCALES.some(locale=>locale!=='ko'&&locale===parts[1])) return '/'+parts.slice(2).join('/');
 return pathname;
}
export function localePath(pathname: string, locale: SiteLocale): string {
 const plain=stripLocale(pathname);
 return locale==='ko'?plain: `/${locale}${plain==='/'?'':plain}`;
}
export function languageHref(current: string, locale: SiteLocale, depth=0): string {
 if (!current.startsWith('/') || current.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(current)) return localePath('/',locale);
 const bitcoinTopic = translateBitcoinTopicOrigin(current, locale);
 if (bitcoinTopic) return bitcoinTopic;
 const bitcoinTopicBasic = translateBitcoinTopicBasicOrigin(current, locale);
 if (bitcoinTopicBasic) return bitcoinTopicBasic;
 const url=new URL(current,'https://osey.app');
 const searchURL=exactSearchURL(current);
 const searchDetail=searchURL&&searchURL.pathname+searchURL.search+searchURL.hash===current?searchOriginDetail(searchURL.pathname,searchURL.search,searchURL.hash):null;
 if(url.origin!=='https://osey.app') return localePath('/',locale);
 // Next's static error shell has no translated detail destination.
 if(['/404','/_not-found'].includes(stripLocale(url.pathname).replace(/\/$/,''))) return localePath('/',locale);
 // The guide library already uses topic for its independent filter state.
 if(stripLocale(url.pathname).replace(/\/$/,'')==='/start'&&!getLearningTopicFromUrl(current)) url.searchParams.delete('topic');
 if(!hasLearningPathContext(current)) url.searchParams.delete('learning');
 const categories=url.searchParams.getAll('category');
 const sourceLocale=LOCALES.find(value=>value!=='ko'&&url.pathname.split('/')[1]===value)??'ko';
 const category=searchURL&&stripLocale(searchURL.pathname).replace(/\/$/,'')==='/academy'&&categories.length===1
  ? academyCategoryForLanguage(categories[0],sourceLocale,locale):null;
 url.pathname=localePath(url.pathname,locale);
 // Translate a known Academy filter; unknown/ambiguous values stay cleared.
 if(category)url.searchParams.set('category',category);else url.searchParams.delete('category');
 const from=url.searchParams.get('from');
 if(from&&depth<1){
  const path=stripLocale(from.split('?')[0]);
  if(searchDetail) url.searchParams.set('from',languageHref(searchDetail.target,locale,depth+1));
  else if(path==='/academy'||path==='/guides') url.searchParams.set('from',languageHref(from,locale,depth+1));
  else url.searchParams.delete('from');
 }else if(from)url.searchParams.delete('from');
 return url.pathname+(url.searchParams.size?'?'+url.searchParams.toString():'')+url.hash;
}
export function languageAlternates(pathname: string): Record<string,string> {
 return Object.fromEntries([...LOCALES.map(locale=>[locale,'https://osey.app'+localePath(pathname,locale)]),['x-default','https://osey.app'+localePath(pathname,'ko')]]);
}
