import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json')),{Miniflare}=wranglerRequire('miniflare');
const mf=new Miniflare({modules:true,scriptPath:'.sites-runtime/api-test-worker.mjs',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{TRUST_SITES_IDENTITY:'true',AUTH_SECRET:'isolated-test-secret-with-at-least-32-characters',AUTH_BASE_URL:'http://test.local'}});
try{
 const db=await mf.getD1Database('DB');for(const f of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())for(const part of (await readFile('drizzle/'+f,'utf8')).split(';').map(s=>s.replaceAll('--> statement-breakpoint','').trim()).filter(Boolean))await db.prepare(part).run();
 const owner='archive-owner',root={'oai-authenticated-user-id':owner,'oai-authenticated-user-email':'owner@example.test'};
 async function req(path,method='GET',body,headers={}){const r=await mf.dispatchFetch('http://test.local'+path,{method,redirect:'manual',headers:{Origin:'http://test.local','Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined});return {r,b:await r.json()}}
 let result=await req('/api/workspace','GET',null,root),rev=result.b.revision;
 const call=async(action,payload,headers=root)=>req('/api/workspace','POST',{action,payload,revision:rev,...(action==='movement'?{submissionId:crypto.randomUUID()}:{})},headers);
 result=await call('site',{name:'Site',location:'Test'});assert.equal(result.r.status,200,JSON.stringify(result.b));rev=result.b.revision;const site=result.b.state.sites[0].id;
 result=await call('material',{name:'Cement',unit:'bags',balance:2,minimum:3,siteId:site});assert.equal(result.r.status,200,JSON.stringify(result.b));rev=result.b.revision;const material=result.b.state.materials[0].id;
 const stored=await db.prepare('SELECT state FROM workspaces WHERE owner=?').bind(owner).first();const state=JSON.parse(stored.state);state.photos.push({id:'photo',siteId:site,caption:'Delivery',url:'/api/photos?key=archive-owner%2Fphoto',category:'Delivery',created:new Date().toISOString(),actor:'Admin',transactionId:''});await db.prepare('UPDATE workspaces SET state=? WHERE owner=?').bind(JSON.stringify(state),owner).run();
 result=await call('material-archive',{materialId:material});assert.equal(result.r.status,200,JSON.stringify(result.b));rev=result.b.revision;assert(result.b.state.materials[0].archivedAt);assert.equal(result.b.state.movements.length,1);
 result=await call('movement',{materialId:material,type:'Issue',quantity:1,note:'For site'});assert.equal(result.r.status,400);assert.match(result.b.error,/archived/);
 result=await call('photo-archive',{photoId:'photo'});assert.equal(result.r.status,200,JSON.stringify(result.b));rev=result.b.revision;assert(result.b.state.photos[0].archivedAt);
 result=await call('photo-restore',{photoId:'photo'});assert.equal(result.r.status,200,JSON.stringify(result.b));rev=result.b.revision;assert.equal(result.b.state.photos[0].archivedAt,undefined);
 result=await call('material-restore',{materialId:material});assert.equal(result.r.status,200,JSON.stringify(result.b));rev=result.b.revision;assert.equal(result.b.state.materials[0].balance,2);
 result=await req('/api/accounts','POST',{action:'provision',siteIds:[site]},root);assert.equal(result.r.status,200);const auditor=result.b.credentials.find(c=>c.username==='auditor1');
 let login=await req('/api/auth/sign-in/username','POST',{username:auditor.username,password:auditor.password});assert.equal(login.r.status,200);let session={Cookie:login.r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 result=await req('/api/account/password','POST',{currentPassword:auditor.password,newPassword:'Auditor-personal-password-123'},session);assert.equal(result.r.status,200);if(result.r.headers.getSetCookie().length)session={Cookie:result.r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 result=await call('material-archive',{materialId:material},session);assert.equal(result.r.status,403);result=await call('photo-archive',{photoId:'photo'},session);assert.equal(result.r.status,403);
 console.log('PASS: API archive and restore persistence, movement protection and administrator-only authorization');
}finally{await mf.dispose()}
