import {motionProof} from './face-motion-fixture.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const owner='face-archive-regression';
const mf=new Miniflare({bindings:{TRUST_SITES_IDENTITY:'true',AUTH_SECRET:'isolated-face-motion-signing-secret-32-characters'},modules:true,scriptPath:'.sites-runtime/api-test-worker.mjs',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET']});
try{
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort()){
  for(const statement of (await readFile('drizzle/'+file,'utf8')).split(';').map(x=>x.replaceAll('--> statement-breakpoint','').trim()).filter(Boolean))await db.prepare(statement).run();
 }
 async function request(path,body){
  const headers={'oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner+'@example.test',Origin:'http://test.local','Content-Type':'application/json'};
  const response=await mf.dispatchFetch('http://test.local'+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body)});
  return {status:response.status,...await response.json()};
 }
 assert.equal((await request('/api/workspace')).status,200);
 const model='face-api-1.7.15-ssd68-resnet128',sample=Array(128).fill(.1),samples=[sample,sample];
 const site=id=>({id,name:id,location:'Test'});
 const worker=(id,siteId)=>({id,siteId,name:id,trade:'Test'});
 const archived={...worker('archived','first'),archivedAt:new Date().toISOString()};
 const state={sites:[site('first'),site('second'),site('empty')],workers:[archived,worker('active','second'),worker('other','first')],attendance:[],materials:[],movements:[],photos:[],audit:[]};
 await db.prepare('UPDATE workspaces SET state=? WHERE owner=?').bind(JSON.stringify(state),owner).run();
 await db.prepare('INSERT INTO face_templates (id,owner,worker_id,descriptor,created,actor,consent) VALUES (?,?,?,?,?,?,?)').bind('old-template',owner,archived.id,JSON.stringify(samples),new Date().toISOString(),owner,'Test consent').run();
 async function enroll(workerId){
  const challenge=await request('/api/face',{action:'challenge',purpose:'enroll',workerId});
  assert.equal(challenge.status,200);
  return request('/api/face',{action:'submit',purpose:'enroll',workerId,model,samples,challenge:challenge.challenge,motion:motionProof(challenge,sample),consent:true});
 }
 assert.equal((await enroll('active')).status,200,'An archived face must not block a new enrollment');
 assert.equal((await db.prepare('SELECT count(*) as n FROM face_templates WHERE owner=?').bind(owner).first()).n,2,'Archiving retains the old template');
 const conflict=await enroll('other');
 assert.equal(conflict.status,422,'An active enrollment at another site must still block a duplicate');
 assert.equal(conflict.code,'ambiguous');
 const challenge=await request('/api/face',{action:'kiosk-challenge',siteId:'second',mode:'in'});
 assert.equal(challenge.status,200);
 const timeIn=await request('/api/face',{location:{timestamp:Date.now(),latitude:8.95,longitude:125.5,accuracy:12},action:'kiosk-submit',siteId:'second',mode:'in',challenge:challenge.challenge,model,samples,motion:motionProof(challenge,sample)});
 assert.equal(timeIn.status,200,JSON.stringify(timeIn));
 assert.equal(timeIn.workerName,'active');
 const wrongSite=await request('/api/face',{action:'kiosk-challenge',siteId:'first',mode:'in'});
 const wrongSiteResult=await request('/api/face',{location:{timestamp:Date.now(),latitude:8.95,longitude:125.5,accuracy:12},action:'kiosk-submit',siteId:'first',mode:'in',challenge:wrongSite.challenge,model,samples,motion:motionProof(wrongSite,sample)});
 assert.equal(wrongSiteResult.status,422);
 assert.equal(wrongSiteResult.code,'worker-other-site');
 assert.equal(Object.hasOwn(wrongSiteResult,'workerName'),false);
 const emptySite=await request('/api/face',{action:'kiosk-challenge',siteId:'empty',mode:'in'});
 assert.equal(emptySite.status,422);
 assert.equal(emptySite.code,'site-no-workers');
 const savedScan={location:{timestamp:Date.now(),latitude:8.95,longitude:125.5,accuracy:12},action:'kiosk-offline',id:crypto.randomUUID(),owner,userId:owner,siteId:'first',mode:'in',occurredAt:new Date().toISOString(),model,samples,motion:{frames:[{elapsed:0,eyeRatio:.3,yaw:0,descriptor:sample},{elapsed:400,eyeRatio:.3,yaw:0,descriptor:sample}]}};
 const wrongOffline=await request('/api/face',savedScan);
 assert.equal(wrongOffline.status,422);
 assert.equal(wrongOffline.code,'worker-other-site');
 assert.match(wrongOffline.error,/Wrong site.*first.*second/);
 const duplicateShift=await request('/api/face',{...savedScan,siteId:'second'});
 assert.equal(duplicateShift.status,422,'A second Time In must not create an extra shift');
 assert.equal(duplicateShift.code,'offline-attendance-conflict');
 const beforeCleanTest=await request('/api/workspace');
 const cleanState={...beforeCleanTest.state,attendance:[]};
 await db.prepare('UPDATE workspaces SET state=? WHERE owner=?').bind(JSON.stringify(cleanState),owner).run();
 const validScan={...savedScan,siteId:'second'};
 assert.equal((await request('/api/face',validScan)).recorded,true);
 assert.equal((await request('/api/face',validScan)).recorded,true);
 const workspace=await request('/api/workspace');
 assert.equal(workspace.state.offlineAttendance.filter(entry=>entry.id===savedScan.id).length,1,'A reconnect retry does not create duplicate attendance');
 const posted=workspace.state.offlineAttendance.find(entry=>entry.id===savedScan.id);
 assert.equal(posted.status,'accepted');
 assert.equal(workspace.state.attendance.length,1);
 assert.equal(workspace.state.attendance[0].timeIn,savedScan.occurredAt,'Preserve the original offline time in the official log');
 assert.equal(posted.attendanceId,workspace.state.attendance[0].id);
 const checkout={...validScan,id:crypto.randomUUID(),mode:'out',occurredAt:new Date().toISOString()};
 assert.equal((await request('/api/face',checkout)).recorded,true);
 assert.equal((await request('/api/workspace')).state.attendance[0].timeOut,checkout.occurredAt);
 console.log('PASS: archived face excluded from enrollment conflicts and Time In; active duplicates still rejected');
}finally{await mf.dispose()}



