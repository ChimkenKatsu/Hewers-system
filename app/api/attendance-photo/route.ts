import {context,fail,json} from '../../server-access';
import {hasSite} from '../../permissions';
import {eq,sb,usesSupabase} from '../../supabase-server';

// Read only photos attached to records visible to the signed-in account.
export async function GET(req:Request){
 try{
  const params = new URL(req.url).searchParams;
  const ctx=await context(req,params.get('workspace')||undefined),id=params.get('id');
  const event=params.get('event')??'in';
  if(event!=='in'&&event!=='out')throw Error('Invalid attendance event');
  if(!id)throw Error('Attendance record required');
  const record=ctx.state.attendance.find(item=>item.id===id);
  if(!record||ctx.access.role==='custodian'||!hasSite(ctx.access,record.siteId))throw Error('FORBIDDEN: Attendance record unavailable');
  if(!usesSupabase())throw Error('Attendance photos require Supabase');
  const query='hewers_attendance_photos?workspace_id='+eq(ctx.access.owner)+'&attendance_id='+eq(id)+'&event='+eq(event)+'&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=photo_data';
  const rows=await sb(query);
  const photo = rows[0]?.photo_data as string | undefined;
  if(params.get('format')==='image'){
   if(!photo)return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
   const bytes=Uint8Array.from(atob(photo.slice(photo.indexOf(',')+1)),byte=>byte.charCodeAt(0));
   return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  return json({photo:photo??null});
 }catch(error){return fail(error)}
}


