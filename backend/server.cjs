'use strict';
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {quote}=require('./engine.cjs');
const {calculateTool}=require('./tools.cjs');
const ROOT=path.resolve(__dirname,'..'), SESSION_SECONDS=12*60*60, MAX_BODY=8192;
const cookieName=secure=>secure?'__Host-jurivex_session':'jurivex_session_dev';
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const isActive=a=>!!a&&a.status==='active'&&(!a.expires_at||Number.isFinite(Date.parse(a.expires_at))&&Date.parse(a.expires_at)>Date.now());
const contentTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png'};
const publicFiles=new Map([['/login','auth-ui/login.html'],['/ativar','auth-ui/activate.html'],['/auth.js','auth-ui/auth.js'],['/auth.css','auth-ui/auth.css'],['/icon-192.png','icon-192.png'],['/icon-512.png','icon-512.png'],['/manifest.json','manifest.json']]);
const appFiles=new Map([['/','index.html'],['/index.html','index.html'],['/app.js','app.js'],['/extras.js','extras.js'],['/calculator.js','calculator.js'],['/style.css','style.css'],['/version.json','version.json'],['/session-ui.js','auth-ui/session-ui.js']]);
const adminFiles=new Map([['/admin','auth-ui/admin.html'],['/admin.js','auth-ui/admin.js']]);
class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
function redirect(res,url){res.writeHead(303,{Location:url});res.end()}
function cookieHeader(secure,token,maxAge){return cookieName(secure)+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(secure?'; Secure':'')}
function requestToken(req,secure){const n=cookieName(secure)+'=';const raw=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(n))?.slice(n.length);return raw&&/^[a-f0-9]{64}$/.test(raw)?raw:null}
async function body(req){
  if(String(req.headers['content-type']||'').split(';')[0].trim()!=='application/json')throw new HttpError(415,'Formato de requisição inválido.');
  const chunks=[];let n=0;
  for await(const chunk of req){n+=chunk.length;if(n>MAX_BODY)throw new HttpError(413,'Requisição muito grande.');chunks.push(chunk)}
  try{const parsed=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error();return parsed}catch{throw new HttpError(400,'Dados inválidos.')}
}
function cleanEmail(value){return typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())?value.trim().toLowerCase():null}
function passwordOkay(p){return typeof p==='string'&&p.length>=12&&Buffer.byteLength(p,'utf8')<=72}
function profileFrom(data, allowStatus=false){
  const name=typeof data.name==='string'?data.name.trim():''; if(!name||name.length>120)throw new HttpError(400,'Informe o nome do cliente (até 120 caracteres).');
  if(!['trial','monthly','annual','lifetime'].includes(data.plan))throw new HttpError(400,'Plano inválido.');
  const status=allowStatus?data.status:'active';if(!['active','blocked'].includes(status))throw new HttpError(400,'Status inválido.');
  let expires_at=null;if(data.plan!=='lifetime'){
    const day=data.expires;if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw new HttpError(400,'Informe a data de validade.');
    const dt=new Date(day+'T23:59:59.999-03:00');
    const parsed=new Date(day+'T00:00:00Z');
    if(!Number.isFinite(dt.getTime())||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day)
      throw new HttpError(400,'Data de validade inválida.');
    expires_at=dt.toISOString();
    if(status==='active'&&dt.getTime()<=Date.now())throw new HttpError(400,'A validade deve estar no futuro.');
  }
  return {name,status,plan:data.plan,expires_at};
}
async function sendFile(res,file){const bytes=await fs.readFile(path.join(ROOT,file));res.writeHead(200,{'Content-Type':contentTypes[path.extname(file)]||'application/octet-stream'});res.end(bytes)}
function createApp({provider,origin,secure=true}){
 if(!provider||!origin)throw Error('Configuração incompleta.');
 const times=new Map();
 function limit(key,cap,period){
  const now=Date.now();if(times.size>10000){for(const [k,v] of times)if(v.end<=now)times.delete(k);if(times.size>10000)throw new HttpError(429,'Muitas solicitações. Tente novamente mais tarde.')}
  let v=times.get(key);if(!v||v.end<=now)v={count:0,end:now+period};
  v.count++;times.set(key,v);if(v.count>cap)throw new HttpError(429,'Muitas tentativas. Aguarde e tente novamente.');
 }
 async function session(req){
  const token=requestToken(req,secure);if(!token)return null;
  const h=hash(token),row=await provider.session(h);if(!row||!Number.isFinite(Date.parse(row.expires_at))||Date.parse(row.expires_at)<=Date.now())return null;
  const account=await provider.account(row.user_id);if(!isActive(account))return null;
  return {account,hash:h};
 }
 async function requireSession(req,admin=false){
  const s=await session(req);if(!s)throw new HttpError(401,'Sessão encerrada ou licença inativa.');
  if(admin&&s.account.role!=='admin')throw new HttpError(403,'Acesso restrito ao administrador.');
  return s;
 }
 async function startSession(res,account){
  const token=crypto.randomBytes(32).toString('hex');
  await provider.saveSession(hash(token),account.user_id,new Date(Date.now()+SESSION_SECONDS*1000).toISOString());
  res.setHeader('Set-Cookie',cookieHeader(secure,token,SESSION_SECONDS));
 }
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'");
  if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
  try{
   const u=new URL(req.url,'http://internal'),route=u.pathname,method=req.method;
   if(!['GET','HEAD','POST','PATCH'].includes(method))throw new HttpError(405,'Método não permitido.');
   if(['POST','PATCH'].includes(method)&&req.headers.origin!==origin)throw new HttpError(403,'Origem da requisição não autorizada.');
   if(route==='/healthz'&&method==='GET')return json(res,200,{ok:true,version:'3.0.0'});
   if(route==='/api/login'&&method==='POST'){
    const data=await body(req),email=cleanEmail(data.email);if(!email||typeof data.password!=='string'||!data.password.length||Buffer.byteLength(data.password,'utf8')>72)throw new HttpError(400,'Confira e-mail e senha.');
    limit('login:'+hash(email),8,5*60000);limit('login:global',300,60000);
    const auth=await provider.login(email,data.password),account=auth?await provider.account(auth.id):null;
    if(!isActive(account))throw new HttpError(401,'Dados incorretos ou acesso não liberado. Contate o administrador.');
    await startSession(res,account);return json(res,200,{destination:account.role==='admin'?'/admin':'/'});
   }
   if(route==='/api/recovery'&&method==='POST'){
    const data=await body(req),email=cleanEmail(data.email);if(!email)throw new HttpError(400,'Informe um e-mail válido.');
    limit('recovery:'+hash(email),3,60*60000);limit('recovery:global',30,60000);
    await provider.sendRecovery(email);return json(res,200,{message:'Se este e-mail estiver cadastrado, você receberá instruções para redefinir a senha.'});
   }
   if(route==='/api/activate'&&method==='POST'){
    const data=await body(req);
    if(typeof data.token_hash!=='string'||!/^[A-Za-z0-9_-]{20,256}$/.test(data.token_hash)||!['invite','recovery'].includes(data.type)||!passwordOkay(data.password))throw new HttpError(400,'Confira o convite e use uma senha de pelo menos 12 caracteres.');
    limit('activate:global',100,60000);
    const auth=await provider.verifyAndSetPassword(data.token_hash,data.type,data.password);
    if(!auth)throw new HttpError(400,'Link inválido, expirado ou acesso não liberado. Peça um novo link ao administrador.');
    await provider.revokeSessions(auth.id);res.setHeader('Set-Cookie',cookieHeader(secure,'',0));
    return json(res,200,{message:'Senha definida. Entre com seu e-mail e sua nova senha.'});
   }
   if(route==='/api/logout'&&method==='POST'){
    const token=requestToken(req,secure);if(token)await provider.deleteSession(hash(token));
    res.setHeader('Set-Cookie',cookieHeader(secure,'',0));return json(res,200,{ok:true});
   }
   if(route==='/api/session'&&method==='GET'){
    const s=await requireSession(req),a=s.account;
    return json(res,200,{user_id:a.user_id,name:a.name,role:a.role,plan:a.plan,expires_at:a.expires_at});
   }
   if(route==='/api/quote'&&method==='POST'){
    const s=await requireSession(req);limit('quote:'+s.hash,180,60000);
    const d=await body(req),keys=['desired','cost','extra','cbs','ibs','iss','das','other'];
    if(keys.some(k=>typeof d[k]!=='number'||!Number.isFinite(d[k])||d[k]<0||d[k]>(['desired','cost','extra'].includes(k)?1e12:100)))throw new HttpError(400,'Informe valores e percentuais válidos.');
    let result;try{result=quote(Object.fromEntries(keys.map(k=>[k,d[k]])));if(Object.values(result).some(v=>!Number.isFinite(v)))throw Error('Valores muito elevados.')}catch(e){throw new HttpError(400,e.message)}
    return json(res,200,result);
   }
   const toolMatch=route.match(/^\/api\/tools\/(tax|hour|success|split)$/);
   if(toolMatch&&method==='POST'){
    const s=await requireSession(req);limit('tools:'+s.hash,180,60000);
    const d=await body(req);let result;try{result=calculateTool(toolMatch[1],d)}catch(e){throw new HttpError(400,e.message)}
    return json(res,200,result);
   }
   if(route==='/api/admin/accounts'&&method==='GET'){
    await requireSession(req,true);return json(res,200,{accounts:await provider.listAccounts()});
   }
   if(route==='/api/admin/invite'&&method==='POST'){
    const s=await requireSession(req,true);limit('invite:'+s.hash,30,60000);
    const d=await body(req),email=cleanEmail(d.email);if(!email)throw new HttpError(400,'E-mail inválido.');
    const result=await provider.invite(email,profileFrom(d));if(!result.ok)throw new HttpError(409,result.message);
    return json(res,201,{account:result.account});
   }
   const match=route.match(/^\/api\/admin\/accounts\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
   if(match&&method==='PATCH'){
    await requireSession(req,true);const profile=profileFrom(await body(req),true);
    const a=await provider.updateClient(match[1],profile);if(!a)throw new HttpError(404,'Cliente não encontrado.');
    if(profile.status==='blocked')await provider.revokeSessions(a.user_id);
    return json(res,200,{account:a});
   }
   if(route==='/api/admin/recover'&&method==='POST'){
    const s=await requireSession(req,true);limit('admin-recover:'+s.hash,30,60000);
    const d=await body(req);if(typeof d.id!=='string'||!/^([a-f0-9-]{36})$/i.test(d.id))throw new HttpError(400,'Cliente inválido.');
    const a=await provider.account(d.id);if(!a||a.role!=='client')throw new HttpError(404,'Cliente não encontrado.');
    if(!await provider.sendRecovery(a.email))throw new HttpError(502,'Não foi possível enviar. Confira a configuração de e-mail.');
    return json(res,200,{message:'Link de redefinição solicitado para o e-mail cadastrado.'});
   }
   if(method==='GET'&&publicFiles.has(route))return await sendFile(res,publicFiles.get(route));
   if(method==='GET'&&(appFiles.has(route)||adminFiles.has(route)||route==='/account-context.js')){
    const s=await session(req);
    if(!s){if(route==='/'||route==='/index.html'||route==='/admin')return redirect(res,'/login');throw new HttpError(401,'Sessão encerrada ou licença inativa.')}
    if(adminFiles.has(route)&&s.account.role!=='admin')throw new HttpError(403,'Acesso restrito.');
    if(route==='/account-context.js'){
      res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});
      return res.end('window.JURIVEX_ACCOUNT='+JSON.stringify({id:s.account.user_id,role:s.account.role})+';');
    }
    return await sendFile(res,appFiles.get(route)||adminFiles.get(route));
   }
   throw new HttpError(404,'Página não encontrada.');
  }catch(e){if(!res.headersSent){if(e instanceof HttpError)json(res,e.status,{error:e.message});else{console.error('Falha interna na requisição. Verifique configuração e conectividade.');json(res,503,{error:'Serviço temporariamente indisponível.'})}}else res.end()}
 });
}
if(require.main===module){
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:publishable,SUPABASE_SECRET_KEY:secret,APP_ORIGIN:configuredOrigin,RENDER_EXTERNAL_URL:renderOrigin,PORT}=process.env;
 const origin=configuredOrigin||renderOrigin;
 if(!url||!publishable||!secret||!origin||!/^https:\/\/[^/]+$/.test(origin)){console.error('Configure APP_ORIGIN (HTTPS), SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e SUPABASE_SECRET_KEY.');process.exit(1)}
 const {createProvider}=require('./provider.cjs'),provider=createProvider({url,publishable,secret,origin});
 const server=createApp({provider,origin});server.listen(Number(PORT)||3000,'0.0.0.0',()=>console.log('Jurivex 3.0 iniciado.'));
 setInterval(()=>provider.cleanExpiredSessions().catch(()=>{}),6*60*60*1000).unref();
}
module.exports={createApp,profileFrom,isActive};
