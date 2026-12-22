'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{createApp}=require('./server.cjs'),{quote}=require('./engine.cjs');
const adminId='10000000-0000-4000-8000-000000000001',clientId='10000000-0000-4000-8000-000000000002',blockedId='10000000-0000-4000-8000-000000000003';
const validDate=new Date(Date.now()+86400000*40).toISOString().slice(0,10);
async function fixture(){
 const profiles=new Map([[adminId,{user_id:adminId,email:'admin@test.example',name:'Admin',status:'active',role:'admin',plan:'lifetime',expires_at:null}],[clientId,{user_id:clientId,email:'client@test.example',name:'Client',status:'active',role:'client',plan:'monthly',expires_at:'2099-01-01T00:00:00Z'}],[blockedId,{user_id:blockedId,email:'blocked@test.example',name:'Blocked',status:'blocked',role:'client',plan:'trial',expires_at:null}]]);
 const sessions=new Map(), recovered=[],invited=[];
 const provider={
  async login(email,password){const a=[...profiles.values()].find(x=>x.email===email);return a&&password==='test-password123'?{id:a.user_id}:null},
  async account(id){return profiles.get(id)||null},async saveSession(h,id,expiry){sessions.set(h,{user_id:id,expires_at:expiry})},
  async session(h){return sessions.get(h)||null},async deleteSession(h){sessions.delete(h)},async revokeSessions(id){for(const [h,s] of sessions)if(s.user_id===id)sessions.delete(h)},
  async listAccounts(){return [...profiles.values()]},async invite(email,p){invited.push({email,p});return {ok:true,account:{email,...p}}},
  async updateClient(id,p){const a=profiles.get(id);if(!a||a.role!=='client')return null;Object.assign(a,p);return a},
  async sendRecovery(email){recovered.push(email);return true},
  async verifyAndSetPassword(token,type,password){return token==='abcd12345678901234567890'&&['invite','recovery'].includes(type)&&password.length>=12?{id:clientId}:null}
 };
 let origin='http://127.0.0.1:19997';const server=createApp({provider,origin,secure:false});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const request=(route,{method='GET',data,cookie,originOverride=origin}={})=>fetch(base+route,{method,redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...(data!==undefined?{'Content-Type':'application/json',Origin:originOverride}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});
 const login=async email=>{const response=await request('/api/login',{method:'POST',data:{email,password:'test-password123'}});return {response,cookie:response.headers.get('set-cookie')?.split(';')[0]}};
 return {provider,profiles,sessions,recovered,invited,request,login,close:()=>new Promise(r=>server.close(r))};
}
test('guest denied, source and admin APIs protected, login requires active license',async()=>{const f=await fixture();try{
 assert.equal((await f.request('/')).status,303);assert.equal((await f.request('/')).headers.get('location'),'/login');assert.equal((await f.request('/login')).status,200);
 for(const p of ['/app.js','/calculator.js','/account-context.js','/api/admin/accounts'])assert.equal((await f.request(p)).status,401,p);
 assert.equal((await f.request('/backend/engine.cjs')).status,404);assert.equal((await f.request('/api/quote',{method:'POST',data:{}})).status,401);
 assert.equal((await f.login('blocked@test.example')).response.status,401);
 f.profiles.get(clientId).expires_at='2020-01-01T00:00:00Z';assert.equal((await f.login('client@test.example')).response.status,401);
 assert.equal((await f.request('/api/login',{method:'POST',data:{email:'client@test.example',password:'test-password123'},originOverride:'https://other.example'})).status,403);
 }finally{await f.close()}});
test('client calculation is server-validated; no admin access; revoking license closes session',async()=>{const f=await fixture();try{
 const {response,cookie}=await f.login('client@test.example');assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
 assert.equal((await f.request('/',{cookie})).status,200);assert.equal((await f.request('/app.js',{cookie})).status,200);assert.equal((await f.request('/api/admin/accounts',{cookie})).status,403);assert.equal((await f.request('/admin',{cookie})).status,403);
 const input={desired:5000,cost:200,extra:0,cbs:7.28,ibs:.07,iss:0,das:0,other:0};
 const result=await f.request('/api/quote',{cookie,method:'POST',data:input});assert.equal(result.status,200);assert.deepEqual(await result.json(),quote(input));
 assert.equal((await f.request('/api/quote',{cookie,method:'POST',data:{...input,desired:-1}})).status,400);
 const {cookie:admin}=await f.login('admin@test.example');
 assert.equal((await f.request('/api/admin/accounts/'+clientId,{cookie:admin,method:'PATCH',data:{name:'Client',status:'blocked',plan:'monthly',expires:validDate}})).status,200);
 assert.equal((await f.request('/api/session',{cookie})).status,401);assert.equal((await f.request('/api/quote',{cookie,method:'POST',data:input})).status,401);
 }finally{await f.close()}});
test('only admin invites; admin cannot edit another administrator; recovery and reset revoke sessions',async()=>{const f=await fixture();try{
 const {cookie:admin}=await f.login('admin@test.example'),{cookie:client}=await f.login('client@test.example');
 const invite={name:'New client',email:'new@test.example',plan:'annual',expires:validDate};
 assert.equal((await f.request('/api/admin/invite',{cookie:client,method:'POST',data:invite})).status,403);
 assert.equal((await f.request('/api/admin/invite',{cookie:admin,method:'POST',data:invite})).status,201);assert.equal(f.invited[0].p.status,'active');
 assert.equal((await f.request('/api/admin/accounts/'+adminId,{cookie:admin,method:'PATCH',data:{name:'Admin',plan:'lifetime',status:'blocked'}})).status,404);
 const recovery=await f.request('/api/recovery',{method:'POST',data:{email:'unknown@test.example'}});assert.equal(recovery.status,200);assert.match((await recovery.json()).message,/Se este e-mail/);
 assert.equal((await f.request('/api/activate',{method:'POST',data:{token_hash:'abcd12345678901234567890',type:'invite',password:'short'}})).status,400);
 assert.equal((await f.request('/api/activate',{method:'POST',data:{token_hash:'abcd12345678901234567890',type:'invite',password:'test-long-password'}})).status,200);
 assert.equal((await f.request('/api/session',{cookie:client})).status,401);
 assert.equal((await f.request('/api/logout',{cookie:admin,method:'POST',data:{}})).status,200);assert.equal((await f.request('/api/session',{cookie:admin})).status,401);
 }finally{await f.close()}});
test('all four premium calculators are server protected and correctly compute',async()=>{const f=await fixture();try{
 const {cookie}=await f.login('client@test.example');
 const inputs={tax:{values:[20000,240000,7.28,.07,0,0,0,0,0,0]},hour:{values:[3000,10000,22,8,60,10,5]},success:{values:[5000,50000,20,10,0,0]},split:{values:[10000,1000,0],shares:[70,30]}};
 for(const [name,data] of Object.entries(inputs)){assert.equal((await f.request('/api/tools/'+name,{method:'POST',data})).status,401);const r=await f.request('/api/tools/'+name,{method:'POST',data,cookie});assert.equal(r.status,200);const out=await r.json();if(name==='success')assert.equal(out.total,15000);if(name==='split')assert.deepEqual(out.amounts,[6300,2700]);if(name==='hour')assert.ok(Math.abs(out.hours-105.6)<1e-8);if(name==='tax')assert.equal(out.rev,20000)}
 }finally{await f.close()}});
