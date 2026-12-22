'use strict';
const {dasRate}=require('./engine.cjs');
const money=x=>Math.round((x+Number.EPSILON)*100)/100;
const ceilMoney=x=>Math.ceil((x-1e-8)*100)/100;
function nums(values,n){if(!Array.isArray(values)||values.length!==n||values.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1e12))throw Error('Informe valores válidos e não negativos.');return values}
function calculateTool(tool,input){
 const v=input.values;
 if(tool==='tax'){
  const [rev,rbt,cbs,ibs,iss,cost,irpf,inss,cpp,other]=nums(v,10);
  if(cbs+ibs>100||iss>=100||irpf>=100)throw Error('Verifique os limites dos percentuais.');
  const outside=rev*(1-iss/100)*(cbs+ibs)/100,issTax=rev*iss/100,invoice=rev+outside;
  const autoTax=outside+issTax+rev*irpf/100+inss,das=dasRate(rbt),simpleTax=das===null?null:rev*das/100+cpp;
  const presBase=rev*.32,additional=Math.max(0,presBase*3-60000)*.1/3,presTax=outside+issTax+presBase*(.15+.09)+additional+other;
  return {rev,cost,invoice,autoTax,autoNet:invoice-autoTax-cost,das,simpleTax,simpleNet:simpleTax===null?null:rev-simpleTax-cost,presTax,presNet:rev*12>5000000?null:invoice-presTax-cost,additional};
 }
 if(tool==='hour'){
  const [cost,target,days,daily,billable,tax,job]=nums(v,7);
  if(days<=0||days>31||daily<=0||daily>24||billable<=0||billable>100||tax>=100||billable<.001||daily<.001)throw Error('Verifique dias, horas, tempo faturável e tributos.');
  const hours=days*daily*billable/100,net=target/hours,allocated=cost/hours,price=(net+allocated)/(1-tax/100);
  const out={hours,net,allocated,price:ceilMoney(price),job,jobPrice:ceilMoney(price*job),desired:net*job,cost:allocated*job};
  if(Object.values(out).some(x=>!Number.isFinite(x)||Math.abs(x)>1e15))throw Error('Valores muito elevados.');return out;
 }
 if(tool==='success'){
  const [fixed,benefit,rate,tax,cost,suc]=nums(v,6);
  if(rate>100||tax>=100)throw Error('Percentuais inválidos.');
  const success=money(benefit*rate/100),total=fixed+success,net=x=>x*(1-tax/100)-cost;
  return {fixed,success,total,netFixed:net(fixed),netSuccess:net(total),warn:benefit>0&&total+suc>benefit};
 }
 if(tool==='split'){
  const [gross,tax,cost]=nums(v,3),shares=input.shares;
  if(!Array.isArray(shares)||shares.length<2||shares.length>12||shares.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>100))throw Error('Participações devem ficar entre zero e 100%.');
  const sum=shares.reduce((a,b)=>a+b,0);if(Math.abs(sum-100)>1e-7)throw Error('As participações devem somar 100%. Soma atual: '+sum.toLocaleString('pt-BR',{maximumFractionDigits:4})+'%.');
  if(tax+cost>gross+1e-8)throw Error('Tributos e custos superam os honorários recebidos.');
  const cents=Math.round((gross-tax-cost)*100),allocations=shares.map(s=>({cents:Math.floor(cents*s/100),fraction:(cents*s/100)%1}));
  const left=cents-allocations.reduce((sum,a)=>sum+a.cents,0);
  const order=allocations.map((a,i)=>({fraction:a.fraction,i})).sort((a,b)=>b.fraction-a.fraction);
  // Limite previne laço anômalo por entradas com imprecisão numérica extrema.
  if(left<0||left>shares.length+1)throw Error('Ajuste os percentuais para exatamente 100%.');
  for(let i=0;i<left;i++)allocations[order[i%order.length].i].cents++;
  return {net:cents/100,amounts:allocations.map(a=>a.cents/100)};
 }
 throw Error('Ferramenta inválida.');
}
module.exports={calculateTool};
