import {createRequire} from 'node:module'
const axeScript=createRequire(import.meta.url).resolve('axe-core/axe.min.js')
import {openChromium} from './browser.mjs';
import {webkit} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('qa',{recursive:true});
const isWK=process.env.WK==='1',tag=isWK?'webkit':'edge';
const b=await (isWK?webkit.launch({headless:true}):openChromium());
const base=process.env.BASE||pathToFileURL(resolve('dist/index.html')).toString();
const sizes=[320,340,350,351,360,375,380,381,390,414,430,480,510,511,540,600,640,641,660,700,720,768,810,811,820,834,900,960,961,1024,1050,1051,1161,1180,1200,1280,1366,1440,1536,1800,1920,2560];

try{
 for (const locale of ['en','zh']){
  const issues=[];
  const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  p.on('pageerror',e=>issues.push(['page error',e.message]));
  p.on('console',x=>{if(x.type()==='error')issues.push(['console',x.text().slice(0,160)])});
  await p.goto(locale==='en'?base:new URL('zh.html',base).href);await p.evaluate(()=>document.fonts.ready);
  const info=await p.evaluate(()=>Array.from(document.fonts).map(f=>[f.family,f.status]));
  console.log(tag,locale,info);
  for(const width of sizes){
    await p.setViewportSize({width,height:920});
    await p.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    let errors=await p.evaluate(()=>{
      const $=s=>document.querySelector(s);
      const errs=new Set();
      if(document.scrollingElement.scrollWidth>innerWidth+1)errs.add('page > viewport');
      function check(s){
        const el=$(s);
        if(el&&el.offsetHeight&&el.clientWidth>0&&((el.scrollWidth>el.clientWidth+2)||(el.scrollHeight>el.clientHeight+3))){
          errs.add([s,el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight].join('/'))
        }
      }
      const overlap=(s,t)=>{
        const a=$(s).getBoundingClientRect(),b=$(t).getBoundingClientRect();
        if(a.width&&b.width&&Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1){
          errs.add('overlap '+s+' '+t)
        }
      };
      for(const s of ['h1','.language','.mast','.intro h2','.hero-label','.hero-actions','.chapters','.section-head','.steps','.quality-chart','.costs','.explorer-controls','.reading','.data-bar','.links-grid','.paper-top','.mini-film','.wordmark','.topnav','.intro p','.intro h2','.memo','.workbook','.slides','.memo .toolbar','.workbook .toolbar','.slides .toolbar','.steps button','.score-panel','.tabs','.compact-metrics','.header','.briefs','.main'])check(s);
      overlap('.mast .wordmark','.paper-top');
      overlap('.mast .wordmark','.language');
      if(innerWidth>1050){
        overlap('.topnav','.language');overlap('.mast .wordmark','.topnav')
      }
      overlap('.intro h1','.filmstrip');
      overlap('.path-route ol','.path-package');
      overlap('.path-route','.path-records');
      const sequence=[...document.querySelectorAll('.path-art svg')].map(el=>el.getBoundingClientRect())
      for(let i=1;i<sequence.length;i++){
        const prev=sequence[i-1],next=sequence[i]
        if(innerWidth>760?next.left<=prev.right:next.top<=prev.bottom)errs.add('subtask illustration order')
      }
      overlap('.primary','.watch');
      overlap('.client','.artifacts');
      overlap('.work-message p','.artifacts');
      overlap('.workhead','.client');
      overlap('.intro','.filmstrip');
      overlap('#file-title','#file-scope');
      overlap('.file-head>div:first-of-type','.file-head>div:last-of-type');
      ['.inventory','#file-description','.inventory figcaption'].forEach(check);
      overlap('.case-sub','#case-question');
      overlap('#case-project','#copy-case');
      overlap('#case-system','#trace-with');
      for(const s of ['.trace-compare','.numbers','#trace-with','#case-system'])check(s);
      for(const mode of ['ask','request','review']){
        $('.exchange-modes [value="'+mode+'"]').checked=true;
        for(const s of ['.exchange','.exchange-modes','#example-'+mode,'#feedback .feedback-scope'])check(s);
        overlap('.exchange figcaption','.exchange-modes');
        overlap('#example-'+mode+' .exchange-pick','#example-'+mode+' .exchange-answers');
        for(const el of document.querySelectorAll('.exchange label span,#example-'+mode+' p')){
          if(el.clientWidth&&el.scrollWidth>el.clientWidth+2)errs.add('feedback overflow '+mode+' '+el.textContent.slice(0,22));
        }
      }
      $('.exchange-modes [value="ask"]').checked=true;
      for(const el of document.querySelectorAll('.snapshot,.batch-layout,.paper-section,.file-row,.family-label,.file-head>div,.file-count,.matrix-row strong')){
        if(el.offsetWidth&&el.scrollWidth>el.clientWidth+1)errs.add('report overflow '+el.className);
      }
      for(const w of [0,1,2,3]){
        $('[data-work="'+w+'"]').click();
        ['.workbook','.slides','.memo','.workbook .toolbar','.memo .toolbar','.slides .toolbar','.work-message'].forEach(check);
      }
      for(const v of ['overview','project','distribution','resources']){
        $('[data-tab="'+v+'"]').click();
        if($('#board').scrollWidth>$('#board').clientWidth+1)errs.add('overflow '+v+' by '+($('#board').scrollWidth-$('#board').clientWidth));
        ['.opts','.data-bar','.stacked-head','.compact-metrics'].forEach(check);
      }
      $('[data-tab="overview"]').click();
      for(let k of [0,2,3,1]){
        if(k<=1)$('[data-rank="'+k+'"]').click();
        else{
          $('#other-rank').value=String(k);
          $('#other-rank').dispatchEvent(new Event('change'))
        }
        ['#board','.rank-switch','.stacked-head','.compact-metrics','.opts','#rank-options'].forEach(check);
        for(const el of document.querySelectorAll('.mobile-row,.chart-row,.compact-metrics>div,.mobile-focus,.rank-switch button')){
          if(el.scrollWidth>el.clientWidth+1)errs.add('metric overflow '+k+' '+el.className)
        }
      }
      for(const name of ['.division','#project-flow','.project-path','.path-records','.build-method','#expert-review','.batch-layout','.batch-reader','.target-list','.threshold-map','.matrix-row.is-picked','.tool-switch','.tool-view:not([hidden]) table','.validation','.audit-papers','.recovery-path','.stability-plot','.stability-row','.open-projects'])check(name);
      for(const el of document.querySelectorAll('.path-route h4,.path-route p,.path-input,.path-records p,.tool-switch button,.tool-view td,.tool-view th,.outcome-cell,.build-steps li,.review-check summary,.review-check p,.batch-list button,.input-profile h4,.open-projects strong')){
        if(el.offsetWidth&&el.scrollWidth>el.clientWidth+2)errs.add('reading overflow '+el.tagName+' '+el.textContent.trim().slice(0,32))
      }
      const finalLabel=$('.stability-row small');
      if(finalLabel.offsetHeight>parseFloat(getComputedStyle(finalLabel).lineHeight)+2)errs.add('wrapped final label')
      const bars=$('.stability-bars').querySelectorAll('b')
      for(let i=0;i<bars.length-1;i++){
        const x=bars[i].getBoundingClientRect(),y=bars[i+1].getBoundingClientRect()
        if(x.right>y.left+1&&Math.min(x.bottom,y.bottom)>Math.max(x.top,y.top)+1)errs.add('overlap in checkpoint chart')
      }
      $('#compare').click();
      const modal=$('#versus');
      if(modal.scrollWidth>modal.clientWidth+1)errs.add('comparison too wide');
      if(modal.scrollHeight>modal.clientHeight){
        modal.scrollTop=modal.scrollHeight;
        if(modal.scrollTop+modal.clientHeight<modal.scrollHeight-2)errs.add('comparison cut off');
      }
      ['.compare-stats','#comparison'].forEach(check);
      $('#versus').close();
      return [...errs];
    });
    if(errors.length)issues.push([width,errors]);
  }
  await p.setViewportSize({width:1440,height:900});
  if (process.env.BASE) await p.addScriptTag({path:axeScript});
  const violations=await p.evaluate(async()=>{
    if(!window.axe)return [];
    const x=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
    return x.violations.map(v=>[v.id,v.nodes.map(it=>[it.target.join(' '),it.failureSummary.slice(0,240)])])
  })
  const report={engine:tag,locale,fonts:info,sizes,issues,violations}
  fs.writeFileSync('qa/layout-'+tag+'-'+locale+'.json',JSON.stringify(report,null,2))
  if(issues.length||violations.length)process.exitCode=1;
  console.log('issues',JSON.stringify(issues).slice(0,1400))
  console.log('violations',JSON.stringify(violations).slice(0,1250))
  await p.close()
 }
}finally{await b.close()}
