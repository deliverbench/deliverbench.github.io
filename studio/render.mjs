/** Render the motion master using a local Chromium executable and FFmpeg. */
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const home = dirname(fileURLToPath(import.meta.url))
const root = resolve(home,'..')
const folder=resolve(process.argv[2]||'./media')
const frames=30*84
const zh=process.argv.includes('--zh')
const load=name=>JSON.parse(fs.readFileSync(join(root,'data',name+'.json'),'utf8'))
fs.mkdirSync(folder,{recursive:true})
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--disable-default-apps','--disable-background-networking','--no-first-run']})
try{
  const p=await b.newPage({viewport:{width:1600,height:900}})
  p.on('pageerror',e=>console.error(e))
  await p.goto(pathToFileURL(join(home,'film.html')).toString())
  if(zh)await p.evaluate(messages=>{
    document.documentElement.lang='zh-CN'
    window.filmText=messages
  },JSON.parse(fs.readFileSync(join(home,'film.zh.json'),'utf8')))
  await p.evaluate(async ([a,b,logo,files])=>window.movie.setup(a,b,logo,files),[load('results'),load('projects'),'data:image/svg+xml;base64,'+fs.readFileSync(join(root,'assets','humanlaya.svg')).toString('base64'),load('materials')])
  if(process.argv.includes('--preview')){
    const poster=await p.evaluate(()=>{
      window.movie.renderAt(4.5)
      return document.querySelector('canvas').toDataURL('image/webp',.92).split(',')[1]
    })
    fs.writeFileSync(join(folder,'poster.webp'),Buffer.from(poster,'base64'))
    const samples=[4.5,14.9,24,36,42,49.2,60.4,70.8,78.6,82.5]
    const album=await p.evaluate(samples=>{
      const board=document.createElement('canvas')
      board.width=1184;board.height=1673;
      const ctx=board.getContext('2d')
      ctx.fillStyle='#7d93ba';ctx.fillRect(0,0,1184,1673);
      ctx.imageSmoothingQuality='high'
      samples.forEach((t,i)=>{
        window.movie.renderAt(t)
        ctx.drawImage(document.querySelector('canvas'),i%2*596,Math.floor(i/2)*336,588,331)
      })
      return board.toDataURL('image/png').split(',')[1]
    },samples)
    fs.writeFileSync(join(folder,'keyframes.png'),Buffer.from(album,'base64'))
  }else{
    const command=process.env.FFMPEG_BIN||'ffmpeg'
    const enc=spawn(command,['-nostdin','-hide_banner','-v','error','-y','-f','image2pipe','-r','30','-c:v','mjpeg','-i','-','-i',join(folder,'score.wav'),
      '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','17','-preset','fast','-threads','4','-g','60',
      '-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','160k',
      '-metadata','title=DeliverBench | '+(zh?'从最初需求到最终交付':'From brief to handoff'),'-metadata','artist=Humanlaya','-movflags','+faststart','-t','84',join(folder,'deliverbench.mp4')],{stdio:['pipe','ignore','inherit']})
    const done=once(enc,'close')
    for(let i=0;i<frames;i++){
      const frame=await p.evaluate(t=>{
        window.movie.renderAt(t)
        return document.querySelector('canvas').toDataURL('image/jpeg',.968).split(',')[1]
      },i/30)
      if(!enc.stdin.write(Buffer.from(frame,'base64'))) await once(enc.stdin,'drain')
      if(i%300===0) console.log(i+'/'+frames+' frames')
    }
    enc.stdin.end()
    const [code]=await done
    if(code)throw new Error('FFmpeg exited with '+code)
    console.log('Complete',frames)
  }
}finally{await b.close()}
