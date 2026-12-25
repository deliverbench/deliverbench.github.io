// Only checkpoint submissions count towards the process score and stage pass rate.
// The last position in the explorer is an independent score for the whole delivery.
const caseSelect=$('#case-project'), systemSelect=$('#case-system'), stageRange=$('#stage-range');
let replay=0, chart, activeCase, stepValues, comparison=null, selectedStep=1;
const compareSelect=$('#trace-with');
const singleOption=compareSelect.options[0];
const stageCode=i=>'T'+String(i+1).padStart(2,'0');
function updateComparison() {
  const r=scoreMap[activeCase.id],main=agents[activeCase.idx];
  const idx=compareSelect.value===''?null:+compareSelect.value;
  comparison=idx===null?null:r.checkpoints[idx];
  const final=r.final[activeCase.idx],peerFinal=idx===null?null:r.final[idx];
  $('#trace-key').hidden=!comparison;
  $('#peer-pval').textContent=comparison?fmt(r.process[idx]):'';
  $('#peer-fval').textContent=comparison?fmt(peerFinal):'';
  $('.case-scores').classList.toggle('paired',!!comparison);
  const p=project(activeCase.id);
  const [label,text]=readout(p,main,stepValues,final,agents[idx]);
  $('#case-note').innerHTML='<b>'+esc(label)+'</b><p>'+esc(text)+'</p>';
  const counts=tr((p.criteria-p.finalCriteria)+' stage criteria · '+p.finalCriteria+' final delivery criteria',
                  '阶段评分标准 '+(p.criteria-p.finalCriteria)+' 条 · 最终交付标准 '+p.finalCriteria+' 条');
  $('#case-table').innerHTML='<p class="note">'+counts+'</p><ol>'+stepValues.map((v,i)=>'<li><span>'+stageCode(i)+'</span> <b>'+pointFmt(v)+'</b>'+
    (comparison?'<b class="series-b">'+pointFmt(comparison[i])+'</b>':'')+'</li>').join('')+'</ol>'+
    '<div class="final-row"><span>'+tr('Final delivery','最终交付')+'</span><b>'+fmt(final)+'</b>'+
    (comparison?'<b class="series-b">'+fmt(peerFinal)+'</b>':'')+'</div>';
}
compareSelect.addEventListener('change',()=>{
  stopTrace();updateComparison();makeTrace();setCheckpoint(selectedStep);syncCaseLink()
});
const playLabel=$('#trace-play').getAttribute('aria-label');
function stopTrace(){
  clearInterval(replay);replay=0;
  $('#trace-play').innerHTML=icon('play');
  $('#trace-play').setAttribute('aria-label',playLabel);
}
function setCheckpoint(n,preview=false) {
  const {x,y,top,values,peer}=chart;
  n=Math.min(values.length,Math.max(1,n));
  if(!preview)selectedStep=n;
  const i=n-1,isFinal=n===values.length,format=isFinal?fmt:pointFmt;
  const code=isFinal?'Final':stageCode(i);
  const score=format(values[i]),other=peer?format(peer[i]):'';
  stageRange.value=String(n);
  $('#checkpoint').innerHTML=code+' <b>'+score+'</b>'+(peer?' <b class="series-b">'+other+'</b>':'<span> / 100</span>');
  const label=isFinal?tr('Final delivery','最终交付'):code;
  stageRange.setAttribute('aria-valuetext',label+tr(', ','，')+score+tr(' points',' 分')+(peer?tr(', compared with ','，对比系统 ')+other+tr('',' 分'):''));
  const X=x(i),Y=y(values[i]);
  const pad=small.matches?19:15;
  const a=Math.max(chart.left+30,Math.min(X,chart.width-32)),b=Y<top+38?Y+2*pad:Y-2*pad;
  $('#curve').classList.toggle('at-final',isFinal);
  $('#cursor').setAttribute('transform','translate('+X+' 0)');
  $('#focus-pt').setAttribute('cy',Y);
  if(peer)$('#focus-b').setAttribute('cy',y(peer[i]));
  $('#focus-label').setAttribute('transform','translate('+a+' '+b+')');
  $('#focus-label text').textContent=score;
  $('#lit-path').setAttribute('d','M'+stepValues.slice(0,n).map((val,i)=>x(i)+' '+y(val)).join(' L'));
  $$('.tpt:not(.second)').forEach((p,i)=>p.classList.toggle('passed',i<n))
}
function makeTrace() {
  const w=small.matches?460:904,h=small.matches?240:265;
  const left=37,right=w-34,top=26,bottom=h-40;
  const r=scoreMap[activeCase.id],last=stepValues.length;
  const values=stepValues.concat(r.final[activeCase.idx]);
  const peer=comparison&&comparison.concat(r.final[+compareSelect.value]);
  const gap=Math.max(small.matches?58:72,(right-left)/last);
  const x=i=>i===last?right:left+i*(right-left-gap)/(last-1);
  const y=v=>bottom-v/100*(bottom-top);
  chart={x,y,top,left,width:w,values,peer};
  stageRange.max=String(values.length);
  const grid=[0,25,50,75,100].map(v=>
    '<path class="gridline" d="M'+left+' '+y(v)+'H'+right+'"/><text class="tick" x="'+(left-12)+'" y="'+(y(v)+5)+'" text-anchor="end">'+v+'</text>'
  ).join('');
  const dots=stepValues.map((val,i)=>{
    const label=stageCode(i);
    const skip=small.matches&&last>9?(last>16?3:2):1;
    const show=i===last-1||(i%skip===0&&(last-1-i>=skip||skip===1));
    return '<circle class="tpt" cx="'+x(i)+'" cy="'+y(val)+'" r="'+(small.matches?4:5)+'"><title>'+label+' · '+pointFmt(val)+'</title></circle>'+
           (show?'<text x="'+x(i)+'" class="tick" text-anchor="middle" y="'+(bottom+26)+'">'+label+'</text>':'')
  }).join('');
  // Keep close or tied diamonds legible without changing either score's height.
  const shift=peer?Math.max(0,9-Math.abs(y(values[last])-y(peer[last]))/2):0;
  function terminal(series,second){
    const cx=right+(second?shift:-shift),cy=y(series[last]);
    const cls=second?' second':'';
    return '<path class="final-link'+cls+'" d="M'+x(last-1)+' '+y(series[last-1])+' L'+cx+' '+cy+'"/>'+
      '<path class="final-point'+cls+'" transform="translate('+cx+' '+cy+')" d="M0 -8L8 0 0 8 -8 0Z">'+
      '<title>Final · '+fmt(series[last])+'</title></path>'
  }
  const line='M'+stepValues.map((v,i)=>x(i)+' '+y(v)).join(' L');
  const second=comparison?'<path class="trace-line alternate" d="M'+comparison.map((v,i)=>x(i)+' '+y(v)).join(' L')+'"/>'+
    comparison.map((v,i)=>'<circle class="tpt second" r="4.5" cx="'+x(i)+'" cy="'+y(v)+'"><title>'+stageCode(i)+' · '+pointFmt(v)+'</title></circle>').join(''):'';
  const name=project(activeCase.id).title+' — '+agents[activeCase.idx].name+
    (comparison?tr(' and ',' 与 ')+agents[+compareSelect.value].name:'');
  $('#curve').innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(name)+tr(' checkpoint and final scores. Full list below.',' 的检查点与最终交付得分，完整列表见下方。')+'">'+
    '<rect class="final-band" x="'+(right-28)+'" y="'+(top-12)+'" width="56" height="'+(bottom-top+46)+'" rx="9"/>'+grid+
    '<path class="trace-area" d="'+line+' L'+x(last-1)+' '+bottom+'H'+left+'Z"/>'+
    (peer?terminal(peer,true):'')+terminal(values,false)+second+
    '<path class="trace-line" d="'+line+'"/><path class="trace-line active" id="lit-path"/>'+
    '<g id="cursor"><path d="M0 '+top+'V'+bottom+'" class="cursor-line"/><circle id="focus-pt" r="8" cx="0"/>'+(comparison?'<circle id="focus-b" r="7" cx="0"/>':'')+'</g>'+dots+
    '<text class="tick final-tick" x="'+right+'" text-anchor="middle" y="'+(bottom+26)+'">Final</text>'+
    '<g id="focus-label"><rect x="-30" y="-14" width="60" height="28" rx="7"/><text x="0" y="5" text-anchor="middle"></text></g></svg>'
}
function tracePosition(e) {
  const rect=$('#curve svg').getBoundingClientRect();
  const px=(e.clientX-rect.left)/rect.width*chart.width;
  for(let i=1;i<chart.values.length;i++){
    if(px<(chart.x(i-1)+chart.x(i))/2)return i
  }
  return chart.values.length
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
  if(replay){stopTrace();syncCaseLink();return}
  if(selectedStep>=chart.values.length)setCheckpoint(1);
  $('#trace-play').innerHTML=icon('pause');$('#trace-play').setAttribute('aria-label',tr('Pause playback','暂停播放'));
  replay=setInterval(()=>{
    setCheckpoint(selectedStep+1);
    if(selectedStep===chart.values.length){stopTrace();syncCaseLink()}
  },640)
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTrace()});
const caseObserver=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stopTrace()});
caseObserver.observe($('#curve'));
small.addEventListener('change',()=>{makeTrace();setCheckpoint(selectedStep)});

function readout(p,s,v,final,peer) {
  if(p.id==='P11'&&peer&&[s.id,peer.id].every(id=>['gpt','claude'].includes(id))){
    return [tr('Two deliveries at the same checkpoint','同一阶段，两批交付'),
      tr('GPT-6.3 Astra and Claude Opus 5.6 both scored 96.67 at T10. At T11 they had to prepare two deliveries in parallel. Their scores were 0 and 83.33, respectively.',
         'GPT-6.3 Astra 和 Claude Opus 5.6 在 T10 都得到 96.67 分。到了 T11，两套系统都要并行准备两批交付，得分分别为 0 分和 83.33 分。')]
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
  const passed=final>=projectRate.threshold;
  const rate=(100*passes/v.length).toFixed(1)+'%';
  return [tr('Stage and project results','阶段与项目验收'),
    tr(s.name+' passed '+passes+' of '+v.length+' stages ('+rate+' at 90 points or higher). The final package scored '+fmt(final)+' and '+(passed?'met':'fell short of')+' the 75-point project threshold.',
       s.name+' 的阶段通过率为 '+rate+'（'+passes+'/'+v.length+'，通过门槛为 90 分）。最终交付得分为 '+fmt(final)+' 分，'+(passed?'达到':'未达到')+'项目通过门槛（75 分）。')]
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
  makeTrace();setCheckpoint(step??chart.values.length);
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
function shareCase(pinFinal=false){
  let hash=caseHash();
  if(compareSelect.value!=='')hash+='&compare='+agents[+compareSelect.value].id;
  else if(activeCase.id==='P11'&&agents[activeCase.idx].id==='gpt')hash+='&compare=none';
  if(selectedStep!==chart.values.length)hash+='&step='+selectedStep;
  else if(pinFinal)hash+='&step=final';
  return hash
}
$('#copy-case').addEventListener('click',()=>{
  const addr=new URL(location.href);addr.hash=shareCase(true);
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
    const raw=params.get('step');
    const step=raw==='final'?chosen.subtasks+1:Number(raw);
    const pinned=Number.isInteger(step)&&step>=1&&step<=chosen.subtasks+1;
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
