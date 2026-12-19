import { esc,icon,team,player,match,tour,crest,avatar,button,linkBtn } from './ui.js';
import { wicketTypes, extraNames, inningsState, isActive } from './engine.js';
const field=(label,name,control,hint='')=>`<label class="field"><span>${esc(label)}</span>${control}${hint?`<small>${esc(hint)}</small>`:''}</label>`;
const input=(name,value='',attrs='')=>`<input name="${name}" value="${esc(value)}" ${attrs}>`;
const options=(list,value)=>list.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('');
const select=(name,list,value='',attrs='')=>`<select name="${name}" ${attrs}>${options(list,value)}</select>`;
const area=(name,value='',attrs='')=>`<textarea name="${name}" ${attrs}>${esc(value)}</textarea>`;
const submit=(label,value='save')=>`<button type="submit" name="intent" value="${value}" class="btn btn-primary">${esc(label)}</button>`;
const form=(type,body,foot,attrs='')=>`<form data-form="${type}" ${attrs}><div class="form-body">${body}</div><div class="modal-footer"><button type="button" class="btn btn-outline" data-action="closeModal">Cancel</button><div class="form-submit">${foot}</div></div></form>`;
export const localDate=(d=new Date())=>{const x=new Date(d);return new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const dateInput=(value)=>input('date',localDate(value),'type="datetime-local" required');
export function lineupFields(s,id,name) {
  const t=s.teams.find(x=>x.id===id); if(!t) return '';
  const ids=t.playerIds.filter(pid=>isActive(s.players.find(p=>p.id===pid)));
  return `<details class="lineup-details"><summary>Playing XI · ${esc(t.name)} ${icon('chevron',15)}</summary><div class="lineup-list">${ids.map((pid,i)=>`<label><input type="checkbox" name="${name}" value="${pid}" ${i<11?'checked':''}>${esc(player(s,pid))}</label>`).join('')}</div><small>Select 2 to 11 players. Batting order follows the team roster.</small></details>`;
}
function matchForm(s,data) {
  if(s.teams.filter(isActive).length<2) return `<div class="form-body"><p>Create or restore at least two teams before starting a match.</p>${button('Add team','createTeam','plus')}</div>`;
  const t=tour(s,data.tournament), available=s.teams.filter(x=>isActive(x)&&(!t||t.teamIds.includes(x.id)));
  const a=available[0]?.id, b=available[1]?.id;
  const teams=available.map(x=>[x.id,x.name]);
  return form('createMatch',
    field('Tournament','tournamentId',select('tournamentId',[['','Friendly match'],...s.tournaments.map(x=>[x.id,x.name])],t?.id||'','data-match-tournament'))+
    `<div class="form-grid">${field('Team A','teamAId',select('teamAId',teams,a,'required data-match-team'))}${field('Team B','teamBId',select('teamBId',teams,b,'required data-match-team'))}</div>`+
    `<div data-lineups>${lineupFields(s,a,'lineupA')}${lineupFields(s,b,'lineupB')}</div>`+
    `<div class="form-grid">${field('Overs per side','overs',input('overs',t?.overs||20,'type="number" min="1" max="100" required'))}${field('Match date and time','date',dateInput(new Date()))}</div>`+
    field('Ground or venue','venue',input('venue',t?.venue||'','required maxlength="100" placeholder="Enter ground name"'))+
    `<div class="form-grid">${field('Toss winner','tossWinnerId',select('tossWinnerId',teams,a,'data-toss-winner'))}${field('Elected to','tossDecision',select('tossDecision',[['bat','Bat first'],['bowl','Bowl first']],'bat'))}</div>`,
    submit('Schedule','schedule')+submit('Start match','start'));
}
function teamForm(s,id) {
  const t=s.teams.find(x=>x.id===id), roster=t?t.playerIds.map(pid=>s.players.find(x=>x.id===pid)).filter(isActive).map(p=>p.name+' | '+p.role).join('\n'):'';
  return form(t?'editTeam':'createTeam',
    `<div class="form-grid">${field('Team name','name',input('name',t?.name||'','required maxlength="70" placeholder="e.g. Riverside XI"'))}${field('Short name','short',input('short',t?.short||'','maxlength="3" placeholder="e.g. RXI"'))}</div>`+
    `<div class="form-grid">${field('City','city',input('city',t?.city||'','required maxlength="60" placeholder="City"'))}${field('Team colour','color',input('color',t?.color||'#c7353e','type="color"'))}</div>`+
    field('Squad','roster',area('roster',roster,'rows="8" placeholder="Player name | Role&#10;Add one player per line"'),'Enter 2–20 players, one per line. Roles are optional.')+
    `<details class="lineup-details"><summary>Add existing players ${icon('chevron',15)}</summary><div class="lineup-list">${s.players.filter(p=>isActive(p)&&!t?.playerIds.includes(p.id)).map(p=>`<label><input type="checkbox" name="existingPlayers" value="${p.id}">${esc(p.name)}</label>`).join('')}</div></details>`,
    submit(t?'Save team':'Create team'),`data-id="${esc(id||'')}"`);
}
function tournamentForm(s,id) {
  const t=s.tournaments.find(x=>x.id===id);
  return form(t?'editTournament':'createTournament',
    field('Tournament name','name',input('name',t?.name||'','required maxlength="90" placeholder="e.g. Summer Cricket League"'))+
    `<div class="form-grid">${field('City','city',input('city',t?.city||'','required placeholder="City"'))}${t?'':field('Overs per side','overs',input('overs',20,'type="number" min="1" max="100" required'))}</div>`+
    field('Venue','venue',input('venue',t?.venue||'','required placeholder="Ground name"'))+
    (t?'':field('Start date','date',dateInput(new Date())))+
    `<div class="field"><span>Participating teams</span><div class="lineup-list">${s.teams.filter(team=>isActive(team)||t?.teamIds.includes(team.id)).map(team=>`<label><input type="checkbox" name="teamIds" value="${team.id}" ${t?.teamIds.includes(team.id)?'checked':''}>${esc(team.name)}${!isActive(team)?' (archived)':''}</label>`).join('')}</div><small>Select at least two teams.</small></div>
    ${t?'':'<label class="check-label"><input type="checkbox" name="generate" checked> Generate round-robin fixtures</label>'}`,submit(t?'Save tournament':'Create tournament'),`data-id="${esc(id||'')}"`);
}
function startForm(s,id) {
  const m=match(s,id); if(!m) return '';
  const ts=[m.teamAId,m.teamBId].map(x=>[x,team(s,x).name]);
  return form('startMatch',field('Toss winner','tossWinnerId',select('tossWinnerId',ts,m.tossWinnerId))+
    field('Elected to','tossDecision',select('tossDecision',[['bat','Bat first'],['bowl','Bowl first']],m.tossDecision)),submit('Start scoring'),`data-id="${id}"`);
}
function openerForm(s,id) {
  const m=match(s,id), st=inningsState(m,m.innings.length-1,s.teams);
  const choices=st.battingOrder.map(pid=>[pid,player(s,pid)]);
  return form('openers',
    field('Striker','striker',select('striker',choices,st.striker))+
    field('Non-striker','nonStriker',select('nonStriker',choices,st.nonStriker)),submit('Set opening batters'),`data-id="${id}"`);
}
function ballForm(s,type,data) {
  const m=match(s,data.id), existing=type==='editBall'?m?.innings?.[data.innings]?.events?.[data.index]:null;
  const current=m?.innings?.length?inningsState(m,type==='editBall'?data.innings:m.innings.length-1,s.teams):null;
  const fielders=[['','Not recorded'],...(current?.bowlingOrder||[]).map(id=>[id,player(s,id)])];
  if(type==='shot') {
    const runs=Number(data.runs);
    return form('shot',`<p class="muted">Choose the direction of the ${runs===4?'boundary':'six'} on the field, or record it without a direction.</p><div class="shot-wheel"><div class="shot-center">PITCH</div>${['Straight','Cover','Point','Square','Fine','Leg','Midwicket','Mid-on'].map((n,i)=>`<button type="button" class="shot-option" style="--angle:${i*45}deg;--reverse:-${i*45}deg" data-action="shotDirection" data-value="${i*45}" aria-label="${n}">${n}</button>`).join('')}</div>
      <input type="hidden" name="direction" value=""><input type="hidden" name="runs" value="${runs}">`,submit('Record '+runs+' runs'),`data-id="${data.id}"`);
  }
  if(type==='extra') return form('extra',
    field('Extra type','extra',select('extra',[['wide','Wide'],['noBall','No ball'],['bye','Bye'],['legBye','Leg bye']],'wide','data-extra-type'))+
    `<div data-extra-runs>${field('Extra runs','extraRuns',select('extraRuns',[1,2,3,4,5].map(n=>[n,n]),1))}</div><div data-bat-runs hidden>${field('Runs off the bat','runs',select('runs',[0,1,2,3,4,5,6].map(n=>[n,n]),0))}</div>`,
    submit('Record extra'),`data-id="${data.id}"`);
  if(type==='wicket') return form('wicket',
    field('Dismissal','wicket',select('wicket',wicketTypes.map(x=>[x,x]),'Caught'))+
    field('Batter dismissed','out',select('out',[['striker','Striker'],['nonStriker','Non-striker']],'striker'))+
    field('Delivery','extra',select('extra',[['','Legal delivery'],['wide','Wide'],['noBall','No ball'],['bye','Bye'],['legBye','Leg bye']],'','data-wicket-extra'))+
    field('Fielder','fielderId',select('fielderId',fielders,''))+
    `<div data-wicket-bat>${field('Completed bat runs','runs',select('runs',[0,1,2,3,4,5,6].map(n=>[n,n]),0),'Use completed runs for a run out.')}</div><div data-wicket-extras hidden>${field('Extra runs','extraRuns',select('extraRuns',[1,2,3,4,5].map(n=>[n,n]),1))}</div>`
    ,submit('Record wicket'),`data-id="${data.id}"`);
  const e=existing||{};
  return form('editBall',
    field('Bat runs','runs',select('runs',[0,1,2,3,4,5,6].map(n=>[n,n]),e.runs||0))+
    field('Extra','extra',select('extra',[['','None'],...Object.entries(extraNames).map(([v,l])=>[v,{wide:'Wide',noBall:'No ball',bye:'Bye',legBye:'Leg bye'}[v]])],e.extra||''))+
    field('Extra runs','extraRuns',select('extraRuns',[1,2,3,4,5].map(n=>[n,n]),e.extraRuns||1))+
    field('Dismissal','wicket',select('wicket',[['','None'],...wicketTypes.map(x=>[x,x])],e.wicket||''))+
    field('Batter dismissed','out',select('out',[['striker','Striker'],['nonStriker','Non-striker']],e.out||'striker'))+
    field('Fielder','fielderId',select('fielderId',fielders,e.fielderId||''))+
    input('direction',e.direction??'','type="hidden"'),
    submit('Save delivery'),`data-id="${data.id}" data-innings="${data.innings}" data-index="${data.index}"`);
}
function listingForm(s,type,id) {
  const l=s.listings.find(x=>x.id===id);
  return form(l?'editListing':'listing',(l?'':field('Listing type','type',select('type',['Grounds','Officials','Academies','Clubs'].map(x=>[x,x]),type?type[0].toUpperCase()+type.slice(1):'Grounds')))+
    field('Name','name',input('name',l?.name||'','required maxlength="80"'))+field('City','city',input('city',l?.city||'','required maxlength="60"'))+
    field('Description','description',area('description',l?.description||'','rows="3" maxlength="300"')),submit(l?'Save listing':'Add listing'),`data-id="${esc(id||'')}"`);
}
function playerForm(s,id) {
  const p=s.players.find(x=>x.id===id);
  return form(p?'editPlayer':'createPlayer',
    field('Player name','name',input('name',p?.name||'','required maxlength="70"'))+
    field('City','city',input('city',p?.city||'','required maxlength="60"'))+
    field('Playing role','role',select('role',['Batter','Bowler','All-rounder','Wicketkeeper'].map(x=>[x,x]),p?.role||'All-rounder'))+
    (p?'':field('Team','teamId',select('teamId',[['','Independent player'],...s.teams.filter(isActive).map(t=>[t.id,t.name])],''))),submit(p?'Save player':'Add player'),`data-id="${esc(id||'')}"`);
}
function profileForm(s,ui,id) {
  const p=s.profiles.find(x=>x.id===id);
  return form('profileForm',field('Display name','name',input('name',p?.name||'','required maxlength="70" placeholder="Your name"'))+
    field('City','city',input('city',p?.city||'','required maxlength="60" placeholder="Your city"'))+
    field('Link player profile','playerId',select('playerId',[['','No linked player'],...s.players.filter(x=>isActive(x)||x.id===p?.playerId).map(x=>[x.id,x.name+' · '+x.city])],p?.playerId||'')),
    submit(p?'Save profile':'Create profile'),`data-id="${esc(id||'')}"`);
}
export function modalView(s,ui,type,data={}) {
  let title='',body='',wide=false;
  if(type==='createMatch') {title='Create a match';body=matchForm(s,data);wide=true;}
  else if(type==='createTeam'||type==='editTeam') {title=type==='editTeam'?'Edit team':'Add a team';body=teamForm(s,data.id);}
  else if(type==='createPlayer'||type==='editPlayer') {title=type==='editPlayer'?'Edit player':'Add a player';body=playerForm(s,data.id);}
  else if(type==='createTournament'||type==='editTournament') {title=type==='editTournament'?'Edit tournament':'Create a tournament';body=tournamentForm(s,data.id);wide=true;}
  else if(type==='startMatch') {title='Start match';body=startForm(s,data.id);}
  else if(type==='openers') {title='Set opening batters';body=openerForm(s,data.id);}
  else if(['extra','wicket','editBall','shot'].includes(type)) {title={extra:'Record an extra',wicket:'Record a wicket',editBall:'Edit delivery',shot:'Shot direction'}[type];body=ballForm(s,type,data);}
  else if(type==='editMatch') {
    const m=match(s,data.id); title='Edit match details';
    body=form('editMatch',field('Venue','venue',input('venue',m.venue,'required maxlength="100"'))+field('Date and time','date',dateInput(m.date))+(m.status==='upcoming'?field('Overs per side','overs',input('overs',m.overs,'type="number" min="1" max="100" required')):''),submit('Save details'),`data-id="${m.id}"`);
  } else if(type==='stream') {
    const m=match(s,data.id); title='Attach a live stream';
    body=form('stream',field('Public stream URL','url',input('url',m.streamUrl||'','type="url" placeholder="https://…"'),'Paste a link from your streaming provider. Clear the field to remove it.'),submit('Save link'),`data-id="${m.id}"`);
  } else if(type==='shareMatch') {
    title='Share match';const url=location.origin+location.pathname+'#match/'+data.id;
    body=`<div class="form-body"><p>Share this match page with spectators who can reach this server.</p><label class="field"><span>Match URL</span><input readonly value="${esc(url)}"></label><div class="panel-actions"><button class="btn btn-primary" data-action="copy" data-value="${esc(url)}">${icon('link',17)}Copy link</button>${button('Broadcast overlay','overlay','video','btn btn-outline',`data-id="${data.id}"`)}</div></div>`;
  } else if(type==='overlay') {
    title='Share match overlay';const url=location.origin+location.pathname+'#overlay/'+data.id;
    body=`<div class="form-body"><p>Use this page as a browser source in your broadcasting software. It updates as the score changes.</p><label class="field"><span>Overlay URL</span><input readonly value="${esc(url)}"></label><div class="panel-actions"><button class="btn btn-primary" data-action="copy" data-value="${esc(url)}">${icon('link',17)}Copy link</button><a class="btn btn-outline" href="#overlay/${data.id}">Open overlay</a></div></div>`;
  } else if(type==='endInnings') {
    title='End this innings?';body=form('endInnings','<p>This closes the current innings at its recorded score.</p>',submit('End innings'),`data-id="${data.id}"`);
  } else if(type==='listing'||type==='editListing') {title=type==='editListing'?'Edit listing':'Add a listing';body=listingForm(s,data.type,data.id);}
  else if(type==='profile') {
    title='Local profiles';
    body=`<div class="form-body"><p class="muted">Choose a profile in this workspace or create a new one.</p><div class="profile-list">${s.profiles.map(p=>`<button class="profile-choice" data-action="chooseProfile" data-id="${p.id}">${avatar(p.name,36)}<span>${esc(p.name)}<small>${esc(p.city)}</small></span>${icon('right',16)}</button>`).join('')}</div><div class="panel-actions">${button('Create profile','newProfile','plus')}${ui.profileId?button('Sign out','signOut','user','btn btn-outline'):''}${linkBtn('My profile','profile','user','btn btn-outline')}</div></div>`;
  } else if(type==='newProfile'||type==='editProfile') {title=type==='newProfile'?'Create local profile':'Edit profile';body=profileForm(s,ui,type==='editProfile'?ui.profileId:null);wide=true;}
  else if(type==='post') {title='Write a community post';body=form('post',field('Your update','text',area('text','','required rows="5" maxlength="1000" placeholder="Share a cricket update…"')),submit('Publish post'));}
  else if(type==='search') {
    title='Search cricket';body=`<div class="form-body search-modal-body"><div class="search-input-wrap">${icon('search',20)}<input type="search" data-global-search placeholder="Search matches, teams, players…" autocomplete="off"></div><div class="search-results" data-search-results>${searchResults(s,'')}</div></div>`;wide=true;
  }
  else if(type==='cart') {title='Cricket store cart';body=cartView(ui);}
  else if(type==='info') {title=data.title;body=`<div class="form-body"><p>${esc(data.message)}</p></div>`;}
  return `<div class="modal-backdrop" data-backdrop><section class="modal ${wide?'modal-wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-heading"><h2>${esc(title)}</h2><button class="icon-button" data-action="closeModal" aria-label="Close dialog">${icon('close',20)}</button></div>${body}</section></div>`;
}
export function searchResults(s,q) {
  const query=q.trim().toLowerCase();
  const items=[
    ...s.matches.map(m=>({name:team(s,m.teamAId).name+' vs '+team(s,m.teamBId).name,sub:'Match · '+m.status,route:'match/'+m.id,ic:'ball'})),
    ...s.tournaments.map(t=>({name:t.name,sub:'Tournament · '+t.city,route:'tournament/'+t.id,ic:'trophy'})),
    ...s.teams.filter(isActive).map(t=>({name:t.name,sub:'Team · '+t.city,route:'team/'+t.id,ic:'shield'})),
    ...s.players.filter(isActive).map(p=>({name:p.name,sub:'Player · '+p.city,route:'player/'+p.id,ic:'user'})),
    ...s.listings.map(l=>({name:l.name,sub:l.type+' · '+l.city,route:'listing/'+l.id,ic:'pin'}))
  ];
  const list=query?items.filter(i=>(i.name+' '+i.sub).toLowerCase().includes(query)).slice(0,25):items.slice(0,5);
  return `<div class="search-label">${query?'Results':'Explore matches and tournaments'}</div>${list.map(i=>`<a href="#${i.route}" class="search-result"><span>${icon(i.ic,19)}</span><div><b>${esc(i.name)}</b><small>${esc(i.sub)}</small></div>${icon('right',16)}</a>`).join('')||'<p class="muted">No results found.</p>'}`;
}
export const products=[
  {id:'bat',name:'English willow bat',category:'Bats',price:145,icon:'bat'},
  {id:'ball',name:'Red leather match ball',category:'Balls',price:18,icon:'ball'},
  {id:'gloves',name:'Batting gloves',category:'Protective gear',price:42,icon:'gloves'},
  {id:'pads',name:'Batting pads',category:'Protective gear',price:68,icon:'pads'}
];
function cartView(ui) {
  const items=products.filter(p=>ui.cart[p.id]>0);
  const total=items.reduce((a,p)=>a+p.price*ui.cart[p.id],0);
  return `<div class="form-body">${items.length?items.map(p=>`<div class="cart-row"><span><b>${esc(p.name)}</b><small>$${p.price} each</small></span><div class="quantity"><button data-action="cartMinus" data-id="${p.id}" aria-label="Remove one">−</button>${ui.cart[p.id]}<button data-action="cartPlus" data-id="${p.id}" aria-label="Add one">+</button></div></div>`).join(''):'<p>Your cart is empty.</p>'}${items.length?`<div class="cart-total">Total <b>$${total}</b></div><p class="muted">This workspace records a demo order. No payment is collected.</p><button class="btn btn-primary" data-action="placeOrder">Place demo order</button>`:''}</div>`;
}
