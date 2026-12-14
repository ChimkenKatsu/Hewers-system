import barangays from './barangays.json';
// Offline lookup. Data attribution and transformations: /municipality-data.txt
import boundaries from './ph-municipalities.json';

type Polygon=[string,number,number,number,number,number[][]];
function inside(ring:number[],x:number,y:number){
 let hit=false;
 for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
  const ax=ring[i],ay=ring[i+1],bx=ring[j],by=ring[j+1];
  if((ay>y)!==(by>y)&&x<ax+(bx-ax)*(y-ay)/(by-ay))hit=!hit;
 }
 return hit;
}

export function municipality(latitude:number,longitude:number){
 return lookup(boundaries as Polygon[],latitude,longitude);
}
export function barangay(latitude:number,longitude:number){
 return lookup(barangays as Polygon[],latitude,longitude);
}
function lookup(polygons:Polygon[],latitude:number,longitude:number){
 const x=longitude*100000,y=latitude*100000;
 for(const [name,west,south,east,north,rings] of polygons){
  if(x<west||x>east||y<south||y>north)continue;
  if(inside(rings[0],x,y)&&!rings.slice(1).some(hole=>inside(hole,x,y)))return name;
 }
 return null;
}
