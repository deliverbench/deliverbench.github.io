// The additional evaluation has its own sample, comparison set and metric.
// Keep its order and download separate from all project and checkpoint views.
const evalTabs=$$('[data-cohort]');
const additionalTable=$('.additional-table table');
const additionalRows=$$('tbody tr',additionalTable);
const additionalSort={by:'mean',order:-1};
let activeEval='paper';

function sortAdditional(by,order){
  if(!['mean','completed'].includes(by)||![1,-1].includes(order))return;
  Object.assign(additionalSort,{by,order});
  additionalTable.dataset.order=by;
  $$('[data-additional-sort]').forEach(button=>{
    const sorted=button.dataset.additionalSort===by;
    button.closest('th').setAttribute('aria-sort',sorted?(order>0?'ascending':'descending'):'none');
    $('svg',button).outerHTML=icon(sorted?(order>0?'up':'down'):'sort')
  });
  const sorted=[...additionalRows].sort((a,b)=>order*(+a.dataset[by]- +b.dataset[by]));
  $('tbody',additionalTable).replaceChildren(...sorted)
}
$$('[data-additional-sort]').forEach(button=>button.addEventListener('click',()=>{
  const by=button.dataset.additionalSort;
  sortAdditional(by,additionalSort.by===by?-additionalSort.order:-1)
}));

function switchEvaluation(cohort,writeURL=false){
  const extra=cohort==='additional';
  activeEval=extra?'additional':'paper';
  for(const b of evalTabs){
    const current=b.dataset.cohort===activeEval;
    b.setAttribute('aria-selected',String(current));
    b.tabIndex=current?0:-1;
    document.getElementById(b.getAttribute('aria-controls')).hidden=!current
  }
  $('#additional-board').classList.remove('initially-hidden');
  $('#paper-scope').hidden=extra;
  $('#additional-scope').hidden=!extra;
  $('.downloads').open=false;
  $('.downloads').hidden=extra;
  $('#additional-csv').hidden=!extra;
  if(writeURL&&location.protocol!=='file:'){
    clearTimeout(rankLinkTimer);
    const url=new URL(location);
    if(extra)url.searchParams.set('set','additional');
    else url.searchParams.delete('set');
    if(extra||overviewSort.by===defaultRank)url.searchParams.delete('rank');
    else url.searchParams.set('rank',rankNames[overviewSort.by]);
    url.hash='leaderboard';
    history.replaceState(history.state,'',url)
  }
  schedulePosition()
}
evalTabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>switchEvaluation(tab.dataset.cohort,true));
  tab.addEventListener('keydown',event=>{
    const key=event.key;
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(key))return;
    event.preventDefault();
    const target=key==='Home'?0:key==='End'?evalTabs.length-1:(i+(key==='ArrowRight'?1:-1)+evalTabs.length)%evalTabs.length;
    evalTabs[target].focus({preventScroll:true});
    switchEvaluation(evalTabs[target].dataset.cohort,true)
  })
});
switchEvaluation(new URLSearchParams(location.search).get('set'));
window.addEventListener('popstate',()=>switchEvaluation(new URLSearchParams(location.search).get('set')));
