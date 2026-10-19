import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {collectSourceCatalog,foreignLocales,translateSource,translateData} from './localize-source.mjs';
const catalog=await collectSourceCatalog(process.cwd());
const selected=process.env.SITE_LOCALES?process.env.SITE_LOCALES.split(','):foreignLocales;
for(const locale of selected){
 assert.ok(foreignLocales.includes(locale));
 const dictionary=JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`,'utf8'));
 const missing=Object.keys(catalog).filter(key=>typeof dictionary[key]!=='string'||!dictionary[key].trim());
 assert.deepEqual(missing,[],`${locale} incomplete translations`);
 for(const [key,value]of Object.entries(dictionary)){
  const percentages=text=>(text.normalize('NFKC').replace(/(\d+(?:\.\d+)?)\s*[~–—-]\s*(\d+(?:\.\d+)?)\s*%/g,'$1% $2%').match(/\d+(?:\.\d+)?\s*%/g)||[]).map(s=>s.replace(/\s/g,'')).sort();
  assert.deepEqual(percentages(value),percentages(key),`${locale} percentage changed: ${key}`);
 }
 const files=new Set(Object.values(catalog).flat());
 for(const file of files){const body=await fs.readFile(file,'utf8');if(file.endsWith('.json'))translateData(JSON.parse(body),locale,dictionary);else translateSource(body,{locale,file,dictionary});}
 console.log(`PASS ${locale}: ${Object.keys(catalog).length} source strings covered, percentages preserved, AST/data compile`);
}
