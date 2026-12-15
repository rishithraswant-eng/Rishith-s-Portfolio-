import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('dist');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.glb':'model/gltf-binary','.ktx2':'image/ktx2','.mp3':'audio/mpeg'};
http.createServer((req,res)=>{const name=decodeURIComponent((req.url||'/').split('?')[0]); const file=path.resolve(root,'.'+(name==='/'?'/index.html':name)); if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;} fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});}).listen(5188,'0.0.0.0',()=>console.log('Local: http://localhost:5188'));
