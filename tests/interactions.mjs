import {createRequire} from 'node:module'
const axeScript=createRequire(import.meta.url).resolve('axe-core/axe.min.js')
import {openChromium} from './browser.mjs'
import {webkit} from 'playwright-core'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const wk=process.env.WK==='1';
const tag=(wk?'webkit':'edge')+(process.env.BASE?'-web':'-file')
const base=process.env.BASE||pathToFileURL(resolve('dist/index.html')).toString();
const b=await(wk?webkit.launch({headless:true}):openChromium());
const json=JSON.parse(fs.readFileSync('data/results.json'))
const projects=JSON.parse(fs.readFileSync('data/projects.json'))
const tests=[],issues=[],alerts=[],steps=[];
const add=(name,value)=>{tests.push({name,value});console.log('+',name,typeof value==='object'?JSON.stringify(value).slice(0,120):value??'')}
const dir='qa/'+tag
fs.mkdirSync(dir,{recursive:true})
const init=async(viewport={width:1440,height:920},reduce=true)=>{
  const p=await b.newPage({viewport,reducedMotion:reduce?'reduce':'no-preference',acceptDownloads:true})
  p.setDefaultTimeout(Number(process.env.DB_TEST_TIMEOUT_MS)||5000)
  p.on('pageerror',error=>issues.push([p.url(),error.message]))
  p.on('console',x=>{if(x.type()==='error')issues.push([p.url(),x.text().slice(0,240)])});
  p.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin)issues.push(['third-party fetch',r.url()])});
  await p.goto(base)
  await p.evaluate(()=>document.fonts.ready);
  return p
}
const click=(p,sel)=>p.locator(sel).first().click({timeout:Number(process.env.DB_TEST_TIMEOUT_MS)||3600})
const sshot=async(p,n,loc='')=>{
  if(loc)await p.locator(loc).first().screenshot({path:dir+'/'+n+'.png'})
  else await p.screenshot({path:dir+'/'+n+'.png'})
}
const checkAxe=async(p,part)=>{
  if(!process.env.BASE||wk)return;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:axeScript})
  const violations=await p.evaluate(async()=>{const x=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return x.violations.map(v=>[v.id,v.nodes.slice(0,6).map(it=>[it.target.join(' '),it.failureSummary])])})
  if(violations.length)alerts.push([part,violations])
}
try {
 const p=await init()
 add('Title and local asset load',[await p.title(),await p.evaluate(()=>[...document.images].filter(img=>!img.naturalWidth).length)])
 assert(await p.locator('.motion-button').getAttribute('aria-label')==='Play illustration')
 assert.equal(await p.locator('#board tbody tr').count(),9)
 await sshot(p,'home')
 await click(p,'[data-step="2"]')
 assert.equal(await p.locator('.tag.shown').innerText(),'Revise files')
 await click(p,'.motion-button')
 await p.waitForFunction(()=>document.querySelector('.motion-button').getAttribute('aria-label').includes('Pause'))
 await click(p,'.motion-button')
 add('Reduced motion, manual selection and pause')
 await click(p,'.hero-actions .primary')
 assert.equal((await p.evaluate(()=>location.hash)),'#leaderboard')
 assert((await p.locator('#leader-title').boundingBox()).y>60)
 assert.equal(await p.locator('#topnav [data-link="motivation"]').innerText(),'Project workflow')
 assert.equal(await p.locator('.edition').count(),0)
 const expected=Object.values(json.scores)
 const verifyRates=async()=>{
   const values=await p.locator('#board tbody tr').evaluateAll(rows=>rows.map(row=>({
     name:row.querySelector('.system div').firstChild.nodeValue,
     rates:[...row.querySelectorAll('.rate')].map(el=>el.textContent),
     counts:[...row.querySelectorAll('.count')].map(el=>el.textContent)
   })))
   assert.equal(values.length,json.systems.length)
   for(const row of values){
     const index=json.systems.findIndex(s=>s.name===row.name)
     const passed=expected.filter(r=>r.final[index]>=75).length
     const tasks=expected.flatMap(r=>r.checkpoints[index]).filter(v=>v>=90).length
     assert.deepEqual(row.counts,[passed+'/11',tasks+'/156'])
     assert.deepEqual(row.rates,[(100*passed/11).toFixed(1)+'%',(100*tasks/156).toFixed(1)+'%'])
   }
 }
 await verifyRates()
 assert.equal(await p.locator('#leaderboard time').count(),0)
 assert.doesNotMatch(await p.innerText('#leaderboard'),/24 Dec 2026|2026-12-24/)
 assert.equal(await p.getAttribute('[data-rank="0"]','aria-pressed'),'true')
 assert.equal(await p.getAttribute('#board th:nth-child(3)[scope="col"]','aria-sort'),'descending')
 const order=json.systems.slice().sort((a,b)=>b.projectsPassed-a.projectsPassed||b.final-a.final)
 assert.deepEqual(await p.locator('#board .system div').evaluateAll(list=>list.map(el=>el.firstChild.nodeValue)),order.map(s=>s.name))
 assert(await p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#board td.ordered .rate')).fontSize)>parseFloat(getComputedStyle(document.querySelector('#board td:nth-child(4)')).fontSize)))
 assert.deepEqual(await p.locator('#board .rank b').allTextContents(),['1','2','2','4','4','6','6','6','6'])
 assert.equal(await p.locator('#board tbody tr:first-child td.ordered .rate').textContent(),'36.4%')
 await sshot(p,'pass-rate','#leaderboard')
 if(process.env.BASE){
   await click(p,'[data-rank="1"]')
   await p.waitForURL(url=>url.searchParams.get('rank')==='final')
   await p.reload()
   assert.equal(await p.getAttribute('[data-rank="1"]','aria-pressed'),'true')
   assert.equal(await p.locator('#board tbody tr:first-child td.ordered').innerText(),'69.79')
   await verifyRates()
   await click(p,'[data-rank="0"]')
   await p.waitForURL(url=>!url.searchParams.has('rank'))
   await p.reload()
   assert.equal(await p.locator('[data-rank="0"]').getAttribute('aria-pressed'),'true')
 }
 await click(p,'[data-layout="chart"]')
 assert.equal(await p.locator('.chart-row .count').first().textContent(),'4/11')
 assert.equal(await p.locator('.chart-row .rate').first().textContent(),'36.4%')
 await p.selectOption('#other-rank','2')
 assert.equal(await p.locator('.chart-row .rate').first().textContent(),'17.3%')
 await click(p,'[data-layout="table"]')
 await click(p,'[data-rank="1"]')
 add('Final scores, both pass rates, counts and shared ranks verified')
 for(const id of ['overview','distribution','project','resources']){
   await click(p,'[data-tab="'+id+'"]');
   if(id==='project'){
     assert.equal(await p.locator('[aria-sort="descending"] [data-sort="1"]').count(),1)
     await p.selectOption('#board-project','P11')
   }
   if(id==='distribution')await sshot(p,'distribution','#leaderboard')
   const count=await p.locator('#board [data-sort]').count()
   for(let i=0;i<count;i++){
    for(let j=0;j<2;j++){
      await click(p,'#board [data-sort="'+i+'"]');
      const stats=await p.evaluate(i=>{
        const x=document.querySelector('[data-sort="'+i+'"]').parentNode.getAttribute('aria-sort');
        const vals=[...document.querySelectorAll('#board tbody tr')].map(tr=>{
          const n=tr.children[i+2].innerText;
          return n==='Yes'?1:n==='No'?0:parseFloat(n)
        });
        return {x,vals,order:vals.every((n,k)=>k===0||(x==='descending'?vals[k-1]>=n:vals[k-1]<=n))}
      },i);
      assert(stats.order,JSON.stringify(stats))
    }
   }
   await click(p,'[data-layout="chart"]');
   assert.equal(await p.locator('.chart-row').count(),9);
   if(id==='overview')await click(p,'[data-rank="0"]')
   else await p.selectOption('#board-metric','0')
   await click(p,'#direction')
   await click(p,'[data-layout="table"]');
   if(id==='distribution'){
     for (const field of ['process','checkpoints','final']){
       await p.selectOption('#board-distribution',field)
       assert.equal(await p.locator('#board [data-sort]').count(),5)
       const records=await p.locator('#board tbody tr').evaluateAll(rows=>rows.map(row=>[
         row.querySelector('.system div').firstChild.nodeValue,
         [...row.querySelectorAll('td:not(.rank)')].map(td=>td.innerText)
       ]))
       for(const [name,values] of records){
         const idx=json.systems.findIndex(s=>s.name===name)
         const series=Object.values(json.scores).flatMap(p=>p[field][idx]).sort((a,b)=>a-b)
         assert.deepEqual(values,[0,1,2,3,4].map(k=>{
           const t=(series.length-1)*k/4, a=series[Math.floor(t)], b=series[Math.ceil(t)]
           return (a+(b-a)*(t%1)).toFixed(2)
         }))
       }
     }
   }
   add('Bidirectional sorting and chart '+id,count)
 }
 await click(p,'[data-tab="overview"]');
 await click(p,'#compare')
 await p.locator('#versus[open]').waitFor()
 assert.equal(await p.locator('.mini-row').count(),11)
 assert.deepEqual(await p.locator('.compare-stats .rate').allTextContents(),['36.4%','18.2%','17.3%','13.5%'])
 await p.selectOption('#agent-b','5')
 await click(p,'#swap')
 assert.equal(await p.inputValue('#agent-a'),'5')
 await sshot(p,'comparison')
 await checkAxe(p,'comparison')
 await p.keyboard.press('Escape')
 assert(await p.locator('#versus').isHidden())
 add('Comparison and Escape')
 for(const file of ['leaderboard','projects','checkpoints']){
   await click(p,'.downloads summary');
   const downloaded=p.waitForEvent('download');
   await click(p,'.downloads a:is([href^="data/'+file+'.csv"],[download="'+file+'.csv"])')
   const dl=await downloaded
   await dl.saveAs(dir+'/'+file+'.csv')
   assert.deepEqual(fs.readFileSync('dist/data/'+file+'.csv'),fs.readFileSync(dir+'/'+file+'.csv'))
 }
 const projectDownload=p.waitForEvent('download')
 await click(p,'.links-grid a[download]')
 assert.deepEqual(fs.readFileSync(await (await projectDownload).path()),fs.readFileSync('dist/data/projects.csv'))
 add('All three CSV files and the project download in Resources are byte-identical')
 for(let k=0;k<4;k++){
   await click(p,'[data-work="'+k+'"]')
   const values=await p.locator('[data-number="days"]').allTextContents()
   assert.deepEqual(values,k===2?['8','6','6']:k===3?['8','8','8']:['6','6','6'])
   if(k===2)await sshot(p,'workbench','.workbench')
 }
 add('Four workflow states, correct dependencies')
 await p.selectOption('#file-scope','P04')
 assert.equal(await p.innerText('#file-total-in'),'88')
 assert.equal(await p.innerText('#file-total-out'),'23')
 await p.locator('.file-family').filter({has:p.locator('[data-extension="dwg"]')}).locator('summary').press('Enter')
 assert.equal(await p.innerText('[data-extension="dwg"] .fileInputs b'),'2')
 await sshot(p,'files','.inventory')
 await click(p,'#stability a.inline-link')
 await p.waitForFunction(()=>document.querySelector('#case-project').value==='P11')
 assert.equal(await p.inputValue('#case-system'),'0')
 await p.reload()
 await p.waitForFunction(()=>document.querySelector('#case-project').value==='P11')
 assert.equal(await p.inputValue('#case-system'),'0')
 assert.equal(await p.inputValue('#trace-with'),'1')
 assert.equal(await p.locator('#case-table li .series-b').count(),15)
 await sshot(p,'stability','.case-scores')
 await p.selectOption('#trace-with','')
 assert.equal(await p.locator('.tpt.second').count(),0)
 await p.selectOption('#trace-with','2')
 assert.equal(await p.locator('.tpt.second').count(),15)
 assert.match(await p.innerText('#case-note'),/Doubao Seed Evolving/)
 assert.doesNotMatch(await p.innerText('#case-note'),/Claude Opus/)
 assert.equal(await p.locator('#trace-with option').count(),9)
 assert.equal(await p.locator('#trace-with option[value="0"],#trace-with option:disabled').count(),0)
 await p.selectOption('#case-project','P02')
 assert.equal(await p.inputValue('#trace-with'),'2')
 assert.deepEqual(await p.locator('#curve .tick[text-anchor="middle"]').allTextContents(),
   [...Array.from({length:13},(_,i)=>'T'+String(i+1).padStart(2,'0')),'Final'])
 assert.equal(await p.locator('.final-point').count(),2)
 assert.equal(await p.locator('.final-link').count(),2)
 assert.equal(await p.inputValue('#stage-range'),'14')
 assert.deepEqual(await p.locator('#checkpoint b').allTextContents(),[0,2].map(i=>json.scores.P02.final[i].toFixed(2)))
 await p.locator('#stage-range').press('ArrowLeft')
 assert.match(await p.innerText('#checkpoint'),/^T13/)
 await p.locator('#curve .final-tick').click()
 assert.match(await p.innerText('#checkpoint'),/^Final/)
 await p.locator('#stage-range').press('Home')
 await p.locator('#stage-range').press('ArrowRight')
 await p.selectOption('#case-system','5')
 assert.equal(await p.inputValue('#trace-with'),'2')
 assert.equal(await p.inputValue('#stage-range'),'2')
 await p.selectOption('#case-system','2')
 assert.equal(await p.inputValue('#trace-with'),'5')
 assert.equal(await p.inputValue('#stage-range'),'2')
 assert.deepEqual(await p.locator('#checkpoint b').allTextContents().then(xs=>xs.map(Number)),[2,5].map(i=>+json.scores.P02.checkpoints[i][1].toFixed(2)))
 await p.selectOption('#trace-with','0')
 assert.equal(await p.inputValue('#trace-with'),'0')
 const target='#cases?project=P02&agent='+json.systems[2].id+'&compare=gpt&step=2'
 await p.waitForURL(url=>url.hash===target)
 await p.reload()
 assert.equal(await p.inputValue('#case-system'),'2')
 assert.equal(await p.inputValue('#trace-with'),'0')
 assert.equal(await p.inputValue('#stage-range'),'2')
 await p.selectOption('#trace-with','')
 await p.selectOption('#case-system','0')
 await p.selectOption('#case-project','P11')
 assert.equal(await p.inputValue('#trace-with'),'')
 assert.equal(await p.locator('.tpt.second').count(),0)
 await p.waitForURL(url=>url.hash.endsWith('agent=gpt&compare=none'))
 await p.reload()
 assert.equal(await p.inputValue('#trace-with'),'')
 add('Comparison persists through project, primary, swap, no comparison and reload')
 await click(p,'[data-tab="project"]')
 await p.selectOption('#board-project','P08')
 await click(p,'.open-run')
 assert.equal(await p.inputValue('#case-project'),'P08')
 assert(await p.locator('#case-files').isVisible())
 add('Project table to selected case')

 const summary=await p.evaluate(()=>{
   const trigger=(selector,value)=>{
     const el=document.querySelector(selector);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))
   }
   const get=sel=>document.querySelector(sel).textContent;
   let items=[]
   for(const opt of document.querySelectorAll('#case-project option')){
     trigger('#case-project',opt.value);
     for(let i=0;i<9;i++){
       trigger('#case-system',String(i))
       const row={id:opt.value,i,final:+get('#fval'),process:+get('#pval'),
         diamond:get('.final-point:not(.second) title'),summary:get('.final-row b'),readout:get('#checkpoint b'),
         steps:+document.querySelector('#stage-range').max,scores:[...document.querySelectorAll('#case-table li b:first-of-type')].map(el=>+el.textContent),public:!document.querySelector('#case-files').hidden}
       items.push(row)
     }
   }
   return items
 });
 assert.equal(summary.length,99)
 for(const record of summary){
   const row=json.scores[record.id];
   const final=row.final[record.i].toFixed(2)
   assert.equal(record.final,+final)
   assert.equal(record.diamond,'Final · '+final)
   assert.equal(record.readout,final)
   assert.equal(record.summary,final)
   assert.equal(record.steps,row.checkpoints[record.i].length+1)
   assert.equal(record.process,+row.process[record.i].toFixed(2))
   assert.deepEqual(record.scores,row.checkpoints[record.i].map(v=>Number(v.toFixed(2))))
   assert.equal(record.public,['P02','P08','P10'].includes(record.id))
 }
 add('Every score available and project links scoped',summary.reduce((acc,x)=>acc+x.scores.length,0))
 await click(p,'[data-case="P05"]')
 assert.equal(await p.locator('#fval').textContent(),'64.56')
 await click(p,'#trace-play')
 await p.waitForFunction(()=>+document.querySelector('#stage-range').value===2)
 assert.equal(await p.locator('#checkpoint b').textContent(),'97.84')
 await click(p,'#trace-play')
 await p.locator('#stage-range').press('ArrowRight')
 assert.equal(await p.locator('#checkpoint b').textContent(),'85.07')
 await sshot(p,'case','#cases')
 await p.locator('#stage-range').press('End')
 assert.equal(await p.innerText('#checkpoint b'),'64.56')
 await p.locator('#stage-range').press('ArrowLeft')
 assert.match(await p.innerText('#checkpoint'),/^T15/)
 await click(p,'#trace-play')
 await p.waitForFunction(()=>document.querySelector('#curve.at-final')&&document.querySelector('#trace-play .i-play'))
 assert.equal(await p.inputValue('#stage-range'),'16')
 assert.equal(await p.innerText('#checkpoint b'),'64.56')
 assert.equal(await p.locator('.final-point').count(),1)
 assert.equal(await p.locator('#case-table li').count(),15)
 assert.equal(await p.locator('.final-row b').count(),1)
 add('Trace playback and keyboard scrub through the last stage and Final')
 await click(p,'.watch')
 await p.locator('#film[open]').waitFor()
 await p.waitForFunction(()=>document.querySelector('video').currentTime>0.05||document.querySelector('video').error,{},{timeout:10000})
 let status=await p.evaluate(()=>{const s=document.querySelector('video');return [s.duration,s.videoWidth,s.error?.message||'',s.textTracks.length]})
 assert.equal(status[2],'',JSON.stringify(status))
 assert.equal(status[1],1920)
 assert.equal(status[3],2);
 await p.selectOption('#cc','zh')
 await click(p,'[data-seek="50"]')
 await p.waitForFunction(()=>{const m=document.querySelector('video');return m.currentTime>=50&&!m.seeking&&m.textTracks[1].activeCues?.length})
 await p.evaluate(()=>document.querySelector('video').pause())
 const cue=await p.evaluate(()=>document.querySelector('video').textTracks[1].activeCues[0].text);
 assert(cue.includes('400'),cue);
 await sshot(p,'film')
 await checkAxe(p,'film')
 await click(p,'#film [data-close]')
 assert(await p.evaluate(()=>document.querySelector('video').paused))
 add('MP4 play, seek and Chinese captions',status);
 await p.locator('.citation summary').click()
 assert((await p.locator('#bib').innerText()).includes('2611.03412'))
 await checkAxe(p,'page')
 await p.close()
 const mobile=await init({width:390,height:844})
 await click(mobile,'.menu');await click(mobile,'.topnav a[href="#leaderboard"]')
 assert(!await mobile.locator('.topnav').isVisible())
 const first=mobile.locator('.mobile-row').first()
 assert.equal(await first.locator('.mobile-focus>small').innerText(),'Project pass rate')
 assert.deepEqual(await first.locator('.rate').allTextContents(),['36.4%','17.3%'])
 assert.match(await first.innerText(),/Process score/)
 assert.equal(await first.locator('.mobile-focus .rate').innerText(),'36.4%')
 assert.equal(await first.locator('.mobile-focus .count span').first().innerText(),'4/11')
 assert.equal(await first.locator('.compact-metrics .rate').count(),1)
 assert.match(await first.locator('.compact-metrics').innerText(),/69.79/)
 await checkAxe(mobile,'pass rates')
 await click(mobile,'#direction')
 assert.equal(await first.locator('.mobile-focus .rate').innerText(),'0.0%')
 await click(mobile,'[data-rank="1"]')
 assert.equal(await first.locator('.mobile-focus b').innerText(),'69.79')
 add('Mobile ranking switch and complementary metrics')
 await click(mobile,'[data-tab="project"]')
 await mobile.selectOption('#board-project','P07')
 assert.equal(await mobile.locator('.mobile-row').count(),9)
 await mobile.selectOption('#board-metric','0')
 await click(mobile,'#direction')
 await sshot(mobile,'phone-board')
 await click(mobile,'#compare')
 await sshot(mobile,'phone-compare')
 await mobile.keyboard.press('Escape')
 await click(mobile,'[data-work="2"]')
 await sshot(mobile,'phone-flow','.workbench')
 await mobile.selectOption('#file-scope','P05')
 assert.match(await mobile.innerText('#file-count-note'),/43 files and 1 folder\./)
 await checkAxe(mobile,'phone')
 await click(mobile,'#recovery a.inline-link')
 await mobile.waitForFunction(()=>document.querySelector('#case-project').value==='P05')
 assert.equal(await mobile.inputValue('#case-project'),'P05')
 await click(mobile,'.watch')
 await sshot(mobile,'phone-film')
 await mobile.keyboard.press('Escape')
 add('Phone navigation, comparisons, charts, workflow, film')
 await mobile.close()
 const active=await init({width:1440,height:970},false)
 await active.waitForFunction(()=>document.querySelector('.tag-1.shown'),{},{timeout:7500})
 await sshot(active,'active')
 await click(active,'.motion-button')
 const tag0=await active.locator('.tag.shown').innerText();
 await active.waitForTimeout(110);
 assert.equal(await active.locator('.tag.shown').innerText(),tag0);
 add('Autoplay motion changes scene and pauses',tag0)
 await active.close()
}catch(error){issues.push(['ASSERT',String(error.stack||error).slice(0,1250)]);process.exitCode=1}
finally{
 if(issues.length||alerts.length)process.exitCode=1;
 const result={engine:tag,tests,issues,alerts};
 fs.writeFileSync('qa/interaction-'+tag+'.json',JSON.stringify(result,null,2))
 console.log('issues',JSON.stringify(issues).slice(0,1250));
 console.log('axe',JSON.stringify(alerts).slice(0,1250));
 await b.close()
}
