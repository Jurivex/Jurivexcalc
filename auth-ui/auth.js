'use strict';
const q=id=>document.getElementById(id);
function status(msg,error=false){q('status').textContent=msg;q('status').classList.toggle('error',error)}
async function post(url,data){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(data)});const b=await r.json();if(!r.ok)throw new Error(b.error||'Não foi possível concluir.');return b}
function submit(form,handler){form.addEventListener('submit',async e=>{e.preventDefault();const b=form.querySelector('button[type="submit"]');if(b.disabled)return;b.disabled=true;status('Aguarde…');try{await handler()}catch(e){status(e.message||'Falha de conexão. Tente novamente.',true)}finally{b.disabled=false}})}
if(q('loginForm')){
 submit(q('loginForm'),async()=>{const r=await post('/api/login',{email:q('email').value,password:q('password').value});q('password').value='';location.replace(r.destination==='/'?'/':'/admin')});
 q('forgot').onclick=()=>{q('loginView').hidden=true;q('recoveryView').hidden=false;q('recoveryEmail').value=q('email').value;status('');q('recoveryEmail').focus()};
 q('backLogin').onclick=()=>{q('recoveryView').hidden=true;q('loginView').hidden=false;status('');q('email').focus()};
 submit(q('recoveryForm'),async()=>{const r=await post('/api/recovery',{email:q('recoveryEmail').value});status(r.message)});
}
if(q('activateForm')){
 const params=new URLSearchParams(location.hash.slice(1)),token=params.get('token_hash'),type=params.get('type');
 history.replaceState(null,'','/ativar'); // Não retenha o token no URL nem em storage.
 if(!token||!['invite','recovery'].includes(type)){q('activateForm').hidden=true;status('Link inválido ou incompleto. Use o link recebido por e-mail ou solicite outro.',true)}
 else submit(q('activateForm'),async()=>{
  const p=q('newPassword').value;if(p!==q('confirmPassword').value)throw Error('As senhas não coincidem.');
  if(new TextEncoder().encode(p).length>72)throw Error('Use no máximo 72 bytes na senha.');
  const r=await post('/api/activate',{token_hash:token,type,password:p});
  q('newPassword').value=q('confirmPassword').value='';q('activateForm').hidden=true;status(r.message);
 });
}
