// A single motion clock only runs in-view and while the page is active.
function makePlayer({root, button, count, period, label, draw, autoplay=true, restart=true}) {
  let running=autoplay&&!reduced.matches, visible=false, frame=0, previous=0, clock=0;
  function paint() {
    const progress=(clock%period)/period;
    draw(Math.floor(clock/period)%count, progress, running)
  }
  function refresh() {
    button.innerHTML=icon(running?'pause':'play');
    button.setAttribute('aria-label',(running?'Pause ':'Play ')+label);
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
  return {seek,index:()=>Math.floor(clock/period)%count};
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
    root:$('.stage'),button:$('.motion-button'),count:4,period:3450,label:'illustration',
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
  phases.forEach((btn,i)=>btn.addEventListener('click',()=>hero.seek(i)))
}
initHero();

function initWorkbench(){
  const root=$('.workbench');
  const steps=$$('[data-work]');
  const scripts=[
    ['Client brief','“Plan a review of three sites. Allow two days per site.”','The agent calculates the duration once and carries the result into three files.'],
    ['New client message','“Please include a fourth site in the review.”','All three files still agree on six days. They now share the same outdated assumption.'],
    ['Partial revision','The workbook now allows eight days.','The memo and slides still promise six. A correct calculation has yet to reach the people who will act on it.'],
    ['Final handoff','Four sites. Eight days. All three files agree.','The agent has traced the change through the calculation, the written scope and the timeline. The client can now use them together.']
  ];
  let shown=-1;
  const work=makePlayer({
    root,button:$('.bench-play'),count:4,period:5700,label:'workflow',restart:false,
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
        $('.doc-state',el).textContent=status;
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
  $('.bench-next').addEventListener('click',()=>work.seek(work.index()+1))
}
initWorkbench();
