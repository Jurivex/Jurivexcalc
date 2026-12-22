'use strict';
const q=id=>document.getElementById(id),plans={trial:'Teste',monthly:'Mensal',annual:'Anual',lifetime:'Sem vencimento'};
let accounts=[],editing=null;
function status(id,msg,error=false){q(id).textContent=msg;q(id).classList.toggle('error',error)}
async function api(url,method='GET',data){
 const opts={method,credentials:'same-origin',cache:'no-store'};
 if(data!==undefined){opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(data)}
 const response=await fetch(url,opts);if(response.status===401||response.status===403){location.replace('/login');throw Error('Sessão encerrada.')}
 const result=await response.json();if(!response.ok)throw Error(result.error||'Operação indisponível.');return result;
}
function label(a){if(a.status==='blocked')return ['Bloqueado','bad'];if(a.status==='pending')return ['Pendente','warning'];if(a.expires_at&&new Date(a.expires_at)<=new Date())return ['Vencido','bad'];return ['Ativo','']}
function expiry(v){if(!v)return 'Sem vencimento';return new Date(v).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}
function isoDate(v){if(!v)return '';return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v))}
function btn(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.className='secondary tiny';b.onclick=fn;return b}
function render(){
 const customers=accounts.filter(a=>a.role==='client'),active=customers.filter(a=>label(a)[0]==='Ativo');
 q('countAll').textContent=customers.length;q('countActive').textContent=active.length;q('countInactive').textContent=customers.length-active.length;
 const query=q('searchClients').value.trim().toLowerCase(),list=customers.filter(a=>(a.name+' '+a.email).toLowerCase().includes(query));q('clients').replaceChildren();
 if(!list.length){const p=document.createElement('p');p.className='muted';p.textContent='Nenhum cliente encontrado.';q('clients').append(p);return}
 for(const a of list){const row=document.createElement('div');row.className='client-card';const info=document.createElement('div'),n=document.createElement('strong'),e=document.createElement('small'),p=document.createElement('small');n.textContent=a.name||'Cliente pendente';e.textContent=a.email;p.textContent=(plans[a.plan]||a.plan)+' · '+expiry(a.expires_at);info.append(n,e,p);
 const actions=document.createElement('div');actions.className='actions';const chip=document.createElement('span'),[l,c]=label(a);chip.textContent=l;chip.className='chip '+c;
 actions.append(chip,btn('Editar',()=>edit(a)),btn('Enviar recuperação',async()=>{if(!confirm('Enviar link de recuperação para '+a.email+'?'))return;try{status('listStatus','Enviando…');const r=await api('/api/admin/recover','POST',{id:a.user_id});status('listStatus',r.message)}catch(e){status('listStatus',e.message,true)}}));
 row.append(info,actions);q('clients').append(row)}
}
async function refresh(){try{const r=await api('/api/admin/accounts');accounts=r.accounts;render()}catch(e){status('listStatus',e.message,true)}}
function toggleExpiry(prefix){const lifetime=q(prefix+'Plan').value==='lifetime';q(prefix+'ExpiryWrap').hidden=lifetime;q(prefix+'Expires').required=!lifetime}
function defaultExpiry(){const days={trial:7,monthly:30,annual:365}[q('invitePlan').value];if(days){const d=new Date();d.setDate(d.getDate()+days);q('inviteExpires').value=isoDate(d)}toggleExpiry('invite')}
function edit(a){editing=a.user_id;q('editPanel').hidden=false;q('editEmail').textContent=a.email;q('editName').value=a.name||'';q('editPlan').value=a.plan;q('editExpires').value=isoDate(a.expires_at);q('editStatus').value=a.status==='blocked'?'blocked':'active';toggleExpiry('edit');status('editMessage','');q('editPanel').scrollIntoView({behavior:'smooth'});q('editName').focus()}
function formData(prefix){return {name:q(prefix+'Name').value,plan:q(prefix+'Plan').value,expires:q(prefix+'Expires').value}}
function submit(id,statusId,fn){q(id).addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button[type="submit"]');b.disabled=true;status(statusId,'Aguarde…');try{await fn()}catch(e){status(statusId,e.message,true)}finally{b.disabled=false}})}
q('searchClients').oninput=render;q('invitePlan').onchange=defaultExpiry;q('editPlan').onchange=()=>toggleExpiry('edit');defaultExpiry();
submit('inviteForm','inviteStatus',async()=>{await api('/api/admin/invite','POST',{...formData('invite'),email:q('inviteEmail').value});status('inviteStatus','Convite enviado e licença ativada.');q('inviteForm').reset();defaultExpiry();await refresh()});
submit('editForm','editMessage',async()=>{if(!editing)return;await api('/api/admin/accounts/'+encodeURIComponent(editing),'PATCH',{...formData('edit'),status:q('editStatus').value});status('editMessage','Licença atualizada.');await refresh()});
q('cancelEdit').onclick=()=>{editing=null;q('editPanel').hidden=true};
q('logout').onclick=async()=>{try{await api('/api/logout','POST',{});location.replace('/login')}catch(e){status('listStatus',e.message,true)}};
refresh();setInterval(refresh,60000);
