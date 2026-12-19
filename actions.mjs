import { randomUUID } from 'node:crypto';
import { startMatch, appendBall, undoBall, inningsState, settleMatch, bowlingOptions, wicketTypes, isActive } from './public/engine.js';
const id = () => randomUUID();
const clean = (v, label, max=100) => { const s=String(v ?? '').trim(); if (!s || s.length>max) throw new Error(label + ' is required and must be under ' + (max+1) + ' characters.'); return s; };
const optional = (v,max=150) => String(v ?? '').trim().slice(0,max);
const find = (list,key,label) => { const item=list.find(x=>x.id===key); if(!item) throw new Error(label + ' not found.'); return item; };
const date = v => { const d=new Date(v); if (!Number.isFinite(d.getTime())) throw new Error('Choose a valid date.'); return d.toISOString(); };
const overs = v => { const n=Number(v); if(!Number.isInteger(n)||n<1||n>100) throw new Error('Overs must be between 1 and 100.'); return n; };
const short = name => name.split(/\s+/).map(x=>x[0]).join('').toUpperCase().slice(0,3);
function makeRoster(state, teamId, roster, existing=[]) {
  if (!Array.isArray(roster)||roster.length<2||roster.length>20) throw new Error('Enter between 2 and 20 players.');
  const seen=new Set();
  return roster.map((entry,i)=>{
    const name=clean(typeof entry==='string'?entry:entry.name,'Player name',70);
    if(seen.has(name.toLowerCase())) throw new Error('Player names must be unique in a team.');
    seen.add(name.toLowerCase());
    const prior=state.players.find(p=>(entry.id===p.id)||(existing.includes(p.id)&&p.name.toLowerCase()===name.toLowerCase()));
    if(prior&&!isActive(prior)) throw new Error('Restore this player before adding them to a squad.');
    if(prior) { if(!prior.teamId) prior.teamId=teamId; prior.number=i+1; if(entry.role) prior.role=optional(entry.role,30); return prior.id; }
    const p={id:id(),name,teamId,number:i+1,role:optional(entry.role,30)||'All-rounder',city:''};
    state.players.push(p); return p.id;
  });
}
function makeMatch(state,p) {
  const a=find(state.teams,p.teamAId,'Team A'), b=find(state.teams,p.teamBId,'Team B');
  if(!isActive(a)||!isActive(b)) throw new Error('Restore archived teams before creating a match.');
  if(a.id===b.id) throw new Error('Choose two different teams.');
  const lineups={};
  for(const [team,selected] of [[a,p.lineupA],[b,p.lineupB]]) {
    const activeIds=team.playerIds.filter(pid=>isActive(state.players.find(p=>p.id===pid)));
    const list=Array.isArray(selected)?selected:activeIds.slice(0,11);
    if(list.length<2||list.length>11||new Set(list).size!==list.length||list.some(x=>!activeIds.includes(x))) throw new Error('Select 2 to 11 active players for each team.');
    lineups[team.id]=list;
  }
  const tournamentId=p.tournamentId||null;
  if(tournamentId) { const t=find(state.tournaments,tournamentId,'Tournament'); if(!t.teamIds.includes(a.id)||!t.teamIds.includes(b.id)) throw new Error('Both teams must belong to the tournament.'); }
  const m={id:id(),teamAId:a.id,teamBId:b.id,lineups,bowlingOptions:bowlingOptions(lineups,state.players),overs:overs(p.overs),venue:clean(p.venue,'Venue',100),date:date(p.date||new Date()),tournamentId,
    number:Number(p.number)||state.matches.filter(x=>x.tournamentId===tournamentId).length+1,
    tossWinnerId:[a.id,b.id].includes(p.tossWinnerId)?p.tossWinnerId:a.id,tossDecision:p.tossDecision==='bowl'?'bowl':'bat',
    status:'upcoming',innings:[],revision:0,streamUrl:''};
  if(p.start) startMatch(m);
  state.matches.push(m); return m;
}
function validateBall(p) {
  if(p.kind==='swap') return {kind:'swap'};
  const runs=Number(p.runs||0), extra=p.extra||null, extraRuns=Number(p.extraRuns||1);
  if(!Number.isInteger(runs)||runs<0||runs>6) throw new Error('Choose a valid number of bat runs.');
  if(extra&&!['wide','noBall','bye','legBye'].includes(extra)) throw new Error('Choose a valid extra.');
  if(extra&&extra!=='noBall'&&runs) throw new Error('Extras use the extra runs field.');
  if(extra&&extra!=='noBall'&&(!Number.isInteger(extraRuns)||extraRuns<1||extraRuns>5)) throw new Error('Extra runs must be between 1 and 5.');
  if(p.wicket&&!wicketTypes.includes(p.wicket)) throw new Error('Choose a dismissal type.');
  if(p.wicket&&p.wicket!=='Run out'&&runs) throw new Error('Only a run out can include completed bat runs.');
  if(p.wicket&&extra&&!((extra==='wide'&&['Run out','Stumped'].includes(p.wicket))||(['noBall','bye','legBye'].includes(extra)&&p.wicket==='Run out'))) throw new Error('This dismissal cannot be recorded with that extra.');
  const e={runs};
  if(extra) {e.extra=extra; if(extra!=='noBall') e.extraRuns=extraRuns;}
  if(p.wicket) {e.wicket=p.wicket;e.out=p.out==='nonStriker'?'nonStriker':'striker';if(p.fielderId)e.fielderId=String(p.fielderId);}
  if(p.direction!==undefined&&p.direction!==null&&Number.isFinite(Number(p.direction))) e.direction=Number(p.direction)%360;
  return e;
}
function checkFielding(match, inningsIndex, ball, teams) {
  if(!ball.fielderId) return;
  const state=inningsState(match,inningsIndex,teams);
  if(!state?.bowlingOrder.includes(ball.fielderId)) throw new Error('Choose a fielder from the fielding team.');
}
function checkDeliverySequence(match, teams) {
  for(let i=0;i<match.innings.length;i++) {
    const innings=match.innings[i], replay={...match,bowlerId:null,innings:[...match.innings.slice(0,i),{...innings,events:[],forcedEnd:false}]};
    for(const event of innings.events) {
      if(inningsState(replay,i,teams).finished) throw new Error('This correction would end the innings before later deliveries. Undo those deliveries first.');
      replay.innings[i].events.push(event);
    }
    if(i<match.innings.length-1&&!inningsState(match,i,teams).finished) throw new Error('The first innings must remain complete.');
  }
}
export function applyAction(state,type,p={}) {
  let result={};
  if(type==='createTeam'||type==='editTeam') {
    const existing=type==='editTeam'?find(state.teams,p.id,'Team'):null;
    const name=clean(p.name,'Team name',70), teamId=existing?.id||id();
    if(state.teams.some(t=>t.id!==teamId&&t.name.toLowerCase()===name.toLowerCase())) throw new Error('A team with that name already exists.');
    const team=existing||{id:teamId};
    const previous=team.playerIds?.slice()||[];
    const roster=makeRoster(state,teamId,p.roster,previous);
    Object.assign(team,{name,short:optional(p.short,3).toUpperCase()||short(name),city:clean(p.city,'City',60),color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#bd3939',playerIds:roster});
    for(const pid of roster) {const player=state.players.find(x=>x.id===pid);if(player.teamId===teamId) player.city=team.city;}
    if(!existing) state.teams.push(team); result={id:teamId};
    for(const pid of previous.filter(x=>!roster.includes(x))) {
      const player=state.players.find(x=>x.id===pid);
      if(player?.teamId===teamId) player.teamId=state.teams.find(t=>t.id!==teamId&&t.playerIds.includes(pid))?.id||null;
    }
  } else if(type==='createPlayer') {
    const name=clean(p.name,'Player name',70), city=clean(p.city,'City',60);
    const role=['Batter','Bowler','All-rounder','Wicketkeeper'].includes(p.role)?p.role:'All-rounder';
    const team=p.teamId?find(state.teams,p.teamId,'Team'):null;
    if(team&&!isActive(team)) throw new Error('Restore this team before adding players.');
    if(team&&team.playerIds.length>=20) throw new Error('This squad already has 20 players.');
    const player={id:id(),name,city,role,teamId:team?.id||null,number:team?team.playerIds.length+1:0};
    state.players.push(player); if(team)team.playerIds.push(player.id); result={id:player.id};
  } else if(type==='editPlayer') {
    const player=find(state.players,p.id,'Player');
    player.name=clean(p.name,'Player name',70); player.city=clean(p.city,'City',60);
    if(!['Batter','Bowler','All-rounder','Wicketkeeper'].includes(p.role)) throw new Error('Choose a playing role.');
    player.role=p.role; result={id:player.id};
  } else if(type==='createMatch') {
    result={id:makeMatch(state,p).id};
  } else if(type==='startMatch') {
    const m=find(state.matches,p.id,'Match'); if(m.status!=='upcoming') throw new Error('This match has already started.');
    if([m.teamAId,m.teamBId].includes(p.tossWinnerId)) m.tossWinnerId=p.tossWinnerId;
    m.tossDecision=p.tossDecision==='bowl'?'bowl':'bat'; startMatch(m);
  } else if(['ball','undo','bowler','openers','endInnings','editBall','editMatch','stream'].includes(type)) {
    const m=find(state.matches,p.id,'Match');
    if(['ball','undo','bowler','openers','endInnings','editBall'].includes(type)&&p.revision!=null&&p.revision!==m.revision) throw new Error('The match changed. Refresh and try again.');
    if(type==='ball') {
      const ball=validateBall(p.ball||{});
      checkFielding(m,m.innings.length-1,ball,state.teams); appendBall(m,ball,state.teams);
    }
    if(type==='undo') undoBall(m,state.teams);
    if(type==='bowler') {
      if(m.status!=='live') throw new Error('The match is not live.');
      const s=inningsState(m,m.innings.length-1,state.teams);
      if(!s.bowlingOrder.includes(p.bowlerId)) throw new Error('Choose a bowler from the fielding team.');
      const last=s.timeline.at(-1);
      if(last&&s.balls%6===0&&last.bowlerId===p.bowlerId) throw new Error('Choose a different bowler for the next over.');
      m.bowlerId=p.bowlerId; m.revision++;
    }
    if(type==='openers') {
      if(m.status!=='live'||!m.innings.length||m.innings.at(-1).events.length) throw new Error('Opening batters can be set before the first delivery.');
      const s=inningsState(m,m.innings.length-1,state.teams), ids=p.openers||[];
      if(ids.length!==2||ids[0]===ids[1]||ids.some(x=>!s.battingOrder.includes(x))) throw new Error('Choose two different opening batters.');
      m.innings.at(-1).openers=ids; m.revision++;
    }
    if(type==='endInnings') {
      if(m.status!=='live') throw new Error('The match is not live.');
      m.innings.at(-1).forcedEnd=true; m.bowlerId=null; settleMatch(m,state.teams); m.revision++;
    }
    if(type==='editBall') {
      const inn=m.innings?.[Number(p.inningsIndex)], n=Number(p.eventIndex);
      if(!inn?.events[n]||inn.events[n].kind==='swap') throw new Error('Ball not found.');
      const old=inn.events[n]; inn.events[n]={...validateBall(p.ball||{}),bowlerId:old.bowlerId};
      checkFielding(m,Number(p.inningsIndex),inn.events[n],state.teams);
      if(inn.events[n].kind==='swap') throw new Error('Use undo to change a strike adjustment.');
      checkDeliverySequence(m,state.teams);
      m.bowlerId=null; settleMatch(m,state.teams); m.revision++;
    }
    if(type==='editMatch') {m.venue=clean(p.venue,'Venue',100);m.date=date(p.date);if(m.status==='upcoming'&&p.overs!=null)m.overs=overs(p.overs);m.revision++;}
    if(type==='stream') {
      const u=optional(p.url,500);
      if(u&&!/^https?:\/\/[^\s]+$/i.test(u)) throw new Error('Enter an http or https stream link.');
      m.streamUrl=u; m.revision++;
    }
    result={id:m.id};
  } else if(type==='createTournament') {
    const teamIds=[...new Set(p.teamIds||[])];
    if(teamIds.length<2||teamIds.length>20) throw new Error('Choose 2 to 20 teams.');
    teamIds.forEach(t=>{if(!isActive(find(state.teams,t,'Team')))throw new Error('Restore archived teams before creating a tournament.');});
    const t={id:id(),name:clean(p.name,'Tournament name',90),short:short(p.name),city:clean(p.city,'City',60),venue:clean(p.venue,'Venue',100),overs:overs(p.overs),teamIds,date:date(p.date),color:'#b6413c'};
    state.tournaments.push(t);
    if(p.generate) {
      const pairs=[];
      for(let i=0;i<teamIds.length;i++) for(let j=i+1;j<teamIds.length;j++) pairs.push([teamIds[i],teamIds[j]]);
      pairs.forEach(([a,b],i)=>makeMatch(state,{teamAId:a,teamBId:b,overs:t.overs,venue:t.venue,date:new Date(new Date(t.date).getTime()+i*86400000).toISOString(),tournamentId:t.id,number:i+1}));
    }
    result={id:t.id};
  } else if(type==='editTournament') {
    const t=find(state.tournaments,p.id,'Tournament');
    t.name=clean(p.name,'Tournament name',90); t.city=clean(p.city,'City',60); t.venue=clean(p.venue,'Venue',100);
    if(Array.isArray(p.teamIds)) {
      const ids=[...new Set(p.teamIds)];
      if(ids.length<2||ids.length>20) throw new Error('Choose 2 to 20 teams.');
      ids.forEach(x=>find(state.teams,x,'Team'));
      if(state.matches.some(m=>m.tournamentId===t.id&&(!ids.includes(m.teamAId)||!ids.includes(m.teamBId)))) throw new Error('Teams with scheduled or played matches cannot be removed.');
      t.teamIds=ids;
    }
    result={id:t.id};
  } else if(type==='listing') {
    if(!['Grounds','Officials','Academies','Clubs'].includes(p.type)) throw new Error('Choose a listing type.');
    const item={id:id(),type:p.type,name:clean(p.name,'Name',80),city:clean(p.city,'City',60),description:optional(p.description,300)};
    state.listings.push(item); result={id:item.id};
  } else if(type==='editListing') {
    const item=find(state.listings,p.id,'Listing');
    item.name=clean(p.name,'Name',80);item.city=clean(p.city,'City',60);item.description=optional(p.description,300);result={id:item.id};
  } else if(type==='profile') {
    const prior=p.id?find(state.profiles,p.id,'Profile'):null;
    const item=prior||{id:id()};
    Object.assign(item,{name:clean(p.name,'Name',70),city:clean(p.city,'City',60),playerId:state.players.some(x=>x.id===p.playerId)?p.playerId:null});
    if(!prior) state.profiles.push(item); result={id:item.id};
  } else if(type==='follow') {
    const actor=clean(p.actor,'Profile',100), target=clean(p.target,'Target',100);
    const idx=state.follows.findIndex(x=>x.actor===actor&&x.target===target);
    if(idx>=0) state.follows.splice(idx,1); else state.follows.push({actor,target});
  } else if(type==='post') {
    const profile=state.profiles.find(x=>x.id===p.actor);
    const item={id:id(),author:profile?.name||'Community member',actor:optional(p.actor,100),text:clean(p.text,'Post',1000),date:new Date().toISOString(),likes:[]};
    state.posts.unshift(item); result={id:item.id};
  } else if(type==='like') {
    const post=find(state.posts,p.id,'Post'), actor=clean(p.actor,'Profile',100);
    if(post.likes.includes(actor)) post.likes=post.likes.filter(x=>x!==actor); else post.likes.push(actor);
  } else if(type==='order') {
    const items=Array.isArray(p.items)?p.items.filter(x=>Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=20):[];
    if(!items.length) throw new Error('Add an item to the cart first.');
    const order={id:id(),date:new Date().toISOString(),items}; state.orders.push(order); result={id:order.id};
  } else throw new Error('Unknown action.');
  return result;
}
