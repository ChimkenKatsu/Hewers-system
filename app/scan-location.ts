export type ScanLocation={latitude:number;longitude:number;accuracy:number;timestamp:number};
export function validateLocation(raw:unknown,at:number):asserts raw is ScanLocation{
 const p=raw as ScanLocation;
 if(!p||![p.latitude,p.longitude,p.accuracy,p.timestamp,at].every(Number.isFinite)
   ||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180||p.accuracy<=0||Math.abs(p.timestamp-at)>60000)
  throw Error('A recent device location is required. Enable Location and retry the scan.');
}

export function locateScan():Promise<ScanLocation>{
 return new Promise((resolve,reject)=>{
  if(!navigator.geolocation)return reject(Error('Location unavailable. Open Hewers in a browser with location access.'));
  navigator.geolocation.getCurrentPosition(({coords,timestamp})=>{
   const {latitude,longitude,accuracy}=coords;
   const fix={latitude,longitude,accuracy,timestamp};
   try{validateLocation(fix,Date.now());resolve(fix)}catch(error){reject(error)}
  },error=>reject(Error(error.code===1?'Allow location for Hewers in device and browser settings, then retry.':'No location fix. Turn on Location, move near a window and retry.')),
  {enableHighAccuracy:true,timeout:12000,maximumAge:0});
 });
}

export async function lookupAddress(location:ScanLocation,workspaceId:string):Promise<string[]>{
 if(!navigator.onLine)return [];
 try{
  const response=await fetch('/api/face',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},
   body:JSON.stringify({action:'scan-address',location}),signal:AbortSignal.timeout(4000)});
  if(response.ok){
   const {lines}=await response.json() as {lines?:unknown};
   if(Array.isArray(lines)&&lines.length===3&&lines.every(v=>typeof v==='string'))return lines;
  }
 }catch{ /* Use offline city boundaries. */ }
 return [];
}

export async function stampScan(photo:string|undefined,fix:ScanLocation,at:number,action:string,site:string,lines:string[]=[]){
 validateLocation(fix,at);
 if(!photo)throw Error('No attendance photo. Retry the scan.');
 const {municipality,barangay}=await import('./municipality');
 const city=municipality(fix.latitude,fix.longitude);
 if(!city)throw Error('Cannot determine the city or municipality. Move to a clearer location and try again.');
 const image=new Image();
 image.src=photo;
 await image.decode();
 const canvas=document.createElement('canvas');
 canvas.width=320;canvas.height=480;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Cannot prepare the attendance photo. Retry.');
 ctx.drawImage(image,0,0,320,320);
 const village=fix.accuracy<=75?barangay(fix.latitude,fix.longitude):null;
 const address=[
  lines[0]?'Near '+lines[0]:'',
  village?'Approx. Brgy. '+village+', '+city:lines[1]?.includes(city)?lines[1]:[lines[1],city].filter(Boolean).join(', '),
  lines[2]||'Philippines'
 ].filter(Boolean);
 ctx.fillStyle='#0a2035';ctx.fillRect(0,320,320,160);
 const format=(options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',...options}).format(at);
 ctx.fillStyle='white';ctx.font='bold 26px sans-serif';
 ctx.fillText(format({hour:'numeric',minute:'2-digit',hour12:true}),10,354,133);
 ctx.fillStyle='#ffbf00';ctx.fillRect(152,330,3,33);
 ctx.font='bold 14px sans-serif';
 ctx.fillText(format({month:'short',day:'numeric',year:'numeric'}),165,343,145);
 ctx.fillStyle='white';ctx.font='13px sans-serif';
 ctx.fillText(format({weekday:'long'}),165,361,145);
 ctx.font='bold 14px sans-serif';
 ctx.fillText(action+' | '+site,10,385,300);
 ctx.font='14px sans-serif';
 address.forEach((line,i)=>ctx.fillText(line,10,406+i*18,300));
 ctx.fillStyle='#c6d8eb';ctx.font='12px sans-serif';
 ctx.fillText('GPS ±'+Math.round(fix.accuracy)+' m'+(lines.length?'  ·  © OpenStreetMap contributors':''),10,469,300);
 for(const quality of [.86,.74,.6,.45]){
  const result=canvas.toDataURL('image/jpeg',quality);
  if(result.startsWith('data:image/jpeg;')&&result.length<86000)return result;
 }
 throw Error('Attendance photo too large. Retry the scan.');
}
