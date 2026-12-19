import test from 'node:test';
import assert from 'node:assert/strict';
import { startMatch,appendBall,undoBall,inningsState,standings,oversText } from '../public/engine.js';
import { applyAction } from '../actions.mjs';
function fixture() {
  const teams=[
    {id:'a',name:'A',short:'A',playerIds:['a1','a2','a3','a4']},
    {id:'b',name:'B',short:'B',playerIds:['b1','b2','b3','b4']}
  ];
  const m={id:'m',teamAId:'a',teamBId:'b',overs:1,tossWinnerId:'a',tossDecision:'bat',status:'upcoming',revision:0,
    lineups:{a:teams[0].playerIds,b:teams[1].playerIds},bowlingOptions:{a:['a3','a4'],b:['b3','b4']},innings:[]};
  const players=teams.flatMap(t=>t.playerIds.map(id=>({id,name:id,teamId:t.id,role:'All-rounder'})));
  const state={teams,players,matches:[m],tournaments:[],listings:[],profiles:[],posts:[],follows:[],orders:[]};
  startMatch(m); return {m,teams,state};
}
test('extras, strike and bowling figures follow legal deliveries',()=>{
  const {m,teams}=fixture();
  appendBall(m,{runs:1},teams);
  appendBall(m,{runs:0,extra:'wide',extraRuns:2},teams);
  appendBall(m,{runs:4,extra:'noBall'},teams);
  appendBall(m,{runs:0,extra:'bye',extraRuns:1},teams);
  const s=inningsState(m,0,teams);
  assert.equal(s.runs,9); assert.equal(s.balls,2); assert.equal(s.extras,4);
  assert.equal(s.batting.a1.runs,5); assert.equal(s.batting.a2.runs,0);
  assert.equal(s.bowling.b3.runs,8); assert.equal(s.bowling.b3.wides,2);
  assert.equal(s.striker,'a2'); assert.equal(oversText(s.balls),'0.2');
});
test('over rotation, target, result and undo across innings',()=>{
  const {m,teams}=fixture();
  for(let i=0;i<6;i++)appendBall(m,{runs:1},teams);
  assert.equal(m.innings.length,2);
  assert.equal(inningsState(m,1,teams).target,7);
  appendBall(m,{runs:6},teams);
  appendBall(m,{runs:1},teams);
  assert.equal(m.status,'completed'); assert.match(m.result,/B won by 3 wickets/);
  undoBall(m,teams);
  assert.equal(m.status,'live'); assert.equal(inningsState(m,1,teams).runs,6);
  undoBall(m,teams); undoBall(m,teams);
  assert.equal(m.innings.length,1); assert.equal(inningsState(m,0,teams).balls,5);
});
test('wickets, run outs and manual end can be undone',()=>{
  const {m,teams,state}=fixture();
  appendBall(m,{runs:0,wicket:'Caught',fielderId:'b1'},teams);
  appendBall(m,{runs:1,wicket:'Run out',out:'nonStriker',fielderId:'b2'},teams);
  const s=inningsState(m,0,teams);
  assert.equal(s.wickets,2); assert.equal(s.bowling.b3.wickets,1);
  assert.equal(s.batting.a1.fielderId,'b1');
  applyAction(state,'endInnings',{id:'m',revision:m.revision});
  assert.equal(m.innings.length,2);
  undoBall(m,teams);
  assert.equal(m.innings.length,1); assert.equal(inningsState(m,0,teams).wickets,2);
  assert.equal(inningsState(m,0,teams).finished,false);
});
test('opening batters and bowler can be selected',()=>{
  const {m,teams,state}=fixture();
  applyAction(state,'openers',{id:'m',revision:m.revision,openers:['a3','a4']});
  applyAction(state,'bowler',{id:'m',revision:m.revision,bowlerId:'b4'});
  appendBall(m,{runs:2},teams);
  const s=inningsState(m,0,teams);
  assert.equal(s.batting.a3.runs,2);assert.equal(s.bowling.b4.runs,2);
  assert.throws(()=>applyAction(state,'openers',{id:'m',openers:['a1','a2']}),/before/);
});
test('editing and revision checks preserve match history',()=>{
  const {m,teams,state}=fixture();
  appendBall(m,{runs:1},teams);appendBall(m,{runs:4},teams);
  assert.throws(()=>applyAction(state,'ball',{id:'m',revision:0,ball:{runs:1}}),/changed/);
  applyAction(state,'editBall',{id:'m',revision:m.revision,inningsIndex:0,eventIndex:0,ball:{runs:2}});
  assert.equal(inningsState(m,0,teams).runs,6);
  assert.throws(()=>applyAction(state,'ball',{id:'m',ball:{runs:4,wicket:'Caught'}}),/run out/);
});
test('tournament scheduling and points table',()=>{
  const {m,teams,state}=fixture();
  const t=applyAction(state,'createTournament',{name:'Cup',city:'Pune',venue:'Oval',overs:1,date:new Date().toISOString(),teamIds:['a','b'],generate:true});
  const scheduled=state.matches.find(x=>x.tournamentId===t.id);
  assert.equal(scheduled.status,'upcoming');
  m.tournamentId=t.id;
  for(let i=0;i<6;i++)appendBall(m,{runs:1},teams);
  for(let i=0;i<6;i++)appendBall(m,{runs:0},teams);
  const rows=standings(state.tournaments[0],state.matches,teams);
  assert.equal(rows[0].id,'a');assert.equal(rows[0].points,2);assert.equal(rows[0].nrr,6);
});
test('team and player creation keeps roster references',()=>{
  const {state}=fixture();
  const p=applyAction(state,'createPlayer',{name:'New Player',city:'Pune',role:'Bowler'});
  const t=applyAction(state,'createTeam',{name:'New Team',city:'Pune',short:'NT',color:'#c7363e',roster:[{id:p.id,name:'New Player',role:'Bowler'},{name:'Second Player',role:'Batter'}]});
  assert.equal(state.teams.find(x=>x.id===t.id).playerIds[0],p.id);
  assert.equal(state.players.find(x=>x.id===p.id).teamId,t.id);
});
