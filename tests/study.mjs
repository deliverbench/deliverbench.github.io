import {openChromium} from './browser.mjs'
import {webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const base=process.env.BASE||pathToFileURL(resolve('dist/index.html')).href
const wk=process.env.WK==='1'
const tag=(wk?'webkit':'edge')+(process.env.BASE?'-web':'-file')
const study=JSON.parse(fs.readFileSync('data/study.json'))
const copy=JSON.parse(fs.readFileSync('data/copy.json'))
const {systems,scores}=JSON.parse(fs.readFileSync('data/results.json'))
const test={tag,tests:[],issues:[]}
const ok=line=>{test.tests.push(line);console.log('+',line)}
fs.mkdirSync('qa',{recursive:true})
const b=await(wk?webkit.launch():openChromium())
const settle=async p=>p.evaluate(async()=>{
  await document.fonts.ready
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
})
async function navigate(p,url){
  await p.goto(url,{timeout:90000})
  await settle(p)
}
async function changeLanguage(p){
  const rect=await p.locator('.language a').boundingBox()
  await Promise.all([p.waitForNavigation({timeout:90000}),p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)])
  await settle(p)
}
async function readPage(width,lang){
  const p=await b.newPage({viewport:{width,height:930},reducedMotion:'reduce',hasTouch:width<=600})
  p.setDefaultTimeout(18000)
  p.on('pageerror',err=>test.issues.push(err.message))
  p.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin)test.issues.push(r.url())})
  await navigate(p,lang==='zh'?new URL('zh.html',base).href:base)
  return p
}
try{
  const p=await readPage(1440,'en')
  await p.click('#unit-toggle')
  assert.match(await p.innerText('#source-unit'),/USD thousands/)
  assert.match(await p.innerText('#unit-result'),/4,800/)
  await p.click('#unit-toggle')
  assert.match(await p.innerText('#source-unit'),/Unit missing/)
  await p.click('#unit-toggle')
  ok('A missing unit and its effect on the memo')
  for(const [id,seq] of Object.entries(study.releases)){
    await p.click('[data-batch="'+id+'"]')
    assert.equal(await p.inputValue('#batch-project'),id)
    assert.equal(await p.locator('.input-profile:visible').count(),1)
    assert.deepEqual((await p.locator('#batch-'+id+' .batch-bar b').allTextContents()).map(n=>Number(n.replaceAll(',',''))),seq)
    assert.match(await p.locator('.input-profile:visible a').getAttribute('href'),new RegExp('project='+id+'&agent=gpt'))
  }
  await p.locator('[data-batch="P11"]').press('ArrowDown')
  assert.equal(await p.inputValue('#batch-project'),'P01')
  await p.click('[data-batch="P07"]')
  ok('Eleven release schedules and their project links')
  await p.click('.rail [data-topic="feedback"]')
  assert.equal(new URL(p.url()).hash,'#feedback')
  const answer=p.locator('.exchange-result:visible')
  for(const [i,key] of ['ask','request','review'].entries()){
    if(i)await p.locator('[name="exchange"]:checked').press('ArrowRight')
    await settle(p)
    assert.equal(await p.locator('.exchange-example:visible').getAttribute('id'),'example-'+key)
    assert.deepEqual(await answer.locator('p').allTextContents(),['Reply','Next'].map(k=>copy[key+'First'+k][0]))
    const height=await p.locator('.exchange').evaluate(el=>el.offsetHeight)
    await p.locator('[name="exchange-'+key+'"]:checked').press('ArrowDown')
    await settle(p)
    assert(await p.isChecked('[name="exchange-'+key+'"][value="1"]'))
    assert.equal(await answer.locator('p').first().innerText(),copy[key+'SecondReply'][0])
    assert.deepEqual(await answer.locator('p').allTextContents(),['Reply','Next'].map(k=>copy[key+'Second'+k][0]))
    assert.equal(await p.locator('.exchange').evaluate(el=>el.offsetHeight),height)
  }
  ok('Three feedback scenarios and six keyboard-selectable replies with stable layout')
  const actual=await p.locator('.matrix-row[data-matrix]').evaluateAll(rows=>rows.map(row=>[row.dataset.matrix,
    [...row.querySelectorAll('a')].map(a=>[a.dataset.project,Number(a.querySelector('b').textContent),a.classList.contains('passed'),a.hash])]))
  assert.deepEqual(actual,systems.map((s,i)=>[s.id,Object.entries(scores).map(([id,v])=>[
    id,+v.final[i].toFixed(2),v.final[i]>=75,'#cases?project='+id+'&agent='+s.id
  ])]))
  assert.equal(await p.locator('.matrix .passed').count(),10)
  await p.locator('.matrix-row[data-matrix="gpt"] a').first().press('ArrowDown')
  await p.keyboard.press('End')
  assert.equal(await p.evaluate(()=>document.activeElement.hash),'#cases?project=P11&agent=claude')
  await p.keyboard.press('Enter')
  await p.waitForFunction(()=>document.querySelector('#case-project').value==='P11')
  assert.equal(await p.inputValue('#case-system'),'1')
  ok('All 99 deliveries, 10 passing cells, keyboard navigation and case jump')
  for(const [view,records] of Object.entries(study.harness)){
    await p.click('[data-harness="'+view+'"]')
    assert.equal(await p.locator('.tool-view:visible').count(),1)
    const table=await p.locator('.tool-view:visible tbody tr').evaluateAll(rows=>
      rows.map(row=>[...row.querySelectorAll('td b')].map(b=>Number(b.textContent))))
    assert.deepEqual(table,Object.values(records))
  }
  ok('Matched all 51 project scores and 17 means in the harness views')
  await p.locator('#harness').evaluate(el=>el.scrollIntoView({block:'start'}))
  await settle(p)
  assert.equal(await p.getAttribute('.rail .topics a[aria-current]','data-topic'),'harness')
  await changeLanguage(p)
  assert.equal(await p.getAttribute('html','lang'),'zh-CN')
  assert.equal(await answer.getAttribute('id'),'reviewSecond-answer')
  assert.equal(await p.locator('.exchange-pick [value="1"]:checked').count(),3)
  assert.equal(await p.getAttribute('.tool-view:visible','id'),'tool-P10')
  assert.equal(await p.inputValue('#batch-project'),'P07')
  assert.match(await p.innerText('#source-unit'),/千美元/)
  assert.match(await p.innerText('#tool-P10 .tool-takeaway'),/14.93/)
  const bounds=await p.locator('#harness').boundingBox()
  assert(bounds.y<210&&bounds.y+bounds.height>150,'harness section after locale change: '+JSON.stringify(bounds))
  await p.click('.rail [data-topic="reliability"]')
  assert.equal(new URL(p.url()).hash,'#reliability')
  ok('Research sections and choices persist across languages')
  for(const [name,id,k] of [['audit-evidence','P03',0],['recovery','P05',1],['stability','P11',0]]){
    await p.click('#'+name+' a.inline-link')
    assert.equal(await p.inputValue('#case-project'),id)
    assert.equal(await p.inputValue('#case-system'),String(k))
    if(name!=='audit-evidence'){
      const step=name==='recovery'?'2':'11'
      assert.equal(await p.inputValue('#stage-range'),step)
      assert.equal(await p.evaluate(()=>document.activeElement.id),'stage-range')
      assert(new URL(p.url()).hash.endsWith('&step='+step))
    }
  }
  assert.match(await p.innerText('#case-note'),/83\.33 分/)
  assert.equal(await p.inputValue('#trace-with'),'1')
  await settle(p)
  const curve=p.locator('#curve')
  const rect=await curve.boundingBox()
  await curve.dispatchEvent('pointermove',{pointerType:'mouse',clientX:rect.x+75,clientY:rect.y+80,movementX:0,movementY:0})
  assert.match(await p.innerText('#checkpoint'),/T11.*0.*83\.33/)
  await p.mouse.move(5,5)
  await p.mouse.move(rect.x+75,rect.y+80)
  await p.waitForFunction(()=>document.querySelector('#stage-range').value!=='11')
  await p.mouse.move(5,5)
  assert.match(await p.innerText('#checkpoint'),/T11.*0.*83\.33/)
  ok('Stationary pointer keeps the linked checkpoint and moving away restores it after preview')
  const shared=p.url()
  await navigate(p,shared.replace('step=11','step=10'))
  await p.waitForFunction(()=>document.querySelector('#stage-range').value==='10')
  assert.match(await p.innerText('#checkpoint'),/T10.*96\.67.*96\.67/)
  await navigate(p,shared.replace('step=11','step=invalid'))
  await p.waitForFunction(()=>document.querySelector('#stage-range').value==='15')
  assert.equal(await p.locator('.open-projects a[target="_blank"]').count(),3)
  ok('Audit, repair, stability and open project files')
  await p.close()
  const q=await readPage(390,'zh')
  await q.tap('.menu')
  await q.tap('.topic-toggle[aria-controls="nav-benchmark"]')
  assert(await q.isVisible('#nav-benchmark'))
  await q.tap('#nav-benchmark a[href="#feedback"]')
  assert.equal(new URL(q.url()).hash,'#feedback')
  await q.tap('[name="exchange"][value="request"]')
  await q.tap('[name="exchange-request"][value="1"]')
  await settle(q)
  assert(await q.isChecked('[name="exchange-request"][value="1"]'))
  assert.equal(await q.locator('.exchange-result:visible p').first().innerText(),copy.requestSecondReply[1])
  await q.tap('.menu')
  await q.tap('.topic-toggle[aria-controls="nav-benchmark"]')
  await q.tap('#nav-benchmark a[href="#input-batches"]')
  assert(!await q.isVisible('#topnav'))
  assert.equal(new URL(q.url()).hash,'#input-batches')
  await q.selectOption('#batch-project','P07')
  assert.equal(await q.locator('.input-profile:visible li').count(),16)
  await q.selectOption('#matrix-system','kimi')
  assert.equal(await q.locator('.matrix-row.is-picked a').count(),11)
  await q.tap('[data-matrix="kimi"] [data-project="P11"]')
  assert.equal(await q.inputValue('#case-system'),'5')
  assert.equal(await q.innerText('#fval'),scores.P11.final[5].toFixed(2))
  await q.tap('[data-harness="P08"]')
  await changeLanguage(q)
  assert.equal(await q.locator('.exchange-result:visible p').first().innerText(),copy.requestSecondReply[0])
  assert.equal(await q.inputValue('#matrix-system'),'kimi')
  assert.equal(await q.inputValue('#batch-project'),'P07')
  assert.equal(await q.getAttribute('.tool-view:visible','id'),'tool-P08')
  await q.tap('.menu')
  await q.tap('.topic-toggle[aria-controls="nav-cases"]')
  await q.tap('#nav-cases a[href="#audit-evidence"]')
  assert.equal(new URL(q.url()).hash,'#audit-evidence')
  await q.tap('#audit-evidence a')
  assert.equal(await q.inputValue('#case-project'),'P03')
  ok('Touch navigation, project selector, score grid and language continuity')
  await q.close()

  // WebKit can resolve a fragment without moving the viewport on a cold navigation.
  const landing=await b.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'})
  landing.on('pageerror',err=>test.issues.push(err.message))
  await landing.addInitScript(()=>{
    window.addEventListener('pageshow',()=>{
      document.fonts.ready.then(()=>requestAnimationFrame(()=>{
        window.scrollTo({top:location.hash==='#motivation'?0:240,behavior:'instant'})
      }))
    },{once:true})
  })
  await navigate(landing,new URL('zh.html#motivation',base).href)
  const chapter=await landing.locator('#motivation').boundingBox()
  assert(chapter.y>55&&chapter.y<180,'Initial fragment stayed at the top of the page: '+chapter.y)
  await navigate(landing,new URL('index.html#scoring',base).href)
  assert.equal(await landing.evaluate(()=>scrollY),240,'Existing scroll position must survive loading')
  await landing.close()
  ok('Direct chapter navigation on cold load preserves an existing reading position')
  assert.deepEqual(test.issues,[])
}catch(e){
  test.issues.push(e.stack)
  throw e
}finally{
  fs.writeFileSync('qa/study-'+tag+'.json',JSON.stringify(test,null,2))
  await b.close()
}
