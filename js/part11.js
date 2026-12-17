
/* v349: keep the phone link when the server drops it, open migrated Drive files from the phone, move old files to the phone */
(function(){
const MAPK='palPfIds';
function mapGet(){try{return JSON.parse(localStorage.getItem(MAPK)||'{}')||{};}catch(e){return {};}}
function mapSet(m){try{localStorage.setItem(MAPK,JSON.stringify(m));}catch(e){}}
function findLoc(o,d){if(!o||d>4)return '';if(typeof o==='string')return /^loc:/.test(o)?o:'';if(typeof o!=='object')return '';for(const k in o){if(k==='file'||k==='fileUrl'||typeof o[k]==='object'){const v=findLoc(o[k],d+1);if(v)return v;}}return '';}
function patch(o,m,d){if(!o||typeof o!=='object'||d>6)return;if(Array.isArray(o)){o.forEach(x=>patch(x,m,d+1));return;}
 const id=typeof o.id==='string'?o.id:'';if(id&&m[id]){if(o.data&&typeof o.data==='object'&&!Array.isArray(o.data)){if(!o.data.file)o.data.file=m[id];}else if(!o.file)o.file=m[id];}
 for(const k in o){const v=o[k];if(v&&typeof v==='object')patch(v,m,d+1);}}
const PRIV_ACT=a=>a==='myHome'||a==='myPet'||a==='myProj';
const _xc2=xeroCall;
xeroCall=async function(action,extra){const x=extra||{};const mine=PRIV_ACT(action)||(action==='supplyAct'&&x.act==='bill');
 const loc=mine?findLoc(x,0):'';
 const j=await _xc2.apply(this,arguments);
 if(!mine||!j||typeof j!=='object')return j;
 try{const m=mapGet();if(loc){[j.id,x.id,x.data&&x.data.id,x.bill&&x.bill.id].forEach(i=>{if(typeof i==='string'&&i)m[i]=loc;});mapSet(m);}if(Object.keys(m).length)patch(j,m,0);}catch(e){}
 return j;};
/* Drive files already copied to this phone open from the phone */
const drv=new Set();
function drvId(u){const m=String(u||'').match(/(?:\/d\/|[?&]id=)([A-Za-z0-9_-]{20,})/);return m?m[1]:'';}
function drvLoad(){try{pfAll().then(a=>{(a||[]).forEach(r=>{if(r&&r.drive)drv.add(r.drive);});}).catch(()=>{});}catch(e){}}
setTimeout(drvLoad,1500);window.pfDrvLoad=drvLoad;
document.addEventListener('click',function(e){const a=e.target&&e.target.closest&&e.target.closest('a[href*="drive.google.com"],a[href*="docs.google.com"]');if(!a)return;const id=drvId(a.getAttribute('href'));if(!id||!drv.has(id))return;e.preventDefault();e.stopPropagation();pfOpen('loc:'+id);},true);
/* move old files from the PAL Drive to this phone */
const migK=c=>'palPfMig|'+c;
window.pfMigrate=async function(){const c=pfCid();const m=document.getElementById('pfMsg');const say=t=>{const e=document.getElementById('pfMsg');if(e)e.textContent=t;};
 if(!c||!/^C\d+$/.test(c)){say('Please open this in the client app.');return;}
 if(window.__pfMigBusy)return;window.__pfMigBusy=true;let skip=0,n=0,loops=0;
 try{while(loops++<40){say('Moving your old files to this phone... '+n+' so far. Please keep the app open.');
  const j=await xeroCall('supplyAct',{act:'bill',op:'migrate',clientId:c,skip});
  if(!j||!j.success){say((j&&j.error)==='Action not allowed'?'The server needs the latest update first.':((j&&j.error)||'Could not move the files. Please try again.'));return;}
  for(const f of (j.files||[])){if(!f||!f.id||!f.b64)continue;await pfPut({k:'loc:'+f.id,cid:c,mime:f.mime||'image/jpeg',b64:f.b64,ts:Number(f.ts)||Date.now(),added:Date.now(),from:'drive',drive:f.id,name:String(f.name||'')});drv.add(f.id);n++;}
  if(!j.more)break;skip=Number(j.next)||(skip+(j.files||[]).length);}
  try{localStorage.setItem(migK(c),String(Date.now()));}catch(e){}
  say(n?n+' old file'+(n===1?'':'s')+' moved to this phone. Now tap Save backup and keep the file somewhere safe.':'No old files to move.');
  if(typeof window.pfRowRefresh==='function')window.pfRowRefresh();}
 catch(e){say('Could not move the files. Please try again.');}finally{window.__pfMigBusy=false;}};
/* add the link to the MY FILES row once, until the move is done */
setInterval(()=>{try{const r=document.getElementById('pfRow');if(!r)return;const c=pfCid();if(!c||localStorage.getItem(migK(c)))return;if(r.querySelector('#pfMigA'))return;const links=[...r.children].find(d=>/Save backup/.test(d.textContent||''));if(!links)return;const a=document.createElement('div');a.id='pfMigA';a.innerHTML='<a href="#" style="color:#8a6a3d;" onclick="pfMigrate();return false;">Move my old files to this phone</a>';links.after(a);}catch(e){}},1200);
})();
