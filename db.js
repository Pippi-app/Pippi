/* Pippi – strato dati su Supabase.
   Espone la stessa interfaccia usata dall'app (collection/doc, onSnapshot, set, update, delete),
   tiene una copia locale per l'uso offline e una coda delle modifiche da inviare. */
(function(){
'use strict';
const CACHE_KEY='pippi-cache-v1',OUTBOX_KEY='pippi-outbox-v1',TABLE='docs',BUCKET='foto';
const colOf=p=>p.split('/').slice(0,-1).join('/');
const idOf=p=>p.split('/').pop();
const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
const rnd=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

function isNetErr(e){if(!e)return false;const m=String(e.message||e).toLowerCase();return e.name==='TypeError'||m.includes('failed to fetch')||m.includes('network')||m.includes('load failed')||e.status===0}
function codeOf(e){if(!e)return 'unavailable';if(isNetErr(e))return 'unavailable';const c=String(e.code||''),m=String(e.message||'').toLowerCase();
 if(c==='42501'||m.includes('row-level security')||m.includes('permission'))return 'invalid_argument';
 if(c==='P0002'||m.includes('not_found'))return 'invalid_argument';
 if(m.includes('quota')||m.includes('exceeded'))return 'quota_exceeded';return 'unavailable'}

function create(sb,uid){
 const docs=new Map();let fresh=false,online=navigator.onLine!==false,syncing=false;
 const listeners=new Set(),statusCbs=new Set();
 let outbox=[];
 try{const c=JSON.parse(localStorage.getItem(CACHE_KEY+':'+uid)||'null');if(c&&c.docs)for(const[k,v]of Object.entries(c.docs))docs.set(k,v)}catch(e){}
 try{outbox=JSON.parse(localStorage.getItem(OUTBOX_KEY+':'+uid)||'[]')||[]}catch(e){outbox=[]}
 for(const op of outbox){if(op.t==='set')docs.set(op.path,clone(op.data));else if(op.t==='update'&&docs.has(op.path))docs.set(op.path,Object.assign({},docs.get(op.path),clone(op.data)));else if(op.t==='delete')docs.delete(op.path)}

 let saveT=0;
 function persist(){clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem(CACHE_KEY+':'+uid,JSON.stringify({at:Date.now(),docs:Object.fromEntries(docs)}))}catch(e){}},600)}
 function saveOutbox(){try{localStorage.setItem(OUTBOX_KEY+':'+uid,JSON.stringify(outbox))}catch(e){}}
 function status(){const s={online,pending:outbox.length,syncing,fresh};statusCbs.forEach(f=>{try{f(s)}catch(e){}})}

 const snapOf=(p,d)=>({id:idOf(p),exists:d!==undefined,data:()=>d===undefined?undefined:clone(d),metadata:{fromCache:!fresh,hasPendingWrites:outbox.some(o=>o.path===p)}});
 function fire(l){
  if(l.t==='doc')l.next(snapOf(l.p,docs.get(l.p)));
  else{const list=[];for(const[p,d]of docs)if(colOf(p)===l.p)list.push(snapOf(p,d));list.sort((a,b)=>a.id<b.id?-1:1);
   l.next({docs:list,size:list.length,empty:!list.length,metadata:{fromCache:!fresh,hasPendingWrites:outbox.length>0},docChanges:()=>[]})}}
 let nT=0;function notify(){if(nT)return;nT=setTimeout(()=>{nT=0;listeners.forEach(l=>{try{fire(l)}catch(e){console.error(e)}});persist()},0)}

 async function fetchAll(){
  const all=[];let from=0;
  for(;;){const{data,error}=await sb.from(TABLE).select('path,data').range(from,from+999);if(error)throw error;all.push(...data);if(data.length<1000)break;from+=1000}
  const pend=new Set(outbox.map(o=>o.path));
  for(const p of [...docs.keys()])if(!pend.has(p))docs.delete(p);
  for(const r of all)if(!pend.has(r.path))docs.set(r.path,r.data);
  fresh=true;notify();status()}

 let channel=null;
 function subscribe(){
  if(channel)sb.removeChannel(channel);
  channel=sb.channel('pippi-docs').on('postgres_changes',{event:'*',schema:'public',table:TABLE},pl=>{
   const row=pl.new&&pl.new.path?pl.new:null,old=pl.old&&pl.old.path?pl.old:null;
   const path=(row||old||{}).path;if(!path)return;
   if(outbox.some(o=>o.path===path))return;
   if(pl.eventType==='DELETE')docs.delete(path);else if(row)docs.set(path,row.data);
   notify()}).subscribe(st=>{if(st==='SUBSCRIBED'&&fresh)fetchAll().catch(()=>{})})}

 async function sendOp(op){
  if(op.t==='set'){const{error}=await sb.from(TABLE).upsert({path:op.path,coll:colOf(op.path),data:op.data,updated_at:new Date().toISOString(),updated_by:uid});if(error)throw error}
  else if(op.t==='update'){const{error}=await sb.rpc('docs_patch',{p_path:op.path,p_patch:op.data});
   if(error){if(String(error.message||'').includes('not_found')&&docs.has(op.path)){const r=await sb.from(TABLE).upsert({path:op.path,coll:colOf(op.path),data:docs.get(op.path),updated_at:new Date().toISOString(),updated_by:uid});if(r.error)throw r.error}else throw error}}
  else if(op.t==='delete'){const{error}=await sb.from(TABLE).delete().eq('path',op.path);if(error)throw error}
  else if(op.t==='bulk'){for(let i=0;i<op.rows.length;i+=200){const chunk=op.rows.slice(i,i+200).map(r=>({path:r.path,coll:colOf(r.path),data:r.data,updated_at:new Date().toISOString(),updated_by:uid}));const{error}=await sb.from(TABLE).upsert(chunk);if(error)throw error}}}

 const waiters=new Map();
 let flushing=false;
 async function flush(){
  if(flushing)return;flushing=true;syncing=true;status();
  try{
   while(outbox.length){
    const op=outbox[0];
    try{await sendOp(op);outbox.shift();saveOutbox();online=true;const w=waiters.get(op.id);if(w){waiters.delete(op.id);w.res()}}
    catch(e){
     if(isNetErr(e)){online=false;for(const o of outbox){const w=waiters.get(o.id);if(w){waiters.delete(o.id);w.res({queued:true})}}break}
     outbox.shift();saveOutbox();const w=waiters.get(op.id);if(w){waiters.delete(op.id);w.rej({code:codeOf(e),message:String(e.message||e)})}
     fetchAll().catch(()=>{})}
   }
  }finally{flushing=false;syncing=false;status();if(outbox.length&&online)setTimeout(flush,300)}}
 setInterval(()=>{if(outbox.length)flush()},20000);
 addEventListener('online',()=>{online=true;status();flush();fetchAll().catch(()=>{})});
 addEventListener('offline',()=>{online=false;status()});
 let lastFetch=Date.now();
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastFetch>30000){lastFetch=Date.now();fetchAll().catch(()=>{});if(outbox.length)flush()}});

 function enqueue(op){op.id=rnd();outbox.push(op);saveOutbox();return new Promise((res,rej)=>{waiters.set(op.id,{res,rej});flush()})}

 function docRef(path){return{id:idOf(path),path,
  get:async()=>snapOf(path,docs.get(path)),
  set:async data=>{docs.set(path,clone(data));notify();return enqueue({t:'set',path,data:clone(data)})},
  update:async patch=>{if(!docs.has(path))throw{code:'invalid_argument',message:'missing doc'};docs.set(path,Object.assign({},docs.get(path),clone(patch)));notify();return enqueue({t:'update',path,data:clone(patch)})},
  delete:async()=>{docs.delete(path);notify();return enqueue({t:'delete',path})},
  onSnapshot:(next,err)=>{const l={t:'doc',p:path,next,err};listeners.add(l);setTimeout(()=>fire(l),0);return()=>listeners.delete(l)},
  collection:sub=>colRef(path+'/'+sub)}}
 function colRef(path){return{path,
  doc:id=>docRef(path+'/'+(id||rnd())),
  add:async data=>{const r=docRef(path+'/'+rnd());await r.set(data);return r},
  onSnapshot:(next,err)=>{const l={t:'col',p:path,next,err};listeners.add(l);setTimeout(()=>fire(l),0);return()=>listeners.delete(l)}}}

 const db={
  doc:p=>docRef(p),collection:p=>colRef(p),
  start:async()=>{status();subscribe();if(outbox.length)flush();try{await fetchAll()}catch(e){status();throw e}},
  refresh:()=>fetchAll(),
  onStatus:f=>{statusCbs.add(f);f({online,pending:outbox.length,syncing,fresh});return()=>statusCbs.delete(f)},
  all:()=>new Map(docs),
  bulkSet:rows=>{for(const r of rows)docs.set(r.path,clone(r.data));notify();return enqueue({t:'bulk',rows:clone(rows)})}
 };
 return db}

/* Foto su Supabase Storage (bucket privato, link firmati in memoria). */
function assets(sb){
 const signed=new Map(),waiting=new Set();let t=0,onReady=null;
 async function batch(){t=0;const paths=[...waiting];waiting.clear();if(!paths.length)return;
  try{const{data,error}=await sb.storage.from(BUCKET).createSignedUrls(paths,60*60*6);if(error)throw error;
   for(const r of data||[])if(r.signedUrl)signed.set(r.path,{url:r.signedUrl,exp:Date.now()+60*60*5*1000});}catch(e){}
  if(onReady)onReady()}
 return{
  upload:async blob=>{const path=new Date().toISOString().slice(0,7)+'/'+rnd()+'.jpg';
   const{error}=await sb.storage.from(BUCKET).upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:false});
   if(error)throw{code:String(error.message||'').includes('size')?'too_large':'upstream_error',message:error.message};
   return{id:'sb:'+path,url:URL.createObjectURL(blob)}},
  url:id=>{const p=String(id).slice(3);const s=signed.get(p);if(s&&s.exp>Date.now())return s.url;waiting.add(p);if(!t)t=setTimeout(batch,30);return ''},
  onReady:f=>{onReady=f}}}

window.PippiDB={create,assets};
})();
