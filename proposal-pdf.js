'use strict';
// Geração síncrona para abrir o compartilhamento ainda durante o toque no celular.
function proposalPdf(data) {
  const widths = [[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,761,222,556,333,1000,556,556,333,1000,667,333,1000,761,611,761,761,222,222,333,333,350,556,1000,333,1000,500,333,944,761,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,761,278,556,500,1000,556,556,333,1000,667,333,1000,761,611,761,761,278,278,500,500,350,556,1000,333,1000,556,333,944,761,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
  const specials = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ';
  function encode(value) {
    return value.normalize('NFC').replace(/[\u00a0\u202f\t]/g,' ').replace(/\r\n?/g,'\n')
      .replace(/[\u200b\ufeff]/g,'').replace(/[^\x20-\x7e\xa0-\xff\n]/gu,c=>{
        const i=specials.indexOf(c);
        if(i<0||c==='\0') throw Error('O caractere “'+c+'” não é compatível com este PDF. Substitua-o e tente novamente.');
        return String.fromCharCode(128+i);
      });
  }
  const green='0.055 0.222 0.18', ink='0.10 0.17 0.15', muted='0.30 0.39 0.36';
  const pages=[];
  let y,ops;
  const width=(s,size,bold)=>Array.from(s).reduce((sum,c)=>sum+widths[+bold][c.charCodeAt(0)-32],0)*size/1000;
  function draw(s,x,top,size,bold=false,color=ink,right=false) {
    const left=right?x-width(s,size,bold):x;
    const hex=Array.from(s,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
    ops.push('BT /F'+(bold?2:1)+' '+size+' Tf '+color+' rg '+left.toFixed(2)+' '+(842-top)+' Td <'+hex+'> Tj ET');
  }
  function rect(x,top,w,h,color){ops.push(color+' rg '+x+' '+(842-top-h)+' '+w+' '+h+' re f')}
  function page(){
    ops=[];pages.push(ops);
    rect(0,0,595,7,green);
    draw(data.receipt?'RECIBO DE HONORÁRIOS':'PROPOSTA DE HONORÁRIOS',46,42,10,true,green);
    draw(encode(data.Date),549,42,10,false,muted,true);
    rect(46,55,503,1,'0.81 0.86 0.83');y=82;
  }
  function need(h){if(y+h>775)page()}
  function lines(value,size,bold){
    const out=[];
    for(const paragraph of encode(value).split('\n')){
      let line='';
      for(const word of paragraph.trim().split(/ +/)){
        if(line&&width(line+' '+word,size,bold)>502){out.push(line);line=''}
        if(line)line+=' ';
        for(const c of word){
          if(width(line+c,size,bold)>502){out.push(line);line=''}
          line+=c;
        }
      }
      out.push(line);
    }
    return out;
  }
  function paragraph(value,size=11,bold=false,color=ink,leading=16){
    for(const line of lines(value,size,bold)){need(leading);draw(line,46,y,size,bold,color);y+=leading}
  }
  function section(title,value){
    need(46);draw(title,46,y,10,true,green);y+=19;paragraph(value);y+=12;
  }
  page();
  paragraph(data.Lawyer,19,true,green,24);
  if(data.Oab)paragraph(data.Oab,10,false,muted,14);
  if(data.Contact)paragraph(data.Contact,10,false,muted,14);
  y+=16;
  if(data.receipt){
    paragraph('Recibo nº '+data.number,17,true,green,25);y+=10;
    section('VALOR RECEBIDO',data.amount+' ('+data.words+').');
    section('DECLARAÇÃO','Recebi de '+data.client+' a quantia acima, referente a '+data.service+'.');
    section('PAGAMENTO',data.detail);
    section('SALDO',data.balance);
    need(110);paragraph('Este recibo abrange apenas o valor indicado acima.',10,false,muted);
    y+=45;rect(46,y,240,1,muted);draw('Assinatura do recebedor',46,y+16,10,false,muted);
  }else{
  section('CLIENTE',data.Client);
  section('ESCOPO DOS SERVIÇOS',data.Service);
  need(134);draw('INVESTIMENTO',46,y,10,true,green);y+=12;
  for(const [label,amount,total] of [['Honorários',data.Amount,false],['Despesas separadas',data.Expenses,false],['Total',data.Total,true]]){
    const s=encode(amount),size=total?13:11;
    if(width(s,size,true)>310)throw Error('Confira os valores informados na proposta.');
    rect(46,y,503,29,total?green:'0.94 0.97 0.95');
    draw(label,58,y+19,size,total,total?'1 1 1':ink);
    draw(s,537,y+19,size,true,total?'1 1 1':ink,true);y+=30;
  }
  y+=22;section('CONDIÇÕES DE PAGAMENTO',data.Terms);
  if(data.Notes)section('OBSERVAÇÕES',data.Notes);
  need(108);paragraph('Validade: '+data.Valid+'.',11,true,green);
  y+=5;paragraph(data.disclaimer,9,false,muted,13);
  y+=30;rect(46,y,221,1,muted);draw('Advogado / escritório',46,y+15,10,false,muted);
  }
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] >>',
    ...['Helvetica','Helvetica-Bold'].map(f=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')];
  pages.forEach((p,i)=>{
    ops=p;rect(46,793,503,1,'0.81 0.86 0.83');
    draw('Página '+(i+1)+' de '+pages.length,549,812,9,false,muted,true);
    const stream=p.join('\n')+'\n';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(6+2*i)+' 0 R >>',
      '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  });
  // As strings ficam em hexadecimal; o documento e os deslocamentos são ASCII.
  let pdf='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
  objects.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
  return new Blob([pdf,xref,'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'],{type:'application/pdf'});
}
