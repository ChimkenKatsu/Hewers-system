import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json')),{Miniflare}=wranglerRequire('miniflare');
const mf=new Miniflare({modules:true,scriptPath:'.sites-runtime/api-test-worker.mjs',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{TRUST_SITES_IDENTITY:'true',AUTH_SECRET:'isolated-test-secret-with-at-least-32-characters',AUTH_BASE_URL:'http://test.local'}});
try{
 const db=await mf.getD1Database('DB');for(const f of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())for(const part of (await readFile('drizzle/'+f,'utf8')).split(';').map(s=>s.replaceAll('--> statement-breakpoint','').trim()).filter(Boolean))await db.prepare(part).run();
 const root={'oai-authenticated-user-id':'team-owner','oai-authenticated-user-email':'owner@example.test'};
 async function req(path,method='GET',body,headers={}){const r=await mf.dispatchFetch('http://test.local'+path,{method,redirect:'manual',headers:{Origin:'http://test.local','Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined});return {r,b:await r.json()}}
 let result=await req('/api/workspace','GET',null,root),rev=result.b.revision;
 async function site(name){const x=await req('/api/workspace','POST',{action:'site',payload:{name,location:'Test'},revision:rev},root);assert.equal(x.r.status,200,JSON.stringify(x.b));rev=x.b.revision;return x.b.state.sites.find(s=>s.name===name).id}
 const a=await site('A'),b=await site('B');
 result=await req('/api/accounts','POST',{action:'provision',siteIds:[a]},root);assert.equal(result.r.status,200,JSON.stringify(result.b));const original=result.b.credentials;
 async function login(username,password){const res=await req('/api/auth/sign-in/username','POST',{username,password});assert.equal(res.r.status,200,JSON.stringify(res.b));return {Cookie:res.r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')}}
 const first=original.find(c=>c.username==='admin1');let admin=await login(first.username,first.password);
 let changed=await req('/api/account/password','POST',{currentPassword:first.password,newPassword:'New-personal-password-admin1'},admin);assert.equal(changed.r.status,200,JSON.stringify(changed.b));if(changed.r.headers.getSetCookie().length)admin={Cookie:changed.r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 assert.equal((await req('/api/accounts','POST',{action:'create-auditor',username:'a!',siteIds:[a]},admin)).r.status,400);
 assert.equal((await req('/api/accounts','POST',{action:'create-auditor',username:'auditor2',siteIds:[]},admin)).r.status,400);
 assert.equal((await req('/api/accounts','POST',{action:'create-auditor',username:'auditor2',siteIds:['unknown']},admin)).r.status,400);
 result=await req('/api/accounts','POST',{action:'create-auditor',username:'Auditor2',siteIds:[b]},admin);assert.equal(result.r.status,200,JSON.stringify(result.b));assert.equal(result.b.credentials[0].username,'auditor2');const created=result.b.credentials[0];
 assert.equal((await req('/api/accounts','POST',{action:'create-auditor',username:'auditor2',siteIds:[b]},admin)).r.status,409);
 let auditor=await login(created.username,created.password);assert.match((await req('/api/workspace','GET',null,auditor)).b.error,/PASSWORD_REQUIRED/);
 changed=await req('/api/account/password','POST',{currentPassword:created.password,newPassword:'New-personal-password-auditor2'},auditor);assert.equal(changed.r.status,200,JSON.stringify(changed.b));if(changed.r.headers.getSetCookie().length)auditor={Cookie:changed.r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
 result=await req('/api/workspace','GET',null,auditor);assert.equal(result.r.status,200,JSON.stringify(result.b));assert.equal(result.b.access.role,'auditor');assert.deepEqual(result.b.state.sites.map(s=>s.id),[b]);
 assert.equal((await req('/api/accounts','POST',{action:'create-auditor',username:'auditor3',siteIds:[b]},auditor)).r.status,403);
 console.log('PASS: auditor creation, username validation, site scope, password change, duplicate and admin-only checks');
}finally{await mf.dispose()}
