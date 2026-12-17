import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';

const require=createRequire(import.meta.url);
const {Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const owner='offline-photo-test';
const descriptor=Array(128).fill(.1);
const jpeg=(value)=>'data:image/jpeg;base64,'+Buffer.from([255,216,255,value,255,217]).toString('base64');
const dayMs=24*60*60*1000;
const photos=new Map();
let state={
 sites:[{id:'site',name:'Test',location:'Test'}],
 workers:[{id:'worker',name:'Worker',siteId:'site',trade:'Test'}],
 attendance:[],materials:[],movements:[],photos:[],audit:[],
};
let revision=0, rejectRevision=true;
const mf=new Miniflare({
 modules:true, scriptPath:'.sites-runtime/api-test-worker.mjs', compatibilityDate:'2026-05-15',
 compatibilityFlags:['nodejs_compat'], d1Databases:['DB'], r2Buckets:['BUCKET'],
 bindings:{TRUST_SITES_IDENTITY:'true',SUPABASE_URL:'https://supabase-fixture.test',SUPABASE_SECRET_KEY:'fixture'},
 outboundService:async request=>{
  const url=new URL(request.url);
  switch(url.pathname){
   case '/rest/v1/hewers_workspaces':
    return Response.json([{id:owner,state,revision,migrated_at:'2026-11-01T00:00:00Z'}]);
   case '/rest/v1/hewers_face_enrollments':
    return Response.json(url.searchParams.has('worker_id')?[]:[{worker_id:'worker',descriptors:[descriptor,descriptor]}]);
   case '/rest/v1/rpc/hewers_commit_attendance_photo': {
    const body=await request.json();
    assert.equal(body.p_owner,owner);
    assert.equal(body.p_revision,revision);
    if(rejectRevision){rejectRevision=false;return Response.json(false);}
    photos.set(body.p_attendance_id+':'+body.p_event,{photo_data:body.p_photo,expiresAt:body.p_expires_at});
    state=body.p_state;
    revision++;
    return Response.json(true);
   }
   case '/rest/v1/rpc/hewers_commit': {
    const body=await request.json();
    assert.equal(body.p_revision,revision);
    state=body.p_state;
    revision++;
    return Response.json(true);
   }
   case '/rest/v1/hewers_attendance_photos': {
    const id=url.searchParams.get('attendance_id').slice(3);
    const event=url.searchParams.get('event').slice(3);
    const photo=photos.get(id+':'+event);
    return Response.json(photo?[photo]:[]);
   }
   default: throw Error('Unexpected fixture route '+url.pathname);
  }
 },
});

try {
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(name=>name.endsWith('.sql')).sort()){
  for(const statement of (await readFile('drizzle/'+file,'utf8')).split(';').map(value=>value.replaceAll('--> statement-breakpoint','').trim()).filter(Boolean)){
   await db.prepare(statement).run();
  }
 }
 const headers={'Content-Type':'application/json',Origin:'http://test.local','oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner+'@example.test'};
 const send=payload=>mf.dispatchFetch('http://test.local/api/face',{method:'POST',headers,body:JSON.stringify(payload)});
 const scan=(mode,photo,at)=>({
  owner,userId:owner,id:crypto.randomUUID(),siteId:'site',mode,photo,location:{timestamp:at,latitude:8.9,longitude:125.5,accuracy:12},occurredAt:new Date(at).toISOString(),
  action:'kiosk-offline',model:'face-api-1.7.15-ssd68-resnet128',samples:[descriptor,descriptor],
  motion:{frames:[{elapsed:0,eyeRatio:.3,yaw:0,descriptor},{elapsed:400,eyeRatio:.3,yaw:0,descriptor}]},
 });
 const captured=Date.now()-60_000;
 const checkIn=scan('in',jpeg(1),captured), checkOut=scan('out',jpeg(2),captured+1000);
 assert.equal((await send({...checkIn,location:undefined})).status,422);
 assert.equal((await send({...checkIn,location:{...checkIn.location,timestamp:captured-61000}})).status,422);
 assert.equal(revision,0);
 assert.equal((await send(checkIn)).status,409);
 assert.equal(state.attendance.length,0);
 assert.equal(photos.size,0);
 assert.equal((await (await send(checkIn)).json()).recorded,true);
 assert.equal((await (await send(checkIn)).json()).recorded,true);
 assert.equal(revision,1,'The same scan must not update attendance or photos again');
 assert.equal((await (await send(checkOut)).json()).recorded,true);
 assert.equal((await (await send(checkOut)).json()).recorded,true);
 assert.equal(revision,2);
 const record=state.attendance[0];
 assert.equal(state.attendance.length,1);
 assert.equal(record.timeIn,checkIn.occurredAt);
 assert.equal(record.timeOut,checkOut.occurredAt);
 assert.equal(record.photoExpiresAt,new Date(captured+15*dayMs).toISOString());
 assert.equal(record.checkoutPhotoExpiresAt,new Date(captured+1000+15*dayMs).toISOString());
 assert.equal(photos.size,2);
 assert.ok(state.offlineAttendance.every(entry=>entry.status==='accepted'&&entry.attendanceId===record.id));
 assert.ok(!JSON.stringify(state).includes('data:image'),'Attendance state must not store photo bytes');
 for(const original of [checkIn,checkOut]){
  const response=await mf.dispatchFetch('http://test.local/api/attendance-photo?'+new URLSearchParams({id:record.id,event:original.mode,format:'image'}),{headers});
  assert.equal(response.status,200,response.ok?undefined:await response.text());
  assert.equal(response.headers.get('content-type'),'image/jpeg');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),Buffer.from(original.photo.split(',')[1],'base64'));
 }
 state={...state,attendance:[],offlineAttendance:[]};
 const oldClient=scan('in',undefined,captured);
 assert.equal((await (await send(oldClient)).json()).recorded,true);
 assert.equal(state.attendance[0].photoExpiresAt,undefined);
 assert.equal(photos.size,2);
 state={...state,attendance:[],offlineAttendance:[],sites:[{...state.sites[0],schedule:{start:'07:30',end:'17:00',breakStart:'11:30',breakEnd:'13:00'}}]};
 const yesterday=new Date(Date.now()-dayMs+8*3600000).toISOString().slice(0,10);
 const morningIn=scan('in',jpeg(3),Date.parse(yesterday+'T07:30:00+08:00'));
 const morningOut=scan('morning-out',jpeg(4),Date.parse(yesterday+'T11:30:00+08:00'));
 for(const event of [morningIn,morningOut,morningOut]){
  const body=await (await send(event)).json();
  assert.equal(body.recorded,true,JSON.stringify(body));
 }
 assert.equal(state.attendance[0].schedule.end,'11:30');
 assert.equal(state.sites[0].schedule.end,'17:00');
 assert.ok(photos.has(state.attendance[0].id+':out'));
 assert.equal(photos.size,4);
 state={...state,attendance:[],offlineAttendance:[]};
 state.attendance.push({...record,id:'prior-missing',timeIn:new Date(Date.parse(morningIn.occurredAt)-86400000).toISOString(),timeOut:null});
 const punch=(mode,time)=>scan(mode,undefined,Date.parse(yesterday+'T'+time+':00+08:00'));
 const events=[punch('in','07:30'),punch('lunch-out','11:30'),punch('lunch-in','13:00'),punch('out','17:00')];
 for(const event of events){
  if(event.mode==='lunch-in')assert.match((await (await send(punch('out','12:00'))).json()).error,/Time in .*PM/);
  for(let attempt=0;attempt<2;attempt++){
   const response=await (await send(event)).json();
   assert.equal(response.recorded,true,JSON.stringify(response));
  }
 }
 assert.equal(state.attendance.length,2);
 assert.equal(state.attendance[0].timeOut,null);
 assert.deepEqual(['timeIn','lunchOut','lunchIn','timeOut'].map(k=>state.attendance[1][k]),events.map(e=>e.occurredAt));
 assert.equal(state.offlineAttendance.length,4);
 console.log('PASS: four offline punches with retries and a missed return');
 console.log('PASS: morning-only checkout, replay and checkout photo');
 console.log('PASS: offline Time In and Time Out photos, retry and replay, capture-based expiration, photo retrieval and older scans.');
} finally {
 await mf.dispose();
}
