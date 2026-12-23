'use strict';
function inWords(cents){
 const units='zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(' ');
 function group(n){
  if(n<20)return units[n];
  if(n===100)return 'cem';
  const base=n<100?10:100,labels=base===10?'_ _ vinte trinta quarenta cinquenta sessenta setenta oitenta noventa':'_ cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos';
  return labels.split(' ')[Math.floor(n/base)]+(n%base?' e '+group(n%base):'');
 }
 const reais=Math.floor(cents/100),fraction=cents%100;
 let result='';
 for(let i=3;i>=0;i--){
  const g=Math.floor(reais/1000**i)%1000;
  if(!g)continue;
  const suffix=['',' mil',g===1?' milhão':' milhões',g===1?' bilhão':' bilhões'][i];
  result+=(result?(reais%1000**i===0&&(g<100||g%100===0)?' e ':' '):'')+(i===1&&g===1?'mil':group(g)+suffix);
 }
 if(result)result+=(reais%1e6===0?' de':'')+(reais===1?' real':' reais');
 return result+(fraction?(result?' e ':'')+group(fraction)+(fraction===1?' centavo':' centavos'):'')||'zero reais';
}
function goalMath(net,cost,tax,average,received){
 if(![net,cost,average,received].every(n=>Number.isSafeInteger(n)&&n>=0)||!average||!net||!Number.isFinite(tax)||tax<0||tax>=100)throw Error('Informe meta e honorários positivos, despesas não negativas e alíquota inferior a 100%.');
 const gross=Math.ceil((net+cost)*10000/(10000-Math.round(tax*100))),left=Math.max(0,gross-received);
 return {gross,left,count:Math.ceil(gross/average),remaining:Math.ceil(left/average),progress:received/gross*100};
}
function initDesk({C,keys,read,write,get,bind,fld,text,uid,profile,models,receipts,moneyCents,el,btn,download,contractIds,renderContract,renderReceipts,renderRecPreview,validators,plain,str,integer,m,getPay,setPay}){
 const list=k=>read(keys[k],[]),clients=()=>list('clients'),docs=()=>list('docs'),vouchers=()=>list('vouchers');
 const lookup=id=>clients().find(c=>c.id===id),today=localDate,fmt=displayDate,amt=moneyCents;
 const box=(cls,...items)=>{const d=el('div',cls);d.append(...items);return d};
 const title=t=>el('h2','',t),note=t=>el('p','hint',t),actions=(...items)=>box('workflow-actions',...items),panel=(...items)=>box('panel',...items);
 const item=(label,detail,...buttons)=>box('workflow-item',el('strong','',label),note(detail),actions(...buttons));
 const empty=(d,t='Nenhum registro encontrado.')=>{if(!d.children.length)d.append(note(t))};
 const field=(id,label,type='text',length=200)=>{
  const w=el('div'),l=el('label','',label),i=el(type==='textarea'?'textarea':type==='select'?'select':'input');
  i.id=id;l.htmlFor=id;if(i.tagName==='INPUT')i.type=type;
  if(type==='text'||type==='textarea'||type==='email')i.maxLength=length;
  if(type==='number'){i.min=0;i.step='.01';i.inputMode='decimal'}
  w.append(l,i);return w;
 };
 const options=(id,arr,value)=>{const s=$(id);s.replaceChildren(...arr.map(([a,b])=>makeOption(a,b)));if(value!=null)s.value=value};
 const dest=(id,cls='workflow-list')=>{const d=el('div',cls);d.id=id;return d};
 const on=(id,fn)=>$(id).addEventListener('input',fn);
 const guarded=fn=>()=>{try{fn()}catch(e){showToast(e.message)}};
 const trashKey='jurivex-trash-22',trash=()=>read(trashKey,[]);
 const labels={clients:'Cliente',docs:'Documento',receipts:'Recebimento',history:'Simulação',models:'Modelo',refs:'Referência'};
 let undo=null;
 const setUndo=fn=>{undo=fn;$('undoDesk').disabled=!fn};
 const active=()=>document.querySelector('.page:not([hidden])').id;
 const refresh=()=>{manualRows=list('refs');refreshPicks();openPage(active());deskNotify()};
 window.deskUndo=(k,old)=>{
  const current=localStorage.getItem(keys[k]);
  setUndo(()=>{if(localStorage.getItem(keys[k])!==current)return showToast('Registro já alterado.');if(k==='receipts'&&vouchers().some(v=>!old.some(r=>r.parcels.some(p=>events(p).some(a=>a.id===v.eventId)))&&payments().some(x=>x.a.id===v.eventId)))return showToast('Pagamento com recibo emitido.');if(write(keys[k],old)){setUndo(null);if(k==='clients')clearClient();refresh();showToast('Última alteração desfeita.')}});
 };
 bind('undoDesk',()=>undo?.());
 const save=(k,rows)=>{if(!validators[keys[k]](rows)){showToast('Confira os campos antes de salvar.');return false}const old=list(k);if(!write(keys[k],rows))return false;deskUndo(k,old);return true};
 function restoreTrash(id){
  const t=trash(),group=t.find(x=>x.id===id);if(!group)return;
  const k=group.k,now=list(k),next=[...group.rows.filter(r=>!now.some(a=>a.id===r.id)),...now];
  if(!validators[keys[k]](next))return showToast('Não foi possível restaurar. Confira os limites de registros.');
  if(write(keys[k],next)){write(trashKey,t.filter(x=>x.id!==id));setUndo(null);refresh();showToast('Registro restaurado.')}
 }
 window.deskTrash=(k,rows)=>{
  if(!rows.length)return true;
  const id=uid();if(!write(trashKey,[{id,k,rows,date:today()},...trash()]))return false;
  setUndo(()=>restoreTrash(id));return true;
 };
 function remove(k,r){
  if(!confirm('Mover para a lixeira? Documentos e recibos já emitidos mantêm seus dados.')||!deskTrash(k,[r]))return;
  if(write(keys[k],list(k).filter(x=>x.id!==r.id))){if(k==='clients')clearClient();refresh()}
 }
 const clientFields=['kind','name','doc','phone','email','address','rep','notes'];
 const validStrings=(v,ids)=>plain(v)&&ids.every(k=>str(v[k],5000));
 const validRows=(v,check)=>Array.isArray(v)&&v.every(x=>plain(x)&&str(x.id,200)&&!!x.id&&check(x))&&new Set(v.map(x=>x.id)).size===v.length;
 const docIds=[propIds,contractIds],prefix=['prop','contract'],page=['proposal','contract'],kinds=['Proposta','Contrato'];
 function validDoc(d){return plain(d)&&[0,1].includes(d.kind)&&validStrings(d.fields,docIds[d.kind])&&str(d.clientId,200)&&C.dateOk(d.date)&&(!d.pay||(plain(d.pay)&&Number.isFinite(d.pay.amount)&&integer(d.pay.installments,1,60)&&Number.isFinite(d.pay.entry)&&str(d.pay.terms)))}
 validators[keys.clients]=v=>validRows(v,c=>validStrings(c,clientFields)&&['PF','PJ'].includes(c.kind)&&!!c.name.trim());
 validators[keys.docs]=v=>validRows(v,validDoc);
 validators[keys.drafts]=v=>Array.isArray(v)&&v.length===2&&v.every(x=>x===null||validDoc(x));
 validators[keys.goals]=v=>validRows(v,g=>/^\d{4}-(0[1-9]|1[0-2])$/.test(g.id)&&integer(g.net,1)&&integer(g.cost)&&integer(g.average,1)&&Number.isFinite(g.tax)&&g.tax>=0&&g.tax<100);
 validators[keys.pix]=v=>str(v,200);
 validators[keys.vouchers]=v=>validRows(v,x=>validStrings(x,['number','Lawyer','Oab','Contact','Date','amount','words','client','service','detail','balance','eventId','clientId'])&&integer(x.value,1)&&x.receipt===true);
 const events=p=>p.payments||(p.received?[{id:'old-'+p.id,value:p.received,date:p.paidDate,legacy:true}]:[]);
 window.deskValidPayments=p=>!p.payments||(validRows(p.payments,a=>integer(a.value,1)&&C.dateOk(a.date))&&p.payments.reduce((s,a)=>s+a.value,0)===p.received&&(p.payments.at(-1)?.date||'')===p.paidDate);
 window.deskPayment=(p,received,date)=>{
  const a=events(p),diff=received-p.received,issued=new Set(vouchers().map(v=>v.eventId));
  if(diff>0){if(a.length&&date<a.at(-1).date)throw Error('O novo pagamento deve ocorrer após ou na data do anterior.');a.push({id:uid(),value:diff,date})}
  else if(diff<0||received&&date!==p.paidDate){
    if(!confirm('Corrigir o valor acumulado ou a data do último pagamento?'))throw Error('Alteração cancelada.');
    let subtract=-diff;
    while(subtract>0){const last=a.at(-1);if(issued.has(last.id))throw Error('Pagamento com recibo emitido.');const change=Math.min(last.value,subtract);last.value-=change;subtract-=change;if(!last.value)a.pop()}
    if(a.length&&date!==a.at(-1).date){if(issued.has(a.at(-1).id)||date<a.at(-2)?.date)throw Error('Confira a data e os recibos emitidos.');a.at(-1).date=date}
  }
  p.payments=a;
 };
 const pairs=()=>receipts().flatMap(r=>r.parcels.map(p=>({r,p})));
 const payments=()=>pairs().flatMap(({r,p})=>events(p).map(a=>({r,p,a})));
 const display=c=>c.name+(c.doc?' · '+c.doc:'');
 window.deskInfo=id=>{const c=lookup(id);return c?[c.doc,c.address,c.rep?'representante '+c.rep:'',c.email,c.phone].filter(Boolean).join(', ').slice(0,800):''};
 function pick(key,id){
  const c=lookup(id);fld(key+'Pick',c?id:'');if(!c)return;
  fld(key+'Client',c.name);
  if(key==='contract'){fld('contractClientInfo',deskInfo(id));renderContract()}
  if(key==='prop')renderProposal();
  draftSave();
 }
 const refreshPicks=()=>{
  const choices=[['','Digitar manualmente'],...clients().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>[c.id,display(c)])];
  for(const k of ['prop','contract','rec']){
   const id=k+'Pick',v=get(id);options(id,choices,choices.some(x=>x[0]===v)?v:'');
  }
 };
 for(const k of ['prop','contract','rec']){
  const w=field(k+'Pick','Usar cliente cadastrado','select');
  $(k+'Client').parentElement.parentElement.before(w);
  $(k+'Pick').onchange=()=>pick(k,get(k+'Pick'));
  on(k+'Client',()=>{if(get(k+'Pick')&&get(k+'Client')!==lookup(get(k+'Pick'))?.name){fld(k+'Pick','');if(k==='contract'){fld('contractClientInfo','');renderContract()}}});
 }
 refreshPicks();
 let editing='';
 const form=el('form','panel');form.append(title('Ficha do cliente'),note('Salvo neste navegador. Use um aparelho privado e mantenha o backup protegido.'),
  box('fields two',field('kind','Tipo','select'),field('name','Nome ou razão social','text',150),field('doc','CPF ou CNPJ','text',25),field('phone','WhatsApp com DDD','tel'),field('email','E-mail','email',140),field('rep','Representante legal','text',120)),
  field('address','Endereço','text',220),field('notes','Anotações internas','textarea',1500),actions(btn('Salvar cliente',()=>form.requestSubmit(),'primary'),btn('Novo cliente',clearClient)));
 $('clients').append(box('layout workflow-layout',form,panel(title('Meus clientes'),field('clientQuery','Buscar nome, documento ou telefone','search'),dest('clientRows'))));
 options('kind',[['PF','Pessoa física'],['PJ','Pessoa jurídica']]);$('name').required=true;$('phone').maxLength=30;
 function clearClient(){editing='';form.reset();text('clientTitle','Ficha do cliente')}
 form.querySelector('h2').id='clientTitle';
 function editClient(c){editing=c.id;for(const k of clientFields)fld(k,c[k]);text('clientTitle','Editar cliente');form.scrollIntoView({block:'start'})}
 form.onsubmit=e=>{
  e.preventDefault();const c=Object.fromEntries(clientFields.map(k=>[k,get(k)]));c.id=editing||uid();
  const all=clients(),key=c.doc.replace(/\W/g,'').toUpperCase();
  if(!c.name)return showToast('Informe o nome.');
  if(key&&all.some(x=>x.id!==c.id&&x.doc.replace(/\W/g,'').toUpperCase()===key))return showToast('Documento já cadastrado.');
  if(save('clients',[c,...all.filter(x=>x.id!==c.id)])){clearClient();refreshPicks();renderClients();showToast('Cliente salvo.')}
 };
 const match=(v,q)=>normalized(v).includes(normalized(q));
 function linkExisting(c){
  const all=receipts(),available=all.filter(r=>!r.clientId||!lookup(r.clientId));
  if(!available.length)return showToast('Sem recebimentos disponíveis para vincular.');
  const sel=field('existingAccount','Contrato cadastrado em Recebimentos','select');
  const dlg=el('dialog');dlg.append(title('Vincular a '+c.name),sel,actions(btn('Vincular',()=>{
    const r=all.find(x=>x.id===get('existingAccount'));if(!r)return;
    if(!confirm('Vincular '+r.title+' a '+c.name+'? Os recibos já emitidos não serão alterados.'))return;
    r.client=c.name;r.clientId=c.id;if(save('receipts',all)){dlg.close();renderClients()}
  },'primary'),btn('Cancelar',()=>dlg.close())));
  document.body.append(dlg);dlg.onclose=()=>dlg.remove();options('existingAccount',available.map(r=>[r.id,(r.client||'Sem cliente')+' · '+r.title+' · '+fmt(r.created)]));dlg.showModal();
 }
 function renderClients(){
  const out=$('clientRows');out.replaceChildren();
  for(const c of clients().filter(c=>match([c.name,c.doc,c.phone,c.email].join(' '),get('clientQuery')))){
   const accounts=receipts().filter(r=>r.clientId===c.id),t=C.totals(accounts,today()),history=docs().filter(d=>d.clientId===c.id);
   const card=item(c.name,[c.kind,c.doc,c.phone,c.email].filter(Boolean).join(' · '),btn('Editar',()=>editClient(c)),btn('Proposta',()=>useClient(c,'prop'),'primary'),btn('Contrato',()=>useClient(c,'contract')),btn('Recebimento',()=>useClient(c,'rec')),btn('Excluir',()=>remove('clients',c),'delete-btn'));
   const details=el('details'),summary=el('summary','','Histórico · '+history.length+' documento(s) · saldo '+amt(t.pending));details.append(summary,note('Recebido '+amt(t.received)),btn('Vincular recebimento anterior',()=>linkExisting(c),'soft'));
   history.forEach(d=>details.append(btn(docLabel(d),()=>loadDoc(d),'soft')));accounts.forEach(r=>details.append(note(r.title+' · '+amt(C.totals([r],today()).pending)+' em aberto')));
   vouchers().filter(v=>v.clientId===c.id).forEach(v=>details.append(btn('Recibo '+v.number,()=>deliver(v),'soft')));card.append(details);out.append(card)
  }empty(out,'Nenhum cliente encontrado.');
 }
 function useClient(c,k){
  if(get(k+'Client')&&get(k+'Pick')!==c.id&&!confirm('Substituir o cliente do formulário atual? Confira o serviço e os valores antes de gerar o documento.'))return;
  pick(k,c.id);openPage(k==='rec'?'receipts':k==='prop'?'proposal':'contract');
 }
 on('clientQuery',renderClients);
 const drafts=()=>read(keys.drafts,[null,null]);
 const capture=i=>({kind:i,fields:Object.fromEntries(docIds[i].map(k=>[k,$(k).value])),date:today(),clientId:get(prefix[i]+'Pick'),pay:getPay()[i]||null});
 function draftSave(){
  const data=[0,1].map(i=>{const d=capture(i),pre=prefix[i];return Object.keys(d.fields).some(k=>!['Date','Lawyer','Oab','Contact'].includes(k.slice(pre.length))&&d.fields[k]&&d.fields[k]!=='0')?d:null});
  const ok=write(keys.drafts,data);
  for(const k of prefix)text(k+'DraftStatus',ok?'Rascunho automático neste navegador':'Falha ao salvar rascunho');
 }
 function fillDoc(d){const i=d.kind;for(const k of docIds[i])fld(k,d.fields[k]);fld(prefix[i]+'Pick',d.clientId);setPay(i,d.pay||null);i?renderContract():renderProposal()}
 const docLabel=d=>kinds[d.kind]+' · '+(d.fields[prefix[d.kind]+'Client']||'Sem cliente')+' · '+fmt(d.date);
 function loadDoc(d){
  const i=d.kind,old=capture(i);
  if(drafts()[i]&&!confirm('Substituir o rascunho atual? Você pode desfazer esta troca.'))return;
  fillDoc(d);
  draftSave();openPage(page[i]);setUndo(()=>{fillDoc(old);draftSave();openPage(page[i]);setUndo(null)});
 }
 function saveDoc(i){
  const d=capture(i);if(!get(prefix[i]+'Client'))return showToast('Informe o cliente antes de salvar.');
  d.id=uid();if(save('docs',[d,...docs()])){showToast('Salvo em Documentos.');return true}
 }
 for(const [i,k] of prefix.entries()){
  const e=$(k+'Pick').parentElement;
  e.before(actions(btn('Salvar em Documentos',()=>saveDoc(i),'soft'),btn('Novo',()=>{
   const old=capture(i);if(!confirm('Limpar este rascunho? Salve uma cópia em Documentos se quiser guardá-lo.'))return;
   for(const id of docIds[i])if(!['Oab','Lawyer','Contact'].includes(id.slice(k.length)))fld(id,id.endsWith('Date')?today():'');
   fld(k+'Pick','');setPay(i,null);i?renderContract():renderProposal();draftSave();setUndo(()=>{fillDoc(old);draftSave();setUndo(null)});
  }),btn('Meus documentos',()=>openPage('library')),dest(k+'DraftStatus','hint')));
  const draft=drafts()[i];if(draft)fillDoc(draft);
  text(k+'DraftStatus',draft?'Rascunho recuperado':'Rascunho automático neste navegador');
  docIds[i].forEach(id=>on(id,draftSave));
 }
 for(const id of ['makeProposal','proposalImport','negProposal','contractImport','proposalContract','proposalProfile'])bind(id,draftSave);
 $('library').append(panel(field('docQuery','Pesquisar por cliente ou serviço','search'),dest('docRows')));
 const description=d=>d.fields[d.kind?'contractScope':'propService'];
 function renderDocs(){
  const out=$('docRows');out.replaceChildren();
  for(const d of docs().filter(d=>match(docLabel(d)+' '+description(d),get('docQuery')))){
   out.append(item(docLabel(d),description(d).slice(0,140),btn('Reabrir',()=>loadDoc(d),'primary'),btn('Duplicar',()=>{const copy={...d,id:uid(),date:today(),fields:{...d.fields,[prefix[d.kind]+'Date']:today()}};if(!d.kind)copy.fields.propValid='';if(save('docs',[copy,...docs()])){renderDocs();showToast('Cópia criada.')}}),btn('Excluir',()=>remove('docs',d),'delete-btn')));
  }empty(out,'Use “Salvar em Documentos” na proposta ou no contrato para guardar uma versão.');
 }
 on('docQuery',renderDocs);
 const pairLabel=({r,p})=>(r.client||'Sem cliente')+' · '+r.title+' · '+p.label+' · '+fmt(p.due);
 let billRows=[],payRows=[];
 $('billing').append(box('layout workflow-layout',panel(title('Parcela'),field('billFilter','Situação','select'),field('billQuery','Pesquisar cliente ou serviço','search'),field('billPick','Selecione a parcela','select'),dest('billSummary','notice'),field('billType','Tipo de mensagem','select'),field('pixKey','Chave Pix do escritório'),btn('Salvar chave Pix',()=>{if(write(keys.pix,get('pixKey')))showToast('Chave salva neste navegador.')},'soft')),
 panel(title('Mensagem para revisão'),field('billPhone','WhatsApp com DDD','tel'),field('billText','Texto editável','textarea',4000),actions(btn('Abrir WhatsApp',()=>{
  let phone=get('billPhone').replace(/\D/g,'');if([10,11].includes(phone.length))phone='55'+phone;
  if(!/^55[1-9]\d{9,10}$/.test(phone)||!get('billText'))return showToast('Confira o número brasileiro com DDD e a mensagem.');
  window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(get('billText')),'_blank','noopener,noreferrer')
 },'primary'),btn('Copiar mensagem',async()=>{try{await navigator.clipboard.writeText(get('billText'));showToast('Mensagem copiada.')}catch{$('billText').select();showToast('Selecione Copiar.')}})),note('O WhatsApp recebe o texto ao abrir o link. Confira destinatário e valores antes de enviar.'))));
 options('billFilter',[['open','Em aberto'],['late','Vencidas'],['paid','Quitadas'],['all','Todas']]);fld('pixKey',read(keys.pix,''));
 function billMessage(){
  const x=billRows.find(x=>x.p.id===get('billPick'));if(!x){fld('billText','');return}
  const {p,r}=x,kind=get('billType'),saldo=amt(p.amount-p.received),due=fmt(p.due);
  const messages={remind:'Lembro que o vencimento de '+p.label+' é '+due+'. Saldo de '+saldo+'.',friendly:'Consta em aberto o saldo de '+saldo+' referente a '+p.label+', com vencimento em '+due+'. Caso já tenha pago, por favor encaminhe o comprovante.',late:'A parcela com vencimento em '+due+' apresenta saldo em atraso de '+saldo+'. Poderia confirmar a previsão de pagamento?',confirm:'Confirmo o recebimento acumulado de '+amt(p.received)+' referente a '+p.label+'. Saldo desta parcela: '+saldo+'.',pix:'Para o pagamento de '+saldo+' referente a '+p.label+', segue a chave Pix: '+get('pixKey')+'.',deal:'Podemos conversar sobre novas condições de pagamento para o saldo de '+saldo+' de '+p.label+'?'}
  fld('billText',kind==='pix'&&!get('pixKey')?'':['Olá'+(r.client?', '+r.client:'')+'!',messages[kind],profile().name||''].filter(Boolean).join('\n\n'));
  $('billText').placeholder='Informe a chave Pix acima para gerar a mensagem.';
 }
 function selectBill(){
  const x=billRows.find(x=>x.p.id===get('billPick'));fld('billPhone','');fld('billText','');
  if(!x){options('billType',[]);text('billSummary','Nenhuma parcela. Cadastre um recebimento ou altere o filtro.');return}
  const {p,r}=x,late=p.due<today(),open=p.received<p.amount;
  fld('billPhone',lookup(r.clientId)?.phone||'');text('billSummary','Recebido '+amt(p.received)+' · Saldo '+amt(p.amount-p.received));
  options('billType',[...(open?[[late?'late':'remind',late?'Parcela atrasada':'Lembrete de vencimento'],['friendly','Cobrança amigável'],['pix','Enviar chave Pix'],['deal','Renegociação']]:[]),...(p.received?[['confirm','Confirmar pagamento']]:[])]);billMessage()
 }
 function renderBilling(id){
  const f=get('billFilter');billRows=pairs().filter(x=>match(pairLabel(x),get('billQuery'))&&(f==='all'||(f==='paid'?x.p.amount===x.p.received:x.p.amount>x.p.received&&(f!=='late'||x.p.due<today())))).sort((a,b)=>a.p.due.localeCompare(b.p.due));
  options('billPick',billRows.map(x=>[x.p.id,pairLabel(x)]),id);selectBill()
 }
 function billFor(p){fld('billFilter','all');fld('billQuery','');openPage('billing');renderBilling(p.id)}
 on('billFilter',()=>renderBilling());on('billQuery',()=>renderBilling());on('billPick',selectBill);on('billType',billMessage);on('pixKey',billMessage);
 const receiptLayout=box('layout workflow-layout',panel(title('Dados do recibo'),field('payPick','Pagamento registrado','select'),dest('paySummary','notice'),field('payName','Pagador'),field('payDoc','CPF ou CNPJ (opcional)'),field('payLawyer','Advogado ou escritório'),field('payOab','Inscrição OAB'),field('payMethod','Forma de pagamento','select'),actions(btn('Emitir e baixar PDF',guarded(issue),'primary')),note('Cada pagamento tem um único recibo neste navegador. Confira os dados antes de emitir. A numeração é local, sem sincronização entre aparelhos.')),panel(title('Recibos emitidos'),field('voucherQuery','Buscar número ou cliente','search'),dest('voucherRows')));
 $('vouchers').append(receiptLayout);
 options('payMethod',['Pix','Transferência','Boleto','Dinheiro','Cartão','Cheque','Outra'].map(x=>[x,x]));
 function selectPay(){
  const x=payRows.find(x=>x.a.id===get('payPick')),c=lookup(x?.r.clientId),office=profile();
  fld('payName',x?.r.client||c?.name||'');fld('payDoc',c?.doc||'');fld('payLawyer',office.name||'');fld('payOab',office.oab||'');
  text('paySummary',x?(x.a.legacy?'Acumulado anterior · ':'')+amt(x.a.value)+' · '+fmt(x.a.date)+' · saldo atual da parcela '+amt(x.p.amount-x.p.received):'Registre um pagamento em Recebimentos para emitir o recibo.');
 }
 function renderVouchers(id){
  payRows=payments().sort((x,y)=>y.a.date.localeCompare(x.a.date));
  options('payPick',payRows.map(x=>[x.a.id,pairLabel(x)+' · '+fmt(x.a.date)+' · '+amt(x.a.value)]),id);
  selectPay();renderIssued()
 }
 function renderIssued(){
  const out=$('voucherRows');out.replaceChildren();
  for(const v of vouchers().filter(v=>match(v.number+' '+v.client,get('voucherQuery')))){
   const card=item(v.number+' · '+v.client,v.amount+' · '+v.Date+' · '+v.service,btn('Baixar PDF',guarded(()=>deliver(v))));
   if(typeof File!=='undefined'&&canShareProposal(new File(['%PDF-1.4'],'Recibo.pdf',{type:'application/pdf'})))card.append(btn('Compartilhar PDF',guarded(()=>deliver(v,true)),'soft'));out.append(card)
  }empty(out,'Nenhum recibo encontrado.');
 }
 on('payPick',selectPay);on('voucherQuery',renderIssued);
 function deliver(v,share=false){
  const pdf=proposalPdf(v),name='Recibo_'+v.number+'.pdf';
  if(share)navigator.share({files:[new File([pdf],name,{type:'application/pdf'})]}).catch(e=>{if(e.name!=='AbortError')showToast('Use Baixar PDF.')});
  else download(pdf,name,'application/pdf')
 }
 function issue(){
  const id=get('payPick'),x=payments().find(x=>x.a.id===id);
  if(!x)throw Error('Selecione um pagamento registrado.');
  const all=vouchers(),existing=all.find(v=>v.eventId===id);if(existing){showToast('Reemitindo o recibo original.');return deliver(existing)}
  if(!get('payName')||!get('payLawyer'))throw Error('Informe o pagador e o recebedor.');
  const {a,p,r}=x,year=today().slice(0,4),seq=all.reduce((n,v)=>v.number.startsWith(year+'-')?Math.max(n,Number(v.number.slice(5))||0):n,0)+1;
  const v={id:uid(),receipt:true,number:year+'-'+String(seq).padStart(5,'0'),eventId:id,clientId:r.clientId||'',Lawyer:get('payLawyer'),Oab:get('payOab'),Contact:profile().contact||'',Date:fmt(today()),value:a.value,amount:amt(a.value),words:inWords(a.value),client:[get('payName'),get('payDoc')].filter(Boolean).join(' · '),service:r.title,detail:p.label+' · '+get('payMethod')+' · '+(a.legacy?'Valor acumulado até ':'Pago em ')+fmt(a.date),balance:'Na emissão, saldo da parcela de '+amt(p.amount-p.received)+' e saldo do serviço de '+amt(C.totals([r],today()).pending)+'.'};
  proposalPdf(v);
  if(!confirm('Emitir recibo '+v.number+' para '+v.client+' de '+v.amount+' por '+get('payMethod')+'? O pagamento ficará protegido contra alterações.'))return;
  if(write(keys.vouchers,[v,...all])){renderIssued();deliver(v)}
 }
 window.deskParcel=(r,p)=>{
  const bar=actions(btn(p.received===p.amount?'Confirmar via WhatsApp':'Cobrar',()=>billFor(p),'soft'));
  if(p.received)bar.append(btn('Recibo',()=>{openPage('vouchers');renderVouchers(events(p).at(-1).id)}));
  if(p.received<p.amount)bar.append(btn('Registrar pagamento',()=>{
   const value=prompt('Valor recebido agora em reais (saldo '+amt(p.amount-p.received)+')',((p.amount-p.received)/100).toFixed(2).replace('.',','));
   if(!value)return;
   const date=prompt('Data do pagamento (DD/MM/AAAA)',fmt(today()));if(!date)return;
   guarded(()=>{
    const n=parseMoney(value),inc=C.cents(n),day=date.split('/').reverse().join('-');
    if(!inc||!C.dateOk(day)||day>today())throw Error('Confira o valor e a data do pagamento.');
    const updated=receipts(),b=updated.find(t=>t.id===r.id)?.parcels.find(t=>t.id===p.id);
    if(!b||b.received!==p.received||inc>b.amount-b.received)throw Error('Confira o saldo da parcela.');
    deskPayment(b,b.received+inc,day);b.received+=inc;b.paidDate=day;
    if(save('receipts',updated)){renderReceipts();deskNotify();showToast('Pagamento registrado. O recibo já pode ser emitido.')}
   })();
  }));
  return bar
 };
 $('goals').append(box('layout workflow-layout',panel(title('Planejamento mensal'),field('goalMonth','Mês de referência','month'),dest('goalNote','hint'),box('fields two',field('goalNet','Líquido desejado (R$)','number'),field('goalCost','Despesas mensais (R$)','number'),field('goalTax','Tributos sobre o bruto (%)','number'),field('goalAvg','Honorários médios (R$)','number')),actions(btn('Salvar meta do mês',guarded(()=>{const g=goalInput();goalMath(g.net,g.cost,g.tax,g.average,0);if(save('goals',[g,...list('goals').filter(q=>q.id!==g.id)])){text('goalNote','Meta salva para este mês.');showToast('Meta salva.')}}),'primary')),note('Simulação com uma alíquota efetiva sobre a receita bruta. Para estimar contratos, considera o recebimento integral no mês.')),
 panel(title('Progresso dos recebimentos'),dest('goalProgress','goal-progress'),dest('goalCards','metric-grid'),note('Pagamentos anteriores à versão 2.2 entram pelo acumulado na última data informada.'))));
 fld('goalMonth',today().slice(0,7));
 function goalInput(){
  const id=get('goalMonth');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(id)||!get('goalTax')||!$('goalTax').validity.valid)throw Error('Confira o mês e a alíquota.');
  return {id,net:C.cents(num('goalNet')),cost:C.cents(num('goalCost')),tax:num('goalTax'),average:C.cents(num('goalAvg'))}
 }
 function renderGoal(){
  const d=$('goalProgress');d.replaceChildren();$('goalCards').replaceChildren();
  try{
   const g=goalInput(),amount=payments().filter(x=>x.a.date.slice(0,7)===g.id).reduce((s,x)=>s+x.a.value,0),a=goalMath(g.net,g.cost,g.tax,g.average,amount);
   const progress=el('progress');progress.max=100;progress.value=Math.min(100,a.progress);progress.setAttribute('aria-label','Percentual da meta');
   d.append(el('strong','',pct(a.progress)+' da meta'),progress,note(amt(amount)+' recebidos de '+amt(a.gross)));
   resultCards('goalCards',[['Receita necessária',amt(a.gross),'Meta bruta mensal'],['Falta receber',amt(a.left),a.left?'Para atingir a meta':'Meta atingida'],['Contratos estimados',a.count,a.remaining+' restantes na média informada'],['Líquido estimado',amt(amount-Math.round(amount*g.tax/100)-g.cost),'Após despesas e tributos']])
  }catch(e){d.append(note(e.message))}
 }
 function loadGoal(){
  const saved=list('goals').find(x=>x.id===get('goalMonth'));text('goalNote',saved?'Meta salva para este mês.':'Exemplo editável. Salve os valores para acompanhar sua meta.');const g=saved||{net:1500000,cost:300000,tax:10,average:400000};
  for(const [id,v] of Object.entries({goalNet:g.net/100,goalCost:g.cost/100,goalTax:g.tax,goalAvg:g.average/100}))fld(id,v);
  renderGoal()
 }
 on('goalMonth',loadGoal);['goalNet','goalCost','goalTax','goalAvg'].forEach(k=>on(k,()=>{text('goalNote','Alterações ainda não salvas.');renderGoal()}));loadGoal();
 window.deskSheets=()=>[
  ['Clientes',[['Tipo','Cliente','Documento','WhatsApp','E-mail','Endereço','Representante'],...clients().map(c=>[c.kind,c.name,c.doc,c.phone,c.email,c.address,c.rep])]],
  ['Pagamentos',[['Cliente','Serviço','Parcela','Data','Recebido','Origem'],...payments().map(({r,p,a})=>[r.client,r.title,p.label,a.date,m(a.value/100),a.legacy?'Acumulado anterior':'Pagamento'])]],
  ['Recibos',[['Número','Pagador','Emissão','Serviço','Valor','Pagamento'],...vouchers().map(v=>[v.number,v.client,v.Date,v.service,m(v.value/100),v.detail])]],
  ['Metas',[['Mês','Líquido','Despesas','Alíquota (%)','Honorários médios'],...list('goals').map(g=>[g.id,m(g.net/100),m(g.cost/100),g.tax,m(g.average/100)])]]
 ];
 $('finder').append(panel(field('searchDesk','Pesquisar no Jurivex','search'),dest('resultsDesk')));
 function searchDesk(){
  const q=get('searchDesk'),out=$('resultsDesk');out.replaceChildren();
  function add(name,fn,extra=''){if(match(name+' '+extra,q)&&out.children.length<100)out.append(btn(name,fn,'secondary'))}
  document.querySelectorAll('aside nav button').forEach(b=>add(b.textContent,()=>openPage(b.dataset.page)));
  if(q){
   clients().forEach(c=>add('Cliente · '+display(c),()=>{openPage('clients');editClient(c)},c.phone+' '+c.email));
   docs().forEach(d=>add(docLabel(d),()=>loadDoc(d),description(d)));
   vouchers().forEach(v=>add('Recibo '+v.number+' · '+v.client,()=>{fld('voucherQuery',v.number);openPage('vouchers')},v.service));
   models().forEach(x=>add('Modelo · '+x.name,()=>{restore(x.values);openPage('calc')}));
   getSaved().forEach(x=>add('Simulação · '+x.name,()=>{restore(x.values);openPage('calc')}));
   pairs().forEach(x=>add(pairLabel(x),()=>billFor(x.p)));
  }empty(out)
 }
 on('searchDesk',searchDesk);bind('findAll',()=>{openPage('finder');$('searchDesk').focus()});
 $('inbox').append(box('layout workflow-layout',panel(title('Vencimentos e backup'),dest('dueRows')),panel(title('Lixeira'),note('A lixeira fica neste navegador até a exclusão definitiva. Não integra o backup.'),dest('trashRows'))));
 const backupDue=()=>{let date='';try{date=localStorage.getItem('jurivex-backup-date')}catch{}return (!date||Date.parse(today())-Date.parse(date)>=7*86400000)&&[clients(),receipts(),docs(),vouchers(),models(),getSaved(),list('goals'),manualRows,drafts().filter(Boolean)].some(x=>x.length)};
 const dueRows=()=>pairs().filter(x=>x.p.amount>x.p.received&&Date.parse(x.p.due)-Date.parse(today())<=7*86400000).sort((a,b)=>a.p.due.localeCompare(b.p.due));
 window.deskNotify=()=>{
  const due=backupDue(),n=dueRows().length+(due?1:0);
  text('inboxBtn','Avisos'+(n?' ('+n+')':''));
  $('backupNudge').hidden=!due;$('backupNudge').replaceChildren('Proteja seus dados locais. ',btn('Fazer backup',()=>openPage('backup'),'soft'))
 };
 function renderInbox(){
  const out=$('dueRows'),tr=$('trashRows');out.replaceChildren();tr.replaceChildren();
  if(backupDue())out.append(item('Backup recomendado','Exporte seus registros pelo menos a cada sete dias.',btn('Backup e Excel',()=>openPage('backup'))));
  for(const x of dueRows())out.append(item(x.p.due<today()?'Vencida':x.p.due===today()?'Vence hoje':'Próximos 7 dias',pairLabel(x)+' · '+amt(x.p.amount-x.p.received),btn('Revisar cobrança',()=>billFor(x.p))));
  empty(out,'Sem vencimentos nos próximos sete dias nem atrasos.');
  for(const t of trash())tr.append(item(labels[t.k]+' · '+t.rows.length+' registro(s)',fmt(t.date)+' · '+(t.rows[0].name||t.rows[0].title||docLabel(t.rows[0])),btn('Restaurar',()=>restoreTrash(t.id)),btn('Excluir definitivamente',()=>{if(confirm('Excluir definitivamente da lixeira?')){write(trashKey,trash().filter(x=>x.id!==t.id));renderInbox();setUndo(null)}},'delete-btn')));
  empty(tr,'Lixeira vazia.')
 }
 bind('inboxBtn',()=>openPage('inbox'));
 const oldPage=window.jurivexOnPage;
 window.addEventListener('storage',e=>{if(Object.values(keys).includes(e.key)){setUndo(null);if(e.key===keys.clients)refreshPicks();deskNotify()}});
 
 window.jurivexOnPage=id=>{
  oldPage(id);document.body.classList.remove('more-open');
  const routes={clients:renderClients,library:renderDocs,billing:renderBilling,vouchers:renderVouchers,goals:loadGoal,inbox:renderInbox,finder:searchDesk};
  routes[id]?.();deskNotify();maskAll();document.querySelectorAll('#dock [data-go]').forEach(b=>b.classList.toggle('selected',b.dataset.go===id))
 };
 function toggleMenu(){const mobile=matchMedia('(max-width:880px)').matches;const expanded=mobile?document.body.classList.toggle('more-open'):!document.body.classList.toggle('folded');$('fold').setAttribute('aria-expanded',String(expanded));if(mobile&&expanded)window.scrollTo(0,0)}
 bind('fold',toggleMenu);bind('moreDesk',toggleMenu);
 document.querySelectorAll('#dock [data-go]').forEach(b=>b.onclick=()=>openPage(b.dataset.go));
 bind('privacy',()=>{const hide=document.body.classList.toggle('privacy');$('privacy').setAttribute('aria-pressed',String(hide));text('privacy',hide?'Exibir valores':'Ocultar valores');if(hide)showToast('Proteção visual. Arquivos e mensagens mantêm os valores.')});
 function parseMoney(s){
  s=String(s).trim().replace(/^R\$\s*/,'').replace(/\s/g,'');
  if(/^\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(s))s=s.replace(/\./g,'');
  if(!/^\d+([,.]\d{0,2})?$/.test(s))throw Error('Informe o valor em reais, por exemplo 1.250,50.');
  return Number(s.replace(',','.'))
 }
 function mask(input){
  if(!input||input.dataset.masked)return;
  input.dataset.masked='1';
  const display=el('input','money-view');display.type='text';display.placeholder='0,00';display.inputMode='decimal';display.autocomplete='off';
  const originalId=input.id;
  display.id=originalId?originalId+'BR':'money'+uid();const label=input.labels?.[0];if(label)label.htmlFor=display.id;
  display.setAttribute('aria-label',input.getAttribute('aria-label')||label?.textContent||'Valor em reais');
  input.before(display);input.hidden=true;display.required=input.required;input.required=false;display.maxLength=22;
  const native=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  const sync=()=>{const v=native.get.call(input);display.value=v===''?'':brl(v);display.disabled=input.disabled;display.readOnly=input.readOnly;display.setCustomValidity('')};
  Object.defineProperty(input,'value',{get(){return native.get.call(this)},set(v){native.set.call(this,v);sync()},configurable:true});
  display.onfocus=()=>{if(input.value!==''){display.value=input.value.replace('.',',');display.select()}};
  display.oninput=()=>{
   try{const v=display.value.trim()?parseMoney(display.value):'';if(v!==''&&v>1e10)throw Error('Valor acima do limite.');native.set.call(input,v);display.setCustomValidity('')}
   catch(e){native.set.call(input,'');display.setCustomValidity(e.message)}
   input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  display.onblur=()=>{if(display.validity.valid)sync();else display.reportValidity()};
  display.onchange=()=>input.dispatchEvent(new Event('change',{bubbles:true}));
  input.form?.addEventListener('reset',()=>setTimeout(sync,0));sync();
 }
 function maskAll(){
  'taxRevenue taxRbt taxCost taxInss taxCpp taxPresOther economic desired cost extra rbt manualMin hourCost hourTarget successFixed successBenefit successCosts successSuc splitGross splitTax splitCosts propAmount propExpenses negOffer contractAmount contractExpenses recAmount goalAvg goalNet goalCost'.split(' ').forEach(k=>mask($(k)));
  document.querySelectorAll('.payment-grid input[type=number]').forEach(mask);
 }
 const renderPayments=()=>{maskAll();deskNotify()};
 new MutationObserver(renderPayments).observe($('recList'),{childList:true});
 new MutationObserver(()=>{document.querySelectorAll('[data-masked]').forEach(i=>{if(i.previousElementSibling.disabled!==i.disabled)i.previousElementSibling.disabled=i.disabled;if(i.previousElementSibling.readOnly!==i.readOnly)i.previousElementSibling.readOnly=i.readOnly})}).observe(document.querySelector('main'),{attributes:true,attributeFilter:['disabled','readonly'],subtree:true});
 document.addEventListener('click',e=>{if(e.target.closest('button')&&document.querySelector('.page:not([hidden]) .money-view:invalid:not(:placeholder-shown)')){const i=document.querySelector('.page:not([hidden]) .money-view:invalid:not(:placeholder-shown)');if(!e.target.closest('nav,#dock,.deskbar')){e.stopImmediatePropagation();e.preventDefault();i.reportValidity()}}},true);
 maskAll();deskNotify();setInterval(deskNotify,60000);
 const offline=note('O acesso offline requer uma primeira visita com internet.');$('backup').append(offline);
 if('serviceWorker' in navigator&&location.protocol==='https:'){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline.textContent='Acesso offline preparado neste navegador. O WhatsApp e a busca de atualizações exigem internet.'}).catch(()=>{offline.textContent='Acesso offline indisponível neste navegador.'})
 }
}
