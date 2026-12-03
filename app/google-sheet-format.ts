// Only the three app-managed report tabs are styled. Custom tabs are never touched.
export function googleSheetFormatRequests(rows:Record<string,(string|number)[][]>,sheetIds:Record<string,number>){
 const requests:object[]=[];
 for(const [title,values] of Object.entries(rows)){
  const sheetId=sheetIds[title],columns=values[0]?.length||0;if(!Number.isInteger(sheetId)||!columns)throw Error('Unable to format report tab '+title);
  requests.push({updateSheetProperties:{properties:{sheetId,gridProperties:{frozenRowCount:1,hideGridlines:true},tabColorStyle:{rgbColor:{red:0.02,green:0.16,blue:0.29}}},fields:'gridProperties.frozenRowCount,gridProperties.hideGridlines,tabColorStyle'}});
  requests.push({repeatCell:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:columns},cell:{userEnteredFormat:{backgroundColor:{red:0.02,green:0.16,blue:0.29},textFormat:{foregroundColor:{red:1,green:1,blue:1},bold:true,fontFamily:'Arial',fontSize:10},verticalAlignment:'MIDDLE',wrapStrategy:'CLIP'}},fields:'userEnteredFormat(backgroundColor,textFormat,verticalAlignment,wrapStrategy)'}});
  requests.push({updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:0,endIndex:1},properties:{pixelSize:38},fields:'pixelSize'}});
  for(let col=0;col<columns;col++){
   const longest=Math.max(...values.slice(0,201).map(row=>String(row[col]??'').length));
   const pixelSize=Math.max(110,Math.min(280,longest*8+32));
   requests.push({updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:col,endIndex:col+1},properties:{pixelSize},fields:'pixelSize'}});
  }
 }
 return requests;
}
