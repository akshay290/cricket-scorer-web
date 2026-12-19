import { header,footer,dashboard,matchPage,tournamentsPage,tournamentPage,networkPage,playerPage,teamPage,listingPage,communityPage,insightsPage,profilePage,helpPage,missing } from './views.js';
import { scorerPage,overlayPage } from './scorer.js';
import { storePage } from './store.js';
import { modalView,lineupFields,searchResults,products } from './forms.js';
import { match,esc } from './ui.js';
import { isActive } from './engine.js';
const app=document.querySelector('#app'), modalRoot=document.querySelector('#modal-root'), toastEl=document.querySelector('#toast');
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch{return f;}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
let guest=read('cricket-guest',null);
if(!guest){guest='guest-'+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2));save('cricket-guest',guest);}
const ui={route:'',profileId:read('cricket-profile',null),actor:guest,matchFilter:'all',mobileMenu:false,modal:null,modalData:{},cart:read('cricket-cart',{}),trackDirection:read('cricket-direction',true)};
let state=null, revision=-1, busy=false, toastTimer, refreshPromise=null, previousFocus=null;
function updateActor(){if(!state?.profiles.some(p=>p.id===ui.profileId)) ui.profileId=null;ui.actor=ui.profileId||guest;}
function route(){return location.hash.slice(1)||'matches';}
function render(){
  if(!state) return;
  ui.route=route(); updateActor();
  const [section,id]=ui.route.split('/');
  document.body.classList.toggle('overlay-mode',section==='overlay');
  if(section==='overlay'){app.innerHTML=overlayPage(state,id);return;}
  let page;
  switch(section){
    case 'matches':page=dashboard(state,ui);break;
    case 'match':page=matchPage(state,ui,id);break;
    case 'score':page=scorerPage(state,ui,id);break;
    case 'tournaments':page=tournamentsPage(state);break;
    case 'tournament':page=tournamentPage(state,ui,id);break;
    case 'network':page=networkPage(state,ui);break;
    case 'player':page=playerPage(state,ui,id);break;
    case 'team':page=teamPage(state,ui,id);break;
    case 'listing':page=listingPage(state,id);break;
    case 'community':page=communityPage(state,ui);break;
    case 'insights':page=insightsPage(state);break;
    case 'store':page=storePage(state,ui);break;
    case 'profile':page=profilePage(state,ui);break;
    case 'help':page=helpPage();break;
    default:page=missing();
  }
  app.innerHTML=header(state,ui)+page+footer();
}
async function refresh(){
  if(refreshPromise) return refreshPromise;
  refreshPromise=(async()=>{
    const r=await fetch('/api/state'); if(!r.ok) throw new Error('Could not load the workspace.');
    const data=await r.json();
    if(data.revision>=revision){state=data.state;revision=data.revision;render();}
  })();
  try{await refreshPromise;}finally{refreshPromise=null;}
}
function toast(message){
  toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toastEl.classList.remove('show'),3200);
}
function openModal(type,data={}){
  previousFocus=document.activeElement;ui.modal=type;ui.modalData=data;
  modalRoot.innerHTML=modalView(state,ui,type,data);document.body.classList.add('modal-open');
  const focus=modalRoot.querySelector('[data-global-search], input:not([type=hidden]):not([readonly]), textarea, select')||modalRoot.querySelector('button');
  focus?.focus();
}
function closeModal(){
  ui.modal=null;ui.modalData={};modalRoot.innerHTML='';document.body.classList.remove('modal-open');
  if(previousFocus?.isConnected) previousFocus.focus();previousFocus=null;
}
function replaceModal(type,data={}){closeModal();openModal(type,data);}
function go(path){if(route()===path){closeModal();render();return;}location.hash=path;}
window.addEventListener('hashchange',()=>{closeModal();ui.mobileMenu=false;render();window.scrollTo(0,0);});
async function act(type,payload={},opts={}){
  if(busy) return null;
  busy=true;
  try{
    const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,payload})});
    const data=await r.json(); if(!r.ok) throw new Error(data.error||'Could not save changes.');
    if(refreshPromise) await refreshPromise;
    await refresh();
    if(opts.close) closeModal();
    if(opts.message) toast(opts.message);
    return data.result||{};
  }catch(e){toast(e.message||'Could not save changes.');try{await refresh();}catch{}return null;}
  finally{busy=false;}
}
function matchAction(id){const m=match(state,id);return {id,revision:m?.revision};}
async function score(id,ball,close=false){
  const res=await act('ball',{...matchAction(id),ball},{close,message:''});
  if(res&&match(state,id)?.status==='completed') toast('Match completed.');
}
function updateLineups(){
  const form=modalRoot.querySelector('[data-form=createMatch]');if(!form)return;
  const a=form.elements.teamAId.value,b=form.elements.teamBId.value;
  form.querySelector('[data-lineups]').innerHTML=lineupFields(state,a,'lineupA')+lineupFields(state,b,'lineupB');
  const toss=form.querySelector('[data-toss-winner]'), old=toss.value;
  toss.innerHTML=[...new Set([a,b])].map(id=>`<option value="${esc(id)}">${esc(state.teams.find(t=>t.id===id)?.name)}</option>`).join('');
  if([...toss.options].some(o=>o.value===old))toss.value=old;
}
function updateTournament(){
  const form=modalRoot.querySelector('[data-form=createMatch]');if(!form)return;
  const id=form.elements.tournamentId.value, t=state.tournaments.find(x=>x.id===id), teams=state.teams.filter(x=>isActive(x)&&(!t||t.teamIds.includes(x.id)));
  for(const name of ['teamAId','teamBId']) form.elements[name].innerHTML=teams.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
  if(teams[1])form.elements.teamBId.value=teams[1].id;
  if(t){form.elements.overs.value=t.overs;form.elements.venue.value=t.venue;}
  updateLineups();
}
document.addEventListener('click',async e=>{
  const a=e.target.closest('[data-action]');
  if(!a){
    if(e.target.matches('[data-backdrop]'))closeModal();
    if(e.target.closest('a[href^="#"]')&&ui.modal)closeModal();
    if(!e.target.closest('.nav-drop'))document.querySelectorAll('.nav-drop[open]').forEach(d=>d.open=false);
    return;
  }
  if(a.disabled)return;
  e.preventDefault();
  const action=a.dataset.action,id=a.dataset.id;
  if(action==='closeModal'){closeModal();return;}
  if(action==='mobileMenu'){ui.mobileMenu=!ui.mobileMenu;render();return;}
  if(action==='matchFilter'){ui.matchFilter=a.dataset.value;render();return;}
  if(action==='scoreRun'){
    const runs=Number(a.dataset.value);
    if((runs===4||runs===6)&&ui.trackDirection){openModal('shot',{id,runs});return;}
    await score(id,{runs});return;
  }
  if(action==='swap'){await score(id,{kind:'swap'});return;}
  if(action==='undo'){await act('undo',matchAction(id),{message:'Last delivery undone.'});return;}
  if(action==='shotDirection'){
    const f=modalRoot.querySelector('form');f.elements.direction.value=a.dataset.value;
    f.querySelectorAll('.shot-option').forEach(x=>x.classList.toggle('selected',x===a));return;
  }
  if(action==='follow'){await act('follow',{actor:ui.actor,target:id},{message:'Following list updated.'});return;}
  if(action==='like'){await act('like',{id,actor:ui.actor});return;}
  if(action==='chooseProfile'){ui.profileId=id;save('cricket-profile',id);closeModal();render();toast('Local profile selected.');return;}
  if(action==='signOut'){ui.profileId=null;save('cricket-profile',null);closeModal();render();toast('Signed out of the local profile.');return;}
  if(action==='copy'){
    try{await navigator.clipboard.writeText(a.dataset.value);toast('Link copied.');}catch{toast('Select and copy the link shown above.');}return;
  }
  if(action==='cartAdd'||action==='cartPlus'||action==='cartMinus'){
    const change=action==='cartMinus'?-1:1;ui.cart[id]=Math.max(0,Math.min(20,(ui.cart[id]||0)+change));save('cricket-cart',ui.cart);
    if(ui.modal==='cart') replaceModal('cart');else render();
    if(action==='cartAdd')toast('Added to cart.');return;
  }
  if(action==='placeOrder'){
    const items=products.filter(p=>ui.cart[p.id]>0).map(p=>({id:p.id,quantity:ui.cart[p.id]}));
    const res=await act('order',{items},{close:true,message:'Demo order recorded.'});
    if(res){ui.cart={};save('cricket-cart',{});render();}return;
  }
  const modalActions=['createMatch','createTeam','editTeam','createPlayer','editPlayer','createTournament','editTournament','startMatch','openers','extra','wicket','editBall','editMatch','stream','shareMatch','overlay','endInnings','listing','editListing','profile','newProfile','editProfile','post','search','cart'];
  if(modalActions.includes(action)){
    const data={id,tournament:a.dataset.tournament,type:a.dataset.type,innings:Number(a.dataset.innings||0),index:Number(a.dataset.index||0)};
    if(ui.modal)replaceModal(action,data);else openModal(action,data);return;
  }
  if(action==='export'){exportScorecard(id);return;}
});
document.addEventListener('input',e=>{
  if(e.target.matches('[data-global-search]')){
    modalRoot.querySelector('[data-search-results]').innerHTML=searchResults(state,e.target.value);
  }
  if(e.target.matches('[data-directory-filter]')){
    const q=e.target.value.trim().toLowerCase();let count=0;
    document.querySelectorAll('[data-filter]').forEach(el=>{const show=el.dataset.filter.toLowerCase().includes(q);el.hidden=!show;if(show)count++;});
    const empty=document.querySelector('#filter-empty');if(empty)empty.hidden=count!==0;
  }
});
document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.matches('[data-log-innings]')) {ui.scoreLog={id:route().split('/')[1],index:Number(el.value)};render();return;}
  if(el.matches('[data-track-direction]')){ui.trackDirection=el.checked;save('cricket-direction',el.checked);}
  if(el.matches('[data-bowler]')){
    const res=await act('bowler',{...matchAction(el.dataset.id),bowlerId:el.value},{message:'Bowler updated.'});
    if(!res)render();
  }
  if(el.matches('[data-match-tournament]'))updateTournament();
  if(el.matches('[data-match-team]'))updateLineups();
  if(el.matches('[data-extra-type]')){
    const noBall=el.value==='noBall';
    modalRoot.querySelector('[data-extra-runs]').hidden=noBall;
    modalRoot.querySelector('[data-bat-runs]').hidden=!noBall;
  }
  if(el.matches('[data-wicket-extra]')){
    const extras=['wide','bye','legBye'].includes(el.value);
    modalRoot.querySelector('[data-wicket-extras]').hidden=!extras;
    modalRoot.querySelector('[data-wicket-bat]').hidden=extras;
  }
});
document.addEventListener('submit',async e=>{
  const form=e.target.closest('[data-form]');if(!form)return;e.preventDefault();
  const type=form.dataset.form, f=new FormData(form), p=Object.fromEntries(f.entries());
  if(form.dataset.id)p.id=form.dataset.id;
  if(p.date){const d=new Date(p.date);if(Number.isNaN(d.getTime())){toast('Choose a valid date.');return;}p.date=d.toISOString();}
  const intent=e.submitter?.value;
  if(type==='createTeam'||type==='editTeam'){
    p.roster=String(p.roster).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>{const [name,role]=x.split('|').map(v=>v.trim());return {name,role};});
    for(const id of f.getAll('existingPlayers')) {const player=state.players.find(x=>x.id===id);if(player)p.roster.push({id,name:player.name,role:player.role});}
  }
  if(type==='createMatch'){
    p.lineupA=f.getAll('lineupA');p.lineupB=f.getAll('lineupB');p.start=intent==='start';
  }
  if(type==='createTournament'||type==='editTournament'){p.teamIds=f.getAll('teamIds');p.generate=f.has('generate');}
  if(['extra','wicket','shot','editBall'].includes(type)){
    const id=form.dataset.id;
    const ball={runs:Number(p.runs||0),extra:p.extra||null,extraRuns:Number(p.extraRuns||1),wicket:p.wicket||null,out:p.out||'striker',fielderId:p.fielderId||null};
    if(p.direction!==undefined&&p.direction!=='')ball.direction=Number(p.direction);
    if(ball.extra&&ball.extra!=='noBall')ball.runs=0;
    if(type==='editBall'){
      await act('editBall',{...matchAction(id),inningsIndex:Number(form.dataset.innings),eventIndex:Number(form.dataset.index),ball},{close:true,message:'Delivery updated.'});
    }else await score(id,ball,true);
    return;
  }
  if(type==='endInnings'){await act(type,matchAction(p.id),{close:true,message:'Innings ended.'});return;}
  if(type==='openers'){await act(type,{...matchAction(p.id),openers:[p.striker,p.nonStriker]},{close:true,message:'Opening batters set.'});return;}
  if(type==='startMatch'){
    const r=await act(type,p,{close:true,message:'Match started.'});if(r)go('score/'+p.id);return;
  }
  if(type==='profileForm'){
    const r=await act('profile',p,{close:true,message:'Local profile saved.'});
    if(r){ui.profileId=r.id;save('cricket-profile',r.id);render();}return;
  }
  if(type==='post')p.actor=ui.actor;
  const r=await act(type,p,{close:true,message:{createMatch:'Match created.',createTeam:'Team created.',editTeam:'Team updated.',createTournament:'Tournament created.',editMatch:'Match updated.',stream:'Stream link saved.',listing:'Listing added.',post:'Post published.'}[type]||'Saved.'});
  if(!r)return;
  if(type==='createMatch'){ui.matchFilter='all';go((p.start?'score/':'match/')+r.id);}
  if(type==='createTeam')go('team/'+r.id);
  if(type==='createPlayer')go('player/'+r.id);
  if(type==='createTournament')go('tournament/'+r.id);
});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(state)replaceModal('search');return;}
  if(e.key==='Escape'){if(ui.modal)closeModal();else document.querySelectorAll('.nav-drop[open]').forEach(d=>d.open=false);return;}
  if(e.key==='Tab'&&ui.modal){
    const items=[...modalRoot.querySelectorAll('button:not([disabled]),a[href],input:not([type=hidden]),select,textarea')].filter(el=>el.getClientRects().length);
    if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus();}
    return;
  }
  if(ui.modal||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'){e.preventDefault();if(state)openModal('search');return;}
  const [section,id]=route().split('/');
  if(section==='score'&&match(state,id)?.status==='live'){
    if(/^[0-6]$/.test(e.key)){e.preventDefault();const runs=Number(e.key);if((runs===4||runs===6)&&ui.trackDirection)openModal('shot',{id,runs});else score(id,{runs});}
    if(e.key.toLowerCase()==='u'){e.preventDefault();act('undo',matchAction(id),{message:'Last delivery undone.'});}
  }
});
function exportScorecard(id){
  const m=match(state,id);if(!m)return;
  import('./engine.js').then(({inningsState,oversText})=>{
    const rows=[['Innings','Player','Runs','Balls','Fours','Sixes','Dismissal']];
    m.innings.forEach((_,i)=>{
      const st=inningsState(m,i,state.teams);
      st.battingOrder.forEach(pid=>{const b=st.batting[pid];if(b.balls||b.runs||b.out)rows.push([i+1,state.players.find(p=>p.id===pid)?.name||'',b.runs,b.balls,b.fours,b.sixes,b.out||'Not out']);});
      rows.push([i+1,'Extras',st.extras], [i+1,'Total',st.runs,oversText(st.balls),st.wickets]);
      rows.push(['Bowler','Overs','Runs','Wickets']);
      st.bowlingOrder.forEach(pid=>{const b=st.bowling[pid];if(b.balls||b.runs||b.wickets)rows.push([state.players.find(p=>p.id===pid)?.name||'',oversText(b.balls),b.runs,b.wickets]);});
    });
    const csv=rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})), a=document.createElement('a');a.href=url;a.download='scorecard-'+id+'.csv';a.click();URL.revokeObjectURL(url);toast('Scorecard exported.');
  });
}
try{
  await refresh();
  const events=new EventSource('/api/events');
  events.onmessage=async e=>{
    const target=Number(e.data);
    try {while(revision<target) await refresh();}
    catch {toast('Live updates are temporarily unavailable.');}
  };
}catch(e){app.innerHTML=`<main class="main-wrap"><div class="panel"><h1>Unable to load match centre</h1><p>${esc(e.message)}</p><button class="btn btn-primary" onclick="location.reload()">Retry</button></div></main>`;}
