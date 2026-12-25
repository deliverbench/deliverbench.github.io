// Follow a selected project through its input batches and into the case explorer.
const batchControls=$$('[data-batch]'), toolViews=$$('[data-harness]');
function chooseStudy(buttons, selected) {
  if(!buttons.includes(selected))return;
  if(buttons===batchControls)$('#batch-project').value=selected.dataset.batch;
  buttons.forEach(button=>{
    button.setAttribute('aria-pressed', String(button===selected));
    document.getElementById(button.getAttribute('aria-controls')).hidden=button!==selected
  })
}
for (const group of [batchControls,toolViews]) {
  group.forEach((button,i)=>{
    button.addEventListener('click',()=>chooseStudy(group,button));
    button.addEventListener('keydown',event=>{
      const n=group.length;
      const next=({ArrowRight:(i+1)%n,ArrowDown:(i+1)%n,ArrowLeft:(i+n-1)%n,
        ArrowUp:(i+n-1)%n,Home:0,End:n-1})[event.key];
      if(!Number.isInteger(next))return;
      event.preventDefault();chooseStudy(group,group[next]);group[next].focus({preventScroll:true})
    })
  })
}
$('#file-timeline').addEventListener('click',()=>{
  chooseStudy(batchControls,batchControls.find(b=>b.dataset.batch===fileScope.value))
});
$('#batch-project').addEventListener('change',event=>{
  chooseStudy(batchControls,batchControls.find(b=>b.dataset.batch===event.target.value))
});
$('#unit-toggle').addEventListener('click',()=>$('#units').classList.toggle('resolved'));

// Narrow layouts present one system at a time. Wide layouts keep the 99 links
// in reading order and provide direction-key traversal as well as a skip link.
const matrixSystem=$('#matrix-system'), matrixRows=$$('[data-matrix]');
const matrixPreview=$('#matrix-preview'), singleMatrix=matchMedia('(max-width: 840px)');
function setMatrixSystem() {
  matrixRows.forEach(row=>row.classList.toggle('is-picked',row.dataset.matrix===matrixSystem.value));
  matrixPreview.textContent=''
}
matrixSystem.addEventListener('change',setMatrixSystem);
setMatrixSystem();
matrixRows.forEach((row,y)=>{
  const model=agents.find(s=>s.id===row.dataset.matrix);
  const cells=$$('.outcome-cell',row);
  cells.forEach((cell,x)=>{
    const p=project(cell.dataset.project);
    const highlight=()=>{
      matrixPreview.textContent=p.id+' · '+p.title+'  /  '+model.name+'  ·  '+cell.dataset.value;
      $$('.matrix [data-lit]').forEach(el=>el.removeAttribute('data-lit'));
      row.setAttribute('data-lit','');
      $('.matrix-heading').children[x+1].setAttribute('data-lit','')
    };
    cell.addEventListener('focus',highlight);
    cell.addEventListener('pointerenter',highlight);
    cell.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
      const mobile=singleMatrix.matches, hi=cells.length-1;
      const keys=mobile?
        {ArrowDown:[y,x+1],ArrowUp:[y,x-1],Home:[y,0],End:[y,hi]}:
        {ArrowDown:[y+1,x],ArrowUp:[y-1,x],ArrowRight:[y,x+1],ArrowLeft:[y,x-1],Home:[y,0],End:[y,hi]};
      if(!Object.hasOwn(keys,e.key))return;
      const [a,b]=keys[e.key];
      e.preventDefault();
      matrixRows[a]?.querySelectorAll('.outcome-cell')[b]?.focus()
    })
  })
});
function clearHighlight(){
  if($('.matrix').matches(':focus-within'))return;
  matrixPreview.textContent='';
  $$('.matrix [data-lit]').forEach(el=>el.removeAttribute('data-lit'))
}
$('.matrix').addEventListener('pointerleave',clearHighlight);
$('.matrix').addEventListener('focusout',()=>requestAnimationFrame(clearHighlight));

function studyChoice(){
  return {
    project:batchControls.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.batch,
    view:toolViews.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.harness,
    exchanges:$$('.exchange input:checked').map(input=>[input.name,input.value]),
    resolved:$('#units').classList.contains('resolved'),matrix:matrixSystem.value
  }
}
function restoreStudy(choice){
  if(!choice)return;
  chooseStudy(batchControls,batchControls.find(b=>b.dataset.batch===choice.project));
  chooseStudy(toolViews,toolViews.find(b=>b.dataset.harness===choice.view));
  for(const input of $$('.exchange input')){
    if(choice.exchanges?.some(([name,value])=>name===input.name&&value===input.value))input.checked=true
  }
  $('#units').classList.toggle('resolved',!!choice.resolved);
  if(agents.some(a=>a.id===choice.matrix))matrixSystem.value=choice.matrix;
  setMatrixSystem()
}
