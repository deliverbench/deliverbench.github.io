/** Local preview with byte-range support for the film. No network dependencies. */
import {createServer} from 'node:http';
import {createReadStream,statSync,realpathSync} from 'node:fs';
import {dirname,extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const port=Number(process.env.PORT||8768);
const base=realpathSync(process.argv[2]||resolve(dirname(fileURLToPath(import.meta.url)),'../dist'));
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',txt:'text/plain',png:'image/png',webp:'image/webp',svg:'image/svg+xml',csv:'text/csv; charset=utf-8',woff2:'font/woff2',vtt:'text/vtt; charset=utf-8',mp4:'video/mp4',xml:'application/xml',bib:'text/plain; charset=utf-8'};
const server=createServer((req,res)=>{
  try {
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
    let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(path==='/')path='/index.html';
    const dest=realpathSync(resolve(base,'.'+path));
    const kind=types[extname(dest).slice(1)];
    if(!dest.startsWith(base+sep)||!kind)throw new Error();
    const stat=statSync(dest);
    if(!stat.isFile())throw new Error();
    const size=stat.size;
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start=range?Number(range[1]):0,end=range?.[2]?Math.min(size-1,Number(range[2])):size-1;
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
    const headers={'Content-Type':kind,'Cache-Control':'no-store','Accept-Ranges':'bytes','Content-Length':end-start+1};
    if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    res.writeHead(range?206:200,headers);
    if(req.method==='HEAD'){res.end();return}
    const stream=createReadStream(dest,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy());
    stream.pipe(res)
  }catch{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found')}
});
server.listen(port,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:'+port+'/'));
