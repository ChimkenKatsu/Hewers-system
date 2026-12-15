import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json'));
const {Miniflare}=wranglerRequire('miniflare');
const reads=[];
const mf=new Miniflare({
 bindings:{TRUST_SITES_IDENTITY:'true',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEY:'mock-only'},
 modules:true,scriptPath:'.sites-runtime/api-test-worker.mjs',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],
 outboundService:async req=>{
  const url=new URL(req.url);
  assert.equal(url.hostname,'fixture.invalid');
  assert.equal(req.method,'GET');
  const fields=url.searchParams.get('select');
  reads.push(fields);
  const row={state:{sites:[],workers:[],attendance:[]},revision:10,migrated_at:'2026-01-01'};
  return Response.json([Object.fromEntries(fields.split(',').map(k=>[k,row[k]]))]);
 }
});
try{
 const db=await mf.getD1Database('DB');for(const file of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort()){const sql=await readFile('drizzle/'+file,'utf8');for(const part of sql.split(';').map(x=>x.replaceAll('--> statement-breakpoint','').trim()).filter(Boolean))await db.prepare(part).run()}

 const headers={'oai-authenticated-user-id':'test','oai-authenticated-user-email':'test@example.test','x-workspace-id':'test'};
 const get=(path,h=headers)=>mf.dispatchFetch('http://test.local/api/'+path,{headers:h});
 assert.equal((await get('workspace?since=10',{})).status,401);
 assert.equal((await get('workspace?since=10',{...headers,'x-workspace-id':'other'})).status,403);
 assert.equal((await get('notifications')).status,401);
 assert.deepEqual(reads,[]);
 const unchanged=await (await get('workspace?since=10')).json();
 assert.equal(unchanged.unchanged,true);
 assert.equal(unchanged.state,undefined);
 assert.equal(unchanged.access.owner,'test');
 assert.deepEqual(reads,['revision,migrated_at']);
 for(const path of ['workspace?since=9','workspace','workspace?since=bad']){
  reads.length=0;
  const b=await (await get(path)).json();
  assert.equal(b.revision,10);
  assert.deepEqual(b.state.sites,[]);
  assert.equal(reads.filter(k=>k.includes('state')).length,1);
  assert(!reads.includes('*'));
 }
 console.log('PASS revision, access, notification and full load checks');
}finally{await mf.dispose()}
