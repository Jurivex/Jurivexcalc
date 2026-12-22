'use strict';
function dasRate(rbt) {
  const bands=[[180000,.045,0],[360000,.09,8100],[720000,.102,12420],[1800000,.14,39780],[3600000,.22,183780]];
  if(!Number.isFinite(rbt)||rbt<0||rbt>3600000)return null;
  if(rbt===0)return 4.5;
  const [,rate,deduction]=bands.find(b=>rbt<=b[0]);
  return (rbt*rate-deduction)/rbt*100;
}
function quote({desired,cost,extra,cbs,ibs,iss,das,other}) {
  const all=[desired,cost,extra,cbs,ibs,iss,das,other];
  if(all.some(x=>!Number.isFinite(x)||x<0))throw new Error('Informe valores e percentuais válidos, não negativos.');
  const inside=(iss+das+other)/100,outside=(cbs+ibs)/100;
  if(inside>=1 || outside>1)throw new Error('Os tributos por dentro devem somar menos de 100%; IBS e CBS não podem ultrapassar 100%.');
  const calc=(gross)=>{
    const base=gross/(1+outside*(1-iss/100));
    const issTax=base*iss/100, dasTax=base*das/100, otherTax=base*other/100;
    const cbsTax=(base-issTax)*cbs/100, ibsTax=(base-issTax)*ibs/100;
    const tax=issTax+dasTax+otherTax+cbsTax+ibsTax;
    return {base,issTax,dasTax,otherTax,cbsTax,ibsTax,tax,net:gross-tax-cost};
  };
  const unrounded=(desired+cost)/(1-inside)*(1+outside*(1-iss/100));
  const gross=Math.ceil((unrounded-1e-8)*100)/100;
  const results=calc(gross);
  return {...results,gross,total:gross+extra,absorb:calc(desired).net,loss:desired-calc(desired).net};
}
if(typeof module!=='undefined')module.exports={dasRate,quote};
