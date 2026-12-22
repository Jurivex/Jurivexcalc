'use strict';
// Cálculos monetários e geração de arquivo Excel sem dependências externas.
(function(root){
 const cents=v=>{const n=Number(v);if(!Number.isFinite(n)||n<0||n>1e10)throw Error('Informe um valor monetário válido.');return Math.round((n+Number.EPSILON)*100)};
 const dateOk=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 const monthDate=(v,i)=>{if(!dateOk(v)||!Number.isInteger(i)||i<0||i>60)throw Error('Data inválida.');const [y,m,d]=v.split('-').map(Number),t=new Date(Date.UTC(y,m-1+i,1)),last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();return [t.getUTCFullYear(),String(t.getUTCMonth()+1).padStart(2,'0'),String(Math.min(last,d)).padStart(2,'0')].join('-')};
 function schedule(amount,entryPct,n,first){
  const total=cents(amount),ep=Number(entryPct),count=Number(n);
  if(total<=0||!Number.isFinite(ep)||ep<0||ep>100||!Number.isInteger(count)||count<1||count>60||!dateOk(first))throw Error('Confira o total, entrada, número de parcelas e data.');
  const entry=Math.round(total*ep/100),balance=total-entry,out=[];
  if(entry)out.push({label:'Entrada',due:first,amount:entry,received:0,paidDate:''});
  if(balance){const q=Math.min(count,balance),base=Math.floor(balance/q);for(let i=0;i<q;i++)out.push({label:'Parcela '+(i+1)+'/'+q,due:monthDate(first,i+(entry?1:0)),amount:i===q-1?balance-base*(q-1):base,received:0,paidDate:''})}
  return out;
 }
 function negotiation(gross,offer,input){
  const a=cents(gross)/100,b=cents(offer)/100;
  const rates=['cbs','ibs','iss','das','other'].map(k=>Number(input[k]||0));
  if(rates.some(x=>!Number.isFinite(x)||x<0)||rates[0]+rates[1]>100||rates.slice(2).reduce((p,c)=>p+c,0)>=100)throw Error('Tributos inválidos.');
  const [cbs,ibs,iss,das,other]=rates,base=b/(1+(cbs+ibs)/100*(1-iss/100)),inside=base*(iss+das+other)/100,outside=base*(1-iss/100)*(cbs+ibs)/100;
  const cost=cents(input.cost||0)/100,tax=inside+outside,net=b-tax-cost,target=cents(input.desired||0)/100;
  return {offer:b,gross:a,tax,net,cost,target,margin:b?net/b*100:0,reduction:a-b,discount:a?(a-b)/a*100:0,difference:net-target};
 }
 const status=(p,today)=>p.received>=p.amount?'paid':p.due<today?'overdue':p.received>0?'partial':'pending';
 function totals(records,today){let amount=0,received=0,overdue=0;for(const r of records)for(const p of r.parcels){amount+=p.amount;received+=p.received;if(status(p,today)==='overdue')overdue+=p.amount-p.received}return{amount,received,pending:amount-received,overdue}}
 // ZIP com armazenamento sem compressão e CRC32; OpenXML inline strings (sem fórmulas).
 const enc=new TextEncoder(),xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
 function crc32(a){let n=0xffffffff;for(const b of a)n=(n>>>8)^crcTable[(n^b)&255];return(n^0xffffffff)>>>0}
 function zip(files){const parts=[],central=[];let offset=0,centralLength=0;for(const [name,data] of files){const n=enc.encode(name),d=enc.encode(data),crc=crc32(d),lh=new Uint8Array(30+n.length),l=new DataView(lh.buffer);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint32(14,crc,true);l.setUint32(18,d.length,true);l.setUint32(22,d.length,true);l.setUint16(26,n.length,true);lh.set(n,30);parts.push(lh,d);
   const ch=new Uint8Array(46+n.length),c=new DataView(ch.buffer);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint32(16,crc,true);c.setUint32(20,d.length,true);c.setUint32(24,d.length,true);c.setUint16(28,n.length,true);c.setUint32(42,offset,true);ch.set(n,46);central.push(ch);centralLength+=ch.length;offset+=lh.length+d.length;
  }const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralLength,true);e.setUint32(16,offset,true);const out=new Uint8Array(offset+centralLength+22);let i=0;for(const p of [...parts,...central,end]){out.set(p,i);i+=p.length}return out}
 function col(n){let out='';for(let i=n+1;i;i=Math.floor((i-1)/26))out=String.fromCharCode(65+(i-1)%26)+out;return out}
 function xlsx(sheets){const prolog='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rels='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const content=prolog+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  const book=prolog+'<workbook xmlns="'+ns+'" xmlns:r="'+rels+'"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+xml(name.slice(0,31))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
  const bookRels=prolog+'<Relationships xmlns="'+pkg+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rels+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rIdStyles" Type="'+rels+'/styles" Target="styles.xml"/></Relationships>';
  const styles=prolog+'<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF103A30"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const files=[['[Content_Types].xml',content],['_rels/.rels',prolog+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rels+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],['xl/workbook.xml',book],['xl/_rels/workbook.xml.rels',bookRels],['xl/styles.xml',styles]];
  sheets.forEach(([name,rows],i)=>{const cols=rows[0]?.length||1,body=rows.map((row,r)=>'<row r="'+(r+1)+'">'+row.map((v,c)=>{const ref=col(c)+(r+1),m=v&&typeof v==='object'&&Number.isFinite(v.money),n=m?v.money:v;if(typeof n==='number'&&Number.isFinite(n))return '<c r="'+ref+'"'+(m?' s="2"':'')+'><v>'+n+'</v></c>';return '<c r="'+ref+'" t="inlineStr"'+(!r?' s="1"':'')+'><is><t xml:space="preserve">'+xml(n)+'</t></is></c>'}).join('')+'</row>').join('');files.push(['xl/worksheets/sheet'+(i+1)+'.xml',prolog+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+Array.from({length:cols},(_,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+Math.min(48,Math.max(16,String(rows[0]?.[j]||'').length+5))+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData>'+(rows.length>1?'<autoFilter ref="A1:'+col(cols-1)+rows.length+'"/>':'')+'</worksheet>'])});
  return zip(files);
 }
 const api={cents,dateOk,monthDate,schedule,negotiation,status,totals,xlsx};if(typeof module!=='undefined')module.exports=api;else root.JurivexCore=api;
})(typeof window==='undefined'?globalThis:window);
