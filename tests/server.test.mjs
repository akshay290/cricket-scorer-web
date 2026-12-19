import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
async function launch(dir) {
  const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1',CRICKET_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
  let output='', errors='';
  child.stderr.on('data',chunk=>{errors+=chunk;});
  const url=await new Promise((resolveUrl,reject)=>{
    const timer=setTimeout(()=>{child.kill();reject(new Error('Server did not start: '+errors));},20000);
    child.stdout.on('data',chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(timer);resolveUrl(m[0]);}});
    child.once('exit',code=>{clearTimeout(timer);reject(new Error('Server exited '+code+': '+errors));});
  });
  return {child,url};
}
async function stop(child) {
  if(child.exitCode!==null||child.signalCode!==null) return;
  const exited=once(child,'exit'); child.kill(); await exited;
}
test('workspace persists changes across server restarts', {timeout:60000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'cricket-scorer-test-'));
  let running;
  try {
    running=await launch(dir);
    const initial=await (await fetch(running.url+'/api/state')).json();
    assert.ok(initial.state.matches.length>0);
    const response=await fetch(running.url+'/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'createPlayer',payload:{name:'Test Player',city:'Pune',role:'Bowler'}})});
    assert.equal(response.status,200);
    const {result}=await response.json();
    const manage=(...args)=>execFileSync(process.execPath,['manage-data.mjs',...args],{cwd:root,env:{...process.env,CRICKET_DATA_DIR:dir},stdio:'pipe'});
    manage('archive','player',result.id);
    const archived=await (await fetch(running.url+'/api/state')).json();
    assert.ok(archived.state.players.find(p=>p.id===result.id).archivedAt);
    manage('restore','player',result.id);
    const restoredPlayer=await (await fetch(running.url+'/api/state')).json();
    assert.equal(restoredPlayer.state.players.find(p=>p.id===result.id).archivedAt,undefined);
    await stop(running.child); running=await launch(dir);
    const restored=await (await fetch(running.url+'/api/state')).json();
    assert.equal(restored.state.players.find(p=>p.id===result.id).name,'Test Player');
    const home=await fetch(running.url+'/');assert.match(await home.text(),/Cricket Match Centre/);
  } finally {
    if(running) await stop(running.child);
    if(resolve(dir).startsWith(resolve(tmpdir())+'\\')||resolve(dir).startsWith(resolve(tmpdir())+'/')) rmSync(dir,{recursive:true,force:true});
  }
});
