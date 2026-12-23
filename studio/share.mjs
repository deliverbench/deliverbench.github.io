import {openChromium} from '../tests/browser.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const b=await openChromium()
try{
 const p=await b.newPage({viewport:{width:1200,height:630}})
 await p.goto(pathToFileURL(resolve('studio/share.html')).toString())
 await p.evaluate(()=>document.fonts.ready)
 await p.screenshot({path:'assets/social-preview.png'})
}finally{await b.close()}
