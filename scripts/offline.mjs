import fs from 'node:fs/promises';
import path from 'node:path';
const root=new URL('../dist/',import.meta.url);
const read=name=>fs.readFile(new URL(name,root),'utf8');
const data=(mime,s)=>'data:'+mime+';base64,'+Buffer.from(s).toString('base64');
const assets={},imports={};
for(const f of await fs.readdir(new URL('assets/',root)))assets['/assets/'+f]=data('image/svg+xml',await read('assets/'+f));
let html=await read('index.html');
let styles='';
for(const f of (await fs.readdir(root)).filter(f=>f.endsWith('.css')))styles+=await read(f);
html=html.replace(/<link rel="stylesheet"[^>]*>/g,'').replace('</head>','<style>'+styles+'</style></head>').replace('/assets/mark.svg',assets['/assets/mark.svg']);
for(const f of (await fs.readdir(root)).filter(f=>f.endsWith('.js')&&f!=='config.js')){
 let s=await read(f);
 s=s.replace(/(['"])\.\/([\w-]+\.js)\1/g,(_,q,name)=>q+'td:'+name+q);
 s=s.replace(/new URL\('\.\/[\w-]+\.css',import\.meta\.url\)/g,"'data:text/css,'");
 s=s.replaceAll('/assets/mark.svg',assets['/assets/mark.svg']);
 s=s.replaceAll(`/assets/'+img+'.svg`,`'+window.tdEmbeddedArt['/assets/'+img+'.svg']+'`);
 imports['td:'+f]=data('text/javascript',s);
}
html=html.replace('<script src="/config.js"></script>','<script>'+await read('config.js')+';window.tdEmbeddedArt='+JSON.stringify(assets)+'</script><script type="importmap">'+JSON.stringify({imports})+'</script>');
html=html.replace('<script type="module" src="/app.js"></script>','<script type="module">import "td:app.js"</script>');
await fs.writeFile(path.resolve(process.argv[2]||'../TradeDesign.html'),html);
