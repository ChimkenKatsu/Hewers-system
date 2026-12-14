import type {ScanLocation} from './scan-location';

export async function scanAddress({latitude,longitude,accuracy}:ScanLocation){
 if(accuracy>75||latitude<4||latitude>22||longitude<116||longitude>127)return [];
 const params=new URLSearchParams({lat:String(latitude),lon:String(longitude),radius:'0.1',limit:'6'});
 try{
  const response=await fetch('https://photon.komoot.io/reverse?'+params,{
   headers:{'User-Agent':'HewersAttendance/1.0 (https://hewers-system.vercel.app)'},
   signal:AbortSignal.timeout(2500),redirect:'error'
  });
  if(!response.ok)return [];
  const data=await response.json() as {features:{properties:Record<string,string>}[]};
  const nearby=data.features.map(f=>f.properties).filter(p=>p.countrycode==='PH');
  for(const p of [...nearby.filter(p=>p.street||p.osm_key==='highway'),...nearby]){
   if(!p.street&&p.osm_key==='highway'&&p.name)return [p.name,p.city||'',p.state||''];
   if(!p.street&&!p.locality&&!p.district)continue;
   const line=(...fields:string[])=>[...new Set(fields.filter(Boolean))].join(', ').slice(0,85);
   const road=p.street||'';
   return [road,line(p.locality,p.district,p.city),line(p.county,p.state,p.postcode)];
  }
 }catch{ /* A missing address must never discard a valid GPS scan. */ }
 return [];
}
