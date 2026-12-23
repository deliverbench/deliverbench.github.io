// A normal link handles language changes even without script or storage.
// A one-use snapshot keeps the reader at the same chart, project and checkpoint.
const languageLink=$('.language a'),languageKey='deliverbench:language:v2';
const targetPage=new URL(languageLink.href);
if(targetPage.pathname.endsWith('/index.html')&&location.protocol!=='file:'){
  targetPage.pathname=targetPage.pathname.slice(0,-'index.html'.length);
}
const anchors=['.intro','#leaderboard','.cohorts','.data-bar','#board','#additional-board','.additional-table',
  '#motivation','#delegation','.division','#revision','.workbench','#benchmark','.metrics',
  '#construction','.build-method','#units','#input-batches','.protocol','.batch-figure','.batch-reader',
  '#feedback','.exchange',
  '#scoring','.evaluations','.acceptance','#findings','.gap-chart','#project-results','.threshold-map',
  '#quality-cost','.insights','#harness','.tool-chart','#reliability','.validation','#cases','.explorer',
  '.case-scores','.case-note','.story-grid','#audit-evidence','.audit-preview','#recovery','.recovery-path',
  '#stability','#resources','.open-projects','.links-grid'];
const watched=['board-project','board-quality','agent-a','agent-b','point-select','case-project','case-system','trace-with','stage-range'];
function captureLanguage(){
  const top=$('.topbar').getBoundingClientRect().bottom+24;
  const elements=anchors.map(selector=>$(selector));
  const pos=elements.findLastIndex(el=>el?.getClientRects().length&&el.getBoundingClientRect().top<=top);
  const box=pos<0?null:elements[pos].getBoundingClientRect();
  return {
    timestamp:Date.now(),to:targetPage.pathname,pos,
    depth:box?(top-box.top)/Math.max(1,box.height):0,atStart:scrollY<5,
    study:studyChoice(),board:{...state},plot:$('#means').hidden?'points':'means',
    paper:{...overviewSort},additional:{...additionalSort},evaluation:activeEval,
    values:Object.fromEntries(watched.map(id=>[id,id==='stage-range'?String(selectedStep):$('#'+id).value])),
    open:$$('main details.disclosure').map(item=>item.open),
    players:[heroPlayer,workPlayer].map(p=>[p.index(),p.running()])
  }
}
function setLanguageLink(event){
  updatePosition();
  const section=$('[data-link][aria-current="location"]')?.dataset.link;
  const url=new URL(targetPage);
  url.search=location.search;
  if(activeEval==='additional')url.searchParams.set('set','additional');
  else url.searchParams.delete('set');
  if(activeEval==='additional'||overviewSort.by===defaultRank)url.searchParams.delete('rank');
  else url.searchParams.set('rank',rankNames[overviewSort.by]);
  const topic=$('.topics a[aria-current="location"]')?.dataset.topic;
  const atStart=['delegation','gap','trajectories'].includes(topic);
  url.hash=topic&&!atStart&&$('#'+topic).getBoundingClientRect().top<260?topic:
    (section==='cases'?shareCase():section||'');
  languageLink.href=url.href;
  if(event.type!=='click'||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  try{sessionStorage.setItem(languageKey,JSON.stringify(captureLanguage()))}catch{}
}
for(const name of ['focus','pointerdown','click'])languageLink.addEventListener(name,setLanguageLink);
function readLanguage(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(languageKey));
    if(!saved||saved.to!==location.pathname)return null;
    sessionStorage.removeItem(languageKey);
    return Date.now()-saved.timestamp<60000?saved:null
  }catch{return null}
}
function restoreLanguage(saved){
  const {board,values,players,open,plot,paper,additional,evaluation}=saved;
  switchEvaluation(evaluation);
  restoreStudy(saved.study);
  if(paper&&Number.isInteger(paper.by)&&rankNames[paper.by]){
    overviewSort.by=paper.by;overviewSort.order=paper.order===1?1:-1
  }
  if(additional)sortAdditional(additional.by,additional.order);
  const select=id=>{
    const el=$('#'+id);
    if([...el.options].some(o=>o.value===values[id]&&!o.disabled))el.value=values[id]
  };
  ['board-project','board-quality','agent-a','agent-b','point-select'].forEach(select);
  const tab=$$('[data-tab]').find(el=>el.dataset.tab===board.view);
  const layout=$$('[data-layout]').find(el=>el.dataset.layout===board.layout);
  if(tab&&layout){
    state.view=board.view;state.layout=board.layout;
    state.order=board.order===1?1:-1;
    state.by=Number.isInteger(board.by)&&cols()[board.by]?board.by:0;
    press('[data-tab]',tab);press('[data-layout]',layout);renderBoard()
  }
  $('[data-plot="'+(plot==='points'?'points':'means')+'"]').click();
  focusPair(pairSelect.value);
  chooseCase(values['case-project'],+values['case-system']);
  select('trace-with');updateComparison();makeTrace();setCheckpoint(+values['stage-range']);
  $$('main details.disclosure').forEach((item,i)=>item.open=!!open[i]);
  [heroPlayer,workPlayer].forEach((p,i)=>p.seek(players[i][0],players[i][1]&&!reduced.matches));
}
function restorePosition({pos,depth,atStart}){
  const anchor=anchors[pos]&&$(anchors[pos]);
  const rect=anchor?.getBoundingClientRect();
  const target=atStart||!rect?0:scrollY+rect.top+rect.height*depth-$('.topbar').getBoundingClientRect().bottom-24;
  window.scrollTo({top:Math.max(0,target),behavior:'instant'});
  updatePosition()
}
const languageState=readLanguage();
if(languageState){
  restoreLanguage(languageState);
  restorePosition(languageState);
  window.addEventListener('load',()=>{
    restorePosition(languageState);
    document.fonts.ready.then(()=>requestAnimationFrame(()=>restorePosition(languageState)))
  })
}else if(location.hash){
  // A cold WebKit navigation can resolve :target but leave the viewport at the top.
  const hash=location.hash;
  const chapter=document.getElementById(hash.slice(1));
  const navigation=performance.getEntriesByType('navigation')[0];
  if(chapter&&(!navigation||navigation.type==='navigate')){
    window.addEventListener('pageshow',event=>{
      if(event.persisted)return;
      document.fonts.ready.then(()=>requestAnimationFrame(()=>{
        if(location.hash===hash&&scrollY===0&&chapter.getBoundingClientRect().top>$('.topbar').offsetHeight){
          chapter.scrollIntoView({block:'start',behavior:'instant'})
        }
      }))
    },{once:true})
  }
}
