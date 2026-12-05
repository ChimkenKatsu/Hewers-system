export function clockLabel(value:string){
 const match=/^(\d{2}):(\d{2})(:\d{2})?$/.exec(value);
 if(!match)return value;
 const hour=Number(match[1]);
 return (hour%12||12)+':'+match[2]+(match[3]??'')+(hour<12?' AM':' PM');
}
