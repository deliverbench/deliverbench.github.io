const map=$('.input-map');
$$('i',map).forEach((el,i)=>el.style.setProperty('--wait',(.0016*i)+'s'));
const inputsObserver=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){
    map.classList.add('visible');inputsObserver.disconnect()
  }
},{threshold:.18});
inputsObserver.observe(map);

function drawScatter(){
  const X=v=>68+v*4.18,Y=v=>452-v*4.18;
  const grid=[0,20,40,60,80,100].map(v=>
    '<path d="M'+X(v)+' 34V452M68 '+Y(v)+'H486" class="gridline"/>'+
    '<text x="'+X(v)+'" y="479">'+v+'</text><text text-anchor="end" x="52" y="'+(Y(v)+5)+'">'+v+'</text>'
  ).join('');
  const dots=projects.map(p=>{
    const record=scoreMap[p.id];
    return agents.map((s,i)=>{
      const x=record.process[i],y=record.final[i];
      const label=p.id+' · '+esc(s.name)+' — '+processScore.title+' '+fmt(x)+tr(', final score ','，最终交付得分 ')+fmt(y);
      return '<circle class="pair-dot '+(y<x?'lower':'higher')+'" data-value="'+p.id+'-'+i+'" cx="'+X(x)+'" cy="'+Y(y)+'" r="6.1"><title>'+label+'</title></circle>'
    }).join('')
  }).join('');
  $('#scatter').innerHTML='<svg viewBox="0 0 520 520" role="img" aria-label="'+tr('Final score against process score for 77 system and project pairs. Select an outcome using the adjacent dropdown.','77 个系统与项目组合的过程得分和最终交付得分。可在旁边的下拉列表中选择结果。')+'" text-anchor="middle">'+
    grid+'<path class="diagonal" d="M68 452L486 34"/><text class="equal" transform="translate(273 223) rotate(-45)">'+tr('Equal scores','两项得分相等')+'</text>'+
    '<text class="axis" x="277" y="511">'+processScore.title+'</text><text class="axis" transform="translate(17 238) rotate(-90)">'+tr('Final delivery score','最终交付得分')+'</text>'+
    dots+'<circle r="10" id="selected-dot"/></svg>';
}
const pairSelect=$('#point-select');
function focusPair(value) {
  const pair=$('[data-value="'+value+'"]');
  const [key,idx]=value.split('-');
  const s=agents[+idx],row=scoreMap[key],proj=project(key);
  const x=row.process[idx],y=row.final[idx];
  pairSelect.value=value;
  for(const attr of ['cx','cy'])$('#selected-dot').setAttribute(attr,pair.getAttribute(attr));
  $('#point-detail').innerHTML='<b>'+esc(proj.title)+'</b><p>'+esc(s.name)+' · '+esc(s.harness)+'</p>'+
      '<div><span>'+processScore.title+' <strong>'+fmt(x)+'</strong></span><span>'+finalScore.title+' <strong>'+fmt(y)+'</strong></span></div>'+
      '<a class="link-btn" href="#cases?project='+key+'&amp;agent='+s.id+'">'+tr('Explore project','查看项目')+' '+icon("arrow")+'</a>'
}
drawScatter();
focusPair('P07-1');
pairSelect.addEventListener('change',()=>focusPair(pairSelect.value));
$('#scatter').addEventListener('pointerover',e=>{
  const dot=e.target.closest('.pair-dot');if(dot&&e.pointerType==='mouse')focusPair(dot.dataset.value)
});
$('#scatter').addEventListener('click',e=>{
  const dot=e.target.closest('.pair-dot');if(dot)focusPair(dot.dataset.value)
});
$$('[data-plot]').forEach(btn=>btn.addEventListener('click',()=>{
  press('[data-plot]',btn);
  $('#means').hidden=btn.dataset.plot!=='means';$('#points').hidden=btn.dataset.plot!=='points'
}));
