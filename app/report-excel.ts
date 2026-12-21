import ExcelJS from 'exceljs';
import {payrollColumns,type PayrollRow} from './payroll';
import {reportColumns,reportDescriptions,type ReportKind} from './report-layout';

export function createReportWorkbook(kind:ReportKind,rows:(string|number)[][],site:string,date:string,generatedAt=new Date(),attendancePhotos:Record<string,string>={}){
 const workbook=new ExcelJS.Workbook();workbook.creator='Hewers Manpower Services';workbook.created=generatedAt;
 const snapshot=generatedAt.toLocaleString('en-PH',{timeZone:'Asia/Manila'});
 for(const detailed of [false,true]){
  const indexes=detailed?rows[0].map((_,i)=>i):reportColumns[kind];
  const sheet=workbook.addWorksheet(detailed?'Record details':kind,{views:[{state:'frozen',ySplit:5}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:5'},properties:{defaultRowHeight:30}});
  sheet.columns=indexes.map(i=>{const title=String(rows[0][i]);return {width:/ID|request|Reference|Worker|Material|Site|role|Recorded by/.test(title)?30:/Time|Recorded|hours/.test(title)?25:20}});
  for(const n of [1,2,3])sheet.mergeCells(n,1,n,indexes.length);
  sheet.getCell('A1').value='HEWERS MANPOWER SERVICES · '+kind.toUpperCase();sheet.getRow(1).height=34;sheet.getCell('A1').font={name:'Calibri',size:17,bold:true,color:{argb:'FFFFFFFF'}};sheet.getCell('A1').fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF082C45'}};
  sheet.getCell('A2').value=site+' · '+(kind==='Attendance'?'Attendance date: '+date:'Current snapshot')+' · '+(rows.length-1)+' records';sheet.getCell('A2').font={bold:true,color:{argb:'FF082C45'},size:12};
  sheet.getCell('A3').value=reportDescriptions[kind]+' · Generated '+snapshot+' PHT';sheet.getCell('A3').font={size:10,color:{argb:'FF52677D'}};
  sheet.getRow(5).values=indexes.map(i=>rows[0][i]);sheet.getRow(5).height=48;
  sheet.getRow(5).eachCell(cell=>{cell.font={bold:true,color:{argb:'FF082C45'},size:11};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF5B800'}};cell.alignment={vertical:'middle',wrapText:true}});
  for(const [n,source] of rows.slice(1).entries()){
   const row=sheet.addRow(indexes.map(i=>source[i]??''));
   row.eachCell({includeEmpty:true},cell=>{cell.font={name:'Calibri',size:11,color:{argb:'FF17364D'}};cell.alignment={vertical:'top',wrapText:true};cell.border={bottom:{style:'hair',color:{argb:'FFDCE5EE'}}};if(n%2===1)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF0F5FA'}};if(typeof cell.value==='number')cell.numFmt='0.###'});
   const maxLines=Math.max(...indexes.map((i,c)=>Math.ceil(String(source[i]??'').length/Math.max(10,(sheet.getColumn(c+1).width||25)-3))));row.height=Math.min(180,Math.max(30,maxLines*16));
  }
  let photoColumns=0;
  for(const event of ['in','out'] as const){
   if(kind!=='Attendance'||!rows.slice(1).some(row=>attendancePhotos[event==='in'?String(row[0]):'out:'+row[0]]))continue;
   const column=indexes.length+(++photoColumns);sheet.getColumn(column).width=16;const header=sheet.getCell(5,column);header.value=event==='in'?'Time-in photo':'Time-out photo';header.font={bold:true,color:{argb:'FF082C45'},size:11};header.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF5B800'}};
   for(const [i,source] of rows.slice(1).entries()){
    const image=attendancePhotos[event==='in'?String(source[0]):'out:'+source[0]];if(!image||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))continue;
    const imageId=workbook.addImage({base64:image,extension:image.startsWith('data:image/png')?'png':'jpeg'});
    sheet.getRow(i+6).height=Math.max(sheet.getRow(i+6).height||0,64);
    sheet.addImage(imageId,{tl:{col:column-1+0.08,row:i+5+0.08},ext:{width:75,height:75},editAs:'oneCell'});
   }
  }
  sheet.autoFilter={from:{row:5,column:1},to:{row:Math.max(5,rows.length+4),column:indexes.length+photoColumns}};
  sheet.headerFooter={oddFooter:'&LHewers · Philippine Time (UTC+8)&RPage &P of &N'};
 }
 return workbook;
}

export async function downloadReportExcel(kind:ReportKind,rows:(string|number)[][],site:string,date:string,photos:Record<string,string>={}){

 await downloadWorkbook(createReportWorkbook(kind,rows,site,date,new Date(),photos),'Hewers-'+kind+'-'+date+'.xlsx');
}

export function createPayrollWorkbook(rows:PayrollRow[]){
 const book=new ExcelJS.Workbook();
 book.calcProperties.fullCalcOnLoad=true;
 const sheet=book.addWorksheet('Weekly payroll',{views:[{state:'frozen',ySplit:1}]});
 const header=sheet.addRow(payrollColumns);
 header.font={name:'Calibri',size:11,bold:true,color:{argb:'FFFFFFFF'}};
 header.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF082C45'}};
 header.height=23;
 const context=typeof document==='undefined'?null:document.createElement('canvas').getContext('2d');
 function width(text:string,bold=false){
   if(!context)return Array.from(text).reduce((total,c)=>total+(/[MW@\u3000-\uffff]/u.test(c)?2:1),0)+3;
   context.font='11pt Calibri, Arial, sans-serif';
   const unit=context.measureText('0').width;
   if(bold)context.font='bold '+context.font;
   return Math.ceil(context.measureText(text).width/unit)+3;
 }
 const widths=payrollColumns.map(title=>width(title,true));
 const decimal=new Intl.NumberFormat('en-PH',{minimumFractionDigits:2,maximumFractionDigits:4});
 for(const row of rows){
   const values=[row.idnum,row.name,row.rate,row.hr_rate,new Date(row.week_start+'T00:00:00Z'),row.hours_to_pay,row.weekly_pay];
   const record=sheet.addRow(values);
   values.forEach((value,index)=>{
     const cell=record.getCell(index+1);
     let label=String(value??'');
     if(value instanceof Date){cell.numFmt='yyyy-mm-dd';label=row.week_start;}
     if(typeof value==='number'){cell.numFmt=index===6?'#,##0.00':'#,##0.00##';label=decimal.format(value);}
     const needed=width(label);
     widths[index]=Math.max(widths[index],Math.min(255,needed));
     if(needed>255)cell.alignment={wrapText:true};
   });
   const n=record.number;
   const gross=record.getCell(7);
   gross.numFmt='#,##0.00';
   gross.value={formula:`IF(COUNT(D${n},F${n})=2,ROUND(D${n}*F${n},2),"")`,result:row.weekly_pay??undefined};
 }
 widths.forEach((size,index)=>{sheet.getColumn(index+1).width=size;});
 return book;
}

export async function downloadWorkbook(workbook:ExcelJS.Workbook,filename:string){
 const bytes=await workbook.xlsx.writeBuffer();
 const bridge=(window as Window&{HewersExcel?:{postMessage:(value:string)=>void}}).HewersExcel;
 if(bridge){
  const data=new Uint8Array(bytes);
  if(data.byteLength>16*1024*1024)throw Error('Choose a shorter date range or download the workbook in Chrome.');
  const encoded:string[]=[];
  for(let i=0;i<data.length;i+=24576)encoded.push(btoa(String.fromCharCode(...data.subarray(i,i+24576))));
  bridge.postMessage(JSON.stringify({name:filename,base64:encoded.join('')}));
  return;
 }
 if('HewersDownloads' in window)throw Error('Open Hewers in Chrome to download Excel, or update the Android app.');
 const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}



