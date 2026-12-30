import { Request, Response, NextFunction } from 'express';
import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { detectarTipo } from '../../lib/uploadSeguro.js';
import { entregarPdf, gravarPdfNoStorage, nomePdfSeguro, sha256 } from '../../lib/pdfArquivo.js';
import { storage } from '../../services/storage/index.js';
import { sendWhatsApp } from '../../services/whatsapp/index.js';
import { tplAvisoPortal } from '../../services/whatsapp/templates.js';
import {
  AREAS, DISPONIBILIDADES, ESCOLARIDADES, FONTES, PASTA_STORAGE, RETENCAO_MESES, STATUS_CANDIDATO, TERMO_LGPD, UFS,
  ehAreaAtiva, labelArea, labelDisponibilidade, labelEscolaridade, labelFonte, opcoesPublicas,
  type StatusCandidato,
} from './talentos.catalogo.js';

// ─── Infra do módulo ────────────────────────────────────────────────────────

class TalentoErro extends Error {
  constructor(message: string, public readonly status: number, public readonly details?: unknown) { super(message); }
}
function responderErro(err: unknown, res: Response, next: NextFunction): void {
  if (err instanceof TalentoErro) {
    res.status(err.status).json(err.details ? { error: err.message, details: err.details } : { error: err.message });
    return;
  }
  next(err);
}
const log = (...partes: unknown[]) => console.log('[talentos]', ...partes);

// Sem I, O, 0 e 1: o candidato lê e digita o protocolo sem confundir.
const ALFABETO_PROTOCOLO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function gerarProtocolo(): string {
  let s = 'TC-';
  for (let i = 0; i < 6; i++) s += ALFABETO_PROTOCOLO[randomInt(ALFABETO_PROTOCOLO.length)];
  return s;
}
async function protocoloLivre(): Promise<string> {
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const p = gerarProtocolo();
    if (!(await prisma.candidato.findUnique({ where: { protocolo: p }, select: { id: true } }))) return p;
  }
  throw new Error('Não foi possível gerar um protocolo único');
}

const agora = () => new Date();
function mais12Meses(de: Date): Date {
  const d = new Date(de);
  d.setMonth(d.getMonth() + RETENCAO_MESES);
  return d;
}
const parseLista = (raw: string | null | undefined): string[] => {
  try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
};

/** Telefone brasileiro em dígitos com 55 (10–11 dígitos locais, ou 12–13 já com o país). */
function normalizarTelefone(raw: string): string | null {
  const d = raw.replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d;
  return null;
}

// Campos que saem para o frontend. storageKey e sha256 nunca saem.
const camposPublicos = {
  id: true, protocolo: true, nome: true, email: true, telefone: true, cidade: true, uf: true, area: true, areasOutras: true,
  escolaridade: true, curso: true, previsaoConclusao: true, experienciaResumo: true, disponibilidade: true, linkedin: true,
  comoSoube: true, arquivoNome: true, sizeBytes: true, consentimentoEm: true, consentimentoVersao: true, status: true,
  favorito: true, tags: true, reenvios: true, ultimoEnvioEm: true, expiraEm: true, createdAt: true, updatedAt: true,
} as const;
type Linha = Prisma.CandidatoGetPayload<{ select: typeof camposPublicos }>;

function serializar(c: Linha, ref = agora()) {
  const areasOutras = parseLista(c.areasOutras);
  const disponibilidade = parseLista(c.disponibilidade);
  return {
    ...c,
    areasOutras,
    disponibilidade,
    tags: parseLista(c.tags),
    expirado: c.expiraEm.getTime() <= ref.getTime(),
    areaLabel: labelArea(c.area),
    areasOutrasLabels: areasOutras.map(labelArea),
    escolaridadeLabel: labelEscolaridade(c.escolaridade),
    disponibilidadeLabels: disponibilidade.map(labelDisponibilidade),
    comoSoubeLabel: c.comoSoube ? labelFonte(c.comoSoube) : null,
  };
}

function registrar(candidatoId: string, tipo: string, ator: { id: string | null; nome: string; email: string | null }, ip: string | undefined, detalhe?: string) {
  return prisma.candidatoEvento.create({
    data: { candidatoId, tipo, detalhe: detalhe ?? null, atorId: ator.id, atorNome: ator.nome, atorEmail: ator.email, ip: ip ?? null },
  });
}
const atorDe = (req: Request) => ({ id: req.user!.sub, nome: req.user!.name, email: req.user!.email });

async function apagarDoStorage(key: string, contexto: string): Promise<void> {
  try { await storage.delete(key); } catch (err) {
    log(`não consegui apagar ${key} (${contexto}):`, err instanceof Error ? err.message : err);
  }
}

// ─── Público ────────────────────────────────────────────────────────────────

export function opcoes(_req: Request, res: Response): void {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json(opcoesPublicas());
}

const chaves = <T extends readonly { key: string }[]>(lista: T) => lista.map((x) => x.key);
const listaJson = (max: number, validas: string[]) => z.string().optional().transform((raw, ctx) => {
  if (!raw) return [] as string[];
  let v: unknown;
  try { v = JSON.parse(raw); } catch { ctx.addIssue({ code: 'custom', message: 'Formato inválido' }); return z.NEVER; }
  if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) { ctx.addIssue({ code: 'custom', message: 'Formato inválido' }); return z.NEVER; }
  const itens = [...new Set(v as string[])];
  if (itens.length > max) { ctx.addIssue({ code: 'custom', message: `No máximo ${max}` }); return z.NEVER; }
  if (!itens.every((x) => validas.includes(x))) { ctx.addIssue({ code: 'custom', message: 'Opção inválida' }); return z.NEVER; }
  return itens;
});

const schemaEnvio = z.object({
  nome: z.string().trim().min(3, 'Informe seu nome completo').max(120),
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(160),
  telefone: z.string().transform((raw, ctx) => {
    const t = normalizarTelefone(raw);
    if (!t) { ctx.addIssue({ code: 'custom', message: 'Telefone inválido (use DDD + número)' }); return z.NEVER; }
    return t;
  }),
  cidade: z.string().trim().min(2, 'Informe a cidade').max(80),
  uf: z.string().trim().toUpperCase().refine((v) => UFS.includes(v), 'UF inválida'),
  area: z.string().refine(ehAreaAtiva, 'Área inválida'),
  areasOutras: listaJson(2, chaves(AREAS)),
  escolaridade: z.string().refine((v) => chaves(ESCOLARIDADES).includes(v), 'Escolaridade inválida'),
  curso: z.string().trim().max(120).optional().transform((v) => v || null),
  previsaoConclusao: z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use o formato AAAA-MM').optional().or(z.literal('')).transform((v) => v || null),
  experienciaResumo: z.string().trim().max(2000, 'No máximo 2000 caracteres').optional().transform((v) => v || null),
  disponibilidade: listaJson(4, chaves(DISPONIBILIDADES)).refine((v) => v.length >= 1, 'Marque ao menos um período'),
  linkedin: z.string().trim().max(200).optional().transform((v) => v || null),
  comoSoube: z.string().optional().transform((v) => (v && chaves(FONTES).includes(v) ? v : null)),
  aceiteLgpd: z.literal('true', { error: 'É preciso aceitar o termo de uso de dados' }),
  termoVersao: z.literal(TERMO_LGPD.versao, { error: 'O termo exibido está desatualizado. Recarregue a página e envie de novo.' }),
});

export async function receberCurriculo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const corpo = (req.body ?? {}) as Record<string, string>;

    // Campo armadilha: pessoa não vê, robô preenche. Responde como se tivesse dado certo.
    if (corpo.site) {
      log('honeypot preenchido, descartado', req.ip);
      res.status(200).json({ protocolo: gerarProtocolo(), reenvio: false });
      return;
    }

    const parsed = schemaEnvio.safeParse(corpo);
    if (!parsed.success) {
      throw new TalentoErro('Dados inválidos', 400, z.flattenError(parsed.error).fieldErrors);
    }
    const dados = parsed.data;
    if (dados.areasOutras.includes(dados.area)) dados.areasOutras = dados.areasOutras.filter((a) => a !== dados.area);

    const arquivo = req.file;
    if (!arquivo) throw new TalentoErro('Envie o currículo em PDF.', 400);
    if (detectarTipo(arquivo.buffer) !== 'application/pdf') throw new TalentoErro('O arquivo precisa ser um PDF.', 400);

    const quando = agora();
    const emailNorm = dados.email;
    const existente = await prisma.candidato.findFirst({
      where: { expiraEm: { gt: quando }, OR: [{ emailNorm }, { telefone: dados.telefone }] },
      orderBy: { ultimoEnvioEm: 'desc' },
    });

    const id = existente?.id ?? randomUUID();
    const storageKey = await gravarPdfNoStorage(`${PASTA_STORAGE}/${id}/curriculo-${randomUUID()}.pdf`, arquivo.buffer, 'talentos');
    const arquivoNome = nomePdfSeguro(arquivo.originalname, 'curriculo.pdf');

    const camposFicha = {
      nome: dados.nome, email: dados.email, emailNorm, telefone: dados.telefone, cidade: dados.cidade, uf: dados.uf,
      area: dados.area, areasOutras: JSON.stringify(dados.areasOutras), escolaridade: dados.escolaridade, curso: dados.curso,
      previsaoConclusao: dados.previsaoConclusao, experienciaResumo: dados.experienciaResumo,
      disponibilidade: JSON.stringify(dados.disponibilidade), linkedin: dados.linkedin, comoSoube: dados.comoSoube,
      arquivoNome, storageKey, sizeBytes: arquivo.size, sha256: sha256(arquivo.buffer),
      consentimentoEm: quando, consentimentoVersao: TERMO_LGPD.versao, ipEnvio: req.ip ?? null,
      ultimoEnvioEm: quando, expiraEm: mais12Meses(quando),
    };
    const atorCandidato = { id: null, nome: 'Candidato', email: dados.email };

    let protocolo: string;
    if (existente) {
      const ficha = await prisma.candidato.update({
        where: { id: existente.id },
        data: { ...camposFicha, reenvios: { increment: 1 }, ...(existente.status === 'ARQUIVADO' ? { status: 'NOVO' } : {}) },
      });
      await registrar(ficha.id, 'REENVIADO', atorCandidato, req.ip, `Reenvio nº ${ficha.reenvios}`);
      await apagarDoStorage(existente.storageKey, 'PDF anterior no reenvio');
      protocolo = ficha.protocolo;
      log(`reenvio ${protocolo} (${labelArea(ficha.area)})`);
    } else {
      protocolo = await protocoloLivre();
      await prisma.candidato.create({ data: { id, protocolo, ...camposFicha } });
      await registrar(id, 'RECEBIDO', atorCandidato, req.ip);
      log(`novo ${protocolo} (${labelArea(dados.area)})`);
    }

    void avisarAdminsDeCurriculo(dados.nome, labelArea(dados.area), `${dados.cidade}/${dados.uf}`, Boolean(existente));
    res.status(existente ? 200 : 201).json({ protocolo, reenvio: Boolean(existente) });
  } catch (err) { responderErro(err, res, next); }
}

/** Aviso só para ADMINs (decisão do dono), pelo modelo genérico já aprovado. */
async function avisarAdminsDeCurriculo(nome: string, area: string, local: string, reenvio: boolean): Promise<void> {
  try {
    const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true, phone: { not: null } }, select: { phone: true } });
    const assunto = reenvio ? 'Currículo atualizado no Banco de Talentos' : 'Novo currículo no Banco de Talentos';
    const detalhe = `${nome} — ${area} — ${local}. Veja em Banco de Talentos no portal.`.slice(0, 150);
    const texto = `📄 *${assunto}*\n${nome}\n${area} · ${local}\n${env.publicAppUrl}/talentos`;
    for (const admin of admins) void sendWhatsApp(admin.phone, tplAvisoPortal(texto, assunto, detalhe));
  } catch (err) {
    log('falha ao avisar admins:', err instanceof Error ? err.message : err);
  }
}

// ─── Interno ────────────────────────────────────────────────────────────────

type Expirados = 'ocultar' | 'incluir' | 'apenas';
interface Filtros { q?: string; area?: string; status?: string; favorito?: string; tag?: string; de?: string; ate?: string; expirados?: string; ordem?: string }

function montarWhere(f: Filtros, ref: Date): Prisma.CandidatoWhereInput {
  const and: Prisma.CandidatoWhereInput[] = [];
  const exp = (['ocultar', 'incluir', 'apenas'].includes(f.expirados ?? '') ? f.expirados : 'ocultar') as Expirados;
  if (exp === 'ocultar') and.push({ expiraEm: { gt: ref } });
  if (exp === 'apenas') and.push({ expiraEm: { lte: ref } });
  if (f.area) and.push({ area: f.area });
  if (f.status) {
    const lista = f.status.split(',').map((s) => s.trim()).filter((s) => (STATUS_CANDIDATO as readonly string[]).includes(s));
    if (lista.length) and.push({ status: { in: lista } });
  }
  if (f.favorito === '1' || f.favorito === 'true') and.push({ favorito: true });
  if (f.tag) and.push({ tags: { contains: `"${f.tag.trim()}"` } });
  if (f.de && /^\d{4}-\d{2}-\d{2}$/.test(f.de)) and.push({ createdAt: { gte: new Date(`${f.de}T00:00:00`) } });
  if (f.ate && /^\d{4}-\d{2}-\d{2}$/.test(f.ate)) and.push({ createdAt: { lte: new Date(`${f.ate}T23:59:59.999`) } });
  const q = f.q?.trim();
  if (q) {
    and.push({ OR: [
      { nome: { contains: q } }, { email: { contains: q } }, { telefone: { contains: q.replace(/\D/g, '') || q } },
      { cidade: { contains: q } }, { curso: { contains: q } }, { experienciaResumo: { contains: q } }, { protocolo: { contains: q.toUpperCase() } },
    ] });
  }
  return and.length ? { AND: and } : {};
}

export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const f = req.query as Filtros;
    const ref = agora();
    const where = montarWhere(f, ref);
    const orderBy: Prisma.CandidatoOrderByWithRelationInput = f.ordem === 'nome' ? { nome: 'asc' } : { ultimoEnvioEm: 'desc' };
    const [linhas, porStatusRaw] = await Promise.all([
      prisma.candidato.findMany({ where, select: camposPublicos, orderBy }),
      // Contagem por status com os mesmos filtros, menos o de status (para os chips da tela).
      prisma.candidato.groupBy({ by: ['status'], where: montarWhere({ ...f, status: undefined }, ref), _count: { _all: true } }),
    ]);
    const porStatus: Record<string, number> = Object.fromEntries(STATUS_CANDIDATO.map((s) => [s, 0]));
    for (const g of porStatusRaw) porStatus[g.status] = g._count._all;
    res.json({ itens: linhas.map((c) => serializar(c, ref)), total: linhas.length, porStatus });
  } catch (err) { next(err); }
}

async function fichaOu404(id: string) {
  const c = await prisma.candidato.findUnique({ where: { id } });
  if (!c) throw new TalentoErro('Candidato não encontrado', 404);
  return c;
}

export async function detalhe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    const c = await prisma.candidato.findUnique({ where: { id }, select: camposPublicos });
    if (!c) throw new TalentoErro('Candidato não encontrado', 404);
    const eventos = await prisma.candidatoEvento.findMany({
      where: { candidatoId: id }, orderBy: { createdAt: 'desc' },
      select: { id: true, tipo: true, detalhe: true, atorNome: true, atorEmail: true, createdAt: true },
    });
    res.json({ ...serializar(c), eventos });
  } catch (err) { responderErro(err, res, next); }
}

export async function baixarPdf(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const c = await fichaOu404(String(req.params.id));
    if (!(await storage.exists(c.storageKey))) throw new TalentoErro('Arquivo ausente no armazenamento', 410);
    await registrar(c.id, 'BAIXOU_PDF', atorDe(req), req.ip);
    entregarPdf(res, next, c.storageKey, c.arquivoNome, c.sizeBytes);
  } catch (err) { responderErro(err, res, next); }
}

const schemaPatch = z.object({
  status: z.enum(STATUS_CANDIDATO).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10, 'No máximo 10 etiquetas').optional(),
  favorito: z.boolean().optional(),
}).refine((v) => v.status !== undefined || v.tags !== undefined || v.favorito !== undefined, { message: 'Nada para alterar' });

export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = schemaPatch.safeParse(req.body ?? {});
    if (!parsed.success) throw new TalentoErro('Dados inválidos', 400, z.flattenError(parsed.error));
    const c = await fichaOu404(String(req.params.id));
    const ator = atorDe(req);
    const data: Prisma.CandidatoUpdateInput = {};
    const eventos: Array<[string, string]> = [];

    if (parsed.data.status !== undefined && parsed.data.status !== c.status) {
      data.status = parsed.data.status as StatusCandidato;
      eventos.push(['STATUS_ALTERADO', `${c.status} → ${parsed.data.status}`]);
    }
    if (parsed.data.tags !== undefined) {
      const tags = [...new Set(parsed.data.tags.map((t) => t.trim()).filter(Boolean))];
      if (JSON.stringify(tags) !== c.tags) { data.tags = JSON.stringify(tags); eventos.push(['TAGS_ALTERADAS', tags.join(', ') || '(sem etiquetas)']); }
    }
    if (parsed.data.favorito !== undefined && parsed.data.favorito !== c.favorito) {
      data.favorito = parsed.data.favorito;
      eventos.push(['FAVORITO', parsed.data.favorito ? 'marcado' : 'desmarcado']);
    }

    const atualizado = Object.keys(data).length
      ? await prisma.candidato.update({ where: { id: c.id }, data, select: camposPublicos })
      : await prisma.candidato.findUniqueOrThrow({ where: { id: c.id }, select: camposPublicos });
    for (const [tipo, detalhe] of eventos) await registrar(c.id, tipo, ator, req.ip, detalhe);
    res.json(serializar(atualizado));
  } catch (err) { responderErro(err, res, next); }
}

const schemaAnotacao = z.object({ texto: z.string().trim().min(1, 'Escreva a anotação').max(2000) });

export async function anotar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = schemaAnotacao.safeParse(req.body ?? {});
    if (!parsed.success) throw new TalentoErro('Dados inválidos', 400, z.flattenError(parsed.error).fieldErrors);
    const c = await fichaOu404(String(req.params.id));
    const ev = await registrar(c.id, 'ANOTACAO', atorDe(req), req.ip, parsed.data.texto);
    res.status(201).json({ id: ev.id, tipo: ev.tipo, detalhe: ev.detalhe, atorNome: ev.atorNome, atorEmail: ev.atorEmail, createdAt: ev.createdAt });
  } catch (err) { responderErro(err, res, next); }
}

export async function excluir(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const c = await fichaOu404(String(req.params.id));
    await apagarDoStorage(c.storageKey, 'exclusão pelo ADMIN');
    await prisma.candidato.delete({ where: { id: c.id } }); // eventos saem em cascata
    log(`EXCLUÍDO ${c.protocolo} por ${req.user!.email}`);
    res.status(204).end();
  } catch (err) { responderErro(err, res, next); }
}

export async function excluirExpirados(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const expirados = await prisma.candidato.findMany({ where: { expiraEm: { lte: agora() } }, select: { id: true, protocolo: true, storageKey: true } });
    for (const c of expirados) await apagarDoStorage(c.storageKey, 'expurgo de expirados');
    await prisma.candidato.deleteMany({ where: { id: { in: expirados.map((c) => c.id) } } });
    log(`EXPURGO de ${expirados.length} expirado(s) por ${req.user!.email}`);
    res.json({ apagados: expirados.length });
  } catch (err) { next(err); }
}

const dataBr = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const celula = (v: unknown) => { const s = v == null ? '' : String(v); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function exportarCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const f = req.query as Filtros;
    const ref = agora();
    const linhas = await prisma.candidato.findMany({ where: montarWhere(f, ref), select: camposPublicos, orderBy: { ultimoEnvioEm: 'desc' } });
    const cabecalho = ['Protocolo', 'Nome', 'E-mail', 'Telefone', 'Cidade', 'UF', 'Área', 'Outras áreas', 'Escolaridade', 'Curso',
      'Previsão de conclusão', 'Disponibilidade', 'LinkedIn', 'Como soube', 'Status', 'Favorito', 'Etiquetas', 'Reenvios', 'Recebido em', 'Último envio', 'Expira em', 'Expirado'];
    const corpo = linhas.map((c) => {
      const s = serializar(c, ref);
      return [s.protocolo, s.nome, s.email, s.telefone, s.cidade, s.uf, s.areaLabel, s.areasOutrasLabels.join(', '), s.escolaridadeLabel, s.curso,
        s.previsaoConclusao, s.disponibilidadeLabels.join(', '), s.linkedin, s.comoSoubeLabel, s.status, s.favorito ? 'Sim' : 'Não', s.tags.join(', '),
        s.reenvios, dataBr(s.createdAt), dataBr(s.ultimoEnvioEm), dataBr(s.expiraEm), s.expirado ? 'Sim' : 'Não'].map(celula).join(';');
    });
    const csv = `﻿${cabecalho.join(';')}\n${corpo.join('\n')}\n`;
    log(`EXPORT CSV (${linhas.length} linhas) por ${req.user!.email}`, JSON.stringify(f));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="banco-talentos-${ref.toISOString().slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(csv);
  } catch (err) { next(err); }
}
