// Each sortable column owns its definition, raw comparator, scale and precision.
const rankNames=['final','pass','process','subtasks'];
const overviewSort={by:Math.max(0,rankNames.indexOf(new URLSearchParams(location.search).get('rank'))),order:-1};
const state={view:'overview',layout:'table',...overviewSort};
const qaSelect=$('#board-quality'),pSelect=$('#board-project'),sortSelect=$('#board-metric'),sortDirection=$('#direction');
const rankOptions=$('#rank-options'),otherRank=$('#other-rank');
const labels={
  overview:'',
  quality:'Quality scores measure the submitted work before final acceptance gates apply.',
  resources:'Hours and tokens are averages per project. Runtime includes time spent waiting for model responses and running tools.'
};
const boardBreakpoint=matchMedia('(max-width: 810px)');
const finalScore={title:'Final score',value:s=>s.final};
const processScore={title:'Process score',value:s=>s.process};
const projectRate={title:'Project pass rate',threshold:75,value:s=>s.projectsPassed,total:research.projects};
const subtaskRate={title:'Subtask pass rate',threshold:90,value:s=>s.tasksPassed,total:research.subtasks};
const overviewColumns=[finalScore,projectRate,processScore,subtaskRate];
function cols(){
  if(state.view==='overview')return overviewColumns;
  if(state.view==='project'){
    const group=scoreMap[pSelect.value];
    const total=project(pSelect.value).subtasks;
    return [
      {...finalScore,value:(_,i)=>group.final[i]},
      {title:'Project passed',threshold:projectRate.threshold,value:(_,i)=>Number(group.final[i]>=projectRate.threshold),binary:true,total:1},
      {...processScore,value:(_,i)=>group.process[i]},
      {...subtaskRate,value:(_,i)=>group.checkpoints[i].filter(v=>v>=subtaskRate.threshold).length,total}
    ]
  }
  if(state.view==='quality'){
    const attr=qaSelect.value;
    return research[attr==='dimensions'?'quality':'targets'].map((q,k)=>({title:q,value:s=>s[attr][k],precision:1}))
  }
  return [finalScore,processScore,
    {title:'Runtime (h)',value:s=>s.hours,max:11,less:true},
    {title:'Tokens (M)',value:s=>s.tokens,max:170,less:true,precision:1}];
}
function metricLabel(col,html=false){
  const limit=col.threshold?'≥ '+col.threshold:'';
  if(!limit)return col.title;
  return col.title+(html?' <span class="threshold">'+limit+'</span>':' '+limit);
}
function pretty(v,col,compact=false) {
  if(col.binary)return v?'Yes':'No';
  if(col.total){
    const limit=compact?'<span class="compact-limit"> · ≥'+col.threshold+'</span>':'';
    return '<span class="rate">'+(100*v/col.total).toFixed(1)+'%</span><small class="count"><span>'+v+'/'+col.total+'</span>'+limit+'</small>';
  }
  return v.toFixed(col.precision??2);
}
function percent(value,column){
  return Math.min(100,100*value/(column.max??column.total??100)).toFixed(3)+'%'
}
function displaySystem(s) {
  if(state.view!=='project')return systemHTML(s);
  const label='Explore '+s.name+' on '+project(pSelect.value).title;
  return '<a class="open-run" title="'+esc(label)+'" href="#cases?project='+pSelect.value+'&amp;agent='+s.id+'">'+
      systemHTML(s)+icon('chev-right')+'</a>'
}
function boardTable(sorted,columns,orderKey){
  const dense=columns.length>4;
  const hasBar=column=>!dense&&!column.binary;
  const heading=columns.map((column,k)=>{
    const ordered=k===orderKey;
    const sort=state.order===-1?'descending':'ascending';
    const arrow=ordered?(state.order===-1?'down':'up'):'sort';
    const classes=ordered?'ordered'+(hasBar(column)?' with-bar':''):'';
    return '<th scope="col" class="'+classes+'" aria-sort="'+(ordered?sort:'none')+'"><button data-sort="'+k+'"><span>'+metricLabel(column,true)+'</span>'+icon(arrow)+'</button></th>'
  }).join('');
  const rows=sorted.map(({s,i,rank})=>{
    const cells=columns.map((column,k)=>{
      const v=column.value(s,i),text=pretty(v,column);
      if(k!==orderKey)return '<td>'+text+'</td>';
      if(!hasBar(column))return '<td class="ordered">'+text+'</td>';
      return '<td class="ordered with-bar"><div class="cell-num"><span>'+text+'</span><span class="fill" aria-hidden="true"><i style="width:'+percent(v,column)+'"></i></span></div></td>'
    }).join('');
    return '<tr><td class="rank"><b>'+rank+'</b></td><th scope="row">'+displaySystem(s)+'</th>'+cells+'</tr>'
  }).join('');
  return '<table class="scores '+state.view+(dense?' dense':'')+'"><caption class="sr">Ranking of agent systems by '+metricLabel(columns[orderKey])+'</caption><thead><tr><th scope="col">Rank</th><th scope="col">Agent system</th>'+heading+'</tr></thead><tbody>'+rows+'</tbody></table>'
}
function boardCards(sorted,columns,by) {
  const col=columns[by];
  return '<div class="compact">'+sorted.map(({s,i,rank})=>{
    const details=columns.filter((_,k)=>k!==by).map(cl=>'<div><span>'+cl.title+'</span><b>'+pretty(cl.value(s,i),cl,true)+'</b></div>').join('');
    return '<article class="mobile-row"><div class="stacked-head"><span>'+rank+'</span>'+displaySystem(s)+'<div class="mobile-focus"><small>'+col.title+'</small><b>'+pretty(col.value(s,i),col,true)+'</b></div></div><div class="compact-metrics '+state.view+'">'+details+'</div></article>'
  }).join('')+'</div>'
}
function boardChart(sorted,col) {
  return '<div class="chart-rows"><div class="chart-metric">'+metricLabel(col)+'</div>'+sorted.map(({s,i})=>{
    const value=col.value(s,i);
    return '<div class="chart-row">'+displaySystem(s)+'<div class="chart-track" aria-hidden="true"><i style="width:'+percent(value,col)+'"></i></div><strong>'+pretty(value,col)+'</strong></div>'
  }).join('')+'</div>'
}
function renderBoard(restoreSort=false){
  const columns=cols(), {view,layout,by,order}=state, col=columns[by];
  const sorted=agents.map((s,i)=>({s,i,value:col.value(s,i)})).sort((a,b)=>order*(a.value-b.value)||a.i-b.i);
  sorted.forEach(({value},i)=>sorted[i].rank=i&&sorted[i-1].value===value?sorted[i-1].rank:i+1);
  const compact=boardBreakpoint.matches;
  const overview=view==='overview',controls=layout==='chart'||compact;
  $('#extra').hidden=!controls&&view==='resources';
  rankOptions.hidden=!overview;
  if(overview){
    Object.assign(overviewSort,{by,order});
    press('[data-rank]',$('[data-rank="'+by+'"]'));
    otherRank.value=by>1?String(by):'';
    otherRank.parentElement.classList.toggle('selected',by>1);
    $('#more-name').textContent=by===2?'Process':by===3?'Subtasks':'More';
  }
  $('#project-option').hidden=view!=='project';
  $('#quality-option').hidden=view!=='quality';
  $('#metric-option').hidden=overview||!controls;
  sortDirection.hidden=!overview&&!controls;
  const direction=order===-1?'High first':'Low first';
  sortDirection.innerHTML=icon(order===-1?'down':'up')+'<span>'+direction+'</span>';
  sortDirection.setAttribute('aria-label',direction+'. Reverse order');
  sortSelect.innerHTML=columns.map((c,i)=>'<option value="'+i+'">'+metricLabel(c)+'</option>').join('');
  sortSelect.value=String(by);
  let hint=labels[view];
  if(view==='project'){
    const chosen=project(pSelect.value);
    hint='A project passes with a final score of at least 75. Select an agent to explore all '+chosen.subtasks+' checkpoints.';
  }
  $('#metric-hint').textContent=hint;
  $('#metric-hint').hidden=!hint;
  $('#sort-status').textContent='Showing '+metricLabel(col)+(order===-1?', highest first.':', lowest first.');
  $('#board').innerHTML=layout==='chart'?boardChart(sorted,col):compact?boardCards(sorted,columns,by):boardTable(sorted,columns,by);
  if(restoreSort)$('[data-sort="'+by+'"]')?.focus({preventScroll:true});
}
let rankLinkTimer;
function syncRankLink(i){
  if(location.protocol==='file:')return;
  // Coalesce quick keyboard changes and keep the selected metric shareable.
  clearTimeout(rankLinkTimer);
  rankLinkTimer=setTimeout(()=>{
    const url=new URL(location);
    if(i===0)url.searchParams.delete('rank');
    else url.searchParams.set('rank',rankNames[i]);
    if(url.href!==location.href)history.replaceState(history.state,'',url)
  },130)
}
function useMetric(i,fromHeader=false) {
  const spec=cols()[i];
  if(!fromHeader&&state.by===i)return;
  state.order=(state.by===i)?-state.order:(spec.less?1:-1);
  if(state.view==='overview'&&state.by!==i)syncRankLink(i);
  state.by=i;renderBoard(fromHeader);
}
$$('[data-rank]').forEach(btn=>btn.addEventListener('click',()=>useMetric(+btn.dataset.rank)));
otherRank.addEventListener('change',()=>useMetric(+otherRank.value));
$('#board').addEventListener('click',e=>{
  const btn=e.target.closest('[data-sort]');
  if(btn)useMetric(+btn.dataset.sort,true)
});
$$('[data-tab]').forEach(btn=>btn.addEventListener('click',()=>{
  press('[data-tab]',btn);
  state.view=btn.dataset.tab;
  Object.assign(state,state.view==='overview'?overviewSort:{by:0,order:-1});
  renderBoard()
}));
$$('[data-layout]').forEach(btn=>btn.addEventListener('click',()=>{
  press('[data-layout]',btn);
  state.layout=btn.dataset.layout;renderBoard()
}));
sortSelect.addEventListener('change',()=>useMetric(+sortSelect.value));
sortDirection.addEventListener('click',()=>{state.order=-state.order;renderBoard()});
qaSelect.addEventListener('change',()=>{state.by=0;state.order=-1;renderBoard()});
pSelect.addEventListener('change',()=>renderBoard());
boardBreakpoint.addEventListener('change',()=>renderBoard());
renderBoard();

const left=$('#agent-a'),right=$('#agent-b');
right.value='1';
function compareAgents(){
  const [ia,ib]=[+left.value,+right.value];
  const a=agents[ia],b=agents[ib];
  for(const o of left.options)o.disabled=+o.value===ib;
  for(const o of right.options)o.disabled=+o.value===ia;
  const stats=[...overviewColumns,{title:'Hours / project',value:s=>s.hours},{title:'Tokens (M)',value:s=>s.tokens,precision:1}];
  const header=stats.map(c=>'<div><span>'+metricLabel(c,true)+'</span><strong>'+pretty(c.value(a),c)+'</strong><strong>'+pretty(c.value(b),c)+'</strong></div>').join('');
  const pairs=projects.map(p=>{
    const [x,y]=[scoreMap[p.id].final[ia],scoreMap[p.id].final[ib]];
    return '<div class="mini-row"><span>'+p.id+' · '+esc(p.short)+'</span><div class="pair-bars"><i style="width:'+x+'%"></i><i style="width:'+y+'%"></i></div><b class="pair-a">'+fmt(x)+'</b><b class="pair-b">'+fmt(y)+'</b></div>'
  }).join('');
  $('#comparison').innerHTML='<div class="legend"><span><i></i>'+esc(a.name)+'</span><span><i></i>'+esc(b.name)+'</span></div><div class="compare-stats">'+header+'</div><h3 class="compare-caption">Final scores by project</h3>'+pairs;
}
$('#compare').addEventListener('click',()=>{
  compareAgents();
  showDialog($('#versus'));
  $('#versus').scrollTop=0
});
[left,right].forEach(el=>el.addEventListener('change',compareAgents));
$('#swap').addEventListener('click',()=>{
  const a=left.value;left.value=right.value;right.value=a;compareAgents()
});
