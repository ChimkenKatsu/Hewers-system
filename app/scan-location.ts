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

export async function stampScan(photo:string|undefined,fix:ScanLocation,at:number,action:string,site:string){
 validateLocation(fix,at);
 if(!photo)throw Error('No attendance photo. Retry the scan.');
 const {municipality}=await import('./municipality');
 const city=municipality(fix.latitude,fix.longitude);
 if(!city)throw Error('Cannot determine the city or municipality. Move to a clearer location and try again.');
 const image=new Image();
 image.src=photo;
 await image.decode();
 const canvas=document.createElement('canvas');
 canvas.width=320;canvas.height=400;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Cannot prepare the attendance photo. Retry.');
 ctx.drawImage(image,0,0,320,320);
 ctx.fillStyle='#101923';ctx.fillRect(0,320,320,80);
 const time=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true}).format(at);
 ctx.fillStyle='#ffca4f';ctx.font='bold 16px sans-serif';ctx.fillText(time,9,341,302);
 ctx.fillStyle='white';ctx.font='15px sans-serif';ctx.fillText(action+' | '+site,9,365,302);
 ctx.fillText(city+', Philippines',9,388,302);
 for(const quality of [.86,.74,.6,.45]){
  const result=canvas.toDataURL('image/jpeg',quality);
  if(result.startsWith('data:image/jpeg;')&&result.length<86000)return result;
 }
 throw Error('Attendance photo too large. Retry the scan.');
}
