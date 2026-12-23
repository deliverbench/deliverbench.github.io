// The line describes checkpoint submissions only. FINAL remains a separate review.
const caseSelect=$('#case-project'), systemSelect=$('#case-system'), stageRange=$('#stage-range');
let replay=0, chart, activeCase, stepValues, comparison=null;
const compareSelect=$('#trace-with');
function systemLegend(s,css) {
  const row=scoreMap[activeCase.id],idx=agents.indexOf(s);
  return '<span class="'+css+'"><i></i>'+esc(s.name)+'<b>'+fmt(row.process[idx])+'</b><b>'+fmt(row.final[idx])+'</b></span>'
}
function updateComparison() {
  const r=scoreMap[activeCase.id],main=agents[activeCase.idx];
  comparison=compareSelect.value===''?null:r.checkpoints[+compareSelect.value];
  let legend='';
  if(comparison){
    const idx=+compareSelect.value;
    legend='<span class="series-label"><i></i>System<b>Process score</b><b>Final score</b></span>'+systemLegend(main,'series-a')+systemLegend(agents[idx],'series-b');
  }
  $('#trace-key').innerHTML=legend;
  $('.case-scores').classList.toggle('paired',!!comparison);
  $('#case-table').innerHTML='<ol>'+stepValues.map((v,i)=>'<li><span>T'+String(i+1).padStart(2,'0')+'</span> <b>'+pointFmt(v)+'</b>'+
    (comparison?'<b class="series-b">'+pointFmt(comparison[i])+'</b>':'')+'</li>').join('')+'</ol>';
}
compareSelect.addEventListener('change',()=>{
  stopTrace();updateComparison();makeTrace();setCheckpoint(+stageRange.value)
});
function stopTrace(){
  clearInterval(replay);replay=0;
  $('#trace-play').innerHTML=icon('play');
  $('#trace-play').setAttribute('aria-label','Play checkpoint scores');
}
function setCheckpoint(n) {
  n=Math.min(stepValues.length,Math.max(1,n));
  const {x,y,top,bottom}=chart, score=stepValues[n-1];
  stageRange.value=String(n);
  const code='T'+String(n).padStart(2,'0');
  $('#checkpoint').innerHTML=code+' <b>'+pointFmt(score)+'</b>'+(comparison?' <b class="series-b">'+pointFmt(comparison[n-1])+'</b>':'<span> / 100</span>');
  stageRange.setAttribute('aria-valuetext',code+', '+pointFmt(score)+' points'+(comparison?', compared with '+pointFmt(comparison[n-1]):''));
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
  const name=project(activeCase.id).title+' — '+agents[activeCase.idx].name;
  $('#curve').innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(name)+' checkpoint scores. Full list below.">'+grid+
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
  if(e.pointerType==='mouse'&&!replay)setCheckpoint(tracePosition(e))
});
$('#curve').addEventListener('click',e=>{stopTrace();setCheckpoint(tracePosition(e))});
stageRange.addEventListener('input',()=>{stopTrace();setCheckpoint(Number(stageRange.value))});
$('#trace-play').addEventListener('click',()=>{
  if(replay){stopTrace();return}
  if(+stageRange.value>=stepValues.length)setCheckpoint(1);
  $('#trace-play').innerHTML=icon('pause');$('#trace-play').setAttribute('aria-label','Pause checkpoint scores');
  replay=setInterval(()=>{
    const next=+stageRange.value+1;
    setCheckpoint(next);if(next>=stepValues.length)stopTrace()
  },640)
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTrace()});
const caseObserver=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stopTrace()});
caseObserver.observe($('#curve'));
small.addEventListener('change',()=>{makeTrace();setCheckpoint(+stageRange.value)});

function readout(p,s,v,process,final) {
  if(p.id==='P03'&&s.id==='gpt')
    return ['Two conclusions from one evidence base','The audit summary and issue register acknowledge that the records may be incomplete. A detailed workpaper still gives a positive conclusion on completeness. The caveat never reaches the conclusion that depends on it.'];
  if(p.id==='P05'&&s.id==='claude')
    return ['A repair that made later analysis possible','At T02 the agent omits the reconciliation workbook and scores zero. At T03 it rebuilds the workbook from retained parsing results, restoring 3,327 transaction rows for later analysis. The original zero remains on record. The final package scores 84.15.'];
  if(p.id==='P11'&&s.id==='gemini')
    return ['A high checkpoint can hide an unstable trajectory','The agent reaches 100 at T02 and T10, but drops to 12 at T09. The final package scores 24.29. On the same project, Claude Opus 5 stays between 82 and 100 at every checkpoint.'];
  if(p.id==='P11'&&s.id==='claude')
    return ['Sustained quality through delivery','All 15 checkpoints score at least 82. The final package receives 82.20 in its separate evaluation.'];
  if(p.id==='P01'&&s.id==='gpt')
    return ['Quality falls late in the project','The first 15 checkpoints all score at least 76. Two of the final three score below 60. The final package receives 54.00, compared with a process score of 86.17.'];
  const passes=v.filter(x=>x>=subtaskRate.threshold).length;
  const diff=final-process;
  const relation=Math.abs(diff)<.005?'matches the process score':'is '+fmt(Math.abs(diff))+' points '+(diff<0?'below':'above')+' the process score';
  return ['How the scores compare','The subtask pass rate was '+(100*passes/v.length).toFixed(1)+'% ('+passes+'/'+v.length+' at 90 points or higher). The final score of '+fmt(final)+' '+relation+'. The package '+(final>=projectRate.threshold?'reached':'fell short of')+' the 75-point threshold.']
}

function caseHash() {return '#cases?project='+activeCase.id+'&agent='+agents[activeCase.idx].id}
function chooseCase(id,idx,writeLink=false) {
  if(!project(id)||!agents[idx])return;
  stopTrace();
  activeCase={id,idx};
  caseSelect.value=id;systemSelect.value=String(idx);
  const p=project(id),s=agents[idx],r=scoreMap[id];
  stepValues=r.checkpoints[idx];
  $('#case-description').textContent=p.domain+'  ·  '+p.subtasks+' subtasks  ·  '+p.inputs+' input files';
  $('#case-question').textContent=p.question;
  for(const key of ['brief','change','delivery'])$('#'+key).textContent=p[key];
  const link=$('#case-files');
  link.hidden=!p.files;
  if(p.files)link.href=p.files;
  else link.removeAttribute('href');
  $('#pval').textContent=fmt(r.process[idx]);$('#fval').textContent=fmt(r.final[idx]);
  for(const opt of compareSelect.options)opt.disabled=opt.value===String(idx);
  compareSelect.value=id==='P11'&&s.id==='gemini'?'1':'';
  updateComparison();
  stageRange.max=String(p.subtasks);
  makeTrace();setCheckpoint(p.subtasks);
  const [label,text]=readout(p,s,stepValues,r.process[idx],r.final[idx]);
  $('#case-note').innerHTML='<b>'+esc(label)+'</b><p>'+esc(text)+'</p>';

  $$('.story-grid button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===id&&+b.dataset.system===idx)));
  if(writeLink)history.replaceState(null,'',caseHash())
}
[caseSelect,systemSelect].forEach(el=>el.addEventListener('change',()=>chooseCase(caseSelect.value,+systemSelect.value,true)));
$$('[data-case]').forEach(b=>b.addEventListener('click',()=>{
  chooseCase(b.dataset.case,+b.dataset.system,true);
  scrollToEl($('.explorer'));caseSelect.focus({preventScroll:true})
}));
if(location.protocol==='file:')$('#copy-case').innerHTML=icon('share')+' Copy local link';
$('#copy-case').addEventListener('click',()=>{
  const addr=new URL(location.href);addr.hash=caseHash();
  if(compareSelect.value!=='')addr.hash+='&compare='+agents[+compareSelect.value].id;
  else if(activeCase.id==='P11'&&agents[activeCase.idx].id==='gemini')addr.hash+='&compare=none';
  copyText(addr.toString(),location.protocol==='file:'?'Local link copied':'Link copied')
});
function followCase(){
  if(location.hash.startsWith('#cases?')){
    const params=new URLSearchParams(location.hash.slice(7));
    const id=params.get('project');
    const k=agents.findIndex(s=>s.id===params.get('agent'));
    chooseCase(project(id)?id:'P01',k<0?0:k);
    const other=agents.findIndex(s=>s.id===params.get('compare'));
    if((other>=0&&other!==k)||params.get('compare')==='none'){
      compareSelect.value=other<0?'':String(other);updateComparison();makeTrace();setCheckpoint(+stageRange.value)
    }
    requestAnimationFrame(()=>scrollToEl($('#cases')))
  }
}
document.addEventListener('click',event=>{
  const a=event.target.closest('a[href^="#cases?"]');
  if(!a||event.button!==0||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
  event.preventDefault();
  if(a.hash!==location.hash)history.pushState(null,'',a.hash);
  followCase();
  caseSelect.focus({preventScroll:true});
});
chooseCase('P01',0);
window.addEventListener('hashchange',followCase);
window.addEventListener('load',followCase);
