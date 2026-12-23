import {openChromium} from './browser.mjs'
import {webkit} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const wk=process.env.WK==='1'
const tag=(wk?'webkit':'edge')+(process.env.BASE?'-web':'-file')
const browser=await(wk?webkit.launch({headless:true}):openChromium())
const base=process.env.BASE||pathToFileURL(resolve('dist/index.html')).href
const {systems:expected,projects}=JSON.parse(fs.readFileSync('data/additional.json'))
const paper=JSON.parse(fs.readFileSync('data/results.json'))
const tests=[],issues=[],alerts=[]
const add=name=>{tests.push(name);console.log('+',name)}
const selected=(p,id)=>p.locator('#'+id+'-tab').getAttribute('aria-selected')
const readRows=p=>p.locator('#additional-board tbody tr').evaluateAll(rows=>rows.map(r=>({
  model:r.querySelector('b').textContent,
  harness:r.querySelector('td').textContent,
  mobile:r.querySelector('th small').textContent,
  score:r.querySelector('.mean-cell b').textContent,
  count:r.lastElementChild.textContent.replaceAll(' ','')
})))
const ratings=zh=>expected.map(s=>({
  model:zh&&s.nameZh?s.nameZh:s.name,harness:s.harness,mobile:s.harness,score:s.meanPercent+'%',count:s.completed+'/'+projects
}))
const switchTo=async(p,lang)=>{
  const rect=await p.locator('.language a').boundingBox()
  await Promise.all([p.waitForNavigation({waitUntil:'load'}),p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)])
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
  assert.equal(await p.locator('html').getAttribute('lang'),lang)
}
try{
  for(const width of [1440,390]){
    const p=await browser.newPage({viewport:{width,height:960},reducedMotion:'reduce',acceptDownloads:true})
    p.setDefaultTimeout(11000)
    p.on('pageerror',e=>issues.push(e.message))
    await p.goto(new URL('?rank=pass#leaderboard',base).href)
    await p.evaluate(()=>document.fonts.ready)
    assert.equal(await selected(p,'paper'),'true')
    assert.equal(await p.locator('#additional-board').isVisible(),false)
    await p.locator('#paper-tab').focus()
    await p.keyboard.press('ArrowRight')
    assert.equal(await selected(p,'additional'),'true')
    assert.equal(await p.evaluate(()=>document.activeElement.id),'additional-tab')
    if(process.env.BASE){
      assert.equal(new URL(p.url()).searchParams.get('set'),'additional')
      assert(!new URL(p.url()).searchParams.has('rank'))
    }
    const saved=await p.evaluate(()=>JSON.parse(document.querySelector('#research-data').textContent).results)
    assert.deepEqual(saved,paper)
    assert.equal(await p.locator('#case-system option').count(),7)
    assert.equal(await p.locator('.pair-dot').count(),77)
    assert.equal(await p.locator('#compare').isVisible(),false)
    assert.equal(await p.locator('.downloads').isVisible(),false)
    assert.equal(await p.locator('#extra').isVisible(),false)
    assert.equal(await p.locator('#board').isVisible(),false)
    assert.equal(await p.locator('#additional-board .rate').count(),0)
    assert.deepEqual(await readRows(p),ratings(false))
    add('Keyboard tab change, exact eight records, paper data isolated at '+width)
    for(const zh of [false,true]){
      if(zh){
        await switchTo(p,'zh-CN')
        assert.equal(await selected(p,'additional'),'true')
        assert.equal(new URL(p.url()).searchParams.get('set'),'additional')
        assert.deepEqual(await readRows(p),ratings(true))
      }
      const file=zh?'additional.zh.csv':'additional.csv'
      const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#additional-csv').click()])
      assert.equal(dl.suggestedFilename(),file)
      assert.deepEqual(fs.readFileSync(await dl.path()),fs.readFileSync('dist/data/'+file))
      if(process.env.BASE&&width===1440){
        await p.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
        const found=await p.evaluate(async()=>{
          const scan=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})
          return scan.violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])
        })
        alerts.push(...found)
      }
    }
    add('Two additional CSV files identical to the standalone table at '+width)
    await p.locator('[data-additional-sort="mean"]').click()
    assert.deepEqual(await readRows(p),ratings(true).reverse())
    await p.locator('[data-additional-sort="completed"]').click()
    await p.locator('[data-additional-sort="completed"]').click()
    const lowFirst=zh=>ratings(zh).sort((a,b)=>parseInt(a.count)-parseInt(b.count))
    assert.deepEqual(await readRows(p),lowFirst(true))
    await switchTo(p,'en')
    assert.deepEqual(await readRows(p),lowFirst(false))
    await p.locator('#additional-tab').focus()
    await p.keyboard.press('Home')
    assert.equal(await selected(p,'paper'),'true')
    assert.equal(await p.locator('[data-rank="0"]').getAttribute('aria-pressed'),'true')
    assert.equal(await p.locator('#board .rate').first().innerText(),'36.4%')
    if(process.env.BASE){
      assert.equal(new URL(p.url()).searchParams.get('rank'),'pass')
      assert(!new URL(p.url()).searchParams.has('set'))
    }
    await p.goto(new URL('zh.html?set=additional#leaderboard',base).href)
    assert.equal(await selected(p,'additional'),'true')
    assert.deepEqual(await readRows(p),ratings(true))
    await p.reload()
    assert.equal(await selected(p,'additional'),'true')
    assert.equal(await p.locator('#additional-board tbody tr').count(),8)
    await p.close()
    add('Independent sort, bilingual state, restore pass rank and direct link at '+width)
  }
  const offline=await browser.newPage({javaScriptEnabled:false})
  await offline.goto(new URL('zh.html',base).href)
  assert.equal(await offline.locator('#additional-board tbody tr:visible').count(),8)
  assert.equal(await offline.locator('#board tbody tr:visible').count(),7)
  await offline.close()
  add('Both groups readable even without JavaScript')
  assert.deepEqual(issues,[])
  assert.deepEqual(alerts,[])
}finally{
  fs.mkdirSync('qa',{recursive:true})
  fs.writeFileSync('qa/additional-'+tag+'.json',JSON.stringify({tag,tests,issues,alerts},null,2))
  await browser.close()
}
