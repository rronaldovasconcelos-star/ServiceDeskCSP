import type { AxiosProgressEvent } from 'axios';
import api from './api';

// ─── Tipos (espelham backend/src/modules/talentos) ─────────────────────────

export type StatusCandidato = 'NOVO' | 'EM_ANALISE' | 'ENTREVISTA' | 'APROVADO' | 'REPROVADO' | 'ARQUIVADO';
export const STATUS_CANDIDATO: StatusCandidato[] = ['NOVO', 'EM_ANALISE', 'ENTREVISTA', 'APROVADO', 'REPROVADO', 'ARQUIVADO'];

export const STATUS_LABELS: Record<StatusCandidato, string> = {
  NOVO: 'Novo',
  EM_ANALISE: 'Em análise',
  ENTREVISTA: 'Entrevista',
  APROVADO: 'Aprovado',
  REPROVADO: 'Reprovado',
  ARQUIVADO: 'Arquivado',
};

export const STATUS_PILL: Record<StatusCandidato, string> = {
  NOVO: 'pill-electric',
  EM_ANALISE: 'pill-amber',
  ENTREVISTA: 'pill-violet',
  APROVADO: 'pill-teal',
  REPROVADO: 'pill-coral',
  ARQUIVADO: 'pill-muted',
};

export interface OpcaoCatalogo { key: string; label: string }
export interface OpcaoArea extends OpcaoCatalogo { grupo: 'PEDAGOGICO' | 'ADMINISTRATIVO'; grupoLabel: string }

export interface OpcoesTalentos {
  areas: OpcaoArea[];
  escolaridades: OpcaoCatalogo[];
  escolaridadesCursando: string[];
  disponibilidades: OpcaoCatalogo[];
  fontes: OpcaoCatalogo[];
  ufs: string[];
  termo: { versao: string; titulo: string; texto: string };
  limitePdfMb: number;
  retencaoMeses: number;
}

export interface Candidato {
  id: string;
  protocolo: string;
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  uf: string;
  area: string;
  areaLabel: string;
  areasOutras: string[];
  areasOutrasLabels: string[];
  escolaridade: string;
  escolaridadeLabel: string;
  curso: string | null;
  previsaoConclusao: string | null;
  experienciaResumo: string | null;
  disponibilidade: string[];
  disponibilidadeLabels: string[];
  linkedin: string | null;
  comoSoube: string | null;
  comoSoubeLabel: string | null;
  arquivoNome: string;
  sizeBytes: number;
  consentimentoEm: string;
  consentimentoVersao: string;
  status: StatusCandidato;
  favorito: boolean;
  tags: string[];
  reenvios: number;
  ultimoEnvioEm: string;
  expiraEm: string;
  expirado: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TipoEvento = 'RECEBIDO' | 'REENVIADO' | 'STATUS_ALTERADO' | 'TAGS_ALTERADAS' | 'FAVORITO' | 'ANOTACAO' | 'BAIXOU_PDF';
export interface CandidatoEvento {
  id: string;
  tipo: TipoEvento | string;
  detalhe: string | null;
  atorNome: string;
  atorEmail: string | null;
  createdAt: string;
}
export interface CandidatoDetalhe extends Candidato { eventos: CandidatoEvento[] }

export const EVENTO_LABEL: Record<string, string> = {
  RECEBIDO: 'enviou o currículo',
  REENVIADO: 'reenviou o currículo',
  STATUS_ALTERADO: 'mudou a situação',
  TAGS_ALTERADAS: 'alterou as etiquetas',
  FAVORITO: 'favorito',
  ANOTACAO: 'anotou',
  BAIXOU_PDF: 'baixou o currículo',
};

export type Expirados = 'ocultar' | 'incluir' | 'apenas';
export interface FiltrosTalentos {
  q?: string;
  area?: string;
  status?: StatusCandidato | '';
  favorito?: boolean;
  tag?: string;
  de?: string;
  ate?: string;
  expirados?: Expirados;
  ordem?: 'recentes' | 'nome';
}
export interface ListaTalentos { itens: Candidato[]; total: number; porStatus: Record<StatusCandidato, number> }

/** Link público divulgado pelo atendimento do colégio e no QR code. */
export const CAMINHO_PUBLICO = '/trabalhe-conosco';
export const linkPublico = () => `${window.location.origin}${CAMINHO_PUBLICO}`;

// ─── Público ───────────────────────────────────────────────────────────────

let cacheOpcoes: Promise<OpcoesTalentos> | null = null;
/** Opções do formulário (catálogo do backend). Uma chamada por sessão. */
export function opcoes(): Promise<OpcoesTalentos> {
  if (!cacheOpcoes) {
    cacheOpcoes = api.get<OpcoesTalentos>('/talentos/publico/opcoes').then((r) => r.data).catch((err) => { cacheOpcoes = null; throw err; });
  }
  return cacheOpcoes;
}

export interface RespostaEnvio { protocolo: string; reenvio: boolean }
export async function enviarCurriculoPublico(form: FormData, onProgress?: (pct: number) => void): Promise<RespostaEnvio> {
  const r = await api.post<RespostaEnvio>('/talentos/publico', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e: AxiosProgressEvent) => { if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100)); },
  });
  return r.data;
}

// ─── Interno ───────────────────────────────────────────────────────────────

function params(f: FiltrosTalentos): Record<string, string> {
  const p: Record<string, string> = {};
  if (f.q?.trim()) p.q = f.q.trim();
  if (f.area) p.area = f.area;
  if (f.status) p.status = f.status;
  if (f.favorito) p.favorito = '1';
  if (f.tag) p.tag = f.tag;
  if (f.de) p.de = f.de;
  if (f.ate) p.ate = f.ate;
  if (f.expirados && f.expirados !== 'ocultar') p.expirados = f.expirados;
  if (f.ordem && f.ordem !== 'recentes') p.ordem = f.ordem;
  return p;
}

export async function listar(f: FiltrosTalentos): Promise<ListaTalentos> {
  return (await api.get<ListaTalentos>('/talentos', { params: params(f) })).data;
}

export async function detalhe(id: string): Promise<CandidatoDetalhe> {
  return (await api.get<CandidatoDetalhe>(`/talentos/${id}`)).data;
}

/** Baixa um arquivo de rota autenticada (o token vai no header, então não dá para usar link direto). */
async function baixarBlob(rota: string, nome: string, parametros?: Record<string, string>): Promise<void> {
  const res = await api.get(rota, { responseType: 'blob', params: parametros });
  const url = window.URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export function baixarPdf(c: Pick<Candidato, 'id' | 'arquivoNome' | 'nome'>): Promise<void> {
  return baixarBlob(`/talentos/${c.id}/pdf`, c.arquivoNome || `${c.nome}.pdf`);
}

export function exportarCsv(f: FiltrosTalentos): Promise<void> {
  return baixarBlob('/talentos/export.csv', `banco-talentos-${new Date().toISOString().slice(0, 10)}.csv`, params(f));
}

export interface PatchCandidato { status?: StatusCandidato; tags?: string[]; favorito?: boolean }
export async function atualizar(id: string, patch: PatchCandidato): Promise<Candidato> {
  return (await api.patch<Candidato>(`/talentos/${id}`, patch)).data;
}

export async function anotar(id: string, texto: string): Promise<CandidatoEvento> {
  return (await api.post<CandidatoEvento>(`/talentos/${id}/anotacoes`, { texto })).data;
}

export async function excluir(id: string): Promise<void> {
  await api.delete(`/talentos/${id}`);
}

export async function excluirExpirados(): Promise<number> {
  return (await api.delete<{ apagados: number }>('/talentos/expirados')).data.apagados;
}

// ─── Utilitários de exibição ───────────────────────────────────────────────

export function formatarTelefone(digitos: string): string {
  const d = digitos.replace(/\D/g, '');
  const local = d.startsWith('55') && d.length >= 12 ? d.slice(2) : d;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return digitos;
}
export const linkWhatsApp = (digitos: string) => `https://wa.me/${digitos.replace(/\D/g, '')}`;
export const formatarTamanho = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
/** Dias até expirar (negativo = já expirou). */
export const diasParaExpirar = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
