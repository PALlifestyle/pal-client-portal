
/* ===== v340 SEND INVOICE on finished jobs that still have no payment request (owner, Xero): opens the same invoice window as FINISH ===== */
function sivNeeds(jobId,label){try{if(!(typeof meId==='function'&&meId()==='STAFF001'))return false;if(typeof mtgIs==='function'&&mtgIs(label))return false;if(workState(jobId).state!=='done')return false;return !(payCache||[]).some(p=>p.job===jobId&&!/^(Rejected|Cancelled)$/i.test(String(p.status||'')));}catch(e){return false;}}
function sivBtn(js){return '<div style="margin-top:0.5rem;"><button type="button" class="btn btn-sm" style="width:auto;margin:0;background:#1A1A1A;color:#D4A574;" onclick="'+js+'">SEND INVOICE</button></div>';}
async function sivGo(jobId,label,clientId){try{if(!(await xivXeroOk())){alert('Xero is not connected right now.');return;}xivOpen({jobId,label,clientId});}catch(e){alert('Could not open the invoice. Please try again.');}}
function sivReq(id){const j=staffReqCache[id];if(j)sivGo(id,j.label,j.clientId);}
function sivCal(i){try{const c=calJobOf(calDayCache[i]);sivGo(c.jobId,c.label,c.clientId);}catch(e){}}
try{const _sjc340=staffJobControls;staffJobControls=function(id){const h=_sjc340.apply(this,arguments);try{const j=staffReqCache[id];if(j&&sivNeeds(id,j.label))return h+sivBtn('sivReq(&#39;'+id+'&#39;)');}catch(e){}return h;};}catch(e){}
try{const _cjc340=calJobControls;calJobControls=function(i){const h=_cjc340.apply(this,arguments);try{const c=calJobOf(calDayCache[i]);if(sivNeeds(c.jobId,c.label))return h+sivBtn('sivCal('+i+')');}catch(e){}return h;};}catch(e){}
