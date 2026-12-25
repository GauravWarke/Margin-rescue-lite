// Run with @electric-sql/pglite installed in a disposable test environment.
import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const db=new PGlite()
const execute=sql=>db.exec(sql)
const uuid=n=>"'00000000-0000-0000-0000-"+String(n).padStart(12,'0')+"'"
const [a,b,v,s,p,i]=[1,2,3,4,5,6].map(uuid)
await execute(`create role authenticated; create role anon;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as 'select current_setting(''test.id'')::uuid';
grant usage on schema auth to authenticated;insert into auth.users values(${a}),(${b});`)
await execute(readFileSync('db/workspaces.sql','utf8'))
await execute(`set role authenticated;set test.id=${a};
insert into mr_businesses(id,name,industry) values(${a},'A','cafe');
insert into mr_venues values(${a},${v},'Shop');
insert into mr_suppliers values(${a},${s},'Supplier');
insert into mr_products values(${a},${s},${p},'Milk',null);
insert into mr_bills values(${a},${s},${i},${v},'A1',current_date,'ex',300);
insert into mr_bill_lines values(${a},${s},${i},1,${p},'mL',1000,1,300);
insert into mr_credit_cases values(${a},${s},${i},1,'review');`)
const tables=['businesses','venues','suppliers','products','bills','bill_lines','credit_cases']
for(const table of tables){
 const sql='select * from mr_'+table
 assert.equal((await db.query(sql)).rows.length,1)
 await execute('set test.id='+b)
 assert.equal((await db.query(sql)).rows.length,0)
 const key=table==='businesses'?'id':'business_id'
 assert.equal((await db.query('update mr_'+table+' set '+key+'='+key+' returning *')).rows.length,0)
 await execute('reset role;set role anon')
 await assert.rejects(execute(sql),{code:'42501'})
 await execute('reset role;set role authenticated;set test.id='+a)
}
await execute(`set test.id=${b};insert into mr_businesses(id,name,industry) values(${b},'B','bakery')`)
await assert.rejects(execute(`insert into mr_venues values(${a},default,'Leak')`),{code:'42501'})
await assert.rejects(execute(`insert into mr_products values(${b},${s},default,'Mixed',null)`),{code:'23503'})
await db.close()
console.log('Seven workspace tables passed local access checks')
