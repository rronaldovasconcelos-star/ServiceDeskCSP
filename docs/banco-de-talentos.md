# Banco de Talentos (currículos)

Criado em 29/12/2026. Guarda os currículos que chegam ao colégio e os entrega só a quem o
administrador liberar.

## Como funciona

- **Página pública:** `https://servicedeskcsp.com.br/trabalhe-conosco` (sem login). O candidato
  informa nome, e-mail, WhatsApp, cidade/UF, área principal (e até duas outras), escolaridade, curso,
  previsão de conclusão (quando cursando), disponibilidade, resumo da experiência, LinkedIn/Lattes,
  como soube da vaga, anexa o **PDF até 10 MB** e aceita o termo de uso de dados. Recebe um
  **protocolo** `TC-XXXXXX`.
- **Divulgação:** o atendimento do colégio (agente de IA) envia esse link a quem pergunta sobre vagas.
  O QR code está em `frontend/public/qr-trabalhe-conosco.{png,svg}` (gerado por
  `node scripts/gerar-qr-trabalhe-conosco.mjs` em `frontend/`) e no botão **Divulgar** da tela interna.
- **Uma ficha por pessoa:** reenvio com o mesmo e-mail **ou** o mesmo telefone (dentro da validade)
  atualiza a ficha: troca o PDF (o antigo é apagado do storage), renova a validade, conta `reenvios`,
  registra `REENVIADO`; ficha `ARQUIVADO` volta a `NOVO`, os outros status ficam.
- **Validade (LGPD):** 12 meses a partir do último envio (`expiraEm`). A lista esconde os expirados
  por padrão (`expirados=ocultar|incluir|apenas`). **Nada apaga sozinho:** o ADMIN apaga pela tela
  (uma ficha ou todos os expirados). O texto do termo e a versão (`TERMO_LGPD`) ficam em
  `backend/src/modules/talentos/talentos.catalogo.ts`; mudou o texto, mude a versão (o formulário
  envia a versão que exibiu e versão antiga é recusada).
- **Quem vê:** módulo **`talentos`** liberado por pessoa na tela Usuários (ADMIN passa sempre).
  Papel não basta: GESTOR sem o módulo recebe 403. **Apagar é só ADMIN.**
- **Aviso:** currículo novo ou atualizado dispara WhatsApp **só para ADMINs** ativos com telefone,
  pelo modelo já aprovado `csp_aviso_portal` (decisão dele, 29/12).
- **Anti-spam** (não há captcha no portal): campo armadilha `site` (robô preenche, pessoa não vê;
  responde 200 falso sem gravar), limite por IP `TALENTOS_LIMITE_ENVIOS_HORA` (padrão 5/hora,
  ajustável no `.env.production` sem deploy), tipo conferido pelos bytes do arquivo, 10 MB.

## Onde está

- Backend: `backend/src/modules/talentos/` (`talentos.catalogo.ts`, `talentos.router.ts`,
  `talentos.controller.ts`), helper de PDF em `backend/src/lib/pdfArquivo.ts`, modelos `Candidato` e
  `CandidatoEvento` no `schema.prisma` (migration `20261229120000_add_banco_talentos`, só CREATE).
- Rotas públicas: `GET /api/talentos/publico/opcoes`, `POST /api/talentos/publico` (multipart, campo
  `curriculo`). Internas: `GET /api/talentos` (filtros `q, area, status, favorito, tag, de, ate,
  expirados, ordem`), `GET /export.csv`, `DELETE /expirados` (ADMIN), `GET /:id`, `GET /:id/pdf`,
  `PATCH /:id` (status | tags | favorito), `POST /:id/anotacoes`, `DELETE /:id` (ADMIN).
- Storage: `BancoTalentos/<id>/curriculo-<uuid>.pdf` (Drive em produção; `storageKey` nunca sai na API).
- Frontend: `pages/TrabalheConoscoPage.tsx` (pública, usa `AuthShell` com props novas),
  `pages/TalentosPage.tsx`, `pages/TalentoDetalhePage.tsx`, `lib/talentos.ts`, `lib/telefone.ts`,
  item "Banco de Talentos" no grupo Gestão do menu.
- Catálogo de áreas/escolaridade/fontes só no backend, servido por `/publico/opcoes` (sem espelho).
  Para tirar uma área do formulário, `ativa: false` (o rótulo continua para as fichas antigas).

## Provas

- `STORAGE_PROVIDER=local WHATSAPP_PROVIDER=mock npx tsx scripts/testar-talentos-http.ts` em
  `backend/`: 27 casos (todos vermelhos antes do código), exit 0.
- 12 mutações mortas (cada guarda derrubada sozinha deixa a suíte vermelha): aceite LGPD, versão do
  termo, `detectarTipo`, limite de tamanho, honeypot, `requireModule`, apagar só ADMIN,
  `authenticate`, ocultar expirados, rate limit, apagar PDF antigo no reenvio, evento de status.
- Chrome local (29/12): envio público (201 + aviso mock aos admins), lista, detalhe, status, etiqueta,
  anotação, histórico, modal Divulgar com QR, modo claro e escuro, 390 px e 768 px; conta sem o módulo
  não vê o menu e é mandada para a Início; login/cadastro/redefinir iguais.

## Riscos conhecidos

- Rede móvel compartilha IP (CGNAT): 5 envios/hora pode barrar candidato legítimo em dia de
  divulgação. Olhar `[talentos]` e 429 no log; subir o limite por env.
- Dedupe por telefone: duas pessoas com o mesmo número sobrescrevem uma à outra (a tela de sucesso avisa).
- Busca não ignora acento ("Jose" não acha "José").
- Em produção o storage é o Google Drive: a chave gravada é o id do arquivo; validar um reenvio real.
