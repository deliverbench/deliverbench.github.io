import {openChromium} from './browser.mjs'
import {webkit} from 'playwright-core'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const webKit=process.env.WK==='1'
const tag=(webKit?'webkit':'edge')+(process.env.BASE?'-web':'-file')
const browser=await (webKit?webkit.launch({headless:true}):openChromium())
const base=process.env.BASE||pathToFileURL(resolve('dist/index.html')).href
const zh=new URL('zh.html',base)
const data=JSON.parse(fs.readFileSync('data/results.json'))
const labels=JSON.parse(fs.readFileSync('data/projects.zh.json'))
const errors=[],report={tag,tests:[],errors}
const ok=name=>{console.log('+',name);report.tests.push(name)}
const visit=async(width,url,lang)=>{
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{
    const address=new URL(r.url())
    if(address.origin!==new URL(base).origin)errors.push(address.href)
  })
  page.setDefaultTimeout(Number(process.env.DB_TEST_TIMEOUT_MS)||6500)
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.locator('html').getAttribute('lang'),lang)
  return page
}
const switchPage=async(p,lang)=>{
  // Click the visible sticky header without the locator's automatic scroll into view.
  const rect=await p.locator('.language a').boundingBox()
  await Promise.all([p.waitForNavigation({waitUntil:'load'}),p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)])
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
  assert.equal(await p.locator('html').getAttribute('lang'),lang)
  assert.equal(await p.locator('.language [aria-current]').getAttribute('lang'),lang)
}
const move=async(p,selector)=>{
  await p.locator(selector).first().evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}))
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)))
}
const value=(p,id)=>p.locator('#'+id).inputValue()
const text=(p,sel)=>p.locator(sel).first().innerText()
try{
  const p=await visit(1440,zh.href+'?rank=pass#leaderboard','zh-CN')
  assert.equal(await p.locator('.hero-paper').getAttribute('href'),'https://arxiv.org/abs/2611.03412')
  assert.match(await text(p,'.hero-paper'),/阅读论文/)
  assert.deepEqual(await p.locator('.scores th button').allTextContents().then(xs=>xs.map(s=>s.trim())),['项目通过率 ≥ 75','最终交付得分','阶段通过率 ≥ 90','过程得分'])
  assert.equal(await text(p,'#board .ordered .rate'),'36.4%')
  assert.equal(await text(p,'#board .ordered .count'),'4/11')
  assert.equal(await text(p,'#board tr:first-child td:nth-child(4)'),'69.79')
  assert.equal(await text(p,'#board tr:first-child td:nth-child(5) .rate'),'17.3%')
  assert.equal(await text(p,'#board tr:first-child td:nth-child(6)'),'73.81')
  await switchPage(p,'en')
  assert.equal(new URL(p.url()).searchParams.has('rank'),false)
  assert.match(await text(p,'#leader-title'),/Leaderboard/)
  assert.deepEqual(await p.locator('.scores th button').allTextContents().then(xs=>xs.map(s=>s.trim())),['Project pass rate ≥ 75','Final score','Stage pass rate ≥ 90','Process score'])
  assert.equal(await text(p,'#board .ordered .rate'),'36.4%')
  ok('Hero paper, localized headings, paired pass-rate columns and shared rank URL')
  await p.locator('[data-tab="project"]').click()
  await p.selectOption('#board-project','P04')
  await p.locator('[data-layout="chart"]').click()
  await p.selectOption('#board-metric','2')
  await p.locator('#direction').click()
  await switchPage(p,'zh-CN')
  assert.equal(await value(p,'board-project'),'P04')
  assert.equal(await value(p,'board-metric'),'2')
  assert.match(await text(p,'.chart-metric'),/阶段通过率/)
  assert.equal(await text(p,'#direction'),'从低到高')
  await p.locator('#compare').click()
  assert.match(await text(p,'.compare-stats>div'),/项目通过率/)
  await p.keyboard.press('Escape')
  ok('Chart, project, secondary metric, order and comparison labels')
  for(const stem of ['leaderboard','projects','checkpoints']){
    const name=stem+'.zh.csv'
    await p.locator('.downloads summary').click()
    const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('.downloads a:is([href^="data/'+name+'"],[download="'+name+'"])').click()])
    assert.equal(dl.suggestedFilename(),name)
    assert.deepEqual(fs.readFileSync(await dl.path()),fs.readFileSync('dist/data/'+name))
  }
  const [resultsFile]=await Promise.all([p.waitForEvent('download'),p.locator('.links-grid a[download]').click()])
  assert.equal(resultsFile.suggestedFilename(),'projects.zh.csv')
  assert.deepEqual(fs.readFileSync(await resultsFile.path()),fs.readFileSync('dist/data/projects.zh.csv'))
  ok('Three Chinese CSVs and the project download in Resources are byte-identical')
  await p.locator('[data-work="2"]').click()
  await move(p,'.workbench')
  await switchPage(p,'en')
  assert.equal(await p.locator('.workbench').getAttribute('data-phase'),'2')
  assert.match(await text(p,'#says'),/eight days/)
  await p.selectOption('#file-scope','P04')
  await p.locator('.file-family').filter({has:p.locator('[data-extension="dwg"]')}).locator('summary').click()
  await move(p,'.inventory')
  await switchPage(p,'zh-CN')
  assert.equal(await value(p,'file-scope'),'P04')
  assert.equal(await p.locator('[data-extension="dwg"]').isVisible(),true)
  assert.equal(await text(p,'[data-extension="dwg"] .fileInputs b'),'2')
  assert.match(await text(p,'#file-example'),/48 张图片/)
  ok('Workflow phase, project and open file categories survive a language switch')
  const cases=await p.evaluate(()=>{
    const select=(s,v)=>{const el=document.querySelector(s);el.value=String(v);el.dispatchEvent(new Event('change'))}
    const get=s=>document.querySelector(s).textContent
    const out=[]
    for(const o of document.querySelector('#case-project').options){
      select('#case-project',o.value)
      for(let i=0;i<9;i++){
        select('#case-system',i)
        out.push({id:o.value,i,question:get('#case-question'),description:get('#case-description'),note:get('#case-note'),
          final:+get('#fval'),process:+get('#pval'),series:[...document.querySelectorAll('#case-table li b:first-of-type')].map(b=>+b.textContent)})
      }
    }
    return out
  })
  assert.equal(cases.length,99)
  for(const row of cases){
    const {i,id}=row,ref=data.scores[id]
    assert.equal(row.question,labels[id].question)
    assert.match(row.description,/个阶段/)
    assert.match(row.note,/\p{Script=Han}{4}/u)
    assert.equal(row.final,+ref.final[i].toFixed(2))
    assert.equal(row.process,+ref.process[i].toFixed(2))
    assert.deepEqual(row.series,ref.checkpoints[i].map(v=>+v.toFixed(2)))
  }
  ok('All 99 Chinese case outcomes and 1,404 checkpoints match the source data')
  await p.locator('.watch').click()
  await p.waitForFunction(()=>document.querySelector('video').readyState>=2)
  await p.locator('[data-seek="62"]').click()
  await p.waitForFunction(()=>{
    const v=document.querySelector('video')
    return v.currentTime>62.3&&!v.seeking&&v.readyState>=2&&document.querySelector('#film-caption').textContent.includes('过程')
  })
  assert.match(await text(p,'#film-caption'),/过程/)
  assert.equal(await value(p,'cc'),'zh')
  assert.equal(await p.evaluate(()=>document.querySelector('video').videoWidth),1920)
  await p.selectOption('#cc','en')
  assert.match(await text(p,'#film-caption'),/process/i)
  await p.keyboard.press('Escape')
  ok('Chinese video, chapter seek, media dimensions and both subtitle tracks')
  await p.close()
  for(const width of [1440,390,320]){
    const q=await visit(width,new URL('#cases?project=P04&agent=qwen&compare=claude',base).href,'en')
    await q.waitForFunction(()=>document.querySelector('#case-project').value==='P04')
    await q.locator('#stage-range').evaluate(el=>{el.value='4';el.dispatchEvent(new Event('input'))})
    await q.locator('.case-scores details summary').click()
    await move(q,'.case-scores')
    const curve=await q.locator('#curve svg').boundingBox()
    await q.mouse.move(curve.x+curve.width*.75,curve.y+curve.height/2)
    await q.waitForFunction(()=>document.querySelector('#stage-range').value!=='4')
    await q.mouse.move(2,30)
    assert.equal(await value(q,'stage-range'),'4')
    for(const lang of ['zh-CN','en']){
      await switchPage(q,lang)
      assert.equal(await value(q,'case-project'),'P04')
      assert.equal(await value(q,'case-system'),'8')
      assert.equal(await value(q,'trace-with'),'1')
      assert.equal(await value(q,'stage-range'),'4')
      assert(await q.locator('.case-scores details').evaluate(el=>el.open))
      assert.match(q.url(),/#cases\?project=P04&agent=qwen&compare=claude/)
      const bounds=await q.locator('.case-scores').boundingBox()
      assert(bounds.y>0&&bounds.y<180,JSON.stringify(bounds))
      assert.equal(await q.locator('#trace-key').isVisible(),true)
      assert.equal(await q.locator('#trace-with option[value="8"],#trace-with option:disabled').count(),0)
      assert.equal(await text(q,'#peer-pval'),data.scores.P04.process[1].toFixed(2))
      assert.equal(await text(q,'#peer-fval'),data.scores.P04.final[1].toFixed(2))
    }
    await q.locator('#stage-range').press('End')
    await switchPage(q,'zh-CN')
    assert.equal(await value(q,'stage-range'),'11')
    assert.deepEqual(await q.locator('#checkpoint b').allTextContents(),[8,1].map(i=>data.scores.P04.final[i].toFixed(2)))
    assert.match(await q.getAttribute('#stage-range','aria-valuetext'),/^最终交付/)
    await q.close()
    ok('Round trip P04 · Qwen / Claude, T04, scores expanded, viewport '+width)
  }
  const noJS=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}})
  await noJS.goto(base)
  await noJS.locator('.language a').click()
  assert.equal(await noJS.locator('html').getAttribute('lang'),'zh-CN')
  assert.equal(await noJS.locator('#board tbody tr').count(),9)
  assert.equal(await noJS.locator('#leaderboard time').count(),0)
  assert.equal(await noJS.locator('#board th[aria-sort="descending"]').first().innerText().then(t=>t.split('\n')[0].trim()),'项目通过率')
  assert.deepEqual(await noJS.locator('#board .rank b').allTextContents(),['1','2','2','4','4','6','6','6','6'])
  assert.deepEqual(await noJS.locator('#board td.ordered .rate').allTextContents(),['36.4%','18.2%','18.2%','9.1%','9.1%','0.0%','0.0%','0.0%','0.0%'])
  assert.equal(await noJS.locator('#cases details:visible').count(),11)
  assert.equal(await text(noJS,'#board tbody tr:first-child td:nth-child(3) .rate'),'36.4%')
  assert.match(await text(noJS,'#cases details:visible summary'),/企业战略/)
  await noJS.close()
  ok('Navigation, static leaderboard and eleven Chinese cases without JavaScript')
  assert.deepEqual(errors,[])
}finally{
  fs.mkdirSync('qa',{recursive:true})
  fs.writeFileSync('qa/language-'+tag+'.json',JSON.stringify(report,null,2))
  await browser.close()
}
