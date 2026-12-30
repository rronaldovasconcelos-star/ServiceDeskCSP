# ESTADO — Portal de Chamados (Service Desk CSP)

Handoff entre PCs. Atualizado em 29/12/2026.

## 29/12/2026 ~22h35 (rrona) — BANCO DE TALENTOS EM PRODUÇÃO (backend e site)

- Site publicado pelo `deploy_hostinger.py --no-build` após ele gerar token novo da Hostinger; o site serve
  `index-BAWc20OU.js`. Armadilha: ele colou o token no `.deploy.env` com um comentário `# ...` NA MESMA LINHA
  e o parser (`split("=",1)`) levou o comentário junto → 401 "Unauthenticated" mesmo com token bom. Comentário
  movido para a linha de cima (cópia em `%TEMP%\deploy.env.bak-20261229`). Tokens da Hostinger têm 48 chars.
- **Prova real dele (29/12 ~22h50):** o log do VPS mostra `[talentos] novo TC-AEXD4E` e `[talentos] reenvio TC-AEXD4E`
  (envio + reenvio em produção, Drive); **aviso chegou no WhatsApp dele** (confirmado por ele). Ficha de teste apagada por mim a pedido dele (~22h55: arquivo no Drive + registro; banco zerado: 0 fichas, 0 eventos).
  Módulo já liberado por ele para quem vai cuidar. **Falta só:** link na base da Liz.

## 29/12/2026 ~22h25 (rrona) — BACKEND DO BANCO DE TALENTOS EM PRODUÇÃO; SITE PARADO NO TOKEN DA HOSTINGER

- Ele autorizou. Cópias antes: `/root/backups-csp/dev.db.pre-banco-talentos-20261229`,
  `env.production.pre-banco-talentos-20261229`, imagem `servicedeskcsp-csp-backend:pre-banco-talentos-20261229`.
- `update.py` rodado de um `git worktree` limpo do `main` (`bea31d9`), exit 0. Log do boot: migration
  `20261229120000_add_banco_talentos` aplicada; container healthy; `/api/health` 200;
  `/api/talentos/publico/opcoes` 200; `/api/talentos` sem token 401. `.env.production` não foi tocado
  (o limite de envios fica no padrão 5/h até alguém pôr `TALENTOS_LIMITE_ENVIOS_HORA`).
- **Site NÃO publicado:** `deploy_hostinger.py` buildou (`index-BAWc20OU.js`) mas a API da Hostinger
  respondeu 401 "Unauthenticated" → o `HOSTINGER_API_TOKEN` do `.deploy.env` do rrona expirou de novo.
  Ao renovar o token no hPanel e colar no `.deploy.env`: `py deploy_hostinger.py --no-build` (o zip já
  está pronto) e conferir que o site serve `index-BAWc20OU.js`. Enquanto isso o site antigo continua
  funcionando (a API nova é compatível; `/trabalhe-conosco` só existe depois do deploy do site).

## 29/12/2026 (rrona) — BANCO DE TALENTOS (currículos) — NO `main`

Pedido dele: guardar currículos no portal, página pública para o candidato enviar (divulgada pelo
atendimento de IA), acesso interno só para quem o ADMIN liberar, mesmo layout. Decisões dele: áreas
pedagógicas + administrativas; aviso por WhatsApp só para ADMIN; guarda de 12 meses com aceite LGPD.
Tudo em `docs/banco-de-talentos.md`.
- Público: `/trabalhe-conosco` (React, mesma casca do login; `AuthShell` ganhou props opcionais e
  login/cadastro/redefinir ficaram iguais). PDF até 10 MB, termo versionado, protocolo `TC-XXXXXX`,
  reenvio por e-mail/telefone atualiza a ficha. QR em `frontend/public/qr-trabalhe-conosco.{png,svg}`.
- Interno: módulo `talentos` (liberado por pessoa em Usuários; ADMIN sempre), menu Gestão > Banco de
  Talentos: lista com filtros, favorito, etiquetas, situação (Novo → Em análise → Entrevista →
  Aprovado/Reprovado/Arquivado), anotações, histórico, PDF, CSV, expirados ocultos; apagar só ADMIN.
- Anti-spam sem captcha: campo armadilha + `TALENTOS_LIMITE_ENVIOS_HORA` (5/h por IP) + tipo por bytes.
- Banco: tabelas novas `Candidato` e `CandidatoEvento` (migration só CREATE, roda no boot).
- Provas: `testar-talentos-http.ts` 27 casos (vermelhos antes) exit 0; 12 mutações mortas; autorizações
  27, salas 54, segurança 27 verdes; tsc 0/0 nos dois; eslint 18 (baseline); build `index-BAWc20OU.js`;
  Chrome local (envio, aviso mock, lista/detalhe, Divulgar, claro/escuro, 390/768 px, conta sem módulo
  barrada).
- **Falta (com OK dele):** cópia do banco → `update.py` (backend) + `deploy_hostinger.py` (site) do
  `main`; envio real de teste em produção e apagar pelo ADMIN; validar um reenvio real (Drive apaga o
  antigo); pôr o link na base da Liz (agente em produção, texto homologado).
- Armadilha do dia: `VITE_API_URL=/api` no Git Bash vira `C:/Program Files/Git/api` → usar
  `MSYS_NO_PATHCONV=1`. Vite dev ficou preso na 5173 depois de parar a tarefa (processo filho); usei 5174.

## 16/12/2026 tarde (franc) — HISTÓRICO DO ARQUIVO PARA O DONO (usuário comum) — EM PRODUÇÃO

Pedido dele: o usuário comum ver se alguém alterou o documento que enviou (só ADMIN/GESTOR tinham o log).
- `GET /api/files/:id/logs`: dono, ADMIN e GESTOR; alheio 403. Para USER sai sem e-mail nem id de quem alterou.
  O log geral `/files/logs` segue só ADMIN/GESTOR.
- "Meus arquivos" (lista, cartões e árvore): botão do relógio abre o histórico daquele arquivo
  (`FileHistoryModal`, o mesmo do Repositório).
- Defeito corrigido: substituir o arquivo APAGAVA a marca "Editado" da lista; agora grava quem e quando.
  Substituições antigas não ganham o lápis, mas aparecem no histórico.
- Provas: 7 casos novos em `testar-seguranca-http.ts` (5 vermelhos antes; 26 verdes), 4 mutações mortas, demais
  suítes verdes, tsc 0/0, Chrome local com USER (tema escuro e 360 px). Sem migração.
- As suítes usam SEMPRE `backend/prisma/dev.db` (o `DATABASE_URL` não vale para o app): rodar `prisma migrate deploy` nele antes.
- **PUBLICADO em 16/12 à tarde (autorizado por ele):** backend healthy, rota nova 401 sem login; site em
  `index-CyhXiEUl.js`. Volta atrás: imagem e cópias `pre-historico-dono-20261216` (feitas ANTES da subida).
  Publicar o backend de um `git worktree` limpo: a pasta de trabalho manda `backend/uploads/` local no pacote.
- **Depois, no mesmo dia (decisão dele), EM PRODUÇÃO:** o USER vê só alteração de verdade (REPLACE, MODIFIED,
  SAVED_OFFICE); as linhas "Aberto" ficam só para ADMIN/GESTOR. Filtro no backend; site sem mudança. Segurança 27
  verdes. Volta atrás: `pre-historico-so-alteracoes-20261216`.
- **Falta:** ele conferir com uma conta comum. Visto no print, não mexido: nomes com acento sobem
  embaralhados ("AutorizaÃ§Ã£o…").

## 16/12/2026 (franc) — MODELO DO CÓDIGO APROVADO; `salas-recorrente` MESCLADA NO `main`; EM PRODUÇÃO

- Modelo de autenticação na Meta com nome novo: **`csp_codigo_verificacao`**, APPROVED (8/8). O antigo
  `csp_codigo_acesso` (recusado) foi apagado, mas a Meta segurou o nome "sendo excluído" por mais de
  30 min (12 tentativas recusadas); nome novo passou na hora. Onde este arquivo diz `csp_codigo_acesso`
  daqui para baixo, leia o nome novo.
- `main` = produção (salas, `/base`) + código por WhatsApp. Daqui em diante publica-se do `main`.
- Provas locais (banco descartável, WhatsApp mock): cadastro 33, salas 54, segurança 19, autorizações 27,
  benefícios 20, todas exit 0; tsc 0/0; eslint do front 18 (baseline); build ok. A suíte de cadastro
  tem 33 casos (o "34" de 14/11 era erro de contagem).
- **PUBLICADO ~13h10 (autorizado por ele), a partir do `main`.** Backend: container healthy, `/api/health` 200,
  `WHATSAPP_PROVIDER=cloud`, as 4 rotas do código respondem 400 a corpo vazio, sem migração pendente. Site:
  bundle `index-Cx-RfKSK.js` idêntico ao build local.
- Volta atrás: imagem `servicedeskcsp-csp-backend:pre-codigo-whatsapp-20261216` (`04b5a0222ed4`, a de 23/11);
  `/root/backups-csp/{dev.db,env.production}.pre-codigo-whatsapp-20261216` (a cópia do banco é de ~1 min
  DEPOIS da subida; não houve migração). Site antigo: build do commit `c84dfc1`.
- `update.py` mandava o `.deploy.env` no pacote; agora fica de fora. A cópia de 06/11 em
  `/root/servicedeskcsp/.deploy.env` (permissão 666) foi apagada em 16/12 com OK dele.
- No franc, `update.py` roda com o Python 3.12 (`AppData\Local\Programs\Python\Python312`), que tem paramiko.
- **Falta:** (1) prova real no celular dele: cadastro e "Esqueci minha senha" (envio do código nunca
  testado de verdade); (2) ele testar série em Salas e um chamado com aviso pelo 9198-3172.

## 24/11/2026 (franc) — página `/base` encerrada, EM PRODUÇÃO

O formulário de coleta de conhecimento da Liz antiga (`frontend/public/base/index.html`) virou um aviso de
"Formulário encerrado": o webhook `liz-form` do n8n foi desligado no mesmo dia (último envio era de 18/06/2026).
Publicado do franc com `python deploy_hostinger.py --no-build` a partir da `salas-recorrente` (commit `58561b3`);
bundle no ar continua `index-IX0k-wON.js`, `/api/health` 200. O token da Hostinger do franc foi renovado no
`.deploy.env`. Login no portal não testado depois do deploy.

## 23/11/2026 (rrona) — SALAS: reserva recorrente e exclusão definitiva (só ADMIN) — NA BRANCH `salas-recorrente`, NÃO PUBLICADO

Pedido dele: forma de agendamento recorrente e exclusão de agendas para o ADMIN; usuário
comum continua como está. Decisões dele (23/11): só ADMIN cria série; repetição semanal
nos dias da semana escolhidos, mesmo horário, até uma data final; data ocupada fica de
fora e a tela avisa; exclusão = apagar de vez, uma reserva ou a série inteira.

**Por que branch:** `salas-recorrente` nasce de `8c28116`, que é o que está em produção.
O `main` tem a mais o `677a9b8` (código por WhatsApp), que NÃO pode ser publicado antes
de o modelo `csp_codigo_acesso` ser aprovado (cadastro responderia 502). Assim as salas
podem ir ao ar sozinhas. Depois: `git merge salas-recorrente` no `main` (conflito
esperado só neste arquivo).

**O que mudou**
- Banco: coluna `ReservaSala.serieId` (migration `20261123190000_add_reserva_sala_serie`,
  `ADD COLUMN` de propósito — recriar a tabela apagaria os gatilhos anti-conflito).
- API (todas com `requireRole('ADMIN')`): `POST /api/salas/reservas/recorrente`
  (`dataInicio`, `dataFim`, `diasSemana` 0=dom…6=sáb, `horaInicio`, `horaFim` em horário de
  Brasília; responde `{ serieId, criadas, puladas }`, 409 com `puladas` se nenhuma data
  ficou livre; máximo um ano), `DELETE /api/salas/reservas/:id` (qualquer reserva, em
  qualquer situação) e `DELETE /api/salas/series/:serieId`. As listas passam a trazer `serieId`.
- Tela `/salas`, só para ADMIN: caixa "Repetir toda semana" (dias da semana + "Repetir
  até"), aviso com as datas que ficaram de fora, botões "Excluir" e "Excluir série".
  USER e GESTOR veem exatamente a tela de antes.
- Exclusão não deixa histórico no banco: fica uma linha `[salas] … apagada por …` no log
  do container.

**Provas**
- `backend/scripts/testar-agendamento-http.ts`: 54 casos verdes (17 novos; 15 estavam
  vermelhos antes do código). 16 mutações, uma por vez, todas mortas.
- tsc 0 (back e front), eslint do front 18 (baseline), build OK.
- Chrome local: ADMIN criou série seg+qua (5 reservas, 1 data pulada por conflito com a
  reserva de outra pessoa), excluiu uma reserva alheia e a série inteira; conta USER não
  vê "Repetir" nem "Excluir"; 360 e 414 px sem estouro; console limpo. Tema escuro não conferido.

**23/11 ~22h — BACKEND EM PRODUÇÃO (autorizado por ele); FRONTEND AINDA NÃO.**
- Cópias antes: `/root/backups-csp/dev.db.pre-salas-recorrente-20261123` e
  `env.production.pre-salas-recorrente-20261123`.
- `update.py` rodado do rrona com `py` (Python 3.14, tem paramiko), exit 0. Provado:
  health 200; as três rotas novas respondem 401 sem token; log do container com
  `Applying migration 20261123190000_add_reserva_sala_serie`; `WHATSAPP_PROVIDER=cloud`
  e "canal oficial (Cloud API) ativo" depois da subida.
- **Defeito do `update.py` achado e corrigido antes de rodar:** ele mandava o
  `.env.production` LOCAL por cima do do servidor. O do rrona era de julho
  (`WHATSAPP_PROVIDER=evolution`) e teria derrubado a Cloud API ligada em 12/11 direto no
  VPS. Agora o `.env.production` nunca vai no pacote; a cópia que vale é a do servidor.
- Frontend: build de produção pronto (`index-IX0k-wON.js`), mas `deploy_hostinger.py`
  parou em 401 — o `HOSTINGER_API_TOKEN` do `.deploy.env` do rrona está expirado e esta
  sessão não tem o MCP de hospedagem. O site segue com o bundle de 07/11
  (`index-sO94VqcT.js`), que funciona com o backend novo (a API só ganhou campo e rotas).
  O script exige `VITE_GOOGLE_CLIENT_ID` exportado (vem de `frontend/.env`).

**23/11 ~22h40 — FRONTEND EM PRODUÇÃO.** Ele gerou token novo da Hostinger e pôs no
`.deploy.env` do rrona; `deploy_hostinger.py` exit 0. Provado pelo que o site serve:
bundle `index-IX0k-wON.js` com "Repetir toda semana", "Excluir série",
`reservas/recorrente`, URL da API e Client ID do Google; `/salas`, foto do login e
`/base` 200; API 200. (Os MCPs da Hostinger deste PC seguem com o token antigo, 401.)

**Falta**
1. Ele criar e apagar uma série de verdade em produção (Ctrl+Shift+R antes).
2. Mesclar no `main`. ⚠️ Enquanto o código por WhatsApp não puder ir ao ar, publicar
   SEMPRE desta branch, não do `main`.

## 14/11/2026 (rrona) — CÓDIGO POR WHATSAPP DE VOLTA (cadastro e senha) — NO GIT, NÃO PUBLICADO

Decisão do Ronaldo: com a Cloud API no ar, volta a confirmação do telefone por código de 6
dígitos no cadastro (formulário e Google) e o "Esqueci minha senha" por código. Restaurado o
que saiu em 07/11 (`cbf7c45`/`b967f02`), agora pelo canal oficial:

- Backend: `/auth/verify-otp`, `/auth/resend-otp`, `/auth/request-password-reset`,
  `/auth/reset-password` de volta; `register` e `google/phone` enviam o código (502 se a Meta
  recusar o envio); login de conta não confirmada → 403 "Verifique seu telefone"; conta
  confirmada segue inativa até o ADMIN aprovar. **Guarda nova:** `google/phone` e `resend-otp`
  recusam conta ATIVA (antes, bastava o id para trocar o número de uma conta criada pelo admin).
  A senha provisória do admin em Usuários CONTINUA como alternativa.
- Template `csp_codigo_acesso` como **AUTHENTICATION** (corpo da Meta + rodapé de 10 min +
  botão Copiar código); `TemplateRef.otpCode` e `otpComponents` no provider; o script
  `whatsapp-templates.ts --criar` apaga e recria modelo recusado/categoria errada.
- Frontend: `RegisterPage` com passo do código (reenvio 60 s) e `ResetPasswordPage` com código.
- Provas: `testar-cadastro-http.ts` reescrita, 34 casos (27 vermelhos antes, verde depois; a
  guarda de conta ativa nasceu de um caso vermelho); tsc 0/0; eslint frontend 18 (baseline);
  `vite build` ok. Telas NÃO abertas no Chrome nesta rodada (mesmos componentes conferidos em
  28/10 e 06/11; só textos mudaram).
- **FALTA, nesta ordem:** (1) token da Meta neste PC (`~\.secrets\csp-meta-token.local.txt`;
  o auto mode barrou a cópia do VPS); (2) `whatsapp-templates.ts --criar` → `csp_codigo_acesso`
  APPROVED; (3) só então `update.py` (backend) + frontend pela Hostinger — publicar antes da
  aprovação deixaria o cadastro em 502; (4) prova real: cadastro com o celular dele, código
  chegando pelo 9198-3172, e "Esqueci minha senha".

## 12/11/2026 ~10h40 (franc) — WhatsApp Cloud API EM PRODUÇÃO

- 7/7 modelos aprovados; `whatsapp-check.ts 5531984367833` enviou `csp_aviso_portal` e o Ronaldo
  CONFIRMOU que chegou.
- Commit `032bf37`: `docker-compose.yml` passa a repassar `WHATSAPP_CLOUD_*` ao container (antes
  não repassava — só o `.env` não bastaria).
- `.env.production` do VPS: `WHATSAPP_PROVIDER=cloud` + phone/WABA/token (antes `evolution`).
  Backup: `/root/backups-csp/env.production.pre-cloud-20261112-1038`.
- `update.py` exit 0; container healthy; dentro dele PROVIDER=cloud e token com 208 chars; log
  `[WhatsApp] canal oficial (Cloud API) ativo.`; `api/health` 200.
- **Falta:** chamado de teste real (aviso chegando pelo 9198-3172).
- Rollback: copiar o backup acima para `.env.production` e rodar `update.py`.

## 11/11/2026 (franc) — WhatsApp Cloud API EM ATIVAÇÃO (produção NÃO tocada)

Decisões do Ronaldo: o portal envia pelo **+55 31 9198-3172** (nome "Orbitlab", mantido); o
`+55 31 8803-1221` (WhatsApp da escola) **não se mexe**. O número já estava na Cloud API:
portfólio "Francisco Ronaldo Orbit Lab" `1077556024710252`, WABA **`1054610734206670`**
(em *Contas de mensagens*), `phone_number_id` **`1260063360522360`**, CONNECTED/GREEN.
Token de system user (RONALDO) só no franc, em `~\.secrets\csp-meta-token.local.txt`.

- Commit `c81ed01`: `csp_chamado_status` com texto fixo depois de `{{3}}` (a Meta recusa
  variável no fim); modelo/função `csp_codigo_acesso` removidos (OTP saiu em 07/11).
- Templates: **5/7 aprovados**; PENDING `csp_chamado_aberto` e `csp_lembrete_material`.
- `whatsapp-check.ts` (sem envio) só acusa os 2 pendentes.
- Rodar os scripts sem `.env` (de `backend/`): exportar `WHATSAPP_CLOUD_WABA_ID`,
  `WHATSAPP_CLOUD_PHONE_NUMBER_ID`, `WHATSAPP_CLOUD_TOKEN` (do arquivo), `DATABASE_URL=file:./dev.db`,
  `JWT_SECRET=x`, `WHATSAPP_PROVIDER=mock|cloud` e `npx tsx scripts/whatsapp-templates.ts`.
- **Falta, nesta ordem:** (1) 7/7 aprovados; (2) com OK dele, `whatsapp-check.ts 5531984367833`
  (envio de teste); (3) as 3 envs + `WHATSAPP_PROVIDER=cloud` no `.env.production` do VPS →
  `update.py`; (4) chamado de teste. Rollback: voltar `WHATSAPP_PROVIDER` e `update.py`.
- Resposta a um aviso cai no Chatwoot (`+553191983172`), não no portal.

## 07/11/2026 00h30 (rrona) — TUDO ABAIXO EM PRODUÇÃO (`16f2f3c`)

**Publicado 07/11 ~00h25 pelo rrona:** backend via `update.py` (exit 0; 3 migrations aplicadas no
boot; gatilhos `ReservaSala_*`, 4 salas, 5 tabelas novas e 7 usuários conferidos dentro do
container; `api/health` 200; rotas novas 401 sem token; `verify-otp`/`request-password-reset`
404) e frontend via MCP `hosting_deployStaticWebsite` (bundle `index-sO94VqcT.js` servido, com
`/alterar-senha`, `reservas/proximas` e a API de produção embutida; login e `/redefinir-senha`
abertos no Chrome sem erro de console). Rollback: tag `pre-deploy-20261107` (= `80ca2cf`) +
`/root/backups-csp/dev.db.pre-deploy-20261107` (hash igual ao de 06/11). **Falta:** teste real
dele em produção (reserva, benefício, autorização com PDF do gov.br, senha provisória) e, depois,
marcar em Usuários quem assina, cadastrar benefícios e publicar o modelo real.

## 06/11/2026 noite (rrona) — 3 MÓDULOS NOVOS (histórico do que foi publicado em 07/11)

Pedido da escola (`Desktop\Portal Service Desk\Demandas para o portal Service Desk.docx`):
**Central de Benefícios**, **Agendamento de Salas** e **Autorização de Imagens**. Detalhe de
cada um em `docs/novos-modulos-2026-11.md`. Decisões do Ronaldo: **sem e-mail** (a confirmação
da reserva é só na tela); reserva direta com horário livre; assinatura = PDF com assinatura
digital + conferência da gestão no validador; assina quem o admin marcar em Usuários.

- Commits: `7dec60e` (benefícios), `adb5025` (salas), `13fc3a4` (autorizações), docs depois.
  Tag de rollback: `pre-novos-modulos-20261106` (= `80ca2cf`, o que está em produção).
- Provas locais: 7 suítes verdes (benefícios 20, agendamento 29, autorizações 27, DAV 13,
  edição 26, holerites 46, segurança 19); cada guarda nova derrubada sozinha deixou o teste
  vermelho (64 mutações); `tsc` back/front 0; eslint 18 (baseline); `vite build` OK; Chrome
  local nos 2 temas, 414/360 px sem estouro, console limpo, com ADMIN, USER com e sem módulo.
- **PRODUÇÃO NÃO FOI TOCADA no código.** O modo automático barrou o `update.py`. Já feito no
  servidor: cópia do banco em `/root/backups-csp/dev.db.pre-novos-modulos-20261106` (344 KB).
- **Falta, nesta ordem:** (1) backend: `update.py` (aplica 3 migrations novas no boot);
  (2) provar `api/health` 200, rotas novas 401 sem token, gatilhos de `ReservaSala` no banco de
  produção; (3) frontend: `deploy_hostinger.py` ou MCP `hosting_deployStaticWebsite`;
  (4) teste real com o Ronaldo (reserva + cancelamento; ciclo de autorização com **PDF
  assinado de verdade no gov.br** — a detecção só foi provada com PDF sintético).
- Deploy pelo rrona agora funciona para o backend: `.deploy.env` ganhou
  `CSP_VPS_KEY=C:/Users/rrona/.ssh/vps_key` (a mesma chave do `ssh vps`) e o
  `.env.production` daqui é idêntico ao do servidor (hash conferido em 06/11). O `python` do
  PATH é o venv do Hermes: usar outro Python com `paramiko`. O token da Hostinger do rrona
  segue **expirado (401)**; o do franc valia em 28/10.
- Armadilha medida: o git do rrona (`autocrlf=true`) reescreve os `.sql` com CRLF ao trocar de
  branch. O Prisma 7 **não** quebra por isso (`migrate deploy` saiu 0 com 4 migrations
  aplicadas em outro formato), mas os gatilhos do agendamento vivem num `.sql`: não editar.
- **06/11 ~20h30, pedido dele no teste local:** salas sem módulo — todos veem a agenda e reservam; USER/GESTOR alteram e cancelam só a própria, ADMIN qualquer; ganhou PUT `/salas/reservas/:id` e modal Alterar (teste 34 casos, mutações mortas). Também corrigida a barra de filtros de Chamados (dica da busca desalinhava os selects).
- **06/11 ~23h (teste local dele, tudo no `main`):** (a) data declarada da assinatura ficava
  vazia com PDF real do gov.br (`/M` vem antes de um `/Contents` de 33 KB; o leitor olhava só
  3.000 chars em volta do `/ByteRange`) → lê o objeto inteiro; **detecção provada com PDF real
  (`Adobe.PPKLite`/`adbe.pkcs7.detached`)**; (b) tela de salas ganhou "Próximas reservas de
  todas as salas" (`GET /salas/reservas/proximas`, 37 casos) porque o admin só via o dia de
  hoje; (c) logo do benefício em faixa de 140 px centralizada; (d) **cadastro sem código por
  WhatsApp** (pedido dele: a API ainda não está em uso): telefone continua obrigatório e fica
  guardado, conta nasce inativa e o ADMIN aprova em Usuários; vale para formulário e Google;
  rotas `/auth/verify-otp` e `/auth/resend-otp` removidas; suíte `testar-cadastro-http.ts`
  (18 casos, 3 mutações vermelhas). (e) **Senha sem WhatsApp** (decisão dele 07/11 0h):
  "Redefinir senha" em Usuários gera uma **senha provisória** (10 chars sem 0/O/1/l/I),
  grava na hora e mostra UMA vez no aviso para o admin repassar; a antiga para de valer.
  "Esqueci minha senha" virou aviso "procure o administrador". Rotas públicas
  `request-password-reset`/`reset-password` e todo o OTP removidos do backend (a tabela
  `VerificationCode` fica, vazia). (f) tela **Alterar senha** (/alterar-senha, botão `Senha` no cabeçalho): exige a senha
  atual (token roubado não troca), mínimo 6, diferente da atual; POST /auth/change-password;
  suíte de cadastro com 22 casos.
- Depois de publicar: marcar em Usuários quem deve assinar
  (`Autorização de imagem`); cadastrar os benefícios; o gestor publica o modelo real.

**06/11/2026 (rrona):** Ronaldo confirmou que rodou o `update.py` depois do commit `5d7b1b4`
(link do Word confere a conta no banco). É a palavra dele: o container não foi inspecionado e o
HTTP só mostra `api/health` 200. Sem trabalho em andamento; segue pendente a Cloud API (lado da
Meta). Para publicar do rrona: o Python do PATH (3.11) não tem `paramiko` e não existe
`~/.ssh/pdi_vps_ed25519` (o `update.py` aceita outra chave por `CSP_VPS_KEY`, rota não testada);
o token da Hostinger daqui estava expirado em 28/10.

## O que é

Portal de Chamados do Colégio Santa Paula (servicedeskcsp.com.br): chamados,
suprimentos, repositório de arquivos, lembretes, bot de WhatsApp e, desde
22/09/2026, **holerites** (o colaborador baixa o próprio demonstrativo de
pagamento). Backend Node/Express + Prisma/SQLite no VPS; frontend React/Vite na
hospedagem Hostinger.

## Onde está

- Repositório privado: `rronaldovasconcelos-star/ServiceDeskCSP`, branch `main`.
- PC rrona: `Desktop\CSP - Colégio Santa Paula\ATENDIMENTO CSP` (tem o `.deploy.env`).
- PC franc: `Desktop\ServiceDeskCSP` (clone de 22/09/2026; `.deploy.env` criado em
  23/09 com o token da Hostinger).
- **27/10/2026 (noite, rrona): clone sincronizado com o GitHub.** O rrona tinha 3 commits
  da migração para a Cloud API (30/07/2026: `CloudApiProvider`, `templates.ts`,
  `bot.cloudWebhook.ts`, `docs/whatsapp-cloud-api.md`, ~1.400 linhas) que NUNCA haviam
  subido — o histórico reescrito em 23/09 no franc nasceu sem eles. Foram rebaseados em
  cima do `main` atual sem conflito e enviados (`4af4c9e`, `8c20543`, `4a85486`); backup
  local em `backup/cloud-api-local-20261027`. Guardas no rrona depois disso: `tsc` do
  backend (após `prisma generate`) e do frontend em 0 erros, eslint nos 37 de baseline,
  `vite build` OK. No franc: `git pull` antes de continuar.

## 30/10/2026 (franc) — conferências OK e auditoria de segurança (aguardando decisão)

Ronaldo confirmou: visual no celular OK e edição de arquivos OK. Auditoria do backend:
já corrigidos no código (JWT_SECRET obrigatório em prod, CORS por allowlist — provado em
produção, rate-limit 20/15 min no `/auth`, seed recusa `Admin@123` em prod, OTP com 5
tentativas). Achados (decisão dele 30/10: corrigir TODOS; dono do chamado SÓ cancela) — **CORRIGIDOS no commit `9018993` e EM PRODUÇÃO desde 30/10 ~10h30** (ele rodou `update.py` e `deploy_hostinger.py` com `!`). Provado por HTTP: API sem `X-Powered-By`, com nosniff/DENY/HSTS; CORS estranho 403, oficial 200; site com HSTS/nosniff/SAMEORIGIN, bundle `index-C_3cA6cy.js` com "Cancelar chamado"; frontend antigo do VPS não serve mais (503). Teste `backend/scripts/testar-seguranca-http.ts` (19 casos, vermelho antes / verde depois, mutação de cada guarda sozinha volta a vermelho; rodar também com `NODE_ENV=production` p/ o caso de CORS). Frontend ganhou o botão "Cancelar chamado" para o dono. `update.py` agora usa `--remove-orphans` (derruba o csp-frontend). Limite do link do Word (token DAV de 12 h) FECHADO em 30/10 tarde: `fileForOffice` confere a conta no banco a cada pedido do Office (desativada/apagada → 403; vale o perfil gravado agora). Testes novos em `testar-dav-http.ts` (vermelho antes, verde depois, 3 mutações → vermelho). Deploy só do backend (`update.py`). Achados:
- A. `PATCH /tickets/:id/status` não confere o dono do chamado (só aprovar/rejeitar exige ADMIN/GESTOR).
- B. Quem tem o módulo `users` sem ser ADMIN pode trocar e-mail/senha, desativar ou apagar um ADMIN.
- C. `authenticate` confia só no JWT: desativado/apagado/módulo retirado segue com acesso até 8 h.
- D. `start.sh` cria `admin@santiagopaula.com.br` / `Admin@123` se o banco estiver vazio.
- E. API sem cabeçalhos de segurança (`X-Powered-By` exposto), site sem HSTS; CORS recusado vira 500.
- F. Container `csp-frontend` antigo ainda roda no VPS.
Provado em produção (30/10): `Admin@123` NÃO entra em `admin@santiagopaula.com.br` nem em `admin@santapaula.com.br` (401 nos dois).
## Onde parou (28/10/2026, 14h40, franc) — "CENTRAL DE SUPORTE" EM PRODUÇÃO

**Publicado em 28/10/2026 ~14h35 com autorização dele ("pode por em produção"), provado pelo que o
site serve:** `index.html` referencia `index-B0HRTood.js` + `index-BuVvYvcB.css` (= build local) e
carrega Montserrat + Open Sans; o JS tem "Orbit Lab", "Suporte para quem faz a escola acontecer",
"Como podemos ajudar", a URL da API e o Client ID do Google, e NÃO tem "Agente IA", "Bot de
suporte" nem `whatsapp-suporte`; o CSS tem `#001d7e`; `login-foto{,-m}.webp/.jpg` 200; `/login`
200 (SPA); `api/health` 200. Backend atualizado pelo `update.py` (chave SSH, containers
`csp-backend`/`csp-frontend` rebuildados) com o catálogo de módulos sem `agente` e `bot`.
`main` = `95a2104` (merge de `visual-central-suporte`); tag de rollback do visual anterior:
`visual-telehap-final`; tag deste: `visual-central-suporte-v1`. Quem vir o visual antigo:
Ctrl+Shift+R. O token da Hostinger no `.deploy.env` do franc está VÁLIDO (o do rrona, não).

**28/10 ~15h (franc) — bot e agente APAGADOS do backend (commit `fb7a12b`, NO GITHUB, FALTA O
`update.py`):** saíram `modules/bot`, `modules/bot-bridge`, `modules/agent`, `services/ai/claude.ts`,
os scripts `setup-bot-webhook.ts`/`test-bot-local.ts`, as variáveis `BOT_*`, `AGENT_ADMIN_*`, `LIZ_*`,
`SUPPORT_EVOLUTION_INSTANCE`, `ANTHROPIC_*` (env.ts, .env.example, docker-compose) e a rede
`agente-pessoal-net` do compose; `express.json()` voltou a ser simples (o rawBody era só para o HMAC
da Meta). Migration `20261028150000_drop_bot_session` apaga a tabela `BotSession` (o `start.sh` roda
`migrate deploy` ao subir). Guardas: tsc 0; testes DAV (HTTP), edição de arquivos e holerites todos
verdes; migration aplicada no dev.db local. **EM PRODUÇÃO desde 28/10 ~15h20** (ele rodou o `update.py` com `!`; a 1ª rodada FALHOU porque o
script enviava por cima e as pastas apagadas continuavam no VPS → `update.py` agora apaga
`backend/src`, `backend/scripts`, `frontend/src`, `frontend/public` antes de extrair e sai com erro
se o servidor devolver ≠ 0, commit `8559a68`). Provado por HTTP: `api/health` 200;
`/api/bot/webhook/x`, `/api/bot-bridge/x/ping`, `/api/agent/config` 404; `/api/whatsapp/status`
401 (segue exigindo token). O build no VPS passou, logo as pastas antigas foram embora; a
migration roda no `start.sh` e o container está saudável (leitura do log por SSH foi barrada
pelo auto mode, então isso é inferido, não lido).

**Próximos passos possíveis:** avisar os usuários do visual novo; conferir no celular dele.

## Estado anterior (28/10/2026, 00h10, rrona) — REDESENHO VISUAL "Telehap" EM PRODUÇÃO

**Publicado em 28/10/2026 ~00h05, provado pelo que o site serve:** `index.html` referencia
`index-DFb6NHg5.js` + `index-8bZfXKiw.css` (= build local); o CSS tem Poppins, `--navy`,
`page-hero` e `.tabs`; o JS tem a URL da API, o Client ID do Google, "Nova manutenção",
"RH · Holerites" e "Abrir no"; `blob.svg` 200; `/repositorio` 200 (SPA); `api/health` 200.
Backend não mudou. Quem vir o visual antigo: Ctrl+Shift+R.
**Como saiu:** `deploy_hostinger.py` fez o build e o zip, mas o `HOSTINGER_API_TOKEN` do
`.deploy.env` do rrona está EXPIRADO (401 Unauthenticated) → o mesmo zip foi publicado pelo
MCP da Hostinger (`hosting_deployStaticWebsite`, credencial própria). Para voltar a usar o
script: gerar token novo no hpanel e trocar no `.deploy.env`. O script só precisa da
biblioteca padrão (qualquer Python serve); o Client ID vem de `frontend/.env` neste PC
(exportar `VITE_GOOGLE_CLIENT_ID` antes de rodar, ou copiá-lo para o `.deploy.env`).

## Estado anterior (27/10/2026, noite, rrona) — REDESENHO VISUAL "Telehap" COMPLETO NO GIT

Pedido do Ronaldo: trocar a cara do portal pelo estilo do kit **Telehap – Call Center &
Customer Support** (TemplateMonster 568094). Plano aprovado e salvo em
`C:/Users/franc/.claude/plans/https-demo-templatemonster-com-pt-br-dem-cozy-bee.md`
(direção "moldura Telehap, miolo claro": sidebar/topo/login/faixa de cabeçalho em
azul-marinho com forma orgânica azul-elétrica e botões-pílula; áreas de dados claras;
fonte Poppins; tokens em `frontend/src/index.css`). **O visual novo está SÓ no git; o site
em produção continua com o visual antigo até o próximo `deploy_hostinger.py`.**

**Feito (commits `294cfbc`, `6bc4892` e o da fase 4 final):**
- Fase 1 — tokens novos no `index.css` (nomes antigos viraram aliases), Poppins no
  `index.html`, tema persistido no `localStorage` (`ThemeContext`), `App.css` morto apagado.
- Fase 2 — `Layout.tsx` (sidebar navy 232 px com tiles de ícone, item ativo em pílula),
  `components/PageHeader.tsx` (faixa navy + `public/blob.svg`), `components/ui/`
  (`Button`, `Card`, `IconTile`, `Modal`, `Table`), `StatusBadge` por classes `.pill-*`.
- Fase 3 — `components/AuthShell.tsx` (casca dividida) + Login/Register/Reset;
  Dashboard com tiles e paleta nos gráficos. Conferido no Chrome local nos dois temas.
- Fase 4 (COMPLETA em 27/10 à noite, no rrona) — TODAS as páginas em
  `PageHeader`/`Card`/`Table`/`Button`/`Modal`, abas em `.tabs/.tab` (classe nova no
  `index.css`), KPIs em `.kpi-card` + `IconTile`, pílulas `.pill-*`; **zero hex em
  `frontend/src/*.ts(x)`** (`grep -rn "#[0-9a-fA-F]\{3,6\}" src --include=*.tsx` vazio).
  Nesta rodada: Repositório, Usuários, Manutenções, Lembretes, Relatórios, RH · Holerites,
  WhatsApp, Agente; componentes KanbanBoard, FileUploader, FilePreviewModal (segue modal
  próprio de 90vh), FileActionButtons, FilesTreeView, MapaBairros (cor do Leaflet lida de
  `--violet` por `getComputedStyle`), DevCredit, AuthShell. Modais à mão viraram `<Modal>`
  (Esc e scroll-lock pelo componente). Lógica, rotas e API intocadas.

**Guardas depois da fase 4:** `npx tsc --noEmit -p tsconfig.app.json` 0 erros; `npx eslint
src` nos **37 problemas de baseline** (nenhum novo); `npx vite build` OK.
**Conferido no Chrome local em 27/10 à noite (rrona), as 8 páginas da fase 4:** Repositório,
Usuários, Manutenções, Lembretes, Relatórios, RH · Holerites, WhatsApp e Agente. Em cada uma,
auditoria por DOM (faixa navy presente, 0 tabela fora do `.table-wrap`, 0 botão sem `.btn/.tab`,
0 hex inline, 0 input sem `.field`, sem estouro horizontal) + recorte visual nos dois temas;
modal "Nova manutenção" aberto e fechado por Esc; console sem erro. Largura de celular (414 px)
simulada por iframe na mesma aba: Manutenções vira cards; Repositório e Relatórios rolam a
tabela dentro do card, página sem estouro. Nada precisou de ajuste.
Armadilhas da conferência: o Chrome do rrona estava minimizado → `Page.captureScreenshot`
estoura o tempo (restaurar a janela por `ShowWindow`); o monitor é 2560 px e a janela ignora
`resize_window` (por isso o iframe); o admin do dev.db é `admin@santiagopaula.com.br` (typo
histórico do `.env`) e a senha teve de ser regravada com bcrypt antes do login.

**Próximos passos:**
1. (Feito) conferência visual local, ver acima. Receita para repetir: backend
   `PORT=3199 WHATSAPP_PROVIDER=mock REMINDER_SCHEDULER_ENABLED=false STORAGE_PROVIDER=local
   npx tsx src/server.ts` + `VITE_API_URL=http://localhost:3199/api npx vite --port 5199`.
2. Publicar: `python deploy_hostinger.py` (só frontend; o backend não mudou nesta fase).
   Provar pelo bundle servido (hash + "Poppins"/`page-hero` no JS/CSS).
3. Avisar os usuários do visual novo (hard refresh Ctrl+Shift+R se virem o antigo).

## Estado anterior (27/10/2026, noite) — "Abrir no Word" + ajustes do Google

**EM PRODUÇÃO desde 27/10 ~17h50** (deploy do franc pelos dois scripts com `!`, Python 3.12).
Provado: `/api/health` 200; `edit-local` 401 sem token; `OPTIONS /api/dav/...` devolve
`DAV: 1,2` e `MS-Author-Via: DAV`; token inválido → 403 sem `WWW-Authenticate`; site serve
`index-DjFRqlcA.js` com "Abrir no", "salva direto no portal", o aviso do formato antigo,
a URL da API e o Client ID. **Provado pelo Ronaldo em 27/10 ~18h com o Word real em produção: "funcionou".**

**O que o Ronaldo viu:** editou um `.doc` pelo "Editar no Google" e o arquivo
baixado veio desconfigurado (WordArt do cabeçalho sumiu, linha atravessando as
fotos, 1 → 2 páginas). Diagnóstico: o Google **converte** `.doc` em `.docx` ao
abrir (o arquivo baixado era um `.docx` com nome `.doc`) e não tem WordArt nem
respeita formas ancoradas. Limite do editor, não defeito do portal. Decisão dele:
fazer os dois ajustes do portal **e** seguir com o Word direto.

**Feito nesta sessão (documentação completa em `docs/edicao-arquivos.md`):**
- **Abrir no Word/Excel/PowerPoint**: `POST /files/:id/edit-local` → link
  `ms-word:ofe|u|https://api…/api/dav/<token>/<nome>`; WebDAV mínimo em
  `backend/src/modules/files/files.dav.ts` (OPTIONS/PROPFIND/HEAD/GET/LOCK/PUT/
  UNLOCK/PROPPATCH), token JWT escopo `dav` por arquivo+usuário (12 h), lock
  exclusivo (outro usuário → 423), `storage.overwrite` grava na MESMA chave
  (Drive: `files.update`, mesmo id). Logs `EDIT_OFFICE` e `SAVED_OFFICE`.
  Funciona com storage em disco e com Drive.
- **Ajuste 1**: a sincronização renomeia a extensão quando o Drive converteu
  (`.doc` → `.docx`), em `originalName` e `storedName`.
- **Ajuste 2**: `confirm` antes de mandar `.doc/.xls/.ppt` para o Google, com
  sugestão de "Abrir no Word"; `edit-session` devolve `converts`.
- Provas: 27 testes unitários (mock) + 11 por HTTP contra o app real, todos
  verdes; tsc dos dois lados; lint com os mesmos 37 problemas antigos; build.
  **Word de verdade (franc, 27/10):** abrindo a URL do WebDAV pelo próprio Word,
  `ReadOnly=false`, `Save()` gravou, o arquivo no storage passou a ter o texto
  digitado, `SAVED_OFFICE` registrado com o nome do usuário. O link
  `ms-word:ofe|u|…` pelo protocolo abriu o Word com o documento, em **Modo de
  Exibição Protegido** (barra "Habilitar Edição") — o clique nessa barra não foi
  automatizado (o classificador de segurança barrou); é o mesmo caminho do
  `Open` provado acima. Para sumir com a barra na escola: API nos Sites
  Confiáveis do Windows.

**Prova feita por ele em 27/10 (~18h): funcionou.** Roteiro que ele seguiu: num `.docx` real, clicar "Abrir no Word" →
"Habilitar Edição" → digitar → Ctrl+S → voltar ao portal: linha mostra a caneta
e o tamanho novo; Baixar traz a edição; Histórico mostra "Aberto no Word…" e
"Salvo pelo Word…". Repetir num `.doc` (abre no Word em formato antigo, sem
conversão). **Decisão dele (27/10, noite): "Editar no Google" SAIU da tela.** Só o botão do Office fica. O backend continua com a rota `edit-session` e os testes (sem botão que a chame); `canEditOnline` removido do front. **Publicado 27/10 ~17h55** (bundle `index-C16p4G1T.js`, provado: sem "Editar no Google", com "salva direto no portal", URL da API e Client ID).

## Estado anterior (27/10/2026, tarde) — editar arquivos no próprio portal

**Pedido do Ronaldo (print de 27/10):** no Repositório de Arquivos, parar de "baixar,
editar fora e subir de novo". Decisões dele: editor = **Google Docs/Planilhas/
Apresentações no próprio Drive** (os arquivos de produção já moram no Drive da conta
da escola; todos os logins são contas Google); quem edita = dono + ADMIN/GESTOR;
PDF e imagem ganham **"Abrir"** (visualizador na tela, sem baixar); OnlyOffice
descartado (2–4 GB de RAM no VPS do PDI).

**EM PRODUÇÃO desde 27/10 ~17h** (deploy do franc: backend `update.py` com o Python
3.12 — o `python` do PATH virou 3.14 sem paramiko; frontend `deploy_hostinger.py` após
trocar o `HOSTINGER_API_TOKEN` do `.deploy.env`, que tinha expirado). Provas: `/api/health`
200; `POST /api/files/x/edit-session` → 401 sem token; site serve `index-Fi1EWJ1O.js`
(= build) com "Editar no Google", URL da API e Client ID. **Falta a prova com o Drive
real pelo Ronaldo** (passos no fim desta seção).

**Como ficou:**
- Backend: `files.service.ts` novo (`openEditSession`, `syncFileMetadata`,
  `editorKindFor`, `canAccessFile`, `FileErro`); `GoogleDriveProvider` implementa
  `EditableStorageProvider` (`shareForEdit` = `permissions.list` + `permissions.create`
  writer sem e-mail de notificação + `webViewLink`; `getInfo` = size/mime/modifiedTime/
  lastModifyingUser). Rotas: `GET /files/capabilities` → `{editInDrive}`,
  `POST /files/:id/edit-session` → `{url, editor}`, `POST /files/:id/sync` →
  `{changed, file}`. Recusas: 403 (USER alheio), 415 (pdf/zip/mp4/imagem), 409 (storage
  em disco), 422 (e-mail sem conta Google), 410/502 (Drive).
- Sincronização: baseline `File.driveModifiedTime`; ao voltar o foco da aba o front
  chama `/sync` para cada arquivo aberto; o **download também sincroniza antes dos
  headers** (senão o `Content-Length` velho truncaria o arquivo editado). Log
  `FileChangeLog` ganhou `EDIT` (abriu o editor) e `MODIFIED` (mudança detectada, ator =
  `lastModifyingUser` do Drive ou quem abriu por último). `replace` zera a baseline.
- Migration `20261027170000_add_file_edit_tracking` (3 colunas em `File`); o
  `start.sh` aplica no deploy.
- Frontend: `FileActionButtons` (Abrir · Editar no Google X · Baixar · Substituir ·
  Excluir) nas duas páginas e na árvore; `FilePreviewModal` (PDF em iframe por blob,
  imagem em img); `useSyncOnFocus`; coluna Data mostra ícone de caneta com "Editado por X
  em Y"; Histórico de alterações rotula EDIT/MODIFIED. O botão Editar abre a aba
  **síncrona no clique** (bloqueador de pop-up) e some quando `editInDrive` é false.
- Provas: `npx tsx scripts/testar-edicao-arquivos.ts` → **13 verdes** com Drive mock
  (guardas 403 e 415 provadas vermelhas por mutação); `tsc` nos dois lados; lint sem
  problema novo (37 antes e depois, todos antigos); `vite build`; local com storage em
  disco: rotas 401 sem token, `capabilities` false, edit-session 409/415, sync false,
  visualizador de PDF aberto no Chrome sem erro de console.
- **NÃO provado ainda:** o caminho real do Drive (`permissions.create` + Google abrindo
  o .docx em modo Office) — as credenciais do Drive só existem no VPS. Provar em
  produção com a conta do Ronaldo (GESTOR) num .docx: editar, voltar, ver o tamanho
  mudar, baixar o arquivo editado, conferir o Histórico.

**Prova com o Drive real (ele faz):** como GESTOR, caneta num .docx de professor → abre
o Google Documentos; digita, espera "Salvo", volta à aba do portal → tamanho muda e
aparece a caneta na data; Baixar traz a edição; Histórico mostra EDIT e MODIFIED.
Deploy de qualquer PC: usar o Python que tem paramiko (no franc, o 3.12).

## Estado anterior (23/09/2026, fim da tarde)

**EM PRODUÇÃO desde 23/09 ~16h (deploy do franc, os dois scripts com `!`):
campo "Observações" no PDF + aba "Mensagens" em RH · Holerites.** Provado:
`/api/health` 200, rotas de mensagens 401 sem token, bundle `index-B4YGixZH.js`
servido com a aba nova, a URL da API e o Client ID. Falta o Ronaldo cadastrar a
primeira mensagem real e conferir o PDF. Pedido do Ronaldo por print (caixa em branco à
esquerda de "Total / Valor Líquido" no papel): o RH escreve mensagens **gerais**
(todos) ou **individuais** (um colaborador), com ou sem competência, e elas saem
nessa caixa nas duas vias do PDF. Decisões dele: só no PDF (não na tela Meus
Holerites) e o menu continua "RH · Holerites" com a aba nova.

- Tabela `HoleriteMensagem` (migration `20260923184115_add_holerite_mensagens`;
  o `start.sh` aplica no deploy). Rotas `/api/holerites/rh/mensagens` (GET, POST,
  PUT/:id, DELETE/:id) e `/rh/competencias`. Tudo em `docs/holerites.md`.
- Limite **120 caracteres** por mensagem e **guarda de espaço**: o serviço mede o
  texto final de cada holerite alcançado com as fontes do pdfkit (7 pt → 6 pt) e
  recusa com 422 o que não couber; nada sai cortado. Medido, não estimado: a
  caixa tem 30 pt e cabem ~270 caracteres corridos em 6 pt.
- Provas: suíte com **46 testes verdes** (16 novos, vermelhos antes; a guarda foi
  provada vermelha desligando-a), PDF sem observação com o mesmo tamanho em bytes
  de antes (layout intacto), prévias com o TXT real conferidas visualmente
  (`holerite-preview.ts --observacoes`), `tsc` do backend e do frontend, `vite
  build`. A tela **não foi exercitada no Chrome** nesta sessão.
- Publicado às ~16h de 23/09; resta cadastrar uma mensagem real e baixar o PDF.
- Lint: `HoleritesRhPage.tsx` tem 2 erros `react-hooks/set-state-in-effect`
  **anteriores** (abas Importar e Colaboradores); a aba nova não acrescenta nenhum.

### Estado anterior (23/09, tarde)

Módulo de holerites **EM PRODUÇÃO** desde 23/09/2026, deploy feito do PC franc.

- Backend no VPS: `/api/holerites/meus` passou de 404 para 401 (existe, exige
  login); a migration rodou (o `start.sh` tem `set -e` e o servidor subiu).
- Frontend na Hostinger: o HTML de produção serve o bundle novo e ele contém a
  tela de holerites.
- **Primeiro uso real em 23/09 às 15h11**: o Ronaldo liberou o módulo `rh`,
  importou o `Holerite23092026.txt` (formato completo) em *RH · Holerites*,
  vinculou o colaborador 000285 ao próprio login e baixou o PDF em *Meus
  Holerites*. PDF conferido campo a campo contra o demonstrativo impresso do
  Folpag (08/2026): idêntico, com CPF, CTPS, admissão e códigos vindos do TXT.
  **O módulo está validado de ponta a ponta em produção.**

### 23/09 à tarde: chegou o export completo da folha

O contador mandou o `Holerite23092026.txt` num **layout novo** (registros `C`,
`DP`/`DD`, `R`) que traz **CPF, CTPS, admissão e códigos de cargo e depto** — tudo
que o RH teria de digitar. O parser passou a aceitar os dois formatos (decide
pelo primeiro caractere) e grava esses dados no `Colaborador` a cada importação;
o formato antigo continua entrando e não apaga o que o completo gravou. Prova:
suíte com 30 testes verdes (9 novos, vermelhos antes do parser) e prévia dos
dois colaboradores do arquivo real comparada com o demonstrativo impresso:
idêntica. Layout coluna a coluna em `docs/holerites.md`. Texto da tela do RH
ajustado. Arquivo real fora do git, em `Desktop\PROJETO OLERITE CSP` do PC franc.

**Deploy do parser novo feito às 15h10 de 23/09** (os dois scripts, disparados
com `!`): backend reconstruído no VPS (`/api/health` ok, rota de holerites 401),
frontend na Hostinger servindo `index-BydJeUnk.js` com URL da API, Client ID e o
texto novo. Parser provado em produção às 15h11 com o TXT real (ver acima).

### Deploy: o que mudou em 23/09

- O VPS (2.24.115.74) **só aceita chave SSH** (`publickey`); a senha não serve
  mais. `update.py` usa `CSP_VPS_KEY` do `.deploy.env` ou, por padrão,
  `~/.ssh/pdi_vps_ed25519` (a chave do PDI, que é o mesmo servidor). Cada PC
  precisa ter essa chave.
- `update.py` gravava o pacote num caminho fixo do PC rrona; agora usa a pasta
  temporária do PC em uso.
- **O build do frontend embute duas variáveis**: `VITE_API_URL` (URL absoluta do
  backend; o `.htaccess` da Hostinger NÃO encaminha `/api`) e
  `VITE_GOOGLE_CLIENT_ID` (sem ele o botão "Entrar com Google" some). Elas vinham
  de um `frontend/.env.production` que só existia no rrona; o primeiro build do
  franc saiu sem as duas e **o site ficou ~40 min sem API e sem login** (23/09,
  10h28 a 11h10). Agora as duas moram no `.deploy.env` de cada PC e o
  `deploy_hostinger.py` **recusa o build** sem elas (guardas provadas vermelhas).
  O Client ID é público e pode ser recuperado do bundle do container de frontend
  do VPS (`curl -k --resolve servicedeskcsp.com.br:443:2.24.115.74 ...`).
- **Histórico reescrito**: três commits antigos tinham `Co-Authored-By`; as
  linhas foram removidas (conteúdo idêntico; tag local
  `backup-antes-limpeza-coautor` no franc). **No PC rrona, antes de qualquer
  coisa** (com `git stash` antes, se houver alteração local):
  ```
  git fetch origin
  git reset --hard origin/main
  ```

### O módulo (feito em 22/09)

- TXT da folha (Folpag) → parser posicional que recusa arquivo com soma errada →
  colaborador vinculado ao login pelo RH → PDF igual ao papel (duas vias).
- Importação pela pasta `Holerites` do Google Drive (automática a cada 30 min) ou
  por upload na tela "RH · Holerites". Tela "Meus Holerites" para o colaborador.
- Provas: `npx tsx scripts/testar-holerites.ts` (46 verdes em 23/09), fluxo HTTP com o TXT
  real, telas no Chrome, build do frontend. Documentação em `docs/holerites.md`.
- Decisões do Ronaldo: portal = este; vínculo feito pelo RH uma vez; CPF/CTPS/
  admissão/códigos não vêm no TXT → vai pedir export completo ao contador; até lá
  o RH preenche na tela.

## Próximos passos

0. Linha de corte acima dos totais (`0b41463`) **em produção desde 23/09 ~16h20**;
   a primeira mensagem individual real (000285, 08/2026) já saiu no PDF. Resta ele
   baixar o PDF de novo e confirmar a linha.
1. Uso mensal: o RH salva o TXT completo de cada mês na pasta `Holerites` do
   Drive (ou faz upload) e vincula os colaboradores novos. Confirmar
   `STORAGE_PROVIDER=google-drive` no VPS antes de contar com a importação
   automática; o upload manual já funciona.
2. Liberar o módulo `rh` para quem realmente faz a folha na escola.
3. Vincular os demais colaboradores conforme forem ganhando login no portal.
4. Se algum mês vier com base INSS ≠ base FGTS, conferir a ordem dos dois campos
   da linha `R` contra o papel (ver `docs/holerites.md`).

## Rodar local

```
cd backend && npm ci && npx prisma generate && npx prisma migrate dev && npm run seed
PORT=3199 MAINTENANCE_SCHEDULER_ENABLED=false REMINDER_SCHEDULER_ENABLED=false BACKUP_SCHEDULER_ENABLED=false npx tsx src/server.ts
cd frontend && npm ci && VITE_API_URL=http://localhost:3199/api npx vite --port 5199
```

Admin de desenvolvimento: `admin@santapaula.com.br` / `Admin@123` (só local).
Arquivo de amostra da folha (dados reais, fora do git): existia em
`C:\Users\franc\Desktop\Nova pasta (4)`, apagado em 23/09; buscar no PC rrona ou na
pasta `Holerites` do Drive. Deploy: `python update.py` (backend) e
`python deploy_hostinger.py` (frontend), com `.deploy.env` preenchido.
Prévia de um TXT sem tocar no banco: `npx tsx scripts/holerite-preview.ts arquivo.txt saida/`
(com `--observacoes "texto"` para ver a caixa de observações preenchida).

## Estado atual (28/10/2026) — REDESENHO "Central de Suporte" (Jira/Zendesk) NO GIT, NÃO PUBLICADO

Branch `visual-central-suporte` (enviada; não mesclada em main). Rollback do Telehap: tag
`visual-telehap-final` (058edd1). Produção segue com o Telehap. Doc: `docs/visual-central-suporte.md`.
Plano aprovado: `~/.claude/plans/vou-soltar-um-prompt-federated-piglet.md` (PC rrona).

Feito (fases 1–4): tokens Inter/#14243B/#2563EB em `index.css` (em `@layer components`, senão as
utilities do Tailwind perdem p/ o CSS do sistema), sidebar navy agrupada + topbar branca com "Abrir
chamado", PageHeader plano, login sem blob, `Field/Modal/Notice/EmptyState/Table loading`, inicial para
TODOS em `/` (HomePage: serviços reais, meus chamados, fila da equipe p/ quem tem `dashboard`), Painel
em `/dashboard` (avisa sem módulo `relatorios`), chamados (form em grupos + validação no campo, lista
com `?status=` e busca local, detalhe com linha do tempo e faixa pós-abertura, responsável só ADMIN),
todas as páginas em Field/Notice/EmptyState, abas com role, zero hex em src, `style={{}}` 762 → ~45.
Guardas: tsc 0; eslint 31 (baseline 37, nenhum novo); build OK.

**28/10 tarde (franc), pedidos dele ao ver o local:** crédito "Desenvolvido por Orbit Lab"; foto do
colégio em alta no login (duas colunas ≥1024 px); paleta e fontes do site colegiosantapaula.com.br
nos tokens (ver `docs/visual-central-suporte.md`); **"Agente IA" (painel da Liz) REMOVIDO do portal** —
a Liz roda em outro lugar; ficam só as automações do próprio portal (WhatsApp e Bot de suporte).
Saíram `pages/AgentePage.tsx`, `lib/lizApi.ts`, a rota `/agente`, o item do menu, o serviço da
inicial e o módulo `agente` (front e back); o router `backend/src/modules/agent` continua montado
mas sem tela. eslint caiu para 18 (a página levou 13 problemas antigos). Em seguida, pedido dele, **"Bot de suporte" também REMOVIDO** (tela `/whatsapp-suporte`, item do menu, serviço da inicial e módulo `bot` nos dois `modules.ts`): em Automação fica SÓ "WhatsApp" (conexão + envio de códigos e avisos). O backend do bot (`modules/bot`, webhook) continua no ar; `BOT_ENABLED` decide se ele responde.

Conferido no Chrome local (rrona 28/10: claro/escuro 1568 px — login, inicial USER e GESTOR, Painel
sem módulo, lista de chamados; **franc 28/10 tarde: TODAS as telas da fase 3** — login/cadastro/
redefinição, inicial, abrir chamado, lista, detalhe, suprimentos (lista e novo), manutenções, agente,
meus holerites, RH·Holerites, repositório, relatórios, usuários — nos dois temas, console limpo;
**celular 414 e 360 px por iframe de mesma origem em 9 rotas + auditoria DOM**: inputs sem label 0,
botões sem nome 0, imagens sem alt 0). **Defeito achado e corrigido (franc):** a topbar estourava a
largura do celular (32 px em 414, 15 px em 360 → rolagem horizontal): o `.user-chip` encolhia e o
botão Sair saía da tela. Correção: `.user-chip { flex: none }`, texto da marca só a partir de 400 px,
rótulo "Abrir chamado" só a partir de 520 px (ícone antes). Depois da correção: overflow 0 nas 18
molduras. Guardas após a correção: tsc 0, eslint 31 (baseline da branch), build OK.
**FALTA**: o Ronaldo ver o visual novo (local ou prévia) e autorizar; mesclar `visual-central-suporte`
em `main`; publicar (`deploy_hostinger.py` com `VITE_GOOGLE_CLIENT_ID` exportado; token Hostinger
expirado → MCP `hosting_deployStaticWebsite`); avisar usuários (Ctrl+Shift+R).
Local: backend `PORT=3199 WHATSAPP_PROVIDER=mock REMINDER_SCHEDULER_ENABLED=false STORAGE_PROVIDER=local
npx tsx src/server.ts`, Vite 5199; contas de teste via `scripts/create-test-user.ts` (ADMIN
teste@csp.local, USER usuario.teste@csp.local, GESTOR gestor.teste@csp.local c/ módulo dashboard).



## 30/10/2026 (franc) — CSS: lista de celular duplicada no computador (commit `656d931`)

Desde `c47132a` (28/10) uma `}` sobrando fechava a `@layer components` e o `@media (min-width:1024px)` da foto do login ficava aberto: `.stack/.row/.muted/.grid-auto/.detail-card` só valiam em ≥1024 px e sem camada (vencendo `md:hidden`). Corrigido e conferido no Chrome local (desktop e 414 px, login, botão Cancelar do dono). EM PRODUÇÃO 30/10 ~10h57 (``index-CvdC_qyG.js`` / ``index-VTLbtNGp.css``, conferido no CSS servido).

