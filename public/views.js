import { inningsState, oversText, rate, standings, eventLabel, isActive } from './engine.js';
import { esc,icon,brand,crest,avatar,team,player,tour,match,statusPill,dateText,timeText,relativeDate,since,compName,matchCaption,button,linkBtn,empty,matchInfo,scoreLine,playerStats,chartSvg,sr,economy } from './ui.js';
export function header(s,ui) {
  const section=ui.route.split('/')[0]||'matches', profile=s.profiles.find(p=>p.id===ui.profileId);
  const navLink=(label,route,active)=>`<a href="#${route}" class="nav-link ${active?'active':''}">${label}</a>`;
  const drop=(label,items,active)=>`<details class="nav-drop ${active?'selected':''}"><summary class="nav-link">${label} ${icon('chevron',14)}</summary><div class="drop-menu">${items.map(([n,r,ic])=>`<a href="#${r}">${icon(ic,17)}${n}</a>`).join('')}</div></details>`;
  const nav=navLink('Live scores','matches',['matches','match','score','overlay'].includes(section))+
    navLink('Tournaments','tournaments',['tournaments','tournament'].includes(section))+
    drop('Network',[['Players','network/players','user'],['Teams','network/teams','users'],['Grounds','network/grounds','pin'],['Officials','network/officials','flag'],['Academies','network/academies','book'],['Clubs','network/clubs','shield']],['network','player','team','listing'].includes(section))+
    navLink('Community','community',section==='community')+
    drop('More',[['Cricket insights','insights','chart'],['Cricket store','store','bag'],['Help centre','help','book']],['insights','store','help'].includes(section));
  return `<header class="site-header"><div class="header-inner"><a class="brand" href="#matches" aria-label="CricHeroes home">${brand()}</a><nav class="desktop-nav" aria-label="Main navigation">${nav}</nav><div class="header-actions"><button class="icon-button search-button" data-action="search" aria-label="Search" title="Search (Ctrl+K)">${icon('search',21)}</button><button class="profile-button" data-action="profile">${profile?avatar(profile.name,27):''}${profile?esc(profile.name.split(' ')[0]):'Sign in'}</button><button class="icon-button mobile-menu-button" data-action="mobileMenu" aria-label="Open navigation">${icon('menu',22)}</button></div></div><nav class="mobile-nav ${ui.mobileMenu?'open':''}">${nav}<button data-action="search" class="nav-link">Search</button></nav></header>`;
}
export function footer() {
  return `<footer class="site-footer"><div class="footer-inner"><a class="footer-brand" href="#matches">${brand()}</a><span>Community cricket match centre</span><div><a href="#help">Help centre</a><a href="#insights">Insights</a><a href="#profile">My profile</a></div></div><p>Local workspace · Sample cricket data</p></footer>`;
}
function hero(s,m) {
  const info=matchInfo(s,m), current=info.current;
  const pct=current?.target?Math.min(100,Math.round(current.runs/current.target*100)):Math.min(100,Math.round((current?.balls||0)/(m.overs*6)*100));
  return `<article class="featured"><div class="featured-content"><div class="feature-kicker">${statusPill('live')}<span class="kicker-divider"></span><span>${esc(matchCaption(s,m))}</span></div><div class="feature-scores">${scoreLine(s,m)}</div><div class="feature-bottom"><span class="chase-text">${icon('target',18)}${esc(info.note)}</span><a href="#match/${m.id}" class="feature-link">View scorecard ${icon('arrow',18)}</a></div></div><div class="feature-tag">${icon('spark',14)}Featured match</div><div class="feature-venue">${icon('pin',15)}${esc(m.venue)}</div><div class="feature-progress" style="--progress:${pct}%"></div></article>`;
}
export function matchCard(s,m) {
  const info=matchInfo(s,m);
  const note=m.status==='live'?info.note:m.status==='completed'?m.result:m.venue;
  return `<article class="match-card"><div class="card-top">${statusPill(m.status)}<span class="card-date">${esc(relativeDate(m.date))}${m.status==='upcoming'?' · '+esc(timeText(m.date)):''}</span></div><a class="card-main" href="#match/${m.id}"><div class="competition">${esc(compName(s,m))} <span>·</span> Match ${String(m.number||1).padStart(2,'0')}</div><div class="card-scores">${scoreLine(s,m,true)}</div></a><div class="card-footer"><span>${icon(m.status==='upcoming'?'pin':m.status==='completed'?'trophy':'target',15)}${esc(note)}</span><a class="card-arrow" href="#match/${m.id}" aria-label="View match">${icon('arrow',17)}</a></div></article>`;
}
export function tournamentCard(s,t) {
  const ms=s.matches.filter(m=>m.tournamentId===t.id), live=ms.filter(m=>m.status==='live').length;
  return `<a href="#tournament/${t.id}" class="tournament-card"><div class="tournament-icon" style="--t-color:${esc(t.color||'#b6413c')}">${icon('trophy',25)}</div><div class="tournament-copy"><div class="tournament-label">Tournament ${live?`<span class="mini-live">· ${live} live</span>`:''}</div><h3>${esc(t.name)}</h3><p>${icon('pin',14)}${esc(t.city)} <span>·</span> ${t.teamIds.length} teams <span>·</span> ${t.overs} overs</p></div><span class="t-card-arrow">${icon('right',19)}</span></a>`;
}
const heading=(eyebrow,title,desc,action='')=>`<div class="page-heading"><div>${eyebrow?`<div class="eyebrow">${esc(eyebrow)}</div>`:''}<h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${action}</div>`;
export function dashboard(s,ui) {
  const featured=s.matches.find(m=>m.featured&&m.status==='live')||s.matches.find(m=>m.status==='live');
  const filter=ui.matchFilter||'all', list=s.matches.filter(m=>m.id!==featured?.id);
  const filtered=list.filter(m=>filter==='all'||m.status===filter).sort((a,b)=>({live:0,upcoming:1,completed:2}[a.status]-{live:0,upcoming:1,completed:2}[b.status])||new Date(a.date)-new Date(b.date));
  const tabs=[['all','All matches'],['live','Live'],['upcoming','Upcoming'],['completed','Results']].map(([v,l])=>`<button class="filter-tab ${filter===v?'active':''}" data-action="matchFilter" data-value="${v}">${l}</button>`).join('');
  return `<main class="main-wrap dashboard">${heading('','Live scores','Follow the latest scores, fixtures and results from your cricket community.',button('Create match','createMatch','plus'))}${featured?hero(s,featured):''}
  <section class="section match-section"><div class="section-heading"><div><div class="eyebrow">MATCH CENTRE</div><h2>More matches</h2></div><div class="filter-tabs" aria-label="Filter matches">${tabs}</div></div>
  <div class="match-grid">${filtered.length?filtered.map(m=>matchCard(s,m)).join(''):empty('No matches here yet','Try another filter or create a match.',button('Create match','createMatch','plus'))}</div></section>
  <section class="section"><div class="section-heading"><div><div class="eyebrow">COMPETITIONS</div><h2>Tournament spotlight</h2></div>${linkBtn('View tournaments','tournaments','arrow','btn btn-quiet')}</div><div class="tournament-grid">${s.tournaments.slice(0,3).map(t=>tournamentCard(s,t)).join('')||empty('No tournaments yet','Create a competition to get started.')}</div></section></main>`;
}
function dismissal(s,b) {
  if(!b.out) return 'Not out';
  const bowler=b.bowlerId?player(s,b.bowlerId):'', fielder=b.fielderId?player(s,b.fielderId):'';
  if(b.out==='Caught'&&fielder) return 'c '+fielder+' b '+bowler;
  if(b.out==='Stumped'&&fielder) return 'st '+fielder+' b '+bowler;
  if(b.out==='Run out'&&fielder) return 'Run out ('+fielder+')';
  if(['Bowled','LBW','Hit wicket'].includes(b.out)&&bowler) return b.out+' · '+bowler;
  return b.out;
}
function scoreTable(s,st) {
  const battingRows=st.battingOrder.filter(id=>st.batting[id].balls||st.batting[id].runs||st.batting[id].out||id===st.striker||id===st.nonStriker);
  const bowlRows=st.bowlingOrder.filter(id=>st.bowling[id].balls||st.bowling[id].runs||st.bowling[id].wickets);
  return `<div class="score-table-wrap"><div class="table-scroll"><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>
  ${battingRows.map(id=>{const b=st.batting[id];return `<tr><td><a href="#player/${id}">${esc(player(s,id))}</a><small>${esc(dismissal(s,b))}${id===st.striker&&!st.finished?' · Striker':''}</small></td><td><b>${b.runs}</b></td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${sr(b.runs,b.balls)}</td></tr>`}).join('')}
  <tr><td>Extras</td><td colspan="5">${st.extras}</td></tr><tr class="total-row"><td>Total</td><td colspan="5">${st.runs}/${st.wickets} (${oversText(st.balls)} overs)</td></tr></tbody></table></div>
  <div class="table-subtitle">Bowling</div><div class="table-scroll"><table><thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Eco</th></tr></thead><tbody>${bowlRows.length?bowlRows.map(id=>{const b=st.bowling[id];return `<tr><td><a href="#player/${id}">${esc(player(s,id))}</a></td><td>${oversText(b.balls)}</td><td>${b.maidens}</td><td>${b.runs}</td><td><b>${b.wickets}</b></td><td>${economy(b.runs,b.balls)}</td></tr>`}).join(''):'<tr><td colspan="6">No overs bowled yet.</td></tr>'}</tbody></table></div>
  ${st.falls.length?`<div class="fall-list"><b>Fall of wickets</b><p>${st.falls.map(f=>`${f.runs}-${f.wickets} (${esc(player(s,f.playerId))}, ${oversText(f.balls)} ov)`).join(' · ')}</p></div>`:''}</div>`;
}
export function matchPage(s,ui,id) {
  const m=match(s,id); if(!m) return missing();
  const info=matchInfo(s,m), tab=ui.route.split('/')[2]||'scorecard';
  const primary=m.status==='live'?linkBtn('Open scorer','score/'+m.id,'edit','btn btn-primary'):m.status==='upcoming'?button('Start match','startMatch','play','btn btn-primary',`data-id="${m.id}"`):linkBtn('Edit scorecard','score/'+m.id,'edit','btn btn-outline');
  const controls=`<div class="panel-actions">${m.streamUrl?`<a class="btn btn-outline" href="${esc(m.streamUrl)}" target="_blank" rel="noopener">${icon('video',18)}Watch stream</a>`:''}${button('Share','shareMatch','link','btn btn-outline',`data-id="${m.id}"`)}${primary}</div>`;
  const tabs=[['scorecard','Scorecard'],['commentary','Commentary'],['highlights','Highlights'],['charts','Charts'],['details','Details']].map(([v,l])=>`<a class="content-tab ${tab===v?'active':''}" href="#match/${m.id}/${v}">${l}</a>`).join('');
  let body='';
  if(tab==='highlights') {
    const moments=info.states.flatMap((st,i)=>st.timeline.filter(e=>e.wicket||(!e.extra&&[4,6].includes(e.runs))).map(e=>({...e,innings:i}))).reverse();
    body=`<section class="panel"><div class="panel-heading"><h3>Match highlights</h3><span class="muted">Boundaries & wickets</span></div><div class="comment-list">${moments.map(e=>`<div class="comment-row"><span class="ball-label ${e.wicket?'wicket':'boundary'}">${esc(e.label)}</span><div><b>${esc(player(s,e.strikerId))}</b> · ${e.wicket?esc(e.wicket):e.total+' runs'}<small>Innings ${e.innings+1} · Over ${e.over+1} · ${e.score}/${e.wickets}</small></div></div>`).join('')||'<p class="muted">Boundaries and wickets will appear here.</p>'}</div></section>`;
  }
  if(tab==='scorecard') body=info.states.length?info.states.map((st,i)=>`<section class="panel innings-panel"><div class="panel-heading"><div><div class="eyebrow">INNINGS ${i+1}</div><h3>${esc(team(s,st.battingTeamId).name)}</h3></div><b>${st.runs}/${st.wickets}</b></div>${scoreTable(s,st)}</section>`).join(''):empty('Match has not started','The scorecard will appear once the match begins.');
  if(tab==='commentary') body=info.states.length?info.states.map((st,i)=>`<section class="panel"><div class="panel-heading"><h3>${esc(team(s,st.battingTeamId).name)} · Innings ${i+1}</h3></div><div class="comment-list">${st.timeline.slice().reverse().map(e=>`<div class="comment-row"><span class="ball-label ${e.wicket?'wicket':e.total>=4?'boundary':''}">${esc(e.label)}</span><div><b>${esc(player(s,e.strikerId))}</b> · ${e.wicket?esc(e.wicket):e.extra?esc(e.extra):e.total+' run'+(e.total===1?'':'s')}<small>Over ${Math.floor((e.balls-(e.legal?1:0))/6)} · ${e.score}/${e.wickets}</small></div></div>`).join('')||'<p class="muted">No deliveries yet.</p>'}</div></section>`).join(''):empty('No commentary yet','Commentary starts with the first delivery.');
  if(tab==='charts') body=info.states.length?info.states.map((st,i)=>`<section class="panel"><div class="panel-heading"><h3>${esc(team(s,st.battingTeamId).name)} · Innings ${i+1}</h3></div><div class="chart-grid">${[['runs','Runs per over'],['worm','Cumulative runs'],['wagon','Wagon wheel']].map(([t,l])=>`<div class="chart-box"><h4>${l}</h4>${chartSvg(s,m,i,t)}</div>`).join('')}</div></section>`).join(''):empty('No charts yet','Charts appear after scoring begins.');
  if(tab==='details') body=`<section class="panel"><div class="panel-heading"><h3>Match details</h3>${button('Edit details','editMatch','edit','btn btn-outline',`data-id="${m.id}"`)}</div><dl class="detail-list"><dt>Venue</dt><dd>${esc(m.venue)}</dd><dt>Date</dt><dd>${esc(dateText(m.date,{dateStyle:'full'}))} · ${esc(timeText(m.date))}</dd><dt>Format</dt><dd>${m.overs} overs</dd><dt>Toss</dt><dd>${esc(team(s,m.tossWinnerId).name)} chose to ${m.tossDecision==='bowl'?'bowl':'bat'}</dd></dl><div class="panel-actions">${button('Attach stream link','stream','video','btn btn-outline',`data-id="${m.id}"`)} ${button('Share overlay','overlay','link','btn btn-outline',`data-id="${m.id}"`)} ${button('Export scorecard','export','download','btn btn-outline',`data-id="${m.id}"`)}</div>${m.streamUrl?`<p><a href="${esc(m.streamUrl)}" target="_blank" rel="noopener">Watch stream ${icon('video',15)}</a></p>`:''}</section>`;
  return `<main class="main-wrap"><a class="back-link" href="#matches">${icon('back',16)}All matches</a><div class="detail-heading"><div><div class="eyebrow">MATCH CENTRE</div><h1>${esc(team(s,m.teamAId).name)} vs ${esc(team(s,m.teamBId).name)}</h1><p class="muted">${esc(matchCaption(s,m))}</p></div>${controls}</div><div class="detail-score"><div class="feature-kicker">${statusPill(m.status)}<span>${m.overs} overs</span></div><div class="detail-score-lines">${scoreLine(s,m)}</div><div class="detail-score-note">${icon('target',17)}${esc(info.note)} <span>·</span> ${esc(m.venue)}</div></div><div class="content-tabs">${tabs}</div><div class="stack">${body}</div></main>`;
}
export function tournamentsPage(s) {
  return `<main class="main-wrap">${heading('COMPETITIONS','Tournaments','Explore competitions, schedules and points tables.',button('Create tournament','createTournament','plus'))}<div class="tournament-grid tournament-page-grid">${s.tournaments.map(t=>tournamentCard(s,t)).join('')||empty('No tournaments yet','Create your first tournament.')}</div></main>`;
}
export function tournamentPage(s,ui,id) {
  const t=tour(s,id); if(!t) return missing();
  const ms=s.matches.filter(m=>m.tournamentId===id), tab=ui.route.split('/')[2]||'overview';
  const rows=standings(t,s.matches,s.teams);
  const table=`<section class="panel"><div class="panel-heading"><h3>Points table</h3></div><div class="table-scroll"><table><thead><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><span class="inline-team"><small>${i+1}</small>${crest(team(s,r.id),30)}<a href="#team/${r.id}">${esc(team(s,r.id).name)}</a></span></td><td>${r.played}</td><td>${r.wins}</td><td>${r.losses}</td><td>${r.ties}</td><td><b>${r.points}</b></td><td>${r.nrr.toFixed(3)}</td></tr>`).join('')}</tbody></table></div></section>`;
  const fixtures=`<div class="match-grid">${ms.map(m=>matchCard(s,m)).join('')||empty('No fixtures','Add a match to this tournament.',button('Create match','createMatch','plus','btn btn-primary',`data-tournament="${id}"`))}</div>`;
  const tabs=[['overview','Overview'],['fixtures','Fixtures'],['standings','Points table'],['leaders','Leaderboard']].map(([v,l])=>`<a href="#tournament/${id}/${v}" class="content-tab ${tab===v?'active':''}">${l}</a>`).join('');
  let body=tab==='fixtures'?fixtures:tab==='standings'?table:tab==='leaders'?leaderboard(s,ms):`${table}<div class="section-heading"><h2>Fixtures</h2></div>${fixtures}`;
  const actions=`<div class="panel-actions">${button('Edit tournament','editTournament','edit','btn btn-outline',`data-id="${id}"`)}${button('Add match','createMatch','plus','btn btn-primary',`data-tournament="${id}"`)}</div>`;
  return `<main class="main-wrap"><a class="back-link" href="#tournaments">${icon('back',16)}All tournaments</a>${heading('TOURNAMENT',t.name,t.city+' · '+t.teamIds.length+' teams · '+t.overs+' overs',actions)}<div class="content-tabs">${tabs}</div><div class="stack">${body}</div></main>`;
}
function leaderboard(s,ms=s.matches) {
  const ids=new Set();
  ms.forEach(m=>(m.innings||[]).forEach((_,i)=>{const st=inningsState(m,i,s.teams);Object.values(st.batting).filter(b=>b.balls||b.runs).forEach(b=>ids.add(b.id));Object.values(st.bowling).filter(b=>b.balls||b.wickets).forEach(b=>ids.add(b.id));}));
  const stats=[...ids].map(id=>{let runs=0,wickets=0,balls=0;ms.forEach(m=>(m.innings||[]).forEach((_,i)=>{const st=inningsState(m,i,s.teams);runs+=st.batting[id]?.runs||0;wickets+=st.bowling[id]?.wickets||0;balls+=st.batting[id]?.balls||0;}));return {id,runs,wickets,balls};}).sort((a,b)=>b.runs-a.runs||b.wickets-a.wickets);
  return `<section class="panel"><div class="panel-heading"><h3>Player leaderboard</h3></div><div class="table-scroll"><table><thead><tr><th>Player</th><th>Runs</th><th>Balls</th><th>Wickets</th></tr></thead><tbody>${stats.slice(0,20).map(r=>`<tr><td><a href="#player/${r.id}">${esc(player(s,r.id))}</a></td><td><b>${r.runs}</b></td><td>${r.balls}</td><td>${r.wickets}</td></tr>`).join('')||'<tr><td colspan="4">No player statistics yet.</td></tr>'}</tbody></table></div></section>`;
}
export function isFollowing(s,ui,target) {return s.follows.some(f=>f.actor===ui.actor&&f.target===target);}
const followBtn=(s,ui,id)=>button(isFollowing(s,ui,id)?'Following':'Follow','follow',isFollowing(s,ui,id)?'check':'plus','btn btn-small btn-outline',`data-id="${esc(id)}"`);
export function networkPage(s,ui) {
  const type=ui.route.split('/')[1]||'players', types=['players','teams','grounds','officials','academies','clubs'];
  const tabs=types.map(t=>`<a href="#network/${t}" class="content-tab ${t===type?'active':''}">${t[0].toUpperCase()+t.slice(1)}</a>`).join('');
  let cards='';
  if(type==='players') cards=s.players.filter(isActive).map(p=>`<article class="directory-card" data-filter="${esc(p.name+' '+p.city+' '+p.role)}">${avatar(p.name,52)}<div class="directory-copy"><a href="#player/${p.id}"><h3>${esc(p.name)}</h3></a><p>${esc(p.role)} · ${esc(p.teamId?team(s,p.teamId).name:'Independent player')}</p></div>${followBtn(s,ui,p.id)}</article>`).join('');
  else if(type==='teams') cards=s.teams.filter(isActive).map(t=>`<article class="directory-card" data-filter="${esc(t.name+' '+t.city)}">${crest(t,52)}<div class="directory-copy"><a href="#team/${t.id}"><h3>${esc(t.name)}</h3></a><p>${esc(t.city)} · ${t.playerIds.filter(id=>isActive(s.players.find(p=>p.id===id))).length} players</p></div>${followBtn(s,ui,t.id)}</article>`).join('');
  else cards=s.listings.filter(l=>l.type.toLowerCase()===type).map(l=>`<article class="directory-card" data-filter="${esc(l.name+' '+l.city)}"><span class="listing-icon">${icon(type==='grounds'?'pin':type==='officials'?'flag':'book',24)}</span><div class="directory-copy"><a href="#listing/${l.id}"><h3>${esc(l.name)}</h3></a><p>${esc(l.city)} · ${esc(l.type)}</p></div>${icon('right',17)}</article>`).join('');
  const action=type==='teams'?button('Add team','createTeam','plus'):type==='players'?button('Add player','createPlayer','plus'):button('Add listing','listing','plus','btn btn-primary',`data-type="${type}"`);
  return `<main class="main-wrap">${heading('CRICKET NETWORK','Network','Find players, teams and cricket resources.',action)}<div class="content-tabs">${tabs}</div><div class="directory-search">${icon('search',18)}<input type="search" placeholder="Filter ${esc(type)}" aria-label="Filter ${esc(type)}" data-directory-filter></div><div class="directory-grid">${cards||empty('No listings yet','Add a listing to get started.')}</div><p id="filter-empty" class="muted" hidden>No matching results.</p></main>`;
}
export function playerPage(s,ui,id) {
  const p=s.players.find(x=>x.id===id); if(!p) return missing();
  const st=playerStats(s,id), t=team(s,p.teamId);
  const stats=[['Matches',st.matches],['Runs',st.runs],['Highest',st.highest],['Wickets',st.wickets],['Strike rate',sr(st.runs,st.balls)],['Economy',economy(st.conceded,st.bowled)]];
  return `<main class="main-wrap"><a class="back-link" href="#network/players">${icon('back',16)}Players</a><section class="profile-hero">${avatar(p.name,76)}<div><div class="eyebrow">PLAYER PROFILE</div><h1>${esc(p.name)}</h1><p>${esc(p.role)} · ${esc(p.city)}${p.teamId?` · <a href="#team/${t.id}">${esc(t.name)}</a>`:''}</p></div><div class="panel-actions">${followBtn(s,ui,id)}${button('Edit player','editPlayer','edit','btn btn-outline',`data-id="${id}"`)}</div></section><div class="stat-grid">${stats.map(([l,v])=>`<div class="stat-box"><small>${l}</small><strong>${v}</strong></div>`).join('')}</div><section class="panel"><div class="panel-heading"><h3>Batting & bowling</h3></div><dl class="detail-list"><dt>Fours</dt><dd>${st.fours}</dd><dt>Sixes</dt><dd>${st.sixes}</dd><dt>Balls faced</dt><dd>${st.balls}</dd><dt>Overs bowled</dt><dd>${oversText(st.bowled)}</dd></dl></section></main>`;
}
export function teamPage(s,ui,id) {
  const t=s.teams.find(x=>x.id===id); if(!t) return missing();
  const ms=s.matches.filter(m=>m.teamAId===id||m.teamBId===id);
  return `<main class="main-wrap"><a class="back-link" href="#network/teams">${icon('back',16)}Teams</a><section class="profile-hero">${crest(t,78)}<div><div class="eyebrow">TEAM PROFILE</div><h1>${esc(t.name)}</h1><p>${esc(t.city)} · ${t.playerIds.length} players</p></div><div class="panel-actions">${followBtn(s,ui,id)}${button('Edit team','editTeam','edit','btn btn-outline',`data-id="${id}"`)}</div></section><section class="section"><div class="section-heading"><h2>Squad</h2></div><div class="directory-grid">${t.playerIds.filter(pid=>isActive(s.players.find(p=>p.id===pid))).map(pid=>{const p=s.players.find(x=>x.id===pid);return p?`<a class="directory-card" href="#player/${pid}">${avatar(p.name)}<div class="directory-copy"><h3>${esc(p.name)}</h3><p>${esc(p.role)}</p></div>${icon('right',16)}</a>`:'';}).join('')}</div></section><section class="section"><div class="section-heading"><h2>Matches</h2></div><div class="match-grid">${ms.map(m=>matchCard(s,m)).join('')||empty('No matches yet','Create a match for this team.')}</div></section></main>`;
}
export function listingPage(s,id) {
  const l=s.listings.find(x=>x.id===id); if(!l) return missing();
  return `<main class="main-wrap"><a class="back-link" href="#network/${l.type.toLowerCase()}">${icon('back',16)}Network</a>${heading(l.type,l.name,l.city,button('Edit listing','editListing','edit','btn btn-outline',`data-id="${id}"`))}<section class="panel"><div class="panel-heading"><h3>About</h3></div><p>${esc(l.description||'No description added.')}</p></section></main>`;
}
export function communityPage(s,ui) {
  return `<main class="main-wrap narrow-wrap">${heading('CRICKET COMMUNITY','Community','Share match updates and celebrate your cricket community.',button('Write a post','post','plus'))}<div class="stack">${s.posts.map(p=>`<article class="panel post-card"><div class="post-header">${avatar(p.author,44)}<div><b>${esc(p.author)}</b><small>${since(p.date)}</small></div></div><p>${esc(p.text)}</p><button class="like-button ${p.likes.includes(ui.actor)?'liked':''}" data-action="like" data-id="${p.id}">${icon('heart',17)} ${p.likes.length} ${p.likes.length===1?'cheer':'cheers'}</button></article>`).join('')||empty('No posts yet','Share the first update.')}</div></main>`;
}
export function insightsPage(s) {
  const live=s.matches.filter(m=>m.status==='live').length, done=s.matches.filter(m=>m.status==='completed').length;
  const totals=s.matches.flatMap(m=>(m.innings||[]).map((_,i)=>inningsState(m,i,s.teams)));
  const runs=totals.reduce((a,b)=>a+b.runs,0), wickets=totals.reduce((a,b)=>a+b.wickets,0);
  return `<main class="main-wrap">${heading('ANALYTICS','Cricket insights','Explore performance across your match centre.')}<div class="stat-grid">${[['Live matches',live],['Completed',done],['Runs scored',runs],['Wickets',wickets]].map(([l,v])=>`<div class="stat-box"><small>${l}</small><strong>${v}</strong></div>`).join('')}</div>${leaderboard(s)}</main>`;
}
export function profilePage(s,ui) {
  const p=s.profiles.find(x=>x.id===ui.profileId);
  if(!p) return `<main class="main-wrap">${heading('ACCOUNT','My profile','Create a local cricket profile to personalize this workspace.')}${empty('No profile selected','Choose or create a local profile.',button('Sign in','profile','user'))}</main>`;
  const follows=s.follows.filter(f=>f.actor===ui.actor);
  return `<main class="main-wrap">${heading('ACCOUNT','My profile','Manage your local cricket profile.')}<section class="profile-hero">${avatar(p.name,76)}<div><h2>${esc(p.name)}</h2><p>${esc(p.city)}</p></div>${button('Edit profile','editProfile','edit','btn btn-outline')}</section><div class="stat-grid">${[['Following',follows.length],['Posts',s.posts.filter(x=>x.actor===p.id).length]].map(([l,v])=>`<div class="stat-box"><small>${l}</small><strong>${v}</strong></div>`).join('')}</div>${p.playerId?linkBtn('View player statistics','player/'+p.playerId,'chart','btn btn-outline'):''}</main>`;
}
export function helpPage() {
  const qa=[['How do I score a match?','Create two teams, then create a match and start it. Open the scorer from the match page to record runs, extras and wickets.'],['How do I correct a delivery?','Use Undo in the scorer for the latest delivery. The scorer also lets you edit an earlier ball.'],['How are tournament points calculated?','A win earns 2 points and a tie earns 1 point per team. Net run rate uses runs per over for and against, with all-out innings counted at the full allocation.'],['How can spectators follow a match?','Share the match page URL with people who can reach this server. Scores update automatically while the page is open.'],['Where is my data saved?','The server saves workspace data in data/cricket.sqlite. Local profiles are shared workspace identities. This installation has no external account service.'],['Can I stream a match?','Attach a public stream URL from the match Details tab. The link opens the stream provider. The overlay page can be added to broadcasting software.']];
  return `<main class="main-wrap narrow-wrap">${heading('SUPPORT','Help centre','Guides for scoring and managing your cricket workspace.')}<div class="stack">${qa.map(([q,a])=>`<details class="panel faq"><summary>${esc(q)}${icon('chevron',17)}</summary><p>${esc(a)}</p></details>`).join('')}</div></main>`;
}
export function missing(){return `<main class="main-wrap">${empty('Page not found','This page is unavailable.',linkBtn('Back to scores','matches','back','btn btn-primary'))}</main>`;}
