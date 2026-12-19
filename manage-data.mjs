import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
const root=fileURLToPath(new URL('.',import.meta.url));
const path=join(resolve(process.env.CRICKET_DATA_DIR||join(root,'data')),'cricket.sqlite');
const [command='list',kind,...ids]=process.argv.slice(2);
const kinds={team:'teams',teams:'teams',player:'players',players:'players'};
const usage='Usage: node manage-data.mjs list [teams|players]\n       node manage-data.mjs archive|restore team|player ID [ID ...]';
function main() {
  if(!['list','archive','restore'].includes(command)||kind&&!kinds[kind]||command!=='list'&&(!kind||!ids.length)) throw new Error(usage);
  if(!existsSync(path)) throw new Error('Workspace data was not found. Start the scorer once first.');
  const db=new DatabaseSync(path,{readOnly:command==='list'});
  let transaction=false;
  try {
    if(command!=='list'){db.exec('BEGIN IMMEDIATE');transaction=true;}
    const row=db.prepare('SELECT body, revision FROM app_state WHERE id=1').get();
    if(!row)throw new Error('Workspace data was not found.');
    const state=JSON.parse(row.body);
    if(command==='list') {
      for(const collection of kind?[kinds[kind]]:['teams','players']) {
        console.log('\n'+collection.toUpperCase());
        for(const item of state[collection]) console.log([item.id,item.name,item.archivedAt?'Archived':'Active'].join('\t'));
      }
      return;
    }
    const records=[...new Set(ids)].map(id=>{
      const item=state[kinds[kind]].find(x=>x.id===id);
      if(!item)throw new Error('Record not found: '+id);
      return item;
    });
    for(const item of records) {
      if(command==='archive')item.archivedAt=item.archivedAt||new Date().toISOString();
      else delete item.archivedAt;
    }
    db.prepare('UPDATE app_state SET body=?, revision=? WHERE id=1').run(JSON.stringify(state),row.revision+1);
    db.exec('COMMIT');transaction=false;
    for(const item of records) console.log((command==='archive'?'Archived: ':'Restored: ')+item.name);
  } finally {
    if(transaction)db.exec('ROLLBACK');
    db.close();
  }
}
try{main();}catch(error){console.error(error.message);process.exitCode=1;}
