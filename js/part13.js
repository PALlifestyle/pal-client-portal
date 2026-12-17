
/* v352: GANTT add and edit steps right in the chart */
(function(){
function gtRows(){const P=pcProjs().filter(p=>!gtProj||p.id===gtProj);const out=[];P.forEach(p=>{out.push(['p',p.id]);mpK('step').filter(s=>s.projectId===p.id).sort((x,y)=>String((x.data||{}).start||(x.data||{}).end||'9').localeCompare(String((y.data||{}).start||(y.data||{}).end||'9'))).forEach(s=>out.push(['s',s.id,p.id]));});return out;}
window.gtStepOpen=function(sid){mpForm='gtedit:'+sid;mpPaint();setTimeout(()=>{const f=document.getElementById('gtForm');if(f)f.scrollIntoView({behavior:'smooth',block:'center'});},50);};
window.gtStepNew=function(){if(!gtProj)return;mpForm='gtstep:'+gtProj;mpPaint();setTimeout(()=>{const f=document.getElementById('gtForm');if(f)f.scrollIntoView({behavior:'smooth',block:'center'});},50);};
function gtWire(){try{const rows=gtRows();const left=[...document.querySelectorAll('div')].find(d=>d.style&&d.style.flex==='0 0 118px'&&d.parentElement&&d.closest('.mpC'));if(!left)return;const L=[...left.children];
 const sc=left.nextElementSibling;const inner=sc&&sc.firstElementChild;const R=inner?[...inner.children].slice(1,1+rows.length):[];
 rows.forEach((r,i)=>{const go=r[0]==='s'?()=>gtStepOpen(r[1]):(!gtProj?()=>{gtProj=r[1];mpForm=null;mpPaint();}:null);if(!go)return;[L[i],R[i]].forEach(el=>{if(!el)return;el.style.cursor='pointer';el.onclick=go;});});}catch(e){}}
const _gt=gtTab;gtTab=function(){let h=_gt.apply(this,arguments);try{
 const pid=gtProj&&pcProjs().some(p=>p.id===gtProj)?gtProj:'';
 if(pid){const k=h.indexOf('</div>');if(k>0)h=h.slice(0,k)+'<button type="button" class="btn btn-sm" style="width:auto;margin:0;" onclick="gtStepNew()">+ ADD STEP</button>'+h.slice(k);}
 let f='';const mf=String(mpForm||'');
 if(mf.indexOf('gtstep:')===0&&mf.slice(7)===pid)f=mpStepForm(pid,null);
 else if(mf.indexOf('gtedit:')===0){const st=mpGet(mf.slice(7));if(st&&st.kind==='step')f=mpStepForm(st.projectId,st)+'<div class="mpAct"><button type="button" class="btn btn-sm mpGhost" onclick="mpDel(&#39;'+st.id+'&#39;,&#39;step&#39;)">REMOVE STEP</button></div>';}
 if(f)h+='<div id="gtForm" class="mpC" style="margin-top:0.6rem;">'+f+'</div>';
 else if(pid&&!mpK('step').some(s=>s.projectId===pid))h+='<div class="mpC" style="margin-top:0.6rem;font-size:0.78rem;color:#8a8a8a;">No steps yet. Tap + ADD STEP.</div>';
 else if(!pid)h+='<div style="font-size:0.66rem;color:#8a8a8a;margin-top:0.4rem;">Tap a project name to add steps. Tap a step to edit it.</div>';
 else h+='<div style="font-size:0.66rem;color:#8a8a8a;margin-top:0.4rem;">Tap a step to edit it.</div>';
 setTimeout(gtWire,0);}catch(e){}return h;};
})();

;(function(){var pfFor='',pfBusy=false;function pfEsc(t){return String(t).replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c];});}setInterval(function(){try{var me=sessionStorage.getItem('clientId')||'';if(!/^STAFF/.test(me)){pfFor='';return;}var e=document.getElementById('staffIdShown');if(e&&!e.textContent)e.textContent=me;if(pfFor===me||pfBusy||typeof fetchSheet!=='function'||!sessionStorage.getItem('palToken'))return;pfBusy=true;fetchSheet('Settings').then(function(rows){var p={};(rows||[]).forEach(function(r){var k=String((r&&r.c&&r.c[0]&&r.c[0].v)||'');if(k.indexOf('profile|'+me+'|')===0)p[k.split('|')[2]]=String((r.c[1]&&r.c[1].v)||'');});var put=function(id,v,list){var x=document.getElementById(id);if(!x||!v)return;if(list)x.innerHTML=v.split(/;\s*/).filter(Boolean).map(pfEsc).join('<br>');else x.textContent=v;};put('staffSinceShown',p.since);put('staffCertAU',p.certAU,1);put('staffCertIntl',p.certIntl,1);pfFor=me;}).catch(function(){}).then(function(){pfBusy=false;});}catch(err){pfBusy=false;}},1500);})();
