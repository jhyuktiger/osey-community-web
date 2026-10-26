import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {parse}=require('next/dist/compiled/babel/parser');
export const foreignLocales=['en','zh-CN','ja','es','id','vi'];
const routes=/^\/(?:about|start|academy|nodes|staking|guides|support|dashboard|search|analytics|share\/osey)(?=[/?#]|$)/;
function prefix(value,locale){return value==='/'?'/'+locale:routes.test(value)?'/'+locale+value:value;}
function translated(value,dictionary,file){
 const key=value.trim();if(!/[가-힣]/.test(key))return value;
 const text=dictionary[key];if(typeof text!=='string'||!text.trim())throw new Error(`Missing translation in ${file}: ${key}`);
 return value.slice(0,value.indexOf(key))+text+value.slice(value.indexOf(key)+key.length);
}
export function translateData(value,locale,dictionary){
 if(typeof value==='string')return prefix(translated(value,dictionary,'data'),locale);
 if(Array.isArray(value))return value.map(item=>translateData(item,locale,dictionary));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,translateData(item,locale,dictionary)]));
 return value;
}
function mapFile(file,locale){
 if(file.startsWith('src/i18n/'))return file;
 if(locale==='ko'&&['src/app/robots.ts','src/app/sitemap.ts'].includes(file))return file;
 if(file.startsWith('src/app/'))return locale==='ko'?file.replace('src/app/','src/app/(ko)/'):file.replace('src/app/',`src/app/(${locale})/${locale}/`);
 return locale==='ko'?file:file.replace('src/',`src/localized/${locale}/`);
}
export function translateSource(source,{locale,file,dictionary={},resolveImports=false}){
 const ast=parse(source,{sourceType:'module',plugins:['typescript','jsx']});const edits=[];
 const add=(node,value)=>edits.push({start:node.start,end:node.end,value});
 const protectedRoute=file==='src/lib/safety.ts'||file==='src/app/robots.ts';
 const convert=value=>locale==='ko'?value:translated(value,dictionary,file);
 function visit(node,parent){
  if(!node||typeof node!=='object')return;
  if(node.type==='StringLiteral'){
   let value=node.value;
   if(parent&&['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(parent.type)&&parent.source===node){
    if(resolveImports&&(value.startsWith('.')||value.startsWith('@/'))){
     const target=value.startsWith('@/')?'src/'+value.slice(2):path.posix.normalize(path.posix.join(path.posix.dirname(file),value));
     if(target.startsWith('src/'))value='@/'+mapFile(target,locale).slice(4);
    }
   }else if(locale!=='ko'){
    value=convert(value);if(!protectedRoute)value=prefix(value,locale);
    if(file==='src/app/layout.tsx'&&parent?.type==='JSXAttribute'&&parent.name.name==='lang')value=locale;
    if(parent?.type==='JSXAttribute'&&parent.name.name==='locale'&&value==='ko')value=locale;
    if(value==='ko_KR')value=({'en':'en_US','zh-CN':'zh_CN','ja':'ja_JP','es':'es_ES','id':'id_ID','vi':'vi_VN'})[locale];
    if((file==='src/lib/guide-filters.ts')&&value==='ko')value=locale;
    if(file==='src/lib/guide-reading-position.ts'&&value==='odyssey-osey-guide-position-v1')value+='-'+locale;
   }
   if(value!==node.value)add(node,parent?.type==='JSXAttribute'?'{'+JSON.stringify(value)+'}':JSON.stringify(value));
  }else if(node.type==='JSXText'&&locale!=='ko'){
   const value=convert(node.value);if(value!==node.value)add(node,'{'+JSON.stringify(value)+'}');
  }else if(node.type==='TemplateElement'&&locale!=='ko'){
   let value=convert(node.value.cooked??node.value.raw);
   if(!protectedRoute&&parent?.quasis?.[0]===node)value=prefix(value,locale);
   if(value!==(node.value.cooked??node.value.raw))add(node,value.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${'));
  }else if(node.type==='RegExpLiteral'&&locale!=='ko'&&!protectedRoute){
   // Route validators retain their original anchoring and rejection rules.
   const value=node.pattern.replace(/^\^\\\/(?=(?:academy|guides|support|search)(?:\\\/|\(|\$))/,`^\\/${locale}\\/`);
   if(value!==node.pattern)add(node,'/'+value+'/'+node.flags);
  }
  for(const [key,value]of Object.entries(node)){
   if(['loc','start','end','extra','comments'].includes(key))continue;
   if(Array.isArray(value))value.forEach(child=>visit(child,node));else if(value&&typeof value==='object')visit(value,node);
  }
 }
 visit(ast,null);
 for(const edit of edits.sort((a,b)=>b.start-a.start))source=source.slice(0,edit.start)+edit.value+source.slice(edit.end);
 return source;
}
export async function prepareLocalizedSource(directory,selected=foreignLocales){
 const sourceRoot=path.join(directory,'src');const originals=[];
 async function walk(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory()){if(!['i18n','localized'].includes(item.name))await walk(file);}else originals.push({relative:path.relative(directory,file).split(path.sep).join('/'),body:await fs.readFile(file,'utf8')});}}
 await walk(sourceRoot);
 // All generated files remain in the isolated deployment copy, never in authored src.
 await fs.rm(path.join(sourceRoot,'app'),{recursive:true,force:true});
 for(const locale of ['ko',...selected]){
  const dictionary=locale==='ko'?{}:JSON.parse(await fs.readFile(path.join(sourceRoot,'i18n/messages',locale+'.json'),'utf8'));
  for(const {relative,body}of originals){
   if(locale!=='ko'&&['src/app/robots.ts','src/app/sitemap.ts'].includes(relative))continue;
   const destination=path.join(directory,mapFile(relative,locale));await fs.mkdir(path.dirname(destination),{recursive:true});
   const output=/\.tsx?$/.test(relative)?translateSource(body,{locale,file:relative,dictionary,resolveImports:true}):locale!=='ko'&&relative.endsWith('.json')?JSON.stringify(translateData(JSON.parse(body),locale,dictionary)):body;
   await fs.writeFile(destination,output);
  }
 }
 await fs.writeFile(path.join(sourceRoot,'app/global-not-found.tsx'),`import Root from './(ko)/layout';\nimport NotFound from './(ko)/not-found';\nexport const metadata={robots:{index:false,follow:false}};\nexport default function GlobalNotFound(){return <Root><NotFound/></Root>;}\n`);
}

export async function collectSourceCatalog(root){
 const catalog={};const add=(text,file)=>{const key=text.trim();if(/[가-힣]/.test(key)){catalog[key]??=[];if(!catalog[key].includes(file))catalog[key].push(file);}};
 function visit(node,file){if(!node||typeof node!=='object')return;if(['StringLiteral','JSXText'].includes(node.type))add(node.value,file);if(node.type==='TemplateElement')add(node.value.cooked??node.value.raw,file);for(const [key,value]of Object.entries(node)){if(['loc','start','end','extra','comments'].includes(key))continue;if(Array.isArray(value))value.forEach(child=>visit(child,file));else if(value&&typeof value==='object')visit(value,file);}}
 async function walk(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory()){if(!['i18n','localized'].includes(item.name))await walk(file);}else if(/\.(tsx?|json)$/.test(file)){const relative=path.relative(root,file).split(path.sep).join('/'),body=await fs.readFile(file,'utf8');if(file.endsWith('.json')){const scan=value=>{if(typeof value==='string')add(value,relative);else if(value&&typeof value==='object')Object.values(value).forEach(scan);};scan(JSON.parse(body));}else visit(parse(body,{sourceType:'module',plugins:['typescript','jsx']}),relative);}}}
 await walk(path.join(root,'src'));return catalog;
}
