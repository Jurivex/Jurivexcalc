'use strict';
const VERSION='2.1.1';
const releaseStore='jurivex-theme-v2';
const asMoney=x=>Math.round((x+Number.EPSILON)*100)/100;
const nonnegative=(...xs)=>{if(xs.some(x=>!Number.isFinite(x)||x<0))throw Error('Informe valores válidos e não negativos.')};
function inputNumbers(...ids){return ids.map(num)}
function metric(label,value,detail){const el=document.createElement('div');el.className='metric';const a=document.createElement('small'),b=document.createElement('strong'),c=document.createElement('p');a.textContent=label;b.textContent=value;c.textContent=detail||'';el.append(a,b,c);return el}
function resultCards(id,items){$(id).replaceChildren(...items.map(x=>metric(...x)))}
function showError(id,err,results){setText(id,err?.message||'');if(err&&results)$(results).replaceChildren()}
function runTool(fn,err,result){try{fn();showError(err,null)}catch(e){showError(err,e,result)}}
function listen(ids,fn){ids.forEach(i=>$(i).addEventListener('input',fn))}
function setTheme(t){document.documentElement.dataset.theme=t;setText('themeToggle',t==='dark'?'☀ Tema claro':'☾ Tema escuro');$('themeToggle').setAttribute('aria-pressed',String(t==='dark'));try{localStorage.setItem(releaseStore,t)}catch{}}
let theme='light';try{theme=localStorage.getItem(releaseStore)||(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}
setTheme(theme==='dark'?'dark':'light');$('themeToggle').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
document.querySelectorAll('[data-tool]').forEach(btn=>{btn.onclick=()=>{document.querySelectorAll('.tool-view').forEach(el=>el.hidden=el.id!=='tool-'+btn.dataset.tool);document.querySelectorAll('[data-tool]').forEach(el=>{el.classList.toggle('active',el===btn);el.setAttribute('aria-pressed',String(el===btn))})}});
const taxIds=['taxRevenue','taxRbt','taxCbs','taxIbs','taxIss','taxCost','taxIrpf','taxInss','taxCpp','taxPresOther'];
function computeTax(){
 runTool(()=>{
 const [rev,rbt,cbs,ibs,iss,cost,irpf,inss,cpp,other]=inputNumbers(...taxIds);
 nonnegative(rev,rbt,cbs,ibs,iss,cost,irpf,inss,cpp,other);
 if(cbs+ibs>100||iss>=100||irpf>=100)throw Error('Verifique os limites dos percentuais.');
 const outside=rev*(1-iss/100)*(cbs+ibs)/100,issTax=rev*iss/100,regularInvoice=rev+outside;
 const autoTax=outside+issTax+rev*irpf/100+inss;
 const das=dasRate(rbt),simpleTax=das===null?null:rev*das/100+cpp;
 const presBase=rev*.32,additional=Math.max(0,presBase*3-60000)*.1/3;
 const presTax=outside+issTax+presBase*(.15+.09)+additional+other;
 const info=(invoice,tax)=>'Faturado: '+brl(invoice)+' · Tributos/reservas: '+brl(tax)+' · Custos: '+brl(cost);
 resultCards('taxResults',[
 ['Autônomo / PF',brl(regularInvoice-autoTax-cost),info(regularInvoice,autoTax)],
 ['Simples Nacional · Anexo IV',simpleTax===null?'Fora do escopo':brl(rev-simpleTax-cost),simpleTax===null?'RBT12 acima de R$ 3,6 milhões. Informe sua situação à contabilidade.':info(rev,simpleTax)+' · DAS '+pct(das)],
 ['Lucro presumido',rev*12>5000000?'Fora do escopo':brl(regularInvoice-presTax-cost),rev*12>5000000?'Modelo limitado à receita anual de até R$ 5 milhões.':info(regularInvoice,presTax)+' · Adicional IRPJ: '+brl(additional)]
 ]);
 },'taxError','taxResults')
}
listen(taxIds,computeTax);
const hourIds=['hourCost','hourTarget','hourDays','hourDaily','hourBillable','hourTax','hourJob'];
let hourCalc=null;
function computeHour(){
 hourCalc=null;$('hourApply').disabled=true;setText('hourJobOut','');
 runTool(()=>{
 const [cost,target,days,daily,billable,tax,job]=inputNumbers(...hourIds);nonnegative(cost,target,days,daily,billable,tax,job);
 if(days<=0||days>31||daily<=0||daily>24||billable<=0||billable>100||tax>=100)throw Error('Verifique dias, horas, tempo faturável e tributos.');
 const hours=days*daily*billable/100,net=target/hours,allocated=cost/hours,price=(net+allocated)/(1-tax/100);
 hourCalc={desired:net*job,cost:allocated*job};
 resultCards('hourResults',[
 ['Horas faturáveis por mês',hours.toLocaleString('pt-BR',{maximumFractionDigits:2})+' h','Horas efetivamente cobradas'],
 ['Custo fixo por hora',brl(allocated),'Rateio mensal dos custos'],
 ['Meta líquida por hora',brl(net),'Remuneração pretendida'],
 ['Preço recomendado por hora',brl(Math.ceil((price-1e-8)*100)/100),'Inclui reserva tributária estimada']
 ]);
 setText('hourJobOut','Estimativa do serviço: '+brl(Math.ceil((price*job-1e-8)*100)/100)+' · '+job.toLocaleString('pt-BR')+' h.');
 $('hourApply').disabled=false;
 },'hourError','hourResults')
}
listen(hourIds,computeHour);
$('hourApply').onclick=()=>{if(!hourCalc)return;$('desired').value=asMoney(hourCalc.desired);$('cost').value=asMoney(hourCalc.cost);update();openPage('calc');showToast('Meta líquida e custos importados. Confira referência e taxas.')};
const successIds=['successFixed','successBenefit','successPct','successTax','successCosts','successSuc'];
function computeSuccess(){
 setText('successWarn','');
 runTool(()=>{
 const [fixed,benefit,rate,tax,cost,suc]=inputNumbers(...successIds);nonnegative(fixed,benefit,rate,tax,cost,suc);
 if(rate>100||tax>=100)throw Error('Percentuais inválidos.');
 const success=asMoney(benefit*rate/100),total=fixed+success,net=x=>x*(1-tax/100)-cost;
 resultCards('successResults',[
 ['Honorários fixos',brl(fixed),'Valor contratado independentemente do êxito'],
 ['Honorários de êxito',brl(success),'Condicionados ao resultado'],
 ['Total bruto em caso de êxito',brl(total),'Fixo + êxito (sem sucumbência)'],
 ['Líquido sem êxito',brl(net(fixed)),'Após tributos e custos estimados'],
 ['Líquido com êxito',brl(net(total)),'Após tributos e custos estimados']
 ]);
 setText('successWarn',benefit>0&&total+suc>benefit?'Atenção: honorários contratuais mais sucumbência simulada excedem o proveito econômico. Revise a contratação e o limite ético aplicável à quota litis.':'O cálculo não certifica regularidade ética. Confirme moderação, razoabilidade, proveito econômico real e sucumbência antes de contratar.');
 },'successError','successResults')
}
listen(successIds,computeSuccess);
let partnerCount=0;
function addPartner(name='',share=0){
 const id=++partnerCount,row=document.createElement('div');row.className='partner-row';
 const first=document.createElement('div'),second=document.createElement('div');
 const a=document.createElement('label'),b=document.createElement('label'),n=document.createElement('input'),p=document.createElement('input'),del=document.createElement('button');
 a.textContent='Nome do parceiro';a.htmlFor='partner-name-'+id;n.id=a.htmlFor;n.value=name;n.maxLength=100;n.className='partner-name';n.placeholder='Parceiro '+id;
 b.textContent='Participação (%)';b.htmlFor='partner-share-'+id;p.id=b.htmlFor;p.type='number';p.min='0';p.max='100';p.step='.01';p.value=share;p.className='partner-share';
 del.type='button';del.className='delete-btn';del.textContent='Remover';del.onclick=()=>{if($('partners').children.length<=2){showToast('Mantenha pelo menos dois participantes.');return}row.remove();computeSplit()};
 first.append(a,n);second.append(b,p);row.append(first,second,del);$('partners').append(row);n.oninput=p.oninput=computeSplit;
}
function computeSplit(){
 runTool(()=>{
 const [gross,tax,cost]=inputNumbers('splitGross','splitTax','splitCosts');nonnegative(gross,tax,cost);
 const list=Array.from(document.querySelectorAll('.partner-row')).map((el,i)=>({name:el.querySelector('.partner-name').value.trim()||'Parceiro '+(i+1),share:Number(el.querySelector('.partner-share').value)}));
 if(list.some(a=>!Number.isFinite(a.share)||a.share<0||a.share>100))throw Error('Participações devem ficar entre zero e 100%.');
 if(Math.abs(list.reduce((sum,a)=>sum+a.share,0)-100)>1e-7)throw Error('As participações devem somar 100%. Soma atual: '+pct(list.reduce((sum,a)=>sum+a.share,0)));
 if(tax+cost>gross+1e-8)throw Error('Tributos e custos superam os honorários recebidos.');
 const cents=Math.round((gross-tax-cost)*100),allocations=list.map(a=>({cents:Math.floor(cents*a.share/100),fraction:(cents*a.share/100)%1}));
 let left=cents-allocations.reduce((sum,a)=>sum+a.cents,0);
 const order=allocations.map((a,i)=>({fraction:a.fraction,i})).sort((a,b)=>b.fraction-a.fraction);
 for(let i=0;i<left;i++)allocations[order[i%order.length].i].cents++;
 resultCards('splitResults',[['Total líquido a dividir',brl(cents/100),'Após tributos e custos'],...list.map((a,i)=>[a.name,brl(allocations[i].cents/100),pct(a.share)+' do valor líquido'])]);
 },'splitError','splitResults')
}
addPartner('Advogado 1',70);addPartner('Advogado 2',30);listen(['splitGross','splitTax','splitCosts'],computeSplit);
$('addPartner').onclick=()=>{if($('partners').children.length>=12){showToast('Limite de 12 participantes.');return}addPartner();computeSplit()};
$('splitImport').onclick=()=>{if(!current){showToast('Faça primeiro um cálculo válido.');return}$('splitGross').value=asMoney(current.gross);$('splitTax').value=asMoney(current.tax);$('splitCosts').value=asMoney(num('cost'));computeSplit();showToast('Valores importados.')};
function localDate(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function displayDate(v){return v?v.split('-').reverse().join('/'):'a combinar'}
const propIds=['propLawyer','propOab','propContact','propClient','propDate','propService','propAmount','propExpenses','propTerms','propValid','propNotes'];
$('propDate').value=localDate();
function renderProposal(){
 const get=id=>$(id).value.trim();
 setText('previewLawyer',get('propLawyer')||'Advogado / escritório');
 setText('previewOab',get('propOab'));setText('previewContact',get('propContact'));setText('previewDate',displayDate(get('propDate')));
 setText('previewClient',get('propClient')||'—');setText('previewService',get('propService')||'—');setText('previewTerms',get('propTerms')||'A combinar');setText('previewNotes',get('propNotes'));$('previewNotesWrap').hidden=!get('propNotes');
 setText('previewValid',displayDate(get('propValid')));
 const amount=num('propAmount'),extra=num('propExpenses');setText('previewAmount',brl(amount));setText('previewExpenses',brl(extra));setText('previewTotal',brl(amount+extra));
 let error='';if(!Number.isFinite(amount)||!Number.isFinite(extra)||amount<0||extra<0)error='Confira os valores da proposta.';else if(get('propValid')&&get('propDate')&&get('propValid')<get('propDate'))error='A validade não pode anteceder a data da proposta.';
 setText('proposalStatus','');setText('proposalError',error);$('proposalShare').disabled=!!error;$('proposalPrint').disabled=!!error;
}
listen(propIds,renderProposal);
function importProposal(){
 if(!current){showToast('Faça primeiro um cálculo válido.');return false}
 $('propService').value=selected.id==='Livre'?'':selected.name;
 $('propAmount').value=asMoney(current.gross);$('propExpenses').value=asMoney(num('extra'));
 const n=Math.max(1,Math.min(60,Math.floor(num('installments')||1))),entry=Math.round(current.gross*Math.min(100,Math.max(0,num('entry'))))/100,saldo=Math.round((current.gross-entry)*100),each=Math.floor(saldo/n),last=saldo-each*(n-1);
 $('propTerms').value=(entry?'Entrada de '+brl(entry)+'. ':'')+(saldo?'Saldo em '+n+' parcela(s) de '+brl(each/100)+(last!==each?', última parcela de '+brl(last/100):'')+'.':'Pagamento integral.')+(num('extra')?' Despesas de terceiros separadas.':'');
 renderProposal();showToast('Valores importados. Revise o escopo e as condições.');return true
}
$('proposalImport').onclick=importProposal;$('makeProposal').onclick=()=>{if(importProposal())openPage('proposal')};
function canShareProposal(file){
 try{return !!(navigator.share && navigator.canShare && navigator.canShare({files:[file]}))}catch{return false}
}
const shareProposal=$('proposalShare');
shareProposal.hidden=typeof File==='undefined'||!canShareProposal(new File(['%PDF-1.4'],'Proposta.pdf',{type:'application/pdf'}));
setText('proposalHelp',shareProposal.hidden?'Se o PDF abrir em uma prévia, use o menu de compartilhamento para salvar o arquivo.':'No iPhone, toque em “Compartilhar PDF” e escolha “Salvar em Arquivos” para selecionar a pasta.');
async function exportProposal(share){
 renderProposal();
 if($('proposalPrint').disabled)return;
 if(['propLawyer','propClient','propService'].some(id=>!$(id).value.trim())){
   setText('proposalError','Preencha advogado/escritório, cliente e descrição dos serviços antes de gerar a proposta.');return;
 }
 try{
   const data={disclaimer:document.querySelector('#proposalPreview .paper-disclaimer').textContent};
   for(const key of ['Lawyer','Oab','Contact','Date','Client','Service','Amount','Expenses','Total','Terms','Valid','Notes'])data[key]=$('preview'+key).textContent;
   const pdf=proposalPdf(data);
   const client=data.Client.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'_').slice(0,60).replace(/^_+|_+$/g,'');
   const name='Proposta_'+(client?client+'_':'')+($('propDate').value||localDate())+'.pdf';
   if(share){
     const file=new File([pdf],name,{type:'application/pdf'});
     if(!canShareProposal(file))throw Error('Compartilhamento indisponível. Use “Salvar PDF”.');
     await navigator.share({files:[file]});
     return;
   }
   const url=URL.createObjectURL(pdf),link=document.createElement('a');
   link.href=url;link.download=name;
   if(!('download' in document.createElement('a'))){link.target='_blank';link.rel='noopener'}
   document.body.append(link);
   try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)}
   setText('proposalStatus','PDF gerado. Confira os downloads ou salve pela prévia do arquivo.');
 }catch(e){
   if(e.name==='AbortError')return;
   setText('proposalError',e.name==='Error'?e.message:(share?'Não foi possível compartilhar. Use “Salvar PDF”.':'Não foi possível gerar o arquivo. Atualize a página após copiar os dados da proposta.'));
 }
}
$('proposalPrint').onclick=()=>exportProposal(false);
shareProposal.onclick=()=>exportProposal(true);
window.addEventListener('afterprint',()=>document.body.classList.remove('print-proposal'));
let remoteVersion='';
function isNewer(v){const a=v.split('.').map(Number),b=VERSION.split('.').map(Number);if(a.length!==3||a.some(x=>!Number.isSafeInteger(x)||x<0))return false;for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]>b[i]}return false}
async function checkVersion(manual=false){
 try{
 const response=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
 if(!response.ok)throw Error('A versão não está disponível.');
 const data=await response.json();
 if(typeof data.version!=='string'||!/^\d+\.\d+\.\d+$/.test(data.version))throw Error('Versão inválida.');
 if(isNewer(data.version)){remoteVersion=data.version;$('updateBanner').hidden=false;setText('versionStatus','Versão '+remoteVersion+' disponível. Salve sua proposta antes de atualizar.');if(manual)showToast('Há uma versão mais recente.')}
 else{setText('versionStatus','Você está usando a versão '+VERSION+'. Última verificação: '+new Date().toLocaleString('pt-BR')+'.');if(manual)showToast('Nenhuma versão mais recente encontrada.')}
 }catch{if(manual){setText('versionStatus','Não foi possível verificar. Confirme sua conexão.');showToast('Não foi possível verificar a atualização.')}}
}
$('checkVersion').onclick=()=>checkVersion(true);
$('reloadVersion').onclick=()=>{if(!remoteVersion)return;if(propIds.some(id=>!['propDate','propAmount','propExpenses'].includes(id)&&$(id).value.trim())&&!confirm('Os dados da proposta não são salvos. Atualizar mesmo assim?'))return;const url=new URL(location.href);url.searchParams.set('v',remoteVersion);location.assign(url.href)};
if(location.protocol==='https:'||location.protocol==='http:'){checkVersion();setInterval(checkVersion,300000);window.addEventListener('focus',()=>checkVersion())}
computeTax();computeHour();computeSuccess();computeSplit();renderProposal();
