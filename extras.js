'use strict';
const VERSION='3.0.0';
const releaseStore=storageKey('jurivex-theme-v2');
const asMoney=x=>Math.round((x+Number.EPSILON)*100)/100;
const nonnegative=(...xs)=>{if(xs.some(x=>!Number.isFinite(x)||x<0))throw Error('Informe valores válidos e não negativos.')};
function inputNumbers(...ids){return ids.map(num)}
function metric(label,value,detail){const el=document.createElement('div');el.className='metric';const a=document.createElement('small'),b=document.createElement('strong'),c=document.createElement('p');a.textContent=label;b.textContent=value;c.textContent=detail||'';el.append(a,b,c);return el}
function resultCards(id,items){$(id).replaceChildren(...items.map(x=>metric(...x)))}
function showError(id,err,results){setText(id,err?.message||'');if(err&&results)$(results).replaceChildren()}
const toolRequests={};
function runTool(name,payload,render,err,result){
 const previous=toolRequests[name];if(previous){clearTimeout(previous.timer);previous.abort.abort()}
 const task={abort:new AbortController()};toolRequests[name]=task;$(result).replaceChildren();setText(err,'Calculando…');
 task.timer=setTimeout(async()=>{
  try{const data=await secureCalculation('/api/tools/'+name,payload,task.abort.signal);if(toolRequests[name]!==task)return;render(data);showError(err,null)}
  catch(e){if(toolRequests[name]!==task||e.name==='AbortError')return;showError(err,e,result)}
 },180);
}
function listen(ids,fn){ids.forEach(i=>$(i).addEventListener('input',fn))}
function setTheme(t){document.documentElement.dataset.theme=t;setText('themeToggle',t==='dark'?'☀ Tema claro':'☾ Tema escuro');$('themeToggle').setAttribute('aria-pressed',String(t==='dark'));try{localStorage.setItem(releaseStore,t)}catch{}}
let theme='light';try{theme=localStorage.getItem(releaseStore)||(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}
setTheme(theme==='dark'?'dark':'light');$('themeToggle').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
document.querySelectorAll('[data-tool]').forEach(btn=>{btn.onclick=()=>{document.querySelectorAll('.tool-view').forEach(el=>el.hidden=el.id!=='tool-'+btn.dataset.tool);document.querySelectorAll('[data-tool]').forEach(el=>{el.classList.toggle('active',el===btn);el.setAttribute('aria-pressed',String(el===btn))})}});
const taxIds=['taxRevenue','taxRbt','taxCbs','taxIbs','taxIss','taxCost','taxIrpf','taxInss','taxCpp','taxPresOther'];
function computeTax(){
 runTool('tax',{values:inputNumbers(...taxIds)},d=>{
 const info=(invoice,tax)=>'Faturado: '+brl(invoice)+' · Tributos/reservas: '+brl(tax)+' · Custos: '+brl(d.cost);
 resultCards('taxResults',[
 ['Autônomo / PF',brl(d.autoNet),info(d.invoice,d.autoTax)],
 ['Simples Nacional · Anexo IV',d.simpleNet===null?'Fora do escopo':brl(d.simpleNet),d.simpleNet===null?'RBT12 acima de R$ 3,6 milhões. Informe sua situação à contabilidade.':info(d.rev,d.simpleTax)+' · DAS '+pct(d.das)],
 ['Lucro presumido',d.presNet===null?'Fora do escopo':brl(d.presNet),d.presNet===null?'Modelo limitado à receita anual de até R$ 5 milhões.':info(d.invoice,d.presTax)+' · Adicional IRPJ: '+brl(d.additional)]
 ]);
 },'taxError','taxResults')
}
listen(taxIds,computeTax);
const hourIds=['hourCost','hourTarget','hourDays','hourDaily','hourBillable','hourTax','hourJob'];
let hourCalc=null;
function computeHour(){
 hourCalc=null;$('hourApply').disabled=true;setText('hourJobOut','');
 runTool('hour',{values:inputNumbers(...hourIds)},d=>{
 hourCalc={desired:d.desired,cost:d.cost};
 resultCards('hourResults',[
 ['Horas faturáveis por mês',d.hours.toLocaleString('pt-BR',{maximumFractionDigits:2})+' h','Horas efetivamente cobradas'],
 ['Custo fixo por hora',brl(d.allocated),'Rateio mensal dos custos'],
 ['Meta líquida por hora',brl(d.net),'Remuneração pretendida'],
 ['Preço recomendado por hora',brl(d.price),'Inclui reserva tributária estimada']
 ]);
 setText('hourJobOut','Estimativa do serviço: '+brl(d.jobPrice)+' · '+d.job.toLocaleString('pt-BR')+' h.');
 $('hourApply').disabled=false;
 },'hourError','hourResults')
}
listen(hourIds,computeHour);
$('hourApply').onclick=()=>{if(!hourCalc)return;$('desired').value=asMoney(hourCalc.desired);$('cost').value=asMoney(hourCalc.cost);update();openPage('calc');showToast('Meta líquida e custos importados. Confira referência e taxas.')};
const successIds=['successFixed','successBenefit','successPct','successTax','successCosts','successSuc'];
function computeSuccess(){
 setText('successWarn','');
 runTool('success',{values:inputNumbers(...successIds)},d=>{
 resultCards('successResults',[
 ['Honorários fixos',brl(d.fixed),'Valor contratado independentemente do êxito'],
 ['Honorários de êxito',brl(d.success),'Condicionados ao resultado'],
 ['Total bruto em caso de êxito',brl(d.total),'Fixo + êxito (sem sucumbência)'],
 ['Líquido sem êxito',brl(d.netFixed),'Após tributos e custos estimados'],
 ['Líquido com êxito',brl(d.netSuccess),'Após tributos e custos estimados']
 ]);
 setText('successWarn',d.warn?'Atenção: honorários contratuais mais sucumbência simulada excedem o proveito econômico. Revise a contratação e o limite ético aplicável à quota litis.':'O cálculo não certifica regularidade ética. Confirme moderação, razoabilidade, proveito econômico real e sucumbência antes de contratar.');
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
 const list=Array.from(document.querySelectorAll('.partner-row')).map((el,i)=>({name:el.querySelector('.partner-name').value.trim()||'Parceiro '+(i+1),share:Number(el.querySelector('.partner-share').value)}));
 runTool('split',{values:inputNumbers('splitGross','splitTax','splitCosts'),shares:list.map(a=>a.share)},d=>{
 resultCards('splitResults',[['Total líquido a dividir',brl(d.net),'Após tributos e custos'],...list.map((a,i)=>[a.name,brl(d.amounts[i]),pct(a.share)+' do valor líquido'])]);
 },'splitError','splitResults')
}
addPartner('Advogado 1',70);addPartner('Advogado 2',30);listen(['splitGross','splitTax','splitCosts'],computeSplit);
$('addPartner').onclick=()=>{if($('partners').children.length>=12){showToast('Limite de 12 participantes.');return}addPartner();computeSplit()};
$('splitImport').onclick=()=>{if(!current){showToast('Faça primeiro um cálculo válido.');return}$('splitGross').value=asMoney(current.gross);$('splitTax').value=asMoney(current.tax);$('splitCosts').value=asMoney(num('cost'));computeSplit();showToast('Valores importados.')};
function localDate(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function displayDate(v){return v?v.split('-').reverse().join('/'):'a combinar'}
const propIds=['propLawyer','propOab','propClient','propDate','propService','propAmount','propExpenses','propTerms','propValid','propNotes'];
$('propDate').value=localDate();
function renderProposal(){
 const get=id=>$(id).value.trim();
 setText('previewLawyer',get('propLawyer')||'Advogado / escritório');
 setText('previewOab',get('propOab'));setText('previewDate',displayDate(get('propDate')));
 setText('previewClient',get('propClient')||'—');setText('previewService',get('propService')||'—');setText('previewTerms',get('propTerms')||'A combinar');setText('previewNotes',get('propNotes'));$('previewNotesWrap').hidden=!get('propNotes');
 setText('previewValid',displayDate(get('propValid')));
 const amount=num('propAmount'),extra=num('propExpenses');setText('previewAmount',brl(amount));setText('previewExpenses',brl(extra));setText('previewTotal',brl(amount+extra));
 let error='';if(!Number.isFinite(amount)||!Number.isFinite(extra)||amount<0||extra<0)error='Confira os valores da proposta.';else if(get('propValid')&&get('propDate')&&get('propValid')<get('propDate'))error='A validade não pode anteceder a data da proposta.';
 setText('proposalError',error);$('proposalPrint').disabled=!!error;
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
$('proposalPrint').onclick=()=>{renderProposal();if($('proposalPrint').disabled)return;const missing=['propLawyer','propClient','propService'].some(id=>!$(id).value.trim());if(missing){setText('proposalError','Preencha advogado/escritório, cliente e descrição dos serviços antes de gerar a proposta.');return}document.body.classList.add('print-proposal');window.print()};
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
