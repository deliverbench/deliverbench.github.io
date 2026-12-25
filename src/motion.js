// A single motion clock only runs in-view and while the page is active.
function makePlayer({root, button, count, period, label, draw, autoplay=true, restart=true}) {
  let running=autoplay&&!reduced.matches, visible=false, frame=0, previous=0, clock=0;
  function paint() {
    const progress=(clock%period)/period;
    draw(Math.floor(clock/period)%count, progress, running)
  }
  function refresh() {
    button.innerHTML=icon(running?'pause':'play');
    button.setAttribute('aria-label',(running?tr('Pause ','暂停'):tr('Play ','播放'))+label);
    root.classList.toggle('running',running);
    paint();schedule()
  }
  function step(now) {
    frame=0;
    const diff=previous===0?0:Math.min(now-previous,100);
    previous=now;
    clock+=diff;
    if(clock>=count*period) {
      if(!restart){clock=count*period-.01;running=false;refresh();return}
      clock%=count*period;
    }
    paint();schedule()
  }
  function schedule() {
    const active=visible&&running&&!document.hidden&&!document.querySelector('dialog[open]');
    if(active&&!frame)frame=requestAnimationFrame(step);
    if(!active){cancelAnimationFrame(frame);frame=0;previous=0}
  }
  function seek(index, play=false) {
    clock=((index+count)%count)*period;running=play;previous=0;refresh()
  }
  button.addEventListener('click',()=>{
    if(!running&&clock>=count*period-1)clock=0;
    running=!running;refresh()
  });
  reduced.addEventListener('change',()=>{if(reduced.matches){running=false;refresh()}});
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;schedule()
  },{threshold:0,rootMargin:'-4% 0px'});
  observer.observe(root);
  document.addEventListener('visibilitychange',schedule);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  refresh();
  return {seek,index:()=>Math.floor(clock/period)%count,running:()=>running};
}

function initHero(){
  const path=$('#route'), light=$('#beacon'), trail=$('#path-live');
  const dash=path.cloneNode();
  dash.removeAttribute('id');trail.append(dash);
  const length=path.getTotalLength();
  // Stops on the illustrated path, in the illustration’s native coordinate space.
  const stops=[[869,826],[941,756],[528,627],[804,426],[733,342]];
  let last=0;
  const points=stops.map(([x,y])=>{
    let best=Infinity,index=last;
    for(let p=last;p<length;p+=1){
      const pos=path.getPointAtLength(p);
      const dist=(pos.x-x)**2+(pos.y-y)**2;
      if(dist<best){index=p;best=dist}
    }
    last=index+1;return index
  });
  const phases=$$('.chapters button'),labels=$$('.tag');
  let active=-1;
  const hero=makePlayer({
    root:$('.stage'),button:$('.motion-button'),count:4,period:3450,label:tr('illustration','项目演示'),
    draw(k,p,playing){
      if(active!==k){
        active=k;
        press('.chapters button',phases[k]);
        labels.forEach((el,i)=>el.classList.toggle('shown',k===i));
      }
      const smooth=Math.min(1,Math.max(0,(p-.35)/.62));
      const u=smooth*smooth*(3-2*smooth);
      const d=points[k]+(points[k+1]-points[k])*u;
      const at=path.getPointAtLength(d);
      const opacity=(k===3?Math.min(1,(1-p)*6):k===0?Math.min(1,p*7):1);
      light.setAttribute('transform','translate('+at.x+' '+at.y+')');
      light.style.opacity=String(playing?opacity:1);
      dash.style.strokeDasharray=d+' '+length;
      dash.style.opacity=String(opacity*.83);
      phases[k].style.setProperty('--progress',playing?String(Math.max(p,.095)):'1')
    }
  });
  phases.forEach((btn,i)=>btn.addEventListener('click',()=>hero.seek(i)));
  return hero
}
const heroPlayer=initHero();

// Trace how earlier files reach the final handoff once, as the diagram enters view.
if(!reduced.matches){
  const pathEntry=new IntersectionObserver(([entry],observer)=>{
    if(entry.intersectionRatio<.34)return;
    entry.target.classList.add('show-handoff');
    observer.disconnect()
  },{threshold:.34});
  pathEntry.observe($('.path-route'))
}

function initWorkbench(){
  const root=$('.workbench');
  const steps=$$('[data-work]');
  const scripts=isZh?[
    ['客户需求','“请安排三处场地的现场评审，每处两天。”','智能体算出总工期，将同一个结果写入三份文件。'],
    ['客户新消息','“请再加一处场地，一共四处。”','三份文件仍然一致，都写着六天。但它们依据的场地数量已经过时。'],
    ['局部修订','日程表已将工期改为八天。','评审说明和演示文稿上依然写着六天。计算结果已经修正，执行团队看到的却还是旧安排。'],
    ['最终交付','四处场地，共八天。三份文件全部更新。','从计算表、工作范围说明到评审时间表，智能体逐一修订了受影响的内容。客户现在可以配套使用这些文件。']
  ]:[
    ['Client brief','“Plan a review of three sites. Allow two days per site.”','The agent calculates the duration once and carries the result into three files.'],
    ['New client message','“Please include a fourth site in the review.”','All three files still agree on six days. They now share the same outdated assumption.'],
    ['Partial revision','The workbook now allows eight days.','The memo and slides still promise six. A correct calculation has yet to reach the people who will act on it.'],
    ['Final handoff','Four sites. Eight days. All three files agree.','The agent has traced the change through the calculation, the written scope and the timeline. The client can now use them together.']
  ];
  let shown=-1;
  const work=makePlayer({
    root,button:$('.bench-play'),count:4,period:5700,label:tr('workflow','项目流程'),restart:false,
    draw(k,p,playing){
      steps[k].style.setProperty('--progress',playing?String(p):'1');
      if(shown===k)return;
      shown=k;root.dataset.phase=String(k);
      const [who,says,comment]=scripts[k];
      $('#who').textContent=who;$('#says').textContent=says;$('#comment').textContent=comment;
      press('[data-work]',steps[k]);
      $$('[data-artifact]',root).forEach(el=>{
        const idx=+el.dataset.artifact;
        const revised=k===3||(k===2&&idx===0);
        const status=k===0?'Draft':revised?'Revised':'Outdated';
        el.setAttribute('data-state',status);
        $('.doc-state',el).textContent=tr(status,{Draft:'初稿',Revised:'已修订',Outdated:'待更新'}[status]);
        $$('[data-number]',el).forEach(n=>{
          const val=String((revised?4:3)*(n.dataset.number==='sites'?1:2));
          if(n.textContent!==val&&!reduced.matches)n.animate([{backgroundColor:'#ffd47e',color:'#502a09'},{backgroundColor:'transparent'}],{duration:1100});
          n.textContent=val
        })
      })
    }
  });
  steps.forEach((el,i)=>el.addEventListener('click',()=>work.seek(i)));
  $('.bench-back').addEventListener('click',()=>work.seek(work.index()-1));
  $('.bench-next').addEventListener('click',()=>work.seek(work.index()+1));
  return work
}
const workPlayer=initWorkbench();
