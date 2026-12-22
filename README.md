# Jurivex Honorários

Calculadora pública de precificação de honorários advocatícios, independente de login e de serviços externos de hospedagem de aplicativos. Aplicação estática HTML, CSS e JavaScript, pronta para GitHub Pages.

## Atualizações
- Para publicar nova versão, edite os arquivos na branch main.
- Incremente o campo version em version.json, a constante VERSION em extras.js, as referências de cache (?v=...) em index.html e o histórico de versões exibido no aplicativo.
- O navegador verifica version.json ao abrir e a cada cinco minutos quando conectado. Os dados de simulações, referências manuais e tema ficam no armazenamento local do navegador; dados de propostas não são persistidos pelo aplicativo.
- O cálculo tributário é estimativo; revise as normas e fontes antes de alterar as alíquotas. As tabelas de SP e PR são seleções, não cópias completas, e as referências das demais seccionais podem ser cadastradas manualmente.

Criado por Éder Papani. Todos os direitos reservados.

## Versão 2.1 — fluxo de honorários

- **Meu escritório**: perfil reutilizável, seccional preferida, margem de alerta e parâmetros de precificação salvos. O perfil preenche propostas e minutas; os parâmetros tributários são reaplicados pelo usuário, para preservar o rascunho existente.
- **Negociação**: importa uma simulação e calcula o líquido após desconto pelas mesmas incidências do cálculo principal, compara a meta e apresenta alertas sobre a referência da OAB. Não é certificação de conformidade fiscal ou ética.
- **Proposta → minuta → recebimentos**: reaproveita os dados e valores; minuta editável e impressão em PDF pelo navegador. A programação de recebimentos exige conferência das datas e percentuais, e os pagamentos são registrados manualmente. Os desembolsos e tributos não são contabilizados no controle de parcelas.
- **Favoritos e modelos**: guardam os parâmetros da simulação; recalcule referências e alíquotas antes de reutilizar.
- **Backup/Excel**: backup JSON versionado com validação e confirmação antes da substituição dos dados; exportação XLSX local com abas de contratos, parcelas, simulações, modelos e referências manuais. O relatório não é importável como backup.
- Os dados são mantidos apenas no dispositivo, sem sincronização, sem conta e sem envio a servidores. Os rascunhos de proposta e contrato ficam em memória e não integram o backup. Identifique clientes por código quando conveniente e proteja o arquivo de backup. O modelo de contrato é uma minuta para revisão profissional; o Jurivex não realiza assinatura eletrônica.
- Foram preservadas as chaves locais da versão anterior e as fórmulas tributárias originais. Esta versão não altera a base de alíquotas e referências da OAB. Confirme normas e tabelas vigentes.

## Propostas em PDF · 2.1.1

Em Proposta PDF, preencha advogado, cliente e escopo. Salvar PDF gera um arquivo A4 com texto selecionável no dispositivo, sem serviços externos. Em navegadores com compartilhamento de arquivos, use Compartilhar PDF → Salvar em Arquivos no iPhone. A pasta é escolhida pelo usuário ou pelo navegador. O PDF usa caracteres ocidentais WinAnsi e avisa se houver símbolos incompatíveis. O formulário continua temporário. A minuta de contrato mantém a impressão.
