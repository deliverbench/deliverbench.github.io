// The line describes checkpoint submissions only. FINAL remains a separate review.
const caseSelect=$('#case-project'), systemSelect=$('#case-system'), stageRange=$('#stage-range');
let replay=0, chart, activeCase, stepValues, comparison=null, selectedStep=1;
const compareSelect=$('#trace-with');
const singleOption=compareSelect.options[0];
function updateComparison() {
  const r=scoreMap[activeCase.id],main=agents[activeCase.idx];
  const idx=compareSelect.value===''?null:+compareSelect.value;
  comparison=idx===null?null:r.checkpoints[idx];
  $('#trace-key').hidden=!comparison;
  $('#peer-pval').textContent=comparison?fmt(r.process[idx]):'';
  $('#peer-fval').textContent=comparison?fmt(r.final[idx]):'';
  $('.case-scores').classList.toggle('paired',!!comparison);
  const p=project(activeCase.id);
  const [label,text]=readout(p,main,stepValues,r.process[activeCase.idx],r.final[activeCase.idx],agents[idx]);
  $('#case-note').innerHTML='<b>'+esc(label)+'</b><p>'+esc(text)+'</p>';
  const counts=tr((p.criteria-p.finalCriteria)+' stage criteria · '+p.finalCriteria+' final delivery criteria',
                  '阶段评分标准 '+(p.criteria-p.finalCriteria)+' 条 · 最终交付标准 '+p.finalCriteria+' 条');
  $('#case-table').innerHTML='<p class="note">'+counts+'</p><ol>'+stepValues.map((v,i)=>'<li><span>T'+String(i+1).padStart(2,'0')+'</span> <b>'+pointFmt(v)+'</b>'+
    (comparison?'<b class="series-b">'+pointFmt(comparison[i])+'</b>':'')+'</li>').join('')+'</ol>';
}
compareSelect.addEventListener('change',()=>{
  stopTrace();updateComparison();makeTrace();setCheckpoint(selectedStep);syncCaseLink()
});
function stopTrace(){
  clearInterval(replay);replay=0;
  $('#trace-play').innerHTML=icon('play');
  $('#trace-play').setAttribute('aria-label',tr('Play checkpoint scores','播放检查点得分'));
}
function setCheckpoint(n,preview=false) {
  n=Math.min(stepValues.length,Math.max(1,n));
  if(!preview)selectedStep=n;
  const {x,y,top,bottom}=chart, score=stepValues[n-1];
  stageRange.value=String(n);
  const code='T'+String(n).padStart(2,'0');
  $('#checkpoint').innerHTML=code+' <b>'+pointFmt(score)+'</b>'+(comparison?' <b class="series-b">'+pointFmt(comparison[n-1])+'</b>':'<span> / 100</span>');
  stageRange.setAttribute('aria-valuetext',code+tr(', ','，')+pointFmt(score)+tr(' points',' 分')+(comparison?tr(', compared with ','，对比系统 ')+pointFmt(comparison[n-1])+tr('',' 分'):''));
  const X=x(n-1),Y=y(score);
  const pad=small.matches?19:15;
  const a=Math.max(chart.left+30,Math.min(X,chart.right-30)),b=Y<top+38?Y+2*pad:Y-2*pad;
  $('#cursor').setAttribute('transform','translate('+X+' 0)');
  $('#focus-pt').setAttribute('cy',Y);
  if(comparison)$('#focus-b').setAttribute('cy',y(comparison[n-1]));
  $('#focus-label').setAttribute('transform','translate('+a+' '+b+')');
  $('#focus-label text').textContent=pointFmt(score);
  const path=$('#lit-path');
  path.setAttribute('d','M'+stepValues.slice(0,n).map((val,i)=>x(i)+' '+y(val)).join(' L'));
  $$('.tpt:not(.second)').forEach((p,i)=>p.classList.toggle('passed',i<n))
}
function makeTrace() {
  const w=small.matches?460:904,h=small.matches?240:265;
  const left=37,right=w-21,top=26,bottom=h-40;
  const x=i=>left+i*(right-left)/(stepValues.length-1);
  const y=v=>bottom-v/100*(bottom-top);
  chart={x,y,top,bottom,left,right};
  const grid=[0,25,50,75,100].map(v=>
    '<path class="gridline" d="M'+left+' '+y(v)+'H'+right+'"/><text class="tick" x="'+(left-12)+'" y="'+(y(v)+5)+'" text-anchor="end">'+v+'</text>'
  ).join('');
  const dots=stepValues.map((val,i)=>{
    const label='T'+String(i+1).padStart(2,'0');
    const skip=small.matches&&stepValues.length>9?(stepValues.length>16?3:2):1;
    const show=i===stepValues.length-1||(i%skip===0&&(stepValues.length-1-i>=skip||skip===1));
    return '<circle class="tpt" cx="'+x(i)+'" cy="'+y(val)+'" r="'+(small.matches?4:5)+'"><title>'+label+' · '+pointFmt(val)+'</title></circle>'+
           (show?'<text x="'+x(i)+'" class="tick" text-anchor="middle" y="'+(bottom+26)+'">'+label+'</text>':'')
  }).join('');
  const line='M'+stepValues.map((v,i)=>x(i)+' '+y(v)).join(' L');
  const second=comparison?'<path class="trace-line alternate" d="M'+comparison.map((v,i)=>x(i)+' '+y(v)).join(' L')+'"/>'+
    comparison.map((v,i)=>'<circle class="tpt second" r="4.5" cx="'+x(i)+'" cy="'+y(v)+'"/>').join(''):'';
  const name=project(activeCase.id).title+' — '+agents[activeCase.idx].name+
    (comparison?tr(' and ',' 与 ')+agents[+compareSelect.value].name:'');
  $('#curve').innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(name)+tr(' checkpoint scores. Full list below.',' 的检查点得分，完整列表见下方。')+'">'+grid+
    '<path class="trace-area" d="'+line+' L'+right+' '+bottom+'H'+left+'Z"/>'+
    second+'<path class="trace-line" d="'+line+'"/><path class="trace-line active" id="lit-path"/>'+
    '<g id="cursor"><path d="M0 '+top+'V'+bottom+'" class="cursor-line"/><circle id="focus-pt" r="8" cx="0"/>'+(comparison?'<circle id="focus-b" r="7" cx="0"/>':'')+'</g>'+dots+
    '<g id="focus-label"><rect x="-30" y="-14" width="60" height="28" rx="7"/><text x="0" y="5" text-anchor="middle"></text></g></svg>';
  chart.width=w
}
function tracePosition(e) {
  const rect=$('#curve svg').getBoundingClientRect();
  const px=(e.clientX-rect.left)/rect.width*chart.width;
  return 1+Math.round((px-chart.left)*(stepValues.length-1)/(chart.right-chart.left))
}
$('#curve').addEventListener('pointermove',e=>{
  // Scrolling a shared checkpoint under a stationary mouse can fire pointermove in WebKit.
  if(e.movementX===0&&e.movementY===0)return;
  if(e.pointerType==='mouse'&&!replay)setCheckpoint(tracePosition(e),true)
});
// Moving across a trace previews a point without losing a click or keyboard selection.
$('#curve').addEventListener('pointerleave',()=>{if(!replay)setCheckpoint(selectedStep)});
$('#curve').addEventListener('click',e=>{stopTrace();setCheckpoint(tracePosition(e));syncCaseLink()});
stageRange.addEventListener('input',()=>{stopTrace();setCheckpoint(Number(stageRange.value));syncCaseLink()});
$('#trace-play').addEventListener('click',()=>{
  if(replay){stopTrace();return}
  if(+stageRange.value>=stepValues.length)setCheckpoint(1);
  $('#trace-play').innerHTML=icon('pause');$('#trace-play').setAttribute('aria-label',tr('Pause checkpoint scores','暂停检查点得分'));
  replay=setInterval(()=>{
    const next=+stageRange.value+1;
    setCheckpoint(next);if(next>=stepValues.length)stopTrace()
  },640)
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTrace()});
const caseObserver=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stopTrace()});
caseObserver.observe($('#curve'));
small.addEventListener('change',()=>{makeTrace();setCheckpoint(selectedStep)});

function readout(p,s,v,process,final,peer) {
  if(p.id==='P11'&&peer&&[s.id,peer.id].every(id=>['gpt','claude'].includes(id))){
    const delta=fmt(process-final);
    return [tr('A shared checkpoint, different deliveries','同一检查点得分相同，交付结果不同'),
      tr('GPT-6.3 Astra and Claude Opus 5.6 both scored 96.67 at T10. At T11 their scores were 0 and 83.33. For '+s.name+', the final score was '+delta+' points below the process score.',
         'GPT-6.3 Astra 与 Claude Opus 5.6 在 T10 都得到 96.67 分，到了 T11 则分别为 0 分和 83.33 分。'+s.name+' 的最终交付得分比过程得分低 '+delta+' 分。')]
  }
  if(peer){
    const a=v.filter(x=>x>=subtaskRate.threshold).length;
    const b=comparison.filter(x=>x>=subtaskRate.threshold).length;
    return [tr('Stage pass rates','阶段通过率'),
      tr('At the 90-point threshold, '+s.name+' passed '+a+' of '+v.length+' stages ('+(100*a/v.length).toFixed(1)+'%). '+peer.name+' passed '+b+' of '+v.length+' ('+(100*b/v.length).toFixed(1)+'%).',
         '以 90 分为通过门槛，'+s.name+' 的阶段通过率为 '+(100*a/v.length).toFixed(1)+'%（'+a+'/'+v.length+'），'+peer.name+' 为 '+(100*b/v.length).toFixed(1)+'%（'+b+'/'+v.length+'）。')]
  }
  if(p.id==='P09'&&s.id==='hunyuan')
    return [tr('The final review is independent','交付版本独立验收'),
      tr('A zero at T17 remains in the record. The final package scored 78.86, above the 75-point project threshold.','T17 的零分保留在阶段记录中。最终交付单独获得 78.86 分，超过 75 分的项目通过门槛。')];
  const passes=v.filter(x=>x>=subtaskRate.threshold).length;
  const diff=final-process;
  if(isZh){
    const relation=Math.abs(diff)<.005?'与过程得分持平':'比过程得分'+(diff<0?'低 ':'高 ')+fmt(Math.abs(diff))+' 分';
    const status=final>=projectRate.threshold?'达到':'未达到';
    return ['得分对比','阶段通过率为 '+(100*passes/v.length).toFixed(1)+'%（'+passes+'/'+v.length+'，得分不低于 90 分）。最终交付得分为 '+fmt(final)+' 分，'+relation+'，'+status+'项目通过门槛（75 分）。']
  }
  const relation=Math.abs(diff)<.005?'matches the process score':'is '+fmt(Math.abs(diff))+' points '+(diff<0?'below':'above')+' the process score';
  return ['How the scores compare','The stage pass rate was '+(100*passes/v.length).toFixed(1)+'% ('+passes+'/'+v.length+' at 90 points or higher). The final score of '+fmt(final)+' '+relation+'. The package '+(final>=projectRate.threshold?'reached':'fell short of')+' the 75-point threshold.']
}

function caseHash() {return '#cases?project='+activeCase.id+'&agent='+agents[activeCase.idx].id}
let caseLinkTimer, lastCaseWrite = -Infinity;
function syncCaseLink(){
  // Keep an ordinary selection immediate. Collapse bursts of keyboard changes in WebKit.
  clearTimeout(caseLinkTimer);
  const previous=location.hash, target=shareCase();
  if(previous===target)return;
  const write=()=>{
    if(location.hash!==previous||shareCase()!==target)return;
    history.replaceState(history.state,'',target);
    lastCaseWrite=performance.now()
  };
  const delay=160-(performance.now()-lastCaseWrite);
  if(delay<=0)write();
  else caseLinkTimer=setTimeout(write,delay)
}
function chooseCase(id,idx,{peer,step,writeLink=false}={}) {
  if(!project(id)||!agents[idx])return;
  stopTrace();
  activeCase={id,idx};
  caseSelect.value=id;systemSelect.value=String(idx);
  const p=project(id),s=agents[idx],r=scoreMap[id];
  stepValues=r.checkpoints[idx];
  $('#case-description').textContent=p.domain+'  ·  '+p.subtasks+tr(' stages  ·  ',' 个阶段  ·  ')+
    p.inputs.toLocaleString('en-US')+tr(' input files',' 份输入文件')+
    (p.feedback?'  ·  '+p.feedback+tr(p.feedback===1?' feedback event':' feedback events',' 个反馈事件'):'');
  $('#case-question').textContent=p.question;
  for(const key of ['brief','change','delivery'])$('#'+key).textContent=p[key];
  const link=$('#case-files');
  link.hidden=!p.files;
  if(p.files)link.href=p.files;
  else link.removeAttribute('href');
  $('#pval').textContent=fmt(r.process[idx]);$('#fval').textContent=fmt(r.final[idx]);
  // Offer the other systems only. The primary dropdown always contains the full list.
  compareSelect.replaceChildren(singleOption,...Array.from(systemSelect.options)
    .filter(o=>o.value!==String(idx)).map(o=>new Option(o.text,o.value)));
  const chosen=peer??(id==='P11'&&s.id==='gpt'?'1':'');
  compareSelect.value=chosen!==String(idx)&&agents[chosen]?chosen:'';
  updateComparison();
  stageRange.max=String(p.subtasks);
  makeTrace();setCheckpoint(step??p.subtasks);
  $$('.story-grid button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===id&&+b.dataset.system===idx)));
  if(writeLink)syncCaseLink()
}
caseSelect.addEventListener('change',()=>{
  chooseCase(caseSelect.value,activeCase.idx,{peer:compareSelect.value,writeLink:true})
});
systemSelect.addEventListener('change',()=>{
  // Selecting the other system as primary swaps the two, keeping the same checkpoint.
  const peer=systemSelect.value===compareSelect.value?String(activeCase.idx):compareSelect.value;
  chooseCase(activeCase.id,+systemSelect.value,{peer,step:selectedStep,writeLink:true})
});
$$('[data-case]').forEach(b=>b.addEventListener('click',()=>{
  chooseCase(b.dataset.case,+b.dataset.system,{writeLink:true});
  scrollToEl($('.explorer'));caseSelect.focus({preventScroll:true})
}));
if(location.protocol==='file:')$('#copy-case').innerHTML=icon('share')+tr(' Copy local link',' 复制本地链接');
function shareCase(){
  let hash=caseHash();
  if(compareSelect.value!=='')hash+='&compare='+agents[+compareSelect.value].id;
  else if(activeCase.id==='P11'&&agents[activeCase.idx].id==='gpt')hash+='&compare=none';
  if(selectedStep!==stepValues.length)hash+='&step='+selectedStep;
  return hash
}
$('#copy-case').addEventListener('click',()=>{
  const addr=new URL(location.href);addr.hash=shareCase();
  addr.searchParams.delete('set');
  copyText(addr.toString(),location.protocol==='file:'?tr('Local link copied','已复制本地链接'):tr('Link copied','已复制链接'))
});
function followCase(){
  clearTimeout(caseLinkTimer);
  if(location.hash.startsWith('#cases?')){
    const params=new URLSearchParams(location.hash.slice(7));
    const id=params.get('project');
    const k=agents.findIndex(s=>s.id===params.get('agent'));
    const chosen=project(id)||project('P01'),idx=k<0?0:k;
    const other=agents.findIndex(s=>s.id===params.get('compare'));
    const peer=!params.has('compare')?undefined:other>=0&&other!==idx?String(other):'';
    const step=Number(params.get('step'));
    const pinned=Number.isInteger(step)&&step>=1&&step<=chosen.subtasks;
    chooseCase(chosen.id,idx,{peer,step:pinned?step:undefined});
    if(k<0&&params.has('agent')){
      // Old shared links may reference a model outside this evaluation.
      history.replaceState(null,'',shareCase());
      notify(tr('That system is not in this evaluation. Showing the first system.','本轮未评测该系统，已显示榜首系统。'));
    }
    requestAnimationFrame(()=>scrollToEl($(pinned?'.case-scores':'#cases')));
    return pinned
  }
}
document.addEventListener('click',event=>{
  const a=event.target.closest('a[href^="#cases?"]');
  if(!a||event.button!==0||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
  event.preventDefault();
  if(a.hash!==location.hash)history.pushState(null,'',a.hash);
  const pinned=followCase();
  (pinned?stageRange:caseSelect).focus({preventScroll:true});
});
chooseCase('P01',0);
window.addEventListener('hashchange',followCase);
window.addEventListener('load',()=>{if(!languageState)followCase()});
