import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { seedState } from './seed.mjs';
import { applyAction } from './actions.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const dataDir=resolve(process.env.CRICKET_DATA_DIR||join(root,'data'));
mkdirSync(dataDir,{recursive:true});
const db=new DatabaseSync(join(dataDir,'cricket.sqlite'));
db.exec('CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY, body TEXT NOT NULL, revision INTEGER NOT NULL)');
const read=db.prepare('SELECT body, revision FROM app_state WHERE id=1');
const write=db.prepare('INSERT OR REPLACE INTO app_state(id,body,revision) VALUES(1,?,?)');
if(!read.get()) write.run(JSON.stringify(seedState()),0);
let row=read.get(), state=JSON.parse(row.body), revision=row.revision;
const clients=new Set();
function publish() {for(const client of clients) client.write('data: '+revision+'\n\n');}
function syncFromDisk() {
  const current=read.get();
  if(current&&current.revision>revision) {
    state=JSON.parse(current.body);revision=current.revision;publish();
  }
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const send=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));};
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/state'&&req.method==='GET') {syncFromDisk();return send(res,200,{state,revision});}
  if(url.pathname==='/api/events'&&req.method==='GET') {
    syncFromDisk();
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});
    res.write('data: '+revision+'\n\n'); clients.add(res);
    req.on('close',()=>clients.delete(res)); return;
  }
  if(url.pathname==='/api/action'&&req.method==='POST') {
    try {
      let body=''; for await(const chunk of req) {body+=chunk; if(body.length>1000000) throw new Error('Request is too large.');}
      const {type,payload}=JSON.parse(body);
      db.exec('BEGIN IMMEDIATE');
      let next,result;
      try {
        syncFromDisk();next=structuredClone(state);
        result=applyAction(next,type,payload);
        write.run(JSON.stringify(next),revision+1);db.exec('COMMIT');
      } catch(error) {db.exec('ROLLBACK');throw error;}
      state=next;revision++;publish();
      return send(res,200,{result,revision});
    } catch(e) {return send(res,400,{error:e.message||'Unable to save changes.'});}
  }
  if(req.method!=='GET'&&req.method!=='HEAD') return send(res,405,{error:'Method not allowed.'});
  const base=resolve(root,'public'), path=resolve(base,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!path.startsWith(base+'\\')&&!path.startsWith(base+'/')) return send(res,404,{error:'Not found.'});
  if(!existsSync(path)) return send(res,404,{error:'Not found.'});
  try {const content=readFileSync(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:content);}
  catch {send(res,404,{error:'Not found.'});}
});
const heartbeat=setInterval(()=>{for(const client of clients) client.write(': heartbeat\n\n');},25000); heartbeat.unref();
const syncTimer=setInterval(syncFromDisk,2000);syncTimer.unref();
const port=process.env.PORT===undefined?3000:Number(process.env.PORT), host=process.env.HOST||'127.0.0.1';
server.listen(port,host,()=>console.log('Cricket match centre running at http://'+host+':'+server.address().port));
