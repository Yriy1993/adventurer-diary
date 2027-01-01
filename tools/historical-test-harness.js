'use strict';
// Load the actual scripts in the same order as index.html. Only external
// browser/storage/timer interfaces are fixtures. No transport is opened.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const BUILD=read('index.html').match(/var BUILD = '(\d+)'/)[1];
function boot({store=new Map(),fields={},warn=console.warn,write,clock,expose}={}){
 const window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:BUILD};
 const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:s=>s==='#file'?{addEventListener(){}}:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}},documentElement:{style:{setProperty(){}}}};
 const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(write)write(k,v);else store.set(k,v);},removeItem:k=>store.delete(k)};
 const ctx=vm.createContext({window,document,localStorage,console:{warn,log:console.log},setTimeout:clock?.setTimeout||(()=>1),clearTimeout:clock?.clearTimeout||(()=>{}),setInterval:()=>1,clearInterval(){},TextEncoder,TextDecoder,atob,btoa,URL,URLSearchParams,location:window.location,navigator:{onLine:false},crypto:require('node:crypto').webcrypto});
 window.window=window;window.document=document;window.crypto=require('node:crypto').webcrypto;
 for(const f of [...Array.from({length:5},(_,i)=>'data'+(i+1)+'.js'),'app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','net.js','party.js']){
   let src=read(f);
   // Test-only seam for lexical functions, not a production API or a mock.
   if(expose?.[f]){let i=src.lastIndexOf('})();');if(i<0)throw Error('Missing closure: '+f);src=src.slice(0,i)+'\n'+expose[f]+'\n'+src.slice(i);}
   vm.runInContext(src,ctx,{filename:f});
 }
 const D=window.SW;
 D.toast=()=>{};D.render=()=>{};D.SND={play(){}};D.modal=()=>{};D.mc=()=>{};
 return {D,ctx,document,store,fields,localStorage,BUILD};
}
module.exports={boot,read,BUILD};
