import {context,fail,json,originCheck} from '../../server-access';
import {can,hasSite} from '../../permissions';
import {eq,sb,usesSupabase} from '../../supabase-server';

async function target(req:Request,kind:string,id:string,write=false){
 const ctx=await context(req);
 if(!usesSupabase())throw Error('Profile photos require Supabase.');
 if(kind==='worker'){
  const worker=ctx.state.workers.find(item=>item.id===id);
  if(!worker||!hasSite(ctx.access,worker.siteId))throw Error('FORBIDDEN: Worker unavailable.');
  if(write&&!can(ctx.access,'face-enroll'))throw Error('FORBIDDEN: Your role cannot edit worker profiles.');
 }else if(kind==='account'){
  if(id!==ctx.access.userId)throw Error('FORBIDDEN: Account unavailable.');
 }else throw Error('Invalid profile type.');
 return ctx;
}

export async function GET(req:Request){
 try{
  const url=new URL(req.url),kind=url.searchParams.get('kind')||'',id=url.searchParams.get('id')||'';
  const ctx=await target(req,kind,id);
  const rows=await sb('hewers_profiles?workspace_id='+eq(ctx.access.owner)+'&kind='+eq(kind)+'&person_id='+eq(id)+'&select=display_name,photo_data');
  return json({name:rows[0]?.display_name??'',photo:rows[0]?.photo_data??null});
 }catch(error){return fail(error)}
}

export async function POST(req:Request){
 try{
  originCheck(req);
  if(Number(req.headers.get('content-length'))>1_500_000)throw Error('Photo is too large.');
  const body=await req.json() as {kind?:string;id?:string;name?:string;photo?:string|null};
  const ctx=await target(req,body.kind||'',body.id||'',true);
  if(typeof body.name!=='string'||!body.name.trim()||body.name.length>120)throw Error('Enter a valid name.');
  if(body.photo!==null&&body.photo!==undefined&&(typeof body.photo!=='string'||body.photo.length>1_400_000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(body.photo)))throw Error('Choose a JPG, PNG or WebP photo under 1 MB.');
  if(body.photo){
   let bytes:string;
   try{bytes=atob(body.photo.slice(body.photo.indexOf(',')+1))}catch{throw Error('Invalid image file.')}
   if(bytes.length>1_000_000)throw Error('Photo is too large.');
   const isJpeg=body.photo.startsWith('data:image/jpeg;')&&bytes.startsWith('\xff\xd8\xff');
   const isPng=body.photo.startsWith('data:image/png;')&&bytes.startsWith('\x89PNG\r\n\x1a\n');
   const isWebp=body.photo.startsWith('data:image/webp;')&&bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP';
   if(!isJpeg&&!isPng&&!isWebp)throw Error('Invalid image file.');
  }
  const existing=await sb('hewers_profiles?workspace_id='+eq(ctx.access.owner)+'&kind='+eq(body.kind!)+'&person_id='+eq(body.id!)+'&select=photo_data');
  const row={workspace_id:ctx.access.owner,kind:body.kind,person_id:body.id,display_name:body.name.trim(),photo_data:body.photo===undefined?(existing[0]?.photo_data??null):body.photo};
  await sb('hewers_profiles?on_conflict=workspace_id,kind,person_id','POST',row,'resolution=merge-duplicates,return=minimal');
  return json({name:row.display_name,photo:row.photo_data});
 }catch(error){return fail(error)}
}
