import {openChromium} from '../tests/browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const b=await openChromium()
try{
 const p=await b.newPage({viewport:{width:1200,height:630}})
 await p.goto(pathToFileURL(resolve('studio/share.html')).toString())
 const zh=process.argv.includes('--zh')
 if(zh)await p.evaluate(()=>{
   document.documentElement.lang='zh-CN'
   const title=document.querySelector('main p')
   title.innerText='AI 智能体能否从需求出发，\n完成整个专业项目的交付？'
   Object.assign(title.style,{lineHeight:1.46,letterSpacing:'0',fontWeight:550})
 })
 await p.evaluate(()=>document.fonts.ready)
 await p.screenshot({path:'assets/social-preview'+(zh?'-zh':'')+'.png'})
}finally{await b.close()}
