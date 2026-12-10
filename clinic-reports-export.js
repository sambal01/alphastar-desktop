"use strict";
// User-approved aggregate exports only. No raw patient records cross this bridge.
const fs=require("node:fs/promises"),path=require("node:path"),{pathToFileURL}=require("node:url");
const Reports=require("./src/js/clinic-reports");
const {exportFilename:timestampedFilename}=require("./export-filename");
const { printReport }=require("./workspace-reports-output");
const {tablePackage:{zip,stringCell,escape,displayDate}}=require("./system-logs-export");
function validatePayload(payload){
  if(!payload||!["xlsx","pdf"].includes(payload.format)||JSON.stringify(payload).length>100000)throw Error("Choose a generated report and a valid export format.");
  return{format:payload.format,report:Reports.validate(payload.report)};
}
function exportFilename(report,format,now){return timestampedFilename('generate-reports','Generate All Reports',format,now);}
function sheetXml(report,title,headers,widths,rows,{daily=false}={}){
  const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main",lastCol=String.fromCharCode(64+headers.length),last=rows.length+8+(daily?1:0);
  const metadata=[Reports.SCOPE,"Source: Alphastar loaded clinic records. Last clinic read: "+displayDate(report.sourceReadAt)+" (Asia/Manila)."];
  const rowXml=rows.map((values,index)=>'<row r="'+(index+9)+'" ht="'+(daily?25:values[0]==='Data notes'?42:26)+'" customHeight="1">'+values.map((value,col)=>{
    const letter=String.fromCharCode(65+col),r=index+9;
    if(daily&&col===0)return `<c r="${letter}${r}" s="6"><v>${Date.parse(value+'T00:00:00Z')/86400000+25569}</v></c>`;
    return typeof value==='number'?`<c r="${letter}${r}" s="${index%2?9:8}"><v>${value}</v></c>`:stringCell(letter,r,value,index%2?5:4);
  }).join('')+'</row>').join('');
  const total=daily?'<row r="'+last+'" ht="27" customHeight="1">'+stringCell('A',last,'Total',4)+headers.slice(1).map((_,index)=>{const col=String.fromCharCode(66+index),count=rows.reduce((sum,row)=>sum+row[index+1],0);return `<c r="${col}${last}" s="8"><f>SUM(${col}9:${col}${last-1})</f><v>${count}</v></c>`;}).join('')+'</row>':'';
  return `<worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF0C786E"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${lastCol}${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="8" topLeftCell="A9" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${widths.map((width,index)=>`<col min="${index+1}" max="${index+1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1" ht="8" customHeight="1"/><row r="2" ht="26" customHeight="1">${stringCell('A',2,title,1)}</row><row r="3">${stringCell('A',3,'Period: '+report.start+' to '+report.end+' (Asia/Manila)',2)}</row><row r="4">${stringCell('A',4,'Generated: '+displayDate(report.generatedAt)+' (Asia/Manila)',2)}</row>${metadata.map((value,i)=>'<row r="'+(i+5)+'" ht="'+(i===0?42:28)+'" customHeight="1">'+stringCell('A',i+5,value,7)+'</row>').join('')}<row r="7" ht="8" customHeight="1"/><row r="8" ht="36" customHeight="1">${headers.map((label,i)=>stringCell(String.fromCharCode(65+i),8,label,3)).join('')}</row>${rowXml}${total}</sheetData><autoFilter ref="A8:${lastCol}${rows.length+8}"/><mergeCells count="2"><mergeCell ref="A5:${lastCol}5"/><mergeCell ref="A6:${lastCol}6"/></mergeCells><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LAlphastar - Confidential Clinic Report&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`;
}
function buildClinicReportWorkbook(payload){
  const {report}=validatePayload(payload),range=Reports.period(report.kind,report.anchor),ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const summary=Reports.DEFINITIONS.flatMap(section=>section.rows.map(([key,label])=>[section.title,label,report.counts[section.id][key],section.basis]));
  for(const note of Reports.warnings(report))summary.push(['Data notes',note,'','Excluded records may affect completeness.']);
  const activity=report.daily.map(row=>[row.date,...Reports.DAILY_COLUMNS.map(([key])=>row[key])]);
  const fonts=[['10','173F3C',''],['16','173F3C','<b/>'],['10','FFFFFF','<b/>'],['10','53716B','']].map(([size,color,bold])=>`<font>${bold}<sz val="${size}"/><name val="Arial"/><color rgb="FF${color}"/></font>`).join('');
  const styles=`<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts><fonts count="4">${fonts}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C786E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F8F6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFD9E8E3"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>${[4,5].map(style=>`<xf numFmtId="0" fontId="0" fillId="${style===5?3:0}" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>${[0,3].map(fill=>`<xf numFmtId="0" fontId="0" fillId="${fill}" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center" wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zip({
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+[1,2].map(i=>`<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>',
    '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="Daily Activity" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'Summary'!$8:$8</definedName><definedName name="_xlnm.Print_Titles" localSheetId="1">'Daily Activity'!$8:$8</definedName></definedNames><calcPr fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+[1,2].map(i=>`<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')+'<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml':styles,
    'xl/worksheets/sheet1.xml':sheetXml(report,range.title,['Section','Metric','Count','Definition'],[23,47,14,75],summary),
    'xl/worksheets/sheet2.xml':sheetXml(report,'Daily Activity',['Date',...Reports.DAILY_COLUMNS.map(([,label])=>label)],[19,24,28,26,24,24],activity,{daily:true}),
  });
}
function buildPdfHtml(report,logo,font){
  const range=Reports.period(report.kind,report.anchor),notes=Reports.warnings(report),columns=Reports.DAILY_COLUMNS;
  const sections=Reports.DEFINITIONS.map(section=>'<section class="section"><h2>'+escape(section.title)+'</h2><p>'+escape(section.basis)+'</p><table><tbody>'+
    section.rows.map(([key,label])=>'<tr><td>'+escape(label)+'</td><td>'+report.counts[section.id][key]+'</td></tr>').join('')+'</tbody></table></section>').join('');
  const headings=['Date',...columns.map(([,label])=>label)].map(label=>'<th scope="col">'+escape(label)+'</th>').join('');
  const rows=report.daily.map(row=>'<tr><th scope="row">'+row.date+'</th>'+columns.map(([key])=>'<td>'+row[key]+'</td>').join('')+'</tr>').join('');
  const totals=columns.map(([key])=>'<td>'+report.daily.reduce((sum,row)=>sum+row[key],0)+'</td>').join('');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><style>
@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}
@page{size:A4 landscape;margin:10mm 10mm 16mm}
*{box-sizing:border-box}body{margin:0;font:10px/1.35 Poppins,Arial,sans-serif;color:#173f3c}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0c786e;padding-bottom:8px}
header img{width:160px;height:42px;object-fit:contain}h1{font-size:20px;margin:0}h2{font-size:12px;margin:0 0 4px}p{margin:4px 0}
.meta{margin:10px 0;color:#53716b}.sections{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px}
.section{break-inside:avoid;border:1px solid #d9e8e3;border-radius:8px;padding:9px}
.section p{font-size:9px;color:#53716b;margin-bottom:5px}
table{width:100%;border-collapse:collapse;table-layout:fixed}
.section td{padding:2px 0;border-bottom:1px solid #e5efec}.section td:last-child{text-align:right;width:55px;font-weight:bold}
.activity{break-before:page}.activity h2{font-size:17px;margin:0 0 8px}
.activity thead th{padding:7px;background:#0c786e;color:white;text-align:right}
.activity tbody th,.activity td{padding:5px 7px;border-bottom:1px solid #d9e8e3;text-align:right}
.activity th:first-child,.activity td:first-child{text-align:left}.activity tbody th{font-weight:normal}
thead{display:table-header-group}tr{break-inside:avoid}.activity tbody tr:nth-child(even){background:#f0f8f6}
tfoot{display:table-row-group;font-weight:bold}.notes{margin-top:12px;color:#53716b;font-size:9px}
</style></head><body><header><div><h1>${escape(range.title)}</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header>
<div class="meta"><p><strong>Period:</strong> ${report.start} to ${report.end} (Asia/Manila)</p><p><strong>Generated:</strong> ${escape(displayDate(report.generatedAt))}. <strong>Last clinic read:</strong> ${escape(displayDate(report.sourceReadAt))} (Asia/Manila)</p><p>${escape(Reports.SCOPE)}</p></div>
<div class="sections">${sections}</div>
<section class="activity"><h2>Daily Activity</h2><p>${report.start} to ${report.end} (Asia/Manila)</p><table><thead><tr>${headings}</tr></thead><tbody>${rows}</tbody><tfoot><tr><th scope="row">Total</th>${totals}</tr></tfoot></table>
${notes.length?'<div class="notes"><h2>Data notes</h2>'+notes.map(note=>'<p>'+escape(note)+'</p>').join('')+'</div>':''}</section></body></html>`;
}
async function withClinicReportWindow(BrowserWindow,report,action,parent){
  const [logo,font]=await Promise.all([fs.readFile(path.join(__dirname,'src/assets/alphastar picture.png')),fs.readFile(path.join(__dirname,'src/assets/fonts/Poppins-Medium.ttf'))]);
  const win=new BrowserWindow({show:false,parent,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false,partition:'clinic-report-export'}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith('data:')}));
  try{await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(buildPdfHtml(report,logo.toString('base64'),font.toString('base64'))));
    return await action(win.webContents);
  }finally{if(!win.isDestroyed())win.destroy();}
}
function createClinicReportPdf(BrowserWindow,payload){
  const {report}=validatePayload(payload);
  return withClinicReportWindow(BrowserWindow,report,contents=>contents.printToPDF({pageSize:'A4',landscape:true,preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential Clinic Report</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',generateTaggedPDF:true}));
}
function registerClinicReportExports({ipcMain,BrowserWindow,dialog},mainWindow){
  const trusted=pathToFileURL(path.join(__dirname,'src/index.html')).href;let busy=false;
  ipcMain.removeHandler('desktop:clinic-report-export');ipcMain.handle('desktop:clinic-report-export',async(event,payload)=>{
    if(event.sender!==mainWindow.webContents||event.senderFrame!==mainWindow.webContents.mainFrame||event.sender.getURL().split(/[?#]/)[0]!==trusted)throw Error('Untrusted report export request.');
    const printing=payload?.format==='print';
    if(!printing&&!['pdf','xlsx'].includes(payload?.format))return{ok:false,error:'Choose PDF or Excel.'};
    if(busy)return{ok:false,error:'A report export is already open.'};busy=true;
    try{let input;try{input=validatePayload(printing?{...payload,format:'pdf'}:payload);}catch{return{ok:false,error:'The report is invalid or incomplete. Generate it again.'};}
      if(printing){
        if(payload.confirmPrint === true){
          return await withClinicReportWindow(BrowserWindow,input.report,contents=>printReport(contents,true),mainWindow);
        }
        return {ok:true,previewPdf:await createClinicReportPdf(BrowserWindow,input)};
      }
      const {format,report}=input,excel=format==='xlsx';
      const choice=await dialog.showSaveDialog(mainWindow,{title:'Export '+Reports.period(report.kind,report.anchor).title+(excel?' to Excel':' to PDF'),defaultPath:exportFilename(report,format),filters:[{name:excel?'Excel workbook':'PDF document',extensions:[format]}],properties:['showOverwriteConfirmation']});
      if(choice.canceled||!choice.filePath)return{canceled:true};
      if(path.extname(choice.filePath).toLowerCase()!=='.'+format)return{ok:false,error:'Please choose a .'+format+' filename.'};
      const bytes=excel?buildClinicReportWorkbook(input):await createClinicReportPdf(BrowserWindow,input);await fs.writeFile(choice.filePath,bytes);return{ok:true,filename:path.basename(choice.filePath)};
    }catch(error){return{ok:false,error:printing?error.message:'The report could not be saved. Check the folder and try again.'};}finally{busy=false;}
  });
}
module.exports={validatePayload,exportFilename,buildClinicReportWorkbook,buildPdfHtml,createClinicReportPdf,registerClinicReportExports};
