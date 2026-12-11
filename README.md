# Controle de Ponto — MK Audiovisual

Controle de ponto com reconhecimento facial, registros com localização,
fechamento quinzenal com PDFs e assinatura digital. Ligado à Central de
Uso MK e ao banco Supabase (projeto `central-uso-mk`).

- **Nome:** Controle de Ponto — MK (sem "teste")
- **Título:** Controle de Ponto — MK
- **Código do sistema na Central:** `controle-de-ponto`
- **Repositório de publicação:** `mk-audiovisual/controle-de-ponto`
- **Site previsto:** https://mk-audiovisual.github.io/controle-de-ponto/
- **Base:** padrão do Almoxarifado (sync Supabase, trava de login da
  Central, rastreador de uso, crédito com proteção)

## Arquivos para publicar

| Arquivo | O quê |
|---|---|
| `index.html` | Aplicativo completo (um arquivo só) |
| `sw.js` | Service worker **v1** (`controle-de-ponto-v1`) |
| `manifest.json` / `manifest.webmanifest` | Manifesto PWA (mesmo conteúdo) |
| `icon-192.png`, `icon-512.png`, `icon-180.png`, `icon-144.png`, `icon-512-maskable.png` | Ícones MK dourado sobre preto com "Controle de Ponto" dentro |
| `schema-controle-de-ponto.sql` | SQL para o SQL Editor do Supabase |

Não publicar: `test/` (harness de testes, só para desenvolvimento).

## Antes de publicar: rodar o SQL

Arquivo `schema-controle-de-ponto.sql` — colar inteiro no SQL Editor do
Supabase (projeto `central-uso-mk`) e clicar em Run. Cria 3 tabelas
`pt_employees`, `pt_records`, `pt_closures` + `exp_exclusoes`
(compartilhada, `if not exists`), com RLS, 4 políticas "anon all" por
tabela e **GRANT para anon/authenticated** (sem o GRANT a API dá 42501).

Depois, registrar o sistema na tabela `sistemas` da Central (como foi
feito com os outros): código `controle-de-ponto`, nome
"Controle de Ponto — MK", URL
`https://mk-audiovisual.github.io/controle-de-ponto/`.

## Como funciona

### Abas

- **Ponto (câmera):** câmera ao vivo; o sistema detecta o rosto, compara
  com os funcionários cadastrados (distância euclidiana, limiar 0,6) e
  mostra o nome reconhecido. Botões grandes de **Entrada** e **Saída**;
  o sistema sugere o próximo tipo da sequência
  entrada → saída almoço → retorno almoço → saída. Quando já bateu
  entrada e passou do fim esperado do expediente, aparece também o botão
  **Saída hora extra**. Cada batida grava hora (HH:MM:SS), data, tipo,
  localização em tempo real (latitude/longitude — se a permissão for
  negada, grava sem localização e avisa), foto de verificação pequena e
  confiança do reconhecimento. Rosto desconhecido **não registra** e
  mostra "Rosto não reconhecido — procure o RH". Sem câmera no aparelho,
  o aplicativo avisa em português e não trava.
- **Funcionários (RH):** cadastro com nome, cargo, foto tirada pela
  câmera do celular dentro do sistema (ou enviada da galeria), almoço
  de saída/retorno por funcionário (padrão 12:00–13:00, editável) e
  ativo/inativo. O rosto é detectado na foto e o descritor (128 números)
  é guardado no banco junto com a foto pequena (máx. ~100 KB). Sem rosto
  detectado, o cadastro não é salvo. Funcionário com batidas não pode
  ser excluído — só desativado.
- **Registros (RH):** lista por dia e funcionário com hora, tipo,
  localização (link para o mapa) e foto de verificação. O RH pode
  editar a hora e o tipo e excluir (a exclusão fica registrada em
  `exp_exclusoes` com sistema `controle-de-ponto`, quem excluiu e o
  resumo; offline vai para o outbox).
- **Relatórios:** fechamento **quinzenal** (1–15 ou 16–fim do mês) por
  funcionário: grade dia a dia (entrada, saída almoço, retorno, saída,
  horas do dia, horas extras), totais da quinzena. Dois PDFs via jsPDF:
  **(1) Cartão de ponto clássico** — cabeçalho MK Audiovisual, nome,
  cargo, período, grade Dia | Entrada | Saída almoço | Retorno | Saída |
  Horas e linha de assinatura no rodapé; **(2) Relatório completo** —
  todos os registros com hora, tipo, localização e totais + horas
  extras. A assinatura é feita com o dedo na tela, fica guardada no
  fechamento e sai impressa nos dois PDFs.
- **Configurações:** estado da sincronização, botão "Sincronizar
  agora", modo ponto (quiosque), backup JSON (exportar/importar),
  informações e sair.

### Jornada e horas extras

Jornada padrão: **8 horas por dia**. Horas do dia = (saída almoço −
entrada) + (saída − retorno almoço); sem registro de almoço, vale
entrada − saída. O que passar de 8h no dia conta como hora extra.
Fim esperado do expediente = entrada + 8h + duração do almoço — é a
partir dele que o botão "Saída hora extra" aparece.

### Modo ponto (quiosque)

Em Configurações, a chave "Modo ponto (só câmera neste aparelho)"
faz o aplicativo abrir direto na aba Ponto e esconder as outras abas
neste aparelho. Para sair, o botão discreto "Sair do modo ponto" pede
a senha do login atual (confere o hash SHA-256 `login|senha` na tabela
`logins` do Supabase).

Além disso, valem as abas liberadas da Central: se o login tiver
`abas["controle-de-ponto"] = ["ponto"]`, o aparelho mostra só a aba
Ponto. Nenhuma aba marcada = vê todas.

### Trava de login da Central

Igual ao Almoxarifado: só pede login se existir login ativo para
`controle-de-ponto` na tabela `logins`. Sessão de 12 h; 5 tentativas
erradas bloqueiam o aparelho por 15 min; "Esqueci a senha" grava
solicitação em `reset_solicitacoes` para aprovar na Central. Offline,
usa o último estado guardado.

### Sincronização (Supabase)

Padrão do Almoxarifado: outbox offline, upsert, pull "última escrita
vence", ciclo de 60 s, botão "Sincronizar agora", indicador de estado
e proteção contra aparelho em branco apagar o banco (um aparelho em
branco nunca enfileira deletes; num aparelho novo, nada é enviado
antes do primeiro pull completo). Cada pull baixa até 1000 linhas por
tabela. Funciona offline: as batidas ficam no aparelho e sobem quando
a internet voltar.

Tabelas: `pt_employees` (funcionários + foto + descritor),
`pt_records` (batidas), `pt_closures` (fechamentos assinados),
`exp_exclusoes` (compartilhada, lápide de exclusões).

### Reconhecimento facial

Biblioteca **face-api.js** (`@vladmandic/face-api`, CDN jsdelivr),
modelos `tinyFaceDetector` + `faceLandmark68Net` +
`faceRecognitionNet`. Na primeira vez precisa de internet para baixar
a biblioteca e os modelos; depois ficam no cache do service worker.
O sistema tenta os modelos em 4 endereços (jsdelivr, unpkg e o
repositório original) até um funcionar.

## Limites honestos

- **O reconhecimento facial neste aparelho NÃO é antifraude de nível
  bancário** — uma foto da pessoa pode enganar o sistema. A localização
  em tempo real e a foto de verificação gravada em cada batida ajudam a
  conferir depois, na aba Registros.
- Os modelos do face-api.js precisam de internet na **primeira vez**;
  sem internet na primeira abertura, o reconhecimento não liga (o resto
  do aplicativo continua funcionando).
- O descritor facial (128 números) e a foto do funcionário são dados
  sensíveis e ficam no banco do Supabase — só quem tem acesso ao painel
  vê. O aplicativo não compartilha esses dados com ninguém.
- Cada pull baixa até 1000 linhas por tabela. Com o tempo, o histórico
  de batidas (`pt_records`) vai precisar de paginação no pull.
- O reconhecimento real, com rosto de verdade, só pode ser testado no
  celular — no computador não dá para validar a câmera nem a precisão.

## Testes feitos (nesta entrega)

- `node --check` em **todos os 9 blocos `<script>`** do `index.html`
  e no `sw.js`: tudo OK.
- `test/teste-puro.js` (funções puras extraídas do `index.html`):
  **39/39 PASS** — horas do dia, sequência de batidas, quinzenas
  (inclui fevereiro e ano bissexto), almoço configurável, fim esperado,
  hora extra, distância euclidiana e limiar 0,6 (reconhece o certo,
  rejeita desconhecido e inativo).
- `test/smoke-jsdom.js` (carrega o `index.html` de verdade no jsdom;
  precisa de `npm install jsdom` uma vez na pasta, só para desenvolvimento):
  **29/29 PASS** — estrutura, abas, navegação por clique, cadastro e
  renderização de funcionário, batidas de hoje, fechamento quinzenal
  (10h00, extras 2h00 no cenário de teste), salvar fechamento e
  nenhum erro de execução no carregamento.
- Ícones conferidos: 5 arquivos PNG nos tamanhos exatos, fundo preto,
  "MK" dourado + "Controle de Ponto" dentro da imagem.
- Manifestos conferidos: JSON válido, mesmo conteúdo nos dois arquivos.
- SQL conferido: 4 tabelas (3 novas + `exp_exclusoes`), 4 GRANTs,
  16 políticas, 5 índices.

## Pendências (teste real no celular)

1. **Cadastrar um funcionário de verdade** com a câmera do celular e
   confirmar que o rosto é detectado e salvo.
2. **Bater o ponto com o rosto de verdade**: entrada, saída almoço,
   retorno e saída, conferindo o nome reconhecido, a hora, a
   localização e a foto de verificação.
3. **Testar o rosto desconhecido** (alguém sem cadastro) — tem que
   mostrar "Rosto não reconhecido — procure o RH" e não registrar.
4. **Testar a saída hora extra** depois do fim do expediente.
5. **Modo ponto** no celular do ponto: ligar, confirmar que só a câmera
   aparece, sair com a senha do login.
6. **Fechamento quinzenal com assinatura**: assinar com o dedo, salvar
   e baixar os dois PDFs, conferindo a assinatura impressa.
7. **Rodar o SQL** no Supabase e registrar o sistema na tabela
   `sistemas` da Central (código `controle-de-ponto`).
8. **Publicar** no repo `mk-audiovisual/controle-de-ponto` (GitHub
   Pages) e instalar como PWA no celular.
9. **Sincronização entre dois aparelhos**: bater o ponto num e
   conferir o registro no outro.
