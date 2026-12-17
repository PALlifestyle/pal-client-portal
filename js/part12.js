
/* v351: MY PROJECTS earnings per project (Card, Bank Transfer, Cash), earnings x costs, profit and real per hour */
(function(){
const MPE_M=['Card','Bank Transfer','Cash'];
let mpeForm='';
function mpeList(p){const e=((p&&p.data)||{}).earnings;return Array.isArray(e)?e:[];}
function mpeBlock(p){const E=mpeList(p);const earn=E.reduce((a,x)=>a+mpN(x.amount),0);
 const cost=mpK('cost').filter(c=>mpCPid(c)===p.id).reduce((a,c)=>a+mpN((c.data||{}).amount),0);
 let sec=0,tmin=0;try{const s=mpSums(0,Infinity,p.id);sec=s.sec||0;tmin=s.min||0;}catch(e){}
 const hrs=(sec+tmin*60)/3600;const profit=earn-cost;const ph=earn>0&&hrs>0?profit/hrs:null;
 const mx=Math.max(earn,cost,1);const bar=(l,v,c)=>'<div style="margin-top:0.45rem;"><div style="display:flex;justify-content:space-between;font-size:0.68rem;color:#6b6b6b;"><span>'+l+'</span><span>'+mpM(v)+'</span></div><div style="height:12px;background:#F3F1EC;border-radius:6px;margin-top:0.2rem;overflow:hidden;"><div style="height:100%;width:'+Math.round(v/mx*100)+'%;background:'+c+';border-radius:6px;"></div></div></div>';
 const hm=h=>{const t=Math.round(h*60);return Math.floor(t/60)+'h'+(t%60?String(t%60).padStart(2,'0'):'');};
 let h='<div style="margin-top:0.7rem;padding-top:0.55rem;border-top:1px solid #F1ECE3;"><div style="font-size:0.62rem;letter-spacing:0.18em;color:#8a6a3d;">EARNINGS X COSTS</div>'
  +bar('EARNINGS',earn,'#2E7D32')+bar('COSTS',cost,'#c0392b')
  +'<div class="mpG" style="margin-top:0.6rem;">'+mpCard('PROFIT',mpM(profit),earn?(Math.round(profit/earn*100))+'% of earnings':'Add the earnings',profit<0?'#c0392b':(earn?'#2E7D32':''))
  +mpCard('PER HOUR',ph===null?'-':mpM(ph),hrs>0?hm(sec/3600)+' worked'+(tmin?' + '+hm(tmin/60)+' in transit':''):'No time recorded yet')+'</div>';
 const by=MPE_M.map(m=>[m,E.filter(x=>(x.method||'')===m).reduce((a,x)=>a+mpN(x.amount),0)]).filter(a=>a[1]>0);
 if(by.length)h+='<div style="font-size:0.7rem;color:#6b6b6b;margin-top:0.45rem;">'+by.map(a=>mpE(a[0])+' '+mpM(a[1])).join(' · ')+'</div>';
 if(E.length)h+=E.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(x=>'<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding:0.4rem 0;border-top:1px solid #F1ECE3;font-size:0.76rem;"><div style="min-width:0;"><span style="color:#2E7D32;">'+mpM(mpN(x.amount))+'</span> · '+mpE(x.method||'')+'<div style="font-size:0.64rem;color:#8a8a8a;">'+(x.date?mpDmy(x.date):'')+(x.note?' · '+mpE(x.note):'')+'</div></div><a href="#" class="mpLink" onclick="mpeDel(&#39;'+p.id+'&#39;,&#39;'+mpE(x.id)+'&#39;);return false;">&#215;</a></div>').join('');
 if(mpeForm===p.id){const t=new Date();const td=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
  h+='<div class="mpF"><div class="mpFT">NEW EARNING</div><div class="mpRow"><div>'+mpLab('AMOUNT (AUD) *')+mpIn('mpeAmt','','e.g. 1500','number')+'</div><div>'+mpLab('DATE')+mpIn('mpeDate',td,'','date')+'</div></div>'+mpLab('HOW WAS IT PAID')+mpSel('mpeMet',MPE_M,'Bank Transfer')+mpLab('NOTE')+mpIn('mpeNote','','e.g. Trip payment')+'<div id="mpeMsg" style="font-size:0.7rem;color:#c0392b;margin-top:0.3rem;"></div><div class="mpAct"><button type="button" class="btn btn-sm" id="mpeSave" onclick="mpeSave(&#39;'+p.id+'&#39;)">SAVE</button><button type="button" class="btn btn-sm mpGhost" onclick="mpeOpen(&#39;&#39;)">CANCEL</button></div></div>';}
 else h+='<div class="mpAct"><button type="button" class="btn btn-sm" onclick="mpeOpen(&#39;'+p.id+'&#39;)">+ ADD EARNING</button></div>';
 return h+'</div>';}
window.mpeOpen=function(id){mpeForm=id;mpPaint();};
async function mpeWrite(pid,list){const p=mpGet(pid);if(!p)return 'Project not found.';const old=mpeList(p);p.data=Object.assign({},p.data,{earnings:list});mpPaint();
 try{const j=await mpCall('update',{id:pid,data:{earnings:list}});if(!j||!j.success){p.data=Object.assign({},p.data,{earnings:old});mpPaint();return (j&&j.error)||'Could not save. Please try again.';}}catch(e){p.data=Object.assign({},p.data,{earnings:old});mpPaint();return 'Connection error. Please try again.';}
 try{localStorage.setItem('palMP1',JSON.stringify(mpItems));}catch(e){}return '';}
window.mpeSave=async function(pid){const amt=Math.round(mpN(mpV('mpeAmt'))*100)/100;const msg=document.getElementById('mpeMsg');if(!(amt>0)){if(msg)msg.textContent='Please enter the amount.';return;}
 const met=mpV('mpeMet');const x={id:'E'+Date.now(),amount:amt,date:mpV('mpeDate')||'',method:MPE_M.indexOf(met)>=0?met:'Bank Transfer',note:String(mpV('mpeNote')||'').slice(0,120)};
 const b=document.getElementById('mpeSave');if(b){b.disabled=true;b.textContent='SAVING...';}
 const p=mpGet(pid);mpeForm='';const err=await mpeWrite(pid,mpeList(p).concat([x]));if(err){mpeForm=pid;mpPaint();const m=document.getElementById('mpeMsg');if(m)m.textContent=err;}};
window.mpeDel=async function(pid,eid){const p=mpGet(pid);if(!p)return;const x=mpeList(p).find(e=>e.id===eid);if(!x||!confirm('Remove this earning of '+mpM(mpN(x.amount))+'?'))return;const err=await mpeWrite(pid,mpeList(p).filter(e=>e.id!==eid));if(err)alert(err);};
const _mpTw=mpTwProj;mpTwProj=function(p){let h=_mpTw.apply(this,arguments);try{h+=mpeBlock(p);}catch(e){}return h;};
})();
