import type {SiteLocale} from './locales';
export function academyCountSummary(locale:SiteLocale,lessons:number,videos:number):string{
 switch(locale){
 case 'ko':return `학습 요약 ${lessons}편 · 영상 ${videos}편 공개`;
 case 'en':return `${lessons} lesson summaries · ${videos} video${videos===1?'':'s'} available`;
 case 'zh-CN':return `学习摘要 ${lessons} 篇 · 已发布视频 ${videos} 部`;
 case 'ja':return `学習要約 ${lessons} 編 · 動画 ${videos} 本公開`;
 case 'es':return `${lessons} resúmenes · ${videos} vídeo${videos===1?' publicado':'s publicados'}`;
 case 'id':return `${lessons} ringkasan pelajaran · ${videos} video tersedia`;
 case 'vi':return `${lessons} bài tóm tắt · ${videos} video đã công bố`;
 }
}
export function readingCountText(locale:SiteLocale,read:number,total:number):string{
 const count=`${read}/${total}`;
 switch(locale){case 'ko':return count+'편 읽음';case 'en':return count+' lessons read';case 'zh-CN':return count+' 篇已读';case 'ja':return count+' 編読了';case 'es':return count+' lecciones leídas';case 'id':return count+' pelajaran dibaca';case 'vi':return count+' bài đã đọc';}
}
