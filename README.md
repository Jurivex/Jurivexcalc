# Jurivex Honorários

Calculadora pública de precificação de honorários advocatícios, independente de login e de serviços externos de hospedagem de aplicativos. Aplicação estática HTML, CSS e JavaScript, pronta para GitHub Pages.

## Atualizações
- Para publicar nova versão, edite os arquivos na branch main.
- Incremente o campo version em version.json, a constante VERSION em extras.js, as referências de cache (?v=...) em index.html e o histórico de versões exibido no aplicativo.
- O navegador verifica version.json ao abrir e a cada cinco minutos quando conectado. Os dados de simulações, referências manuais e tema ficam no armazenamento local do navegador; os rascunhos de proposta e minuta são salvos localmente desde a versão 2.2.
- O cálculo tributário é estimativo; revise as normas e fontes antes de alterar as alíquotas. As tabelas de SP e PR são seleções, não cópias completas, e as referências das demais seccionais podem ser cadastradas manualmente.

Criado por Éder Papani. Todos os direitos reservados.

## Versão 2.1 — fluxo de honorários

- **Meu escritório**: perfil reutilizável, seccional preferida, margem de alerta e parâmetros de precificação salvos. O perfil preenche propostas e minutas; os parâmetros tributários são reaplicados pelo usuário, para preservar o rascunho existente.
- **Negociação**: importa uma simulação e calcula o líquido após desconto pelas mesmas incidências do cálculo principal, compara a meta e apresenta alertas sobre a referência da OAB. Não é certificação de conformidade fiscal ou ética.
- **Proposta → minuta → recebimentos**: reaproveita os dados e valores; minuta editável e impressão em PDF pelo navegador. A programação de recebimentos exige conferência das datas e percentuais, e os pagamentos são registrados manualmente. Os desembolsos e tributos não são contabilizados no controle de parcelas.
- **Favoritos e modelos**: guardam os parâmetros da simulação; recalcule referências e alíquotas antes de reutilizar.
- **Backup/Excel**: backup JSON versionado com validação e confirmação antes da substituição dos dados; exportação XLSX local com abas de contratos, parcelas, simulações, modelos e referências manuais. O relatório não é importável como backup.
- Os dados são mantidos apenas no dispositivo, sem sincronização, sem conta e sem envio a servidores. O backup inclui os rascunhos e documentos salvos. Identifique clientes por código quando conveniente e proteja o arquivo de backup. O modelo de contrato é uma minuta para revisão profissional; o Jurivex não realiza assinatura eletrônica.
- Foram preservadas as chaves locais da versão anterior e as fórmulas tributárias originais. Esta versão não altera a base de alíquotas e referências da OAB. Confirme normas e tabelas vigentes.

## Propostas em PDF · 2.1.1

Em Proposta PDF, preencha advogado, cliente e escopo. Salvar PDF gera um arquivo A4 com texto selecionável no dispositivo, sem serviços externos. Em navegadores com compartilhamento de arquivos, use Compartilhar PDF → Salvar em Arquivos no iPhone. A pasta é escolhida pelo usuário ou pelo navegador. O PDF usa caracteres ocidentais WinAnsi e avisa se houver símbolos incompatíveis. A versão 2.2 mantém o rascunho neste navegador. A minuta de contrato mantém a impressão.

## Versão 2.2.0

- Clientes PF/PJ podem ser selecionados nos documentos ou nos recebimentos. Vincule registros antigos manualmente no histórico do cliente. As notas internas não são incluídas nos PDFs nem no Excel.
- Proposta e contrato têm um rascunho automático por formulário. Salvar em Documentos cria uma cópia independente que pode ser reaberta ou duplicada. Use Novo antes de trocar de caso.
- Em Recebimentos, Registrar pagamento soma apenas o novo valor. Salvar na linha edita o acumulado. Pagamentos existentes sem histórico são tratados como um único acumulado na última data informada. O recibo PDF é numerado por ano neste navegador e conserva os dados na emissão. Não equivale a nota fiscal nem tem assinatura automática. Preserve a base original para manter a sequência.
- A central abre o WhatsApp com o texto revisado e o telefone informado. Somente o usuário envia. Ao abrir o link, esses dados passam ao WhatsApp.
- Metas usa os pagamentos do mês selecionado, com uma taxa efetiva fixa aplicada ao bruto. Os valores iniciais são exemplos.
- Desfazer reverte a última operação compatível da sessão. A lixeira guarda registros excluídos até remoção definitiva ou restauração de backup. Recibos emitidos ficam preservados. O modo de privacidade é visual, sem criptografia ou controle de acesso.
- Dados locais, inclusive pessoais, ficam acessíveis a quem usar o perfil do navegador. Evite aparelhos compartilhados, guarde o JSON em local seguro e confira os downloads. Importar substitui toda a base e limpa a lixeira. Um backup antigo não contém registros mais novos.
- Avisos internos abrangem parcelas em atraso, próximos sete dias e lembrete de backup. O acesso offline usa cache após carregamento online em HTTPS, condicionado ao suporte e à manutenção dos dados pelo navegador. Atualize também a versão e os recursos de sw.js em cada publicação.
