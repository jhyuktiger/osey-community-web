import assert from 'node:assert/strict';
export function assertLocalThemeFixture(base) {
 assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname), 'Active theme preference fixtures require loopback before browser launch');
}
export async function protectThemeFixture(context) {
 await context.setExtraHTTPHeaders({DNT:'1','Sec-GPC':'1'});
 await context.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{configurable:true,get:()=> '1'});Object.defineProperty(navigator,'globalPrivacyControl',{configurable:true,get:()=>true});});
 await context.route('**/*',route=>{const r=route.request();return !['GET','HEAD'].includes(r.method())||/\/api\/(usage|presence)|cloudflareinsights|\/cdn-cgi\/rum|youtube.*\/embed|google-analytics|googletagmanager/.test(r.url())?route.abort():route.continue();});
}
