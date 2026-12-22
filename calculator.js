'use strict';
function dasRate(rbt) {
  const bands=[[180000,.045,0],[360000,.09,8100],[720000,.102,12420],[1800000,.14,39780],[3600000,.22,183780]];
  if(!Number.isFinite(rbt)||rbt<0||rbt>3600000)return null;
  if(rbt===0)return 4.5;
  const [,rate,deduction]=bands.find(b=>rbt<=b[0]);
  return (rbt*rate-deduction)/rbt*100;
}
