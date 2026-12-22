'use strict';
function storageKey(key){return 'jurivex-v3:'+window.JURIVEX_ACCOUNT.id+':'+key}
async function secureCalculation(endpoint,input,signal){
 const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal});
 if(r.status===401||r.status===403){location.replace('/login');throw Error('Sessão encerrada.')}
 const result=await r.json();if(!r.ok)throw Error(result.error||'Não foi possível calcular.');return result
}
function secureQuote(input,signal){return secureCalculation('/api/quote',input,signal)}
async function checkLicense(){
 try{const response=await fetch('/api/session',{cache:'no-store',credentials:'same-origin'});if(response.status===401||response.status===403){location.replace('/login');return}}
 catch{/* O cálculo principal exige conexão e não funciona offline. */}
}
document.addEventListener('DOMContentLoaded',()=>{
 const admin=document.getElementById('adminLink');if(admin)admin.hidden=window.JURIVEX_ACCOUNT.role!=='admin';
 const button=document.getElementById('logoutButton');if(button)button.onclick=async()=>{button.disabled=true;try{const r=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error();location.replace('/login')}catch{button.disabled=false;alert('Não foi possível encerrar a sessão. Tente novamente.')}};
 setInterval(checkLicense,30000);window.addEventListener('focus',checkLicense);window.addEventListener('pageshow',checkLicense);checkLicense()
});
