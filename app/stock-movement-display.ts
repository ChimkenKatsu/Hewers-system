export const subtractTypes=['Issue','Damage','Loss'];
export function stockDelta(type:string,quantity:number){return subtractTypes.includes(type)?-quantity:quantity;}
export function stockChangeLabel(type:string){return ({Delivery:'Added · Delivery',Return:'Added · Return',Issue:'Used / removed',Damage:'Removed · Damage',Loss:'Removed · Loss',Opening:'Opening balance',Adjustment:'Count adjustment'} as Record<string,string>)[type]||type;}
