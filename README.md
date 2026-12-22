# Jurivex Honorários 3.0 — preparação para acesso individual

Versão em preparação, com aplicação Node.js e Supabase Auth. A branch main continua com a versão pública 2.0 até que as contas, a entrega de e-mail e a hospedagem sejam configuradas e testadas.

## 1. Criar o projeto Supabase

1. Entre em https://supabase.com/dashboard e crie um projeto dedicado ao Jurivex.
2. No **SQL Editor**, execute o conteúdo de [supabase/setup.sql](supabase/setup.sql). As tabelas de licenças e sessões têm RLS e não são acessíveis aos usuários públicos/autenticados; apenas o servidor usa a chave secreta.
3. Em Authentication, mantenha o provedor Email habilitado, confirmando endereços, e **desative novos cadastros públicos** (Allow new users to sign up). Ajuste a senha mínima para 12 caracteres. Configure o serviço SMTP próprio antes de convidar clientes: o SMTP padrão do Supabase é de teste, tem restrições de destinatários e limites. Para produção, prefira um serviço transacional com domínio verificado.
4. Em Authentication → URL Configuration, use como Site URL o endereço HTTPS do novo servidor, sem barra final. Inclua esse endereço e /ativar na lista de redirecionamentos, restrita aos domínios sob seu controle.
5. Em Authentication → Email Templates, personalize **Invite user** e **Reset password**. Os links devem apontar para a página do Jurivex com o token no fragmento (não na query string). Desative rastreamento de links nos e-mails de autenticação.

### Modelo: Invite user

    <h2>Bem-vindo ao Jurivex</h2>
    <p>Você recebeu um convite individual. Defina sua própria senha.</p>
    <p><a href="{{ .SiteURL }}/ativar#token_hash={{ .TokenHash }}&amp;type=invite">Ativar meu acesso</a></p>
    <p>Se não esperava este convite, ignore esta mensagem.</p>

### Modelo: Reset password

    <h2>Redefina sua senha do Jurivex</h2>
    <p><a href="{{ .SiteURL }}/ativar#token_hash={{ .TokenHash }}&amp;type=recovery">Definir nova senha</a></p>
    <p>Se não solicitou a redefinição, ignore esta mensagem.</p>

Referências oficiais:
- https://supabase.com/docs/guides/auth/users
- https://supabase.com/docs/guides/auth/auth-email-templates
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/redirect-urls

## 2. Hospedar o servidor Node.js

### Implantação guiada no Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Jurivex/Jurivexcalc/tree/v3-auth)

O Blueprint da branch v3-auth cria apenas um Web Service de teste no plano Free. Revise o plano e os custos antes de aprovar. Preencha SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e SUPABASE_SECRET_KEY diretamente no painel da Render. APP_ORIGIN é opcional no Render: o servidor usa automaticamente RENDER_EXTERNAL_URL; ao utilizar domínio próprio, defina APP_ORIGIN explicitamente. O deploy automático fica inicialmente desligado para permitir validação antes de publicar atualizações. Não compartilhe a chave secreta.

### Configuração manual (alternativa)

O GitHub Pages não hospeda o backend e seus termos restringem hospedagem de SaaS comercial. Utilize um serviço que suporte Node.js e a utilização comercial pretendida, por exemplo Render. Consulte os planos, limites e preços vigentes.

1. Acesse https://dashboard.render.com/ e escolha New → Web Service.
2. Conecte o repositório Jurivex/Jurivexcalc, selecionando a branch **v3-auth** (não main).
3. Configure Build Command: `npm install`; Start Command: `npm start`.
4. No painel Environment da hospedagem, configure as quatro variáveis listadas em .env.example:
   - APP_ORIGIN: URL HTTPS exata do serviço, sem barra final (opcional no Render, que fornece RENDER_EXTERNAL_URL).
   - SUPABASE_URL: URL do seu projeto.
   - SUPABASE_PUBLISHABLE_KEY: chave pública (publishable).
   - SUPABASE_SECRET_KEY: chave secreta (secret), somente no servidor.
5. Health check: `/healthz`. O programa falha na inicialização se as variáveis essenciais ou ambos os endereços APP_ORIGIN e RENDER_EXTERNAL_URL estiverem ausentes.
6. Revise o endereço gerado, atualize APP_ORIGIN e a Site URL do Supabase, conforme necessário, e redeploy.

**Nunca coloque a chave secreta ou senha em código, GitHub, HTML, arquivos públicos, links ou mensagens.** Insira-a diretamente no painel de variáveis secretas do provedor. Também não use um domínio alternativo não configurado no APP_ORIGIN.

## 3. Criar o primeiro administrador
No Supabase, Authentication → Users → Add user → Send invitation. Convidar o e-mail pessoal do administrador. Em seguida, no SQL Editor, execute a instrução comentada ao final de setup.sql, substituindo o marcador de e-mail e confirmando que exatamente a conta pretendida recebeu role admin. O próprio administrador abre o e-mail recebido e cria uma senha de pelo menos 12 caracteres.
Acesse o novo servidor: o login administrador abre /admin. Cadastre um cliente de teste com outro e-mail, selecione plano e validade, envie o convite e verifique o recebimento em caixa de entrada real. O cliente usa o link para definir a senha e acessa as calculadoras quando a licença estiver ativa.

## 4. Testar antes de migrar

Execute `npm test` para testes automatizados locais (provedor de dados simulado). No ambiente real, confirme:
- Convite de e-mail externo, senha definida e login com dispositivo diferente.
- Cliente sem licença/expirado/bloqueado não consegue acessar a aplicação nem as APIs.
- Cliente não consegue acessar /admin nem operações administrativas.
- Esqueci minha senha, link expirado, redefinição e invalidação das sessões anteriores.
- Cálculo principal, regimes, hora, êxito, rateio, PDF, tema, histórico e iPhone.
- TLS, backups, monitoramento, limitação de requisições do provedor e proteção da conta administrativa (MFA do painel Supabase/GitHub e avaliação de MFA do Jurivex antes de uso comercial).
- Configure política de privacidade, retenção e responsabilidades LGPD, termos comerciais e plano de incidentes.

A sessão do aplicativo usa token aleatório, hash no banco e cookie HttpOnly/Secure/SameSite. Duração máxima de 12h. O servidor revalida a licença a cada cálculo e acesso protegido. O administrador pode bloquear o acesso e encerrar as sessões. O cálculo principal e as quatro calculadoras adicionais são executados no servidor; os nomes dos parceiros e os campos textuais da proposta ficam no navegador. Valores numéricos necessários são enviados ao servidor. O histórico e o tema continuam localmente no navegador, agora separados por identificador de conta; não há sincronização nem migração automática do histórico público.

A geração de propostas/PDF e as tabelas de referência exibidas continuam no cliente, e o código já publicado da versão 2.0 não pode ser revogado de cópias externas. Para comercializar, retire a versão pública de circulação quando o ambiente pago estiver validado e considere um repositório privado para o produto comercial. O faturamento ainda é manual, sem meios de pagamento integrados. A versão 3.0 não está publicada nem conectada ao Supabase até cumprir as etapas acima.

## 5. Atualizações
A cada lançamento altere package.json, version.json, VERSION em extras.js, versões de cache e histórico exibido. O servidor responde a /healthz. A aplicação já verifica o arquivo de versão periodicamente. Mantenha dependências revisadas e testes de integração reais antes de liberar mudanças.

Criado por Éder Papani. Todos os direitos reservados.
