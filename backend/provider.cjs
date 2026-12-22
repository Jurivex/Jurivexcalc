'use strict';
/**
 * Adaptador Supabase exclusivo do servidor. A chave secreta nunca vai ao navegador.
 * Clientes Auth novos por requisição evitam compartilhar sessão entre usuários.
 */
function createProvider({url,publishable,secret,origin}) {
  const {createClient}=require('@supabase/supabase-js');
  const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const service=createClient(url,secret,options);
  const client=()=>createClient(url,publishable,options);
  const accountColumns='user_id,email,name,role,status,plan,expires_at,created_at';
  const requireData=({data,error})=>{if(error)throw new Error('Operação indisponível no serviço de autenticação/dados');return data};
  return {
    async login(email,password){
      const {data,error}=await client().auth.signInWithPassword({email,password});
      if(error||!data?.user?.id||!data?.user?.email_confirmed_at)return null;
      return {id:data.user.id};
    },
    async sendRecovery(email){
      const {error}=await client().auth.resetPasswordForEmail(email,{redirectTo:origin+'/ativar'});
      if(error) return false;
      return true;
    },
    async verifyAndSetPassword(tokenHash,type,password){
      const c=client(),{data,error}=await c.auth.verifyOtp({token_hash:tokenHash,type});
      if(error||!data?.user?.id||!data.session)return null;
      // Só altera senha se o cadastro tem uma licença ativa e não vencida.
      const profile=await this.account(data.user.id);
      if(!profile||profile.status!=='active'||(profile.expires_at&&Date.parse(profile.expires_at)<=Date.now()))return null;
      const updated=await c.auth.updateUser({password});
      if(updated.error) return null;
      await c.auth.signOut({scope:'global'});
      return {id:data.user.id};
    },
    async account(id){return requireData(await service.from('jurivex_accounts').select(accountColumns).eq('user_id',id).maybeSingle())},
    async listAccounts(){return requireData(await service.from('jurivex_accounts').select(accountColumns).order('created_at',{ascending:false}).limit(1000))},
    async invite(email, profile){
      const {data,error}=await service.auth.admin.inviteUserByEmail(email,{redirectTo:origin+'/ativar'});
      if(error||!data?.user?.id)return {ok:false,message:'Convite não enviado. Confira e-mail, cadastro existente e configuração SMTP.'};
      try{
        const updated=requireData(await service.from('jurivex_accounts').update(profile).eq('user_id',data.user.id).eq('role','client').select(accountColumns).single());
        return {ok:true,account:updated};
      } catch { return {ok:false,message:'O convite foi enviado, mas a licença não foi ativada. Localize o cadastro pendente e libere-o no painel.'}; }
    },
    async updateClient(id,profile){return requireData(await service.from('jurivex_accounts').update(profile).eq('user_id',id).eq('role','client').select(accountColumns).maybeSingle())},
    async saveSession(hash,id,expires){requireData(await service.from('jurivex_sessions').insert({token_hash:hash,user_id:id,expires_at:expires}))},
    async session(hash){return requireData(await service.from('jurivex_sessions').select('user_id,expires_at').eq('token_hash',hash).maybeSingle())},
    async deleteSession(hash){requireData(await service.from('jurivex_sessions').delete().eq('token_hash',hash))},
    async revokeSessions(id){requireData(await service.from('jurivex_sessions').delete().eq('user_id',id))},
    async cleanExpiredSessions(){requireData(await service.from('jurivex_sessions').delete().lt('expires_at',new Date().toISOString()))}
  };
}
module.exports={createProvider};
