// Production-only test server: deliberately mounts the build below a Pages prefix.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const prefix = '/ucenje-crk/';
let workerRevision=0;
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.svg':'image/svg+xml', '.mp3':'audio/mpeg', '.md':'text/plain' };
createServer(async (request,response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname); }
  catch { response.writeHead(400).end(); return; }
  if(pathname==='/ucenje-crk'){response.writeHead(302,{Location:prefix}).end();return;}
  if(!pathname.startsWith(prefix)){response.writeHead(404).end();return;}
  if(pathname===`${prefix}__pwa_test__/update`&&request.method==='POST'){
    workerRevision++;
    response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({revision:workerRevision}));return;
  }
  const file=path.resolve(root,pathname.slice(prefix.length)||'index.html');
  if(file!==root&&!file.startsWith(`${root}${path.sep}`)){response.writeHead(403).end();return;}
  try {
    let body=await readFile(file);
    if(pathname===`${prefix}sw.js`&&workerRevision)body=Buffer.from(body.toString('utf8').replace(/const VERSION = "[^"]+";/,`const VERSION = "test-revision-${workerRevision}";`));
    response.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':body.length,'Cache-Control':'no-cache','Service-Worker-Allowed':prefix});
    response.end(body);
  } catch { response.writeHead(404).end(); }
}).listen(Number(process.env.PWA_TEST_PORT||4180),'127.0.0.1',()=>console.log('PWA production fixture: http://127.0.0.1:4180/ucenje-crk/'));
