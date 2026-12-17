
/* v348: private space files (receipts, bills, photos) are kept only on this phone, never in the PAL Drive */
(function(){
const PF_DB='palPrivFiles',PF_ST='f';let pfDbP=null;
function pfDb(){if(!pfDbP)pfDbP=new Promise((res,rej)=>{const r=indexedDB.open(PF_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(PF_ST))r.result.createObjectStore(PF_ST,{keyPath:'k'});};r.onsuccess=()=>res(r.result);r.onerror=()=>{pfDbP=null;rej(r.error);};});return pfDbP;}
function pfTx(mode,fn){return pfDb().then(d=>new Promise((res,rej)=>{const t=d.transaction(PF_ST,mode);const q=fn(t.objectStore(PF_ST));t.oncomplete=()=>res(q?q.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);}));}
window.pfPut=r=>pfTx('readwrite',s=>s.put(r));
window.pfGet=k=>pfTx('readonly',s=>s.get(k));
window.pfAll=()=>pfTx('readonly',s=>s.getAll());
function pfHash(s){let h=2166136261;const n=s.length,st=n>200000?Math.floor(n/200000):1;for(let i=0;i<n;i+=st){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
function pfCid(){try{return (typeof spCid==='function'&&spCid())||(typeof meId==='function'&&meId())||'';}catch(e){return '';}}
window.pfCid=pfCid;
let pfPersistAsked=false;
const _pfXc=xeroCall;
xeroCall=async function(action,extra){
 const x=extra||{};
 const priv=((action==='myHome'||action==='myPet'||action==='myProj')&&x.op==='read')||(action==='supplyAct'&&x.act==='bill'&&(x.op==='read'||x.op==='upload'));
 const b64=priv?String(x.file||''):'';
 const j=await _pfXc.apply(this,arguments);
 if(!b64||b64.length<1000||!j||typeof j!=='object')return j;
 if(/^https?:/.test(String(j.fileUrl||'')))return j;
 try{const k='loc:'+b64.length.toString(36)+'-'+pfHash(b64);await pfPut({k,cid:String(x.clientId||pfCid()),mime:String(x.mime||'image/jpeg'),b64,ts:Date.now(),from:action+(x.act?'/'+x.act:'')});j.fileUrl=k;
  if(!pfPersistAsked&&navigator.storage&&navigator.storage.persist){pfPersistAsked=true;navigator.storage.persist().catch(()=>{});}}catch(e){}
 return j;
};
function pfEsc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
function pfShow(inner){let o=document.getElementById('pfView');if(o)o.remove();o=document.createElement('div');o.id='pfView';o.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(26,26,26,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:1rem;font-family:Georgia,serif;';o.innerHTML='<div style="width:100%;max-width:640px;display:flex;justify-content:flex-end;margin-bottom:0.6rem;"><button type="button" style="background:#D4A574;color:#1A1A1A;border:none;border-radius:999px;padding:0.5rem 1rem;font-family:Georgia,serif;font-size:0.65rem;letter-spacing:0.16em;cursor:pointer;" onclick="pfClose()">CLOSE</button></div>'+inner;document.body.appendChild(o);}
window.pfClose=function(){const o=document.getElementById('pfView');if(o){o.querySelectorAll('[data-pfurl]').forEach(e=>{try{URL.revokeObjectURL(e.getAttribute('data-pfurl'));}catch(_){}});o.remove();}};
function pfBlob(r){const bin=atob(r.b64);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:r.mime||'image/jpeg'});}
window.pfOpen=async function(k){let r=null;try{r=await pfGet(k);}catch(e){}
 const staff=/^STAFF/.test((typeof meId==='function'&&meId())||'')&&!(typeof spUnlocked!=='undefined'&&spUnlocked);
 if(!r){pfShow('<div style="background:#FAF8F5;border-radius:12px;padding:1.4rem;max-width:420px;color:#1A1A1A;text-align:center;font-size:0.85rem;line-height:1.5;">'+(staff?'This file is kept only on the client\'s phone.':'This file is saved on the phone where it was added.<br><br>To see it here, open MY PRIVATE SPACE and tap <b>Restore</b> with your backup file.')+'</div>');return;}
 let u='';try{u=URL.createObjectURL(pfBlob(r));}catch(e){pfShow('<div style="background:#FAF8F5;border-radius:12px;padding:1.4rem;max-width:420px;color:#1A1A1A;text-align:center;font-size:0.85rem;">This file could not be opened.</div>');return;}
 if(/pdf/i.test(r.mime))pfShow('<iframe data-pfurl="'+u+'" src="'+u+'" style="width:100%;max-width:640px;flex:1;border:none;background:#fff;border-radius:8px;"></iframe><a href="'+u+'" download="PAL-file.pdf" style="color:#D4A574;font-size:0.7rem;letter-spacing:0.14em;margin-top:0.7rem;">DOWNLOAD</a>');
 else pfShow('<img data-pfurl="'+u+'" src="'+u+'" style="max-width:100%;max-height:80vh;border-radius:8px;object-fit:contain;">');};
document.addEventListener('click',function(e){const a=e.target&&e.target.closest&&e.target.closest('a[href^="loc:"]');if(!a)return;e.preventDefault();e.stopPropagation();pfOpen(a.getAttribute('href'));},true);
/* backup */
const pfBkKey=c=>'palPfBk|'+c;
function pfMine(all,c){return (all||[]).filter(r=>!r.cid||r.cid===c);}
window.pfBackup=async function(){const c=pfCid();const m=document.getElementById('pfMsg');try{const all=pfMine(await pfAll(),c);if(!all.length){if(m)m.textContent='No files to save yet.';return;}
 const d=new Date();const name='PAL-my-files-'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'.json';
 const blob=new Blob([JSON.stringify({pal:'my-files',v:1,cid:c,at:Date.now(),files:all})],{type:'application/json'});
 let done=false;try{const f=new File([blob],name,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'PAL my files backup'});done=true;}}catch(e){if(e&&e.name==='AbortError'){if(m)m.textContent='Backup not saved.';return;}}
 if(!done){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);}
 try{localStorage.setItem(pfBkKey(c),String(Date.now()));}catch(e){}
 if(m)m.textContent='Backup saved: '+all.length+' file'+(all.length===1?'':'s')+'. Keep it somewhere safe (Files, iCloud, Google Drive or email to yourself).';pfRowPaint(true);}catch(e){if(m)m.textContent='Could not save the backup.';}};
window.pfRestorePick=function(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=()=>{if(i.files&&i.files[0])pfRestore(i.files[0]);};i.click();};
window.pfRestore=async function(file){const m=document.getElementById('pfMsg');const c=pfCid();try{const j=JSON.parse(await file.text());if(!j||j.pal!=='my-files'||!Array.isArray(j.files))throw new Error('bad');let n=0;for(const r of j.files){if(!r||!/^loc:/.test(r.k)||!r.b64)continue;await pfPut({k:r.k,cid:r.cid||c,mime:r.mime||'image/jpeg',b64:r.b64,ts:r.ts||Date.now(),added:r.added||Date.now(),from:r.from||'',drive:r.drive||'',name:r.name||''});n++;}
 try{localStorage.setItem(pfBkKey(c),String(Date.now()));}catch(e){}
 if(m)m.textContent=n+' file'+(n===1?'':'s')+' restored on this phone.';pfRowPaint(true);}catch(e){if(m)m.textContent='This is not a PAL backup file.';}};
let pfCount=null,pfOld=false,pfCountAt=0;
async function pfRowPaint(force){const row=document.getElementById('pfRow');if(!row)return;const c=pfCid();
 if(force||pfCount===null||Date.now()-pfCountAt>60000){try{const all=pfMine(await pfAll(),c);const bk=parseInt(localStorage.getItem(pfBkKey(c))||'0',10)||0;pfCount=all.length;pfOld=all.some(r=>{const t=r.added||r.ts;return t>bk&&Date.now()-t>30*864e5;});pfCountAt=Date.now();}catch(e){pfCount=0;pfOld=false;}}
 const r2=document.getElementById('pfRow');if(!r2)return;const msg=document.getElementById('pfMsg');const keep=msg?msg.textContent:'';
 r2.innerHTML='<div style="font-size:0.62rem;letter-spacing:0.18em;color:#8a6a3d;">MY FILES ON THIS PHONE: '+(pfCount||0)+'</div>'+(pfOld?'<div style="font-size:0.7rem;color:#c0392b;margin-top:0.3rem;">Some files are not in a backup yet. Tap Save backup.</div>':'')+'<div style="margin-top:0.3rem;"><a href="#" style="color:#8a6a3d;" onclick="pfBackup();return false;">Save backup</a> &middot; <a href="#" style="color:#8a6a3d;" onclick="pfRestorePick();return false;">Restore</a></div><div id="pfMsg" style="font-size:0.68rem;color:#8a8a8a;line-height:1.4;margin-top:0.2rem;">'+pfEsc(keep)+'</div>';}
window.pfRowRefresh=()=>pfRowPaint(true);
setInterval(()=>{try{const pv=document.getElementById('spPriv');if(!pv||pv.style.display==='none'||!(typeof spUnlocked!=='undefined'&&spUnlocked))return;if(document.getElementById('pfRow'))return;const bio=document.getElementById('spBioRow');if(!bio)return;const r=document.createElement('div');r.id='pfRow';r.style.cssText='text-align:center;font-size:0.7rem;color:#8a8a8a;margin-top:1.6rem;line-height:1.8;';bio.before(r);pfRowPaint(false);}catch(e){}},1200);
})();
