/**
 * Testa o Banco de Talentos por HTTP, contra o app real subido numa porta livre
 * (banco local prisma/dev.db, arquivos em disco, WhatsApp em mock).
 *
 *   STORAGE_PROVIDER=local WHATSAPP_PROVIDER=mock npx tsx scripts/testar-talentos-http.ts
 *
 * Público (sem login): opções do formulário; envio válido vira ficha NOVO com
 * protocolo, evento RECEBIDO, arquivo no disco e validade de 12 meses; sem aceite
 * do termo, termo de versão antiga, PDF falso, sem arquivo, acima de 10 MB e
 * campos inválidos são recusados sem gravar nada; o campo armadilha (honeypot)
 * responde 200 sem gravar; reenvio com o mesmo e-mail OU telefone atualiza a
 * ficha (troca o PDF, renova a validade, ARQUIVADO volta a NOVO, os demais
 * status ficam); limite de envios por IP responde 429.
 * Interno: só quem tem o módulo `talentos` (ou ADMIN) lê; papel não basta
 * (GESTOR sem módulo → 403); apagar é só ADMIN; status/tags/favorito e anotações
 * geram eventos; PDF sai por stream e registra BAIXOU_PDF (410 se sumiu);
 * filtros; expirado some por padrão; CSV; storageKey nunca vaza; apagar quem
 * anotou não apaga o evento.
 * Tudo com nome "TESTE-TAL…"; limpa ao final; sai ≠ 0 se falhar.
 *
 * Mutações conferidas em 29/12/2026 (cada guarda derrubada sozinha deixou a suíte vermelha):
 * aceite LGPD, versão do termo, detectarTipo, limite de tamanho, honeypot, requireModule,
 * apagar só ADMIN, authenticate, ocultar expirados, rate limit, apagar PDF antigo no reenvio,
 * evento STATUS_ALTERADO. Ver docs/banco-de-talentos.md.
 */
import 'dotenv/config';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';

// Limite alto o bastante para a suíte toda; o cenário do 429 é o último e conta os envios.
const LIMITE_HORA = 60;
process.env.TALENTOS_LIMITE_ENVIOS_HORA = String(LIMITE_HORA);

const { default: app } = await import('../src/app.js');
const { env } = await import('../src/config/env.js');
const { prisma } = await import('../src/lib/prisma.js');
const { LOCAL_ROOT } = await import('../src/services/storage/LocalDiskProvider.js');
const { TERMO_LGPD, LIMITE_PDF_MB, PASTA_STORAGE } = await import('../src/modules/talentos/talentos.catalogo.js');

const PREFIXO = 'TESTE-TAL';
const PREFIXO_EMAIL = 'teste-tal-';
const MODULO = 'talentos';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n% Curriculo de teste\n%%EOF\n', 'latin1');
const PDF_2 = Buffer.concat([PDF, Buffer.from('% segunda versao\n', 'latin1')]);
const FALSO = Buffer.from('isto nao e um pdf');
// Começa com a assinatura de PDF para provar que o 413 vem do TAMANHO, não do tipo.
const GRANDE = Buffer.concat([Buffer.from('%PDF-1.4\n', 'latin1'), Buffer.alloc((LIMITE_PDF_MB + 1) * 1024 * 1024, 0x20)]);

let falhas = 0;
async function teste(nome: string, fn: () => Promise<void>): Promise<void> {
  try { await fn(); console.log(`  ✓ ${nome}`); } catch (err) {
    falhas++; console.log(`  ✗ ${nome}`); console.log(`      ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function limpar() {
  const fichas = await prisma.candidato.findMany({ where: { nome: { startsWith: PREFIXO } }, select: { id: true } });
  const ids = fichas.map((c) => c.id);
  await prisma.candidatoEvento.deleteMany({ where: { candidatoId: { in: ids } } });
  await prisma.candidato.deleteMany({ where: { id: { in: ids } } });
  for (const id of ids) await fsp.rm(path.join(LOCAL_ROOT, PASTA_STORAGE, id), { recursive: true, force: true });
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIXO_EMAIL } } });
}

interface Conta { id: string; token: string }
async function criarUsuario(sufixo: string, role: string, modules: string[] = []): Promise<Conta> {
  const u = await prisma.user.create({
    data: { name: `${PREFIXO} ${sufixo}`, email: `${PREFIXO_EMAIL}${sufixo}@gmail.com`, passwordHash: 'x', role, isActive: true, modules: JSON.stringify(modules) },
  });
  const token = jwt.sign({ sub: u.id, email: u.email, role: u.role, name: u.name, modules }, env.jwtSecret, { expiresIn: '1h' });
  return { id: u.id, token };
}

/** Campos válidos de um envio; cada cenário sobrescreve o que quer quebrar. */
function campos(extra: Record<string, string> = {}): Record<string, string> {
  return {
    nome: `${PREFIXO} Maria da Silva`,
    email: `${PREFIXO_EMAIL}maria@gmail.com`,
    telefone: '(31) 98888-7777',
    cidade: 'Belo Horizonte',
    uf: 'MG',
    area: 'PROF_FUND1',
    areasOutras: JSON.stringify(['AUXILIAR_SALA']),
    escolaridade: 'SUPERIOR_COMPLETO',
    curso: 'Pedagogia',
    experienciaResumo: 'Cinco anos em escola particular, alfabetização e anos iniciais.',
    disponibilidade: JSON.stringify(['MANHA', 'TARDE']),
    comoSoube: 'AGENTE_IA',
    aceiteLgpd: 'true',
    termoVersao: TERMO_LGPD.versao,
    ...extra,
  };
}

interface Ficha {
  id: string; protocolo: string; nome: string; status: string; favorito: boolean; tags: string[]; reenvios: number;
  expirado: boolean; areaLabel: string; storageKey?: string; eventos?: Array<{ tipo: string; detalhe: string | null; atorNome: string }>;
}
interface Lista { itens: Ficha[]; total: number; porStatus: Record<string, number> }

async function main() {
  if (env.storageProvider !== 'local') throw new Error('Este teste exige STORAGE_PROVIDER=local');
  await limpar();

  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/talentos`;
  const auth = (c: Conta | null): Record<string, string> => (c ? { Authorization: `Bearer ${c.token}` } : {});
  const chamar = (c: Conta | null, method: string, rota: string, body?: unknown) => fetch(`${base}${rota}`, {
    method,
    headers: { ...auth(c), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let enviosPublicos = 0;
  const enviar = (dados: Record<string, string>, arquivo: Buffer | null = PDF, nome = 'currículo maria.pdf') => {
    const form = new FormData();
    for (const [k, v] of Object.entries(dados)) form.append(k, v);
    if (arquivo) form.append('curriculo', new Blob([new Uint8Array(arquivo)], { type: 'application/pdf' }), nome);
    enviosPublicos++;
    return fetch(`${base}/publico`, { method: 'POST', body: form });
  };
  const bytes = async (r: Response) => Buffer.from(await r.arrayBuffer());
  const fichas = () => prisma.candidato.count({ where: { nome: { startsWith: PREFIXO } } });
  const ficha = (id: string) => prisma.candidato.findUniqueOrThrow({ where: { id } });
  const eventos = (candidatoId: string, tipo: string) => prisma.candidatoEvento.count({ where: { candidatoId, tipo } });
  const existe = (key: string) => fsp.access(path.join(LOCAL_ROOT, key)).then(() => true, () => false);
  const dias = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86_400_000);

  const admin = await criarUsuario('admin', 'ADMIN');
  const gestorSem = await criarUsuario('gestor-sem-modulo', 'GESTOR');
  const rh = await criarUsuario('rh', 'USER', [MODULO]);
  const semModulo = await criarUsuario('sem-modulo', 'USER');

  let maria = ''; // id da ficha principal
  let protocoloMaria = '';

  try {
    console.log('Público');
    await teste('opções do formulário sem token (200) com áreas, escolaridades, termo e limite', async () => {
      const r = await fetch(`${base}/publico/opcoes`);
      assert.equal(r.status, 200);
      const o = await r.json() as { areas: unknown[]; escolaridades: unknown[]; termo: { versao: string; texto: string }; limitePdfMb: number };
      assert.ok(o.areas.length >= 20);
      assert.ok(o.escolaridades.length >= 5);
      assert.equal(o.termo.versao, TERMO_LGPD.versao);
      assert.equal(o.limitePdfMb, LIMITE_PDF_MB);
    });
    await teste('envio válido → 201 com protocolo; ficha NOVO, evento RECEBIDO, arquivo no disco, expira em 12 meses', async () => {
      const r = await enviar(campos());
      const texto = await r.text();
      assert.equal(r.status, 201, texto);
      const corpo = JSON.parse(texto) as { protocolo: string; reenvio: boolean };
      assert.match(corpo.protocolo, /^TC-[A-Z0-9]{6}$/);
      assert.equal(corpo.reenvio, false);
      protocoloMaria = corpo.protocolo;
      const c = await prisma.candidato.findUniqueOrThrow({ where: { protocolo: corpo.protocolo } });
      maria = c.id;
      assert.equal(c.status, 'NOVO');
      assert.equal(c.telefone, '5531988887777');
      assert.equal(c.emailNorm, `${PREFIXO_EMAIL}maria@gmail.com`);
      assert.deepEqual(JSON.parse(c.disponibilidade), ['MANHA', 'TARDE']);
      assert.equal(c.consentimentoVersao, TERMO_LGPD.versao);
      assert.ok(Math.abs(dias(c.expiraEm, c.ultimoEnvioEm) - 365) <= 2, `expiraEm a ${dias(c.expiraEm, c.ultimoEnvioEm)} dias`);
      assert.equal(await eventos(c.id, 'RECEBIDO'), 1);
      const ev = await prisma.candidatoEvento.findFirstOrThrow({ where: { candidatoId: c.id, tipo: 'RECEBIDO' } });
      assert.equal(ev.atorNome, 'Candidato');
      assert.equal(ev.atorId, null);
      assert.ok(await existe(c.storageKey));
      assert.ok(c.storageKey.startsWith(`${PASTA_STORAGE}/${c.id}/`));
    });
    await teste('sem aceite do termo → 400 e nada gravado', async () => {
      const antes = await fichas();
      assert.equal((await enviar(campos({ aceiteLgpd: 'false', email: `${PREFIXO_EMAIL}x1@gmail.com`, telefone: '31911110001' }))).status, 400);
      const semCampo = campos({ email: `${PREFIXO_EMAIL}x2@gmail.com`, telefone: '31911110002' });
      delete semCampo.aceiteLgpd;
      assert.equal((await enviar(semCampo)).status, 400);
      assert.equal(await fichas(), antes);
    });
    await teste('termo de versão antiga → 400', async () => {
      const antes = await fichas();
      assert.equal((await enviar(campos({ termoVersao: '2020-01', email: `${PREFIXO_EMAIL}x3@gmail.com`, telefone: '31911110003' }))).status, 400);
      assert.equal(await fichas(), antes);
    });
    await teste('PDF falso → 400; sem arquivo → 400; nada gravado', async () => {
      const antes = await fichas();
      assert.equal((await enviar(campos({ email: `${PREFIXO_EMAIL}x4@gmail.com`, telefone: '31911110004' }), FALSO)).status, 400);
      assert.equal((await enviar(campos({ email: `${PREFIXO_EMAIL}x5@gmail.com`, telefone: '31911110005' }), null)).status, 400);
      assert.equal(await fichas(), antes);
    });
    await teste(`PDF acima de ${LIMITE_PDF_MB} MB → 413 citando o limite`, async () => {
      const antes = await fichas();
      const r = await enviar(campos({ email: `${PREFIXO_EMAIL}x6@gmail.com`, telefone: '31911110006' }), GRANDE);
      assert.equal(r.status, 413);
      assert.match((await r.json() as { error: string }).error, new RegExp(`${LIMITE_PDF_MB} MB`));
      assert.equal(await fichas(), antes);
    });
    await teste('área, UF ou telefone inválidos → 400 com detalhe do campo', async () => {
      const antes = await fichas();
      const r1 = await enviar(campos({ area: 'ASTRONAUTA', email: `${PREFIXO_EMAIL}x7@gmail.com`, telefone: '31911110007' }));
      assert.equal(r1.status, 400);
      const d1 = await r1.json() as { details?: Record<string, unknown> };
      assert.ok(d1.details && 'area' in d1.details, JSON.stringify(d1));
      assert.equal((await enviar(campos({ uf: 'XX', email: `${PREFIXO_EMAIL}x8@gmail.com`, telefone: '31911110008' }))).status, 400);
      assert.equal((await enviar(campos({ telefone: '123', email: `${PREFIXO_EMAIL}x9@gmail.com` }))).status, 400);
      assert.equal((await enviar(campos({ disponibilidade: '[]', email: `${PREFIXO_EMAIL}x10@gmail.com`, telefone: '31911110010' }))).status, 400);
      assert.equal(await fichas(), antes);
    });
    await teste('campo armadilha preenchido → 200 "ok" sem gravar nada', async () => {
      const antes = await fichas();
      const antesEv = await prisma.candidatoEvento.count();
      const r = await enviar(campos({ site: 'http://spam.example', email: `${PREFIXO_EMAIL}bot@gmail.com`, telefone: '31900000000' }));
      assert.equal(r.status, 200);
      assert.match((await r.json() as { protocolo: string }).protocolo, /^TC-/);
      assert.equal(await fichas(), antes);
      assert.equal(await prisma.candidatoEvento.count(), antesEv);
    });
    await teste('reenvio com o mesmo e-mail (telefone diferente) atualiza a ficha: mesmo protocolo, PDF trocado, validade renovada', async () => {
      const antes = await ficha(maria);
      await prisma.candidato.update({ where: { id: maria }, data: { expiraEm: new Date(Date.now() + 30 * 86_400_000) } });
      const r = await enviar(campos({ telefone: '31977776666', cidade: 'Contagem', curso: 'Pedagogia e Letras' }), PDF_2, 'cv novo.pdf');
      const texto = await r.text();
      assert.equal(r.status, 200, texto);
      const corpo = JSON.parse(texto) as { protocolo: string; reenvio: boolean };
      assert.equal(corpo.reenvio, true);
      assert.equal(corpo.protocolo, protocoloMaria);
      const depois = await ficha(maria);
      assert.equal(depois.reenvios, 1);
      assert.equal(depois.cidade, 'Contagem');
      assert.equal(depois.telefone, '5531977776666');
      assert.notEqual(depois.storageKey, antes.storageKey);
      assert.equal(await existe(antes.storageKey), false, 'PDF antigo deveria ter sido apagado');
      assert.ok(await existe(depois.storageKey));
      assert.ok(Math.abs(dias(depois.expiraEm, new Date()) - 365) <= 2);
      assert.equal(await eventos(maria, 'REENVIADO'), 1);
      assert.equal(await fichas(), 1);
    });
    await teste('reenvio com o mesmo telefone (e-mail diferente) cai na mesma ficha', async () => {
      const r = await enviar(campos({ email: `${PREFIXO_EMAIL}maria.novo@gmail.com`, telefone: '31977776666' }));
      assert.equal(r.status, 200);
      assert.equal((await r.json() as { protocolo: string }).protocolo, protocoloMaria);
      assert.equal((await ficha(maria)).reenvios, 2);
      assert.equal(await fichas(), 1);
    });
    await teste('ficha ARQUIVADO que reenvia volta a NOVO; EM_ANALISE que reenvia continua EM_ANALISE', async () => {
      await prisma.candidato.update({ where: { id: maria }, data: { status: 'ARQUIVADO' } });
      await enviar(campos({ telefone: '31977776666' }));
      assert.equal((await ficha(maria)).status, 'NOVO');
      await prisma.candidato.update({ where: { id: maria }, data: { status: 'EM_ANALISE' } });
      await enviar(campos({ telefone: '31977776666' }));
      assert.equal((await ficha(maria)).status, 'EM_ANALISE');
      await prisma.candidato.update({ where: { id: maria }, data: { status: 'NOVO' } });
    });

    console.log('Guardas internas');
    await teste('lista sem token → 401 (as rotas públicas não abriram as internas)', async () => {
      assert.equal((await chamar(null, 'GET', '')).status, 401);
      assert.equal((await chamar(null, 'GET', `/${maria}`)).status, 401);
    });
    await teste('USER sem o módulo → 403; GESTOR sem o módulo → 403 (papel não basta)', async () => {
      assert.equal((await chamar(semModulo, 'GET', '')).status, 403);
      assert.equal((await chamar(semModulo, 'GET', `/${maria}/pdf`)).status, 403);
      assert.equal((await chamar(gestorSem, 'GET', '')).status, 403);
    });
    await teste('USER com o módulo vê a lista (200) com a ficha; ADMIN sem módulo também', async () => {
      const r = await chamar(rh, 'GET', '');
      assert.equal(r.status, 200);
      const l = await r.json() as Lista;
      assert.ok(l.itens.some((c) => c.id === maria));
      assert.equal(typeof l.porStatus.NOVO, 'number');
      assert.equal((await chamar(admin, 'GET', '')).status, 200);
    });
    await teste('storageKey nunca vaza (lista e detalhe)', async () => {
      const l = await (await chamar(rh, 'GET', '')).json() as Lista;
      assert.ok(l.itens.every((c) => !('storageKey' in c) && !('sha256' in c)));
      const d = await (await chamar(rh, 'GET', `/${maria}`)).json() as Ficha;
      assert.ok(!('storageKey' in d));
      assert.ok(Array.isArray(d.eventos));
    });

    console.log('Gestão da ficha');
    await teste('PATCH status → evento "NOVO → EM_ANALISE"; status inválido → 400; corpo vazio → 400', async () => {
      const r = await chamar(rh, 'PATCH', `/${maria}`, { status: 'EM_ANALISE' });
      const texto = await r.text();
      assert.equal(r.status, 200, texto);
      assert.equal((JSON.parse(texto) as Ficha).status, 'EM_ANALISE');
      const ev = await prisma.candidatoEvento.findFirstOrThrow({ where: { candidatoId: maria, tipo: 'STATUS_ALTERADO' } });
      assert.equal(ev.detalhe, 'NOVO → EM_ANALISE');
      assert.equal(ev.atorId, rh.id);
      assert.equal((await chamar(rh, 'PATCH', `/${maria}`, { status: 'CONTRATADO' })).status, 400);
      assert.equal((await chamar(rh, 'PATCH', `/${maria}`, {})).status, 400);
    });
    await teste('PATCH tags (trim, sem repetidas, até 10) e favorito geram eventos', async () => {
      const r = await chamar(rh, 'PATCH', `/${maria}`, { tags: [' alfabetização ', 'alfabetização', 'inglês'], favorito: true });
      assert.equal(r.status, 200);
      const c = await r.json() as Ficha;
      assert.deepEqual(c.tags, ['alfabetização', 'inglês']);
      assert.equal(c.favorito, true);
      assert.equal(await eventos(maria, 'TAGS_ALTERADAS'), 1);
      assert.equal(await eventos(maria, 'FAVORITO'), 1);
      assert.equal((await chamar(rh, 'PATCH', `/${maria}`, { tags: Array.from({ length: 11 }, (_, i) => `t${i}`) })).status, 400);
    });
    await teste('anotação → 201 e aparece no detalhe como evento ANOTACAO; vazia → 400', async () => {
      const r = await chamar(rh, 'POST', `/${maria}/anotacoes`, { texto: 'Ligar na segunda para agendar entrevista.' });
      assert.equal(r.status, 201);
      assert.equal((await chamar(rh, 'POST', `/${maria}/anotacoes`, { texto: '   ' })).status, 400);
      const d = await (await chamar(rh, 'GET', `/${maria}`)).json() as Ficha;
      assert.ok(d.eventos!.some((e) => e.tipo === 'ANOTACAO' && e.detalhe?.includes('agendar entrevista')));
    });
    await teste('baixar PDF → bytes iguais, Content-Type pdf, evento BAIXOU_PDF; arquivo sumido → 410', async () => {
      const r = await chamar(rh, 'GET', `/${maria}/pdf`);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('content-type'), 'application/pdf');
      assert.ok(r.headers.get('content-disposition')?.includes('attachment'));
      assert.ok((await bytes(r)).equals(PDF));
      assert.equal(await eventos(maria, 'BAIXOU_PDF'), 1);
      const c = await ficha(maria);
      const caminho = path.join(LOCAL_ROOT, c.storageKey);
      await fsp.rename(caminho, `${caminho}.bak`);
      try { assert.equal((await chamar(rh, 'GET', `/${maria}/pdf`)).status, 410); } finally { await fsp.rename(`${caminho}.bak`, caminho); }
    });

    console.log('Filtros, expirados e CSV');
    let joao = ''; let ana = '';
    await teste('cria mais duas fichas para os filtros', async () => {
      const r1 = await enviar(campos({ nome: `${PREFIXO} João Souza`, email: `${PREFIXO_EMAIL}joao@gmail.com`, telefone: '31966665555', area: 'TI', cidade: 'Betim', experienciaResumo: 'Suporte técnico e redes.' }));
      assert.equal(r1.status, 201);
      joao = (await prisma.candidato.findUniqueOrThrow({ where: { protocolo: (await r1.json() as { protocolo: string }).protocolo } })).id;
      const r2 = await enviar(campos({ nome: `${PREFIXO} Ana Lima`, email: `${PREFIXO_EMAIL}ana@gmail.com`, telefone: '31955554444', area: 'SECRETARIA', uf: 'SP', cidade: 'Campinas' }));
      assert.equal(r2.status, 201);
      ana = (await prisma.candidato.findUniqueOrThrow({ where: { protocolo: (await r2.json() as { protocolo: string }).protocolo } })).id;
      await prisma.candidato.update({ where: { id: ana }, data: { status: 'ENTREVISTA' } });
    });
    const listar = async (qs: string) => (await (await chamar(rh, 'GET', qs)).json() as Lista).itens.filter((c) => c.nome.startsWith(PREFIXO));
    await teste('filtros: q (nome e trecho da experiência), area, status múltiplo, favorito, tag, de/ate', async () => {
      assert.deepEqual((await listar('?q=souza')).map((c) => c.id), [joao]);
      assert.deepEqual((await listar('?q=redes')).map((c) => c.id), [joao]);
      assert.deepEqual((await listar('?area=SECRETARIA')).map((c) => c.id), [ana]);
      assert.deepEqual((await listar('?status=ENTREVISTA,APROVADO')).map((c) => c.id), [ana]);
      assert.deepEqual((await listar('?favorito=1')).map((c) => c.id), [maria]);
      assert.deepEqual((await listar('?tag=inglês')).map((c) => c.id), [maria]);
      const amanha = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      assert.equal((await listar(`?de=${amanha}`)).length, 0);
      assert.equal((await listar(`?ate=${amanha}`)).length, 3);
    });
    await teste('expirado some por padrão; aparece com expirados=incluir (marcado) e expirados=apenas', async () => {
      await prisma.candidato.update({ where: { id: joao }, data: { expiraEm: new Date(Date.now() - 86_400_000) } });
      assert.ok(!(await listar('')).some((c) => c.id === joao));
      const incl = await listar('?expirados=incluir');
      assert.ok(incl.find((c) => c.id === joao)?.expirado === true);
      assert.ok(incl.find((c) => c.id === maria)?.expirado === false);
      assert.deepEqual((await listar('?expirados=apenas')).map((c) => c.id), [joao]);
      const d = await (await chamar(rh, 'GET', `/${joao}`)).json() as Ficha;
      assert.equal(d.expirado, true);
    });
    await teste('CSV → text/csv com BOM e ";", traz o nome e respeita o filtro', async () => {
      const r = await chamar(rh, 'GET', '/export.csv?status=ENTREVISTA');
      assert.equal(r.status, 200);
      assert.ok(r.headers.get('content-type')?.startsWith('text/csv'));
      const txt = (await bytes(r)).toString('utf8');
      assert.ok(txt.startsWith('﻿'));
      assert.ok(txt.split('\n')[0].includes('Protocolo;Nome;'));
      assert.ok(txt.includes('Ana Lima'));
      assert.ok(!txt.includes('Maria da Silva'));
      assert.equal((await chamar(semModulo, 'GET', '/export.csv')).status, 403);
    });

    console.log('Apagar');
    await teste('DELETE por USER com módulo → 403; por GESTOR → 403; por ADMIN → 204 e o arquivo some', async () => {
      assert.equal((await chamar(rh, 'DELETE', `/${ana}`)).status, 403);
      assert.equal((await chamar(gestorSem, 'DELETE', `/${ana}`)).status, 403);
      const key = (await ficha(ana)).storageKey;
      assert.equal((await chamar(admin, 'DELETE', `/${ana}`)).status, 204);
      assert.equal(await prisma.candidato.count({ where: { id: ana } }), 0);
      assert.equal(await prisma.candidatoEvento.count({ where: { candidatoId: ana } }), 0);
      assert.equal(await existe(key), false);
    });
    await teste('DELETE /expirados por não-ADMIN → 403; por ADMIN apaga só os expirados', async () => {
      assert.equal((await chamar(rh, 'DELETE', '/expirados')).status, 403);
      const r = await chamar(admin, 'DELETE', '/expirados');
      assert.equal(r.status, 200);
      assert.ok((await r.json() as { apagados: number }).apagados >= 1);
      assert.equal(await prisma.candidato.count({ where: { id: joao } }), 0);
      assert.equal(await prisma.candidato.count({ where: { id: maria } }), 1);
    });
    await teste('apagar o usuário que anotou não apaga o evento (snapshot)', async () => {
      const antes = await eventos(maria, 'ANOTACAO');
      await prisma.user.delete({ where: { id: rh.id } });
      assert.equal(await eventos(maria, 'ANOTACAO'), antes);
      const ev = await prisma.candidatoEvento.findFirstOrThrow({ where: { candidatoId: maria, tipo: 'ANOTACAO' } });
      assert.equal(ev.atorNome, `${PREFIXO} rh`);
    });

    console.log('Limite de envios (por último: esgota a cota do IP)');
    await teste(`limite de ${LIMITE_HORA} envios/hora por IP → 429 com Retry-After`, async () => {
      let r: Response | null = null;
      for (let i = 0; i < LIMITE_HORA + 2 && (!r || r.status !== 429); i++) {
        r = await enviar(campos({ site: 'bot' }), null); // honeypot: não grava
      }
      assert.equal(r?.status, 429);
      assert.ok(r?.headers.get('retry-after'));
      assert.ok(enviosPublicos <= LIMITE_HORA + 1, `429 só depois de ${enviosPublicos} envios`);
    });
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    await limpar();
    await prisma.$disconnect();
  }

  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo verde');
  process.exit(falhas ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
