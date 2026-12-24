const isZh=document.documentElement.lang==='zh-CN';
const tr=(en,zh)=>isZh?zh:en;
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
const {results: research, projects, film} = JSON.parse($('#research-data').textContent);
const agents = research.systems, scoreMap = research.scores;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 760px)');
const icon = key => '<svg class="i i-'+key+'" aria-hidden="true"><use href="#ico-'+key+'"/></svg>';
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt = n => n.toFixed(2);
const signed = n => (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2);
const pointFmt = n => Number.isInteger(n) ? String(n) : fmt(n);
const project = id => projects.find(x => x.id===id);
const systemHTML = s => '<div class="system"><img width="29" height="29" alt="" src="assets/models/'+s.logo+'"><div>'+esc(s.name)+'<small>'+esc(s.harness)+'</small></div></div>';
function press(selector, current) {
  $$(selector).forEach(el => el.setAttribute('aria-pressed',String(el===current)));
}
function scrollToEl(el) {
  el.scrollIntoView({behavior: reduced.matches?'instant':'smooth',block:'start'});
}
let noticeTimer;
function notify(txt) {
  const tag=$('#toast');
  tag.textContent=txt;tag.classList.add('on');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>tag.classList.remove('on'),2500);
}
async function copyText(text,success) {
  try {
    if(!navigator.clipboard) throw new Error();
    await navigator.clipboard.writeText(text);
  } catch {
    const box=document.createElement('textarea');
    const focus=document.activeElement;
    box.value=text;box.style.cssText='position:fixed;bottom:0;left:0;opacity:0.01';
    document.body.append(box);box.select();
    const copied=document.execCommand('copy');
    box.remove();focus?.focus({preventScroll:true});
    if(!copied){window.prompt(tr('Copy the selected text','请复制选中的文字'),text);return}
  }
  notify(success)
}
$('#copy-bib').addEventListener('click',()=>copyText($('#bib').textContent,tr('BibTeX copied','已复制 BibTeX')));

const navButton=$('.menu'), navBar=$('#topnav');
if(location.protocol==='file:'){
  // A local WebKit download link can open the CSV over the current page.
  const script=document.createElement('script');
  script.deliver=files=>{
    for(const a of $$('a[download][href^="data/"]')){
      const name=a.getAttribute('href').slice(5).split('?')[0];
      if(!Object.hasOwn(files,name))continue;
      const type=name.endsWith('.csv')?'text/csv;charset=utf-8':'text/plain;charset=utf-8';
      a.href=URL.createObjectURL(new Blob([files[name]],{type}));
      a.download=name
    }
    script.remove()
  };
  script.src='data/downloads.js';
  document.head.append(script)
}
// Reuse the desktop topics as an accordion in the compact navigation.
const mobileTopics=[];
function expandTopic(chosen){
  mobileTopics.forEach(({toggle,panel})=>{
    panel.hidden=toggle!==chosen;
    toggle.setAttribute('aria-expanded',String(toggle===chosen))
  })
}
for(const group of $$('.rail .topics')){
  const link=$('[data-link="'+group.dataset.section+'"]',navBar);
  const toggle=document.createElement('button'),panel=document.createElement('div');
  panel.id='nav-'+group.dataset.section;
  panel.className='mobile-topics';panel.hidden=true;
  toggle.className='topic-toggle';toggle.innerHTML=icon('chev');
  toggle.setAttribute('aria-label',tr(link.textContent+' topics',link.textContent+'小节'));
  toggle.setAttribute('aria-controls',panel.id);
  toggle.setAttribute('aria-expanded','false');
  for(const a of $$('a',group)){
    const item=document.createElement('a');
    item.href=a.getAttribute('href');item.textContent=a.textContent;
    panel.append(item)
  }
  link.after(toggle,panel);
  mobileTopics.push({toggle,panel});
  toggle.addEventListener('click',()=>expandTopic(panel.hidden?toggle:null))
}
function menu(open) {
  if(open)navBar.scrollTop=0;
  else expandTopic(null);
  navButton.setAttribute('aria-expanded',String(open));
  navButton.setAttribute('aria-label',open?tr('Close menu','关闭菜单'):tr('Open menu','打开菜单'));
  navButton.innerHTML=icon(open?'close':'menu');
  navBar.classList.toggle('visible',open)
}
navButton.addEventListener('click',event=>{
  const open=!navBar.classList.contains('visible');
  menu(open);
  if(open&&event.detail===0)$('a',navBar).focus({preventScroll:true});
});
document.addEventListener('focusin',event=>{
  if(navBar.classList.contains('visible')&&!navBar.contains(event.target)&&event.target!==navButton)menu(false);
});
document.addEventListener('click',e=>{
  if(navBar.classList.contains('visible')&&!e.composedPath().includes(navButton)
      &&(!navBar.contains(e.target)||e.target.closest('a')))menu(false);
  const csv=$('.downloads');
  if(csv.open&&(!csv.contains(e.target)||e.target.closest('a')))csv.open=false;
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(navBar.classList.contains('visible')){menu(false);navButton.focus()}
  const csv=$('.downloads');
  if(csv.open){csv.open=false;$('summary',csv).focus()}
});
const sections=$$('.part'), links=$$('[data-link]'), progress=$('#reading-progress');
const topicGroups=$$('.topics').map(group=>({
  section:group.dataset.section,
  links:$$('a',group).map(a=>({a,section:document.getElementById(a.dataset.topic)}))
}));
function updateTopics(id){
  for(const group of topicGroups) {
    let active;
    if(id===group.section)active=group.links.filter(t=>t.section.getBoundingClientRect().top<Math.min(innerHeight*.37,275)).pop()||group.links[0];
    group.links.forEach(t=>{
      if(t===active)t.a.setAttribute('aria-current','location');
      else t.a.removeAttribute('aria-current')
    })
  }
}
let pending=false;
function updatePosition() {
  pending=false;
  const current=sections.filter(x=>x.getBoundingClientRect().top<Math.min(innerHeight*.37,275)).pop();
  const scrolled=document.scrollingElement;
  const height=scrolled.scrollHeight-innerHeight;
  const id=scrollY>height-3?'resources':current?.id;
  links.forEach(a=>{
    if(a.dataset.link===id)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current')
  });
  updateTopics(id);
  progress.style.transform='scaleX('+Math.min(1,scrollY/Math.max(1,height))+')'
}
function schedulePosition() {
  if(!pending){pending=true;requestAnimationFrame(updatePosition)}
}
window.addEventListener('scroll',schedulePosition,{passive:true});
window.addEventListener('resize',()=>{schedulePosition();if(innerWidth>1050)menu(false)});
window.addEventListener('load',updatePosition);
updatePosition();

const filmDialog=$('#film'), movie=$('#film video'), tracks={};
let lastOpener;
function showDialog(element,from=document.activeElement) {
  lastOpener=from;
  element.showModal();
  document.documentElement.classList.add('modal-open');
  $('button[data-close]',element).focus({preventScroll:true})
}
$$('dialog').forEach(d=>{
  $('[data-close]',d).addEventListener('click',()=>d.close());
  d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const {top,bottom,left,right}=d.getBoundingClientRect();
    if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)d.close()
  });
  d.addEventListener('close',()=>{
    document.documentElement.classList.remove('modal-open');
    if(d===filmDialog)movie.pause();
    lastOpener?.focus({preventScroll:true})
  })
});
function initCaptions() {
  if(tracks.en||!window.VTTCue)return;
  ['en','zh'].forEach((lang,index)=>{
    const track=movie.addTextTrack('subtitles',lang==='en'?'English':'中文',lang);
    track.mode='hidden';
    film.captions.forEach(([a,b,...texts])=>{
      const cue=new VTTCue(a,b,texts[index]);
      cue.line=-2;cue.size=93;
      track.addCue(cue);
    });
    track.mode='disabled';tracks[lang]=track
  });
}
// The inline player reserves its own subtitle row so numeric labels stay readable.
// Browser-native full screen takes over subtitle placement when the video is detached.
function nativeFullScreen(){
  return document.fullscreenElement===movie||document.webkitFullscreenElement===movie||movie.webkitDisplayingFullscreen
}
function renderCaption() {
  const lang=$('#cc').value;
  const row=$('#film-caption');
  row.hidden=lang==='off'||nativeFullScreen();
  if(row.hidden)return;
  const cue=film.captions.find(([a,b])=>movie.currentTime>=a&&movie.currentTime<b);
  const txt=cue?cue[lang==='en'?2:3]:'';
  row.lang=lang==='en'?'en':'zh-CN';
  if(row.textContent!==txt)row.textContent=txt
}
function setCaptions() {
  const lang=$('#cc').value;
  for(const [key,track] of Object.entries(tracks)){
    const mode=key===lang?(nativeFullScreen()?'showing':'hidden'):'disabled';
    if(track.mode!==mode)track.mode=mode
  }
  renderCaption()
}
$('#cc').addEventListener('change',setCaptions);
movie.textTracks.addEventListener('change',()=>{
  const active=Object.entries(tracks).find(([_,t])=>t.mode==='showing');
  if(active){$('#cc').value=active[0];setCaptions()}
  else if(nativeFullScreen()&&Object.values(tracks).every(t=>t.mode==='disabled'))$('#cc').value='off'
});
document.addEventListener('fullscreenchange',setCaptions);
movie.addEventListener('webkitbeginfullscreen',setCaptions);
movie.addEventListener('webkitendfullscreen',setCaptions);
movie.addEventListener('seeked',renderCaption);
movie.addEventListener('timeupdate',renderCaption);
function playMovie() {
  movie.play().catch(()=>{
    if(filmDialog.open&&movie.error)$('.film-options a').textContent=tr('Open the MP4 in a video player','在播放器中打开 MP4');
  })
}
$$('[data-film]').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!filmDialog.showModal)return;
  e.preventDefault();
  showDialog(filmDialog,a);initCaptions();setCaptions();
  if(movie.ended)movie.currentTime=0;
  playMovie()
}));
$$('[data-seek]').forEach(btn=>btn.addEventListener('click',()=>{
  const start=+btn.dataset.seek;
  movie.currentTime=start===0?0:start+.74;renderCaption();playMovie()
}));
movie.addEventListener('timeupdate',()=>{
  const buttons=$$('[data-seek]');
  const current=buttons.filter(b=>+b.dataset.seek<=movie.currentTime).pop();
  press('[data-seek]',current)
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)movie.pause()});
