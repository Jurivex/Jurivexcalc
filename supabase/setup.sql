-- Execute uma única vez no SQL Editor do projeto dedicado ao Jurivex.
begin;
create table if not exists public.jurivex_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null default '',
  role text not null default 'client' check (role in ('client','admin')),
  status text not null default 'pending' check (status in ('pending','active','blocked')),
  plan text not null default 'trial' check (plan in ('trial','monthly','annual','lifetime')),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.jurivex_sessions (
  token_hash text primary key check (length(token_hash)=64),
  user_id uuid not null references public.jurivex_accounts(user_id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists jurivex_sessions_user_idx on public.jurivex_sessions(user_id);
create index if not exists jurivex_sessions_expiry_idx on public.jurivex_sessions(expires_at);
alter table public.jurivex_accounts enable row level security;
alter table public.jurivex_sessions enable row level security;
-- O navegador não acessa estas tabelas. Somente o servidor autorizado.
revoke all on public.jurivex_accounts from public, anon, authenticated;
revoke all on public.jurivex_sessions from public, anon, authenticated;
grant select,insert,update,delete on public.jurivex_accounts to service_role;
grant select,insert,update,delete on public.jurivex_sessions to service_role;

create schema if not exists jurivex_private;
revoke all on schema jurivex_private from public, anon, authenticated, service_role;

create or replace function jurivex_private.jurivex_new_account()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null then
    insert into public.jurivex_accounts(user_id,email) values(new.id,lower(new.email))
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function jurivex_private.jurivex_new_account() from public, anon, authenticated, service_role;
create trigger jurivex_on_auth_user_created after insert on auth.users
for each row execute function jurivex_private.jurivex_new_account();
insert into public.jurivex_accounts(user_id,email)
select id, lower(email) from auth.users where email is not null
on conflict (user_id) do nothing;
commit;

-- Depois de convidar seu próprio e-mail em Authentication > Users,
-- substitua SEU_EMAIL_AQUI pelo e-mail confirmado do administrador e execute separadamente:
-- update public.jurivex_accounts
-- set role='admin',status='active',plan='lifetime',expires_at=null,name='Administrador'
-- where email=lower('SEU_EMAIL_AQUI');
-- Verifique se retornou exatamente uma linha.
