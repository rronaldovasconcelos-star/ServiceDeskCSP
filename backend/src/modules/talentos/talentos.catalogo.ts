/**
 * Catálogo do Banco de Talentos: áreas, escolaridade, disponibilidade, fontes,
 * status e termo de uso de dados. Vive SÓ no backend e é servido à página
 * pública por GET /api/talentos/publico/opcoes — o banco guarda a chave.
 *
 * Catálogo só cresce: para tirar uma área do formulário, marque `ativa: false`
 * (o rótulo continua para as fichas antigas). Não renomeie chaves.
 */

export const MODULO_TALENTOS = 'talentos';
export const LIMITE_PDF_MB = 10;
export const RETENCAO_MESES = 12;
export const PASTA_STORAGE = 'BancoTalentos';

export type GrupoArea = 'PEDAGOGICO' | 'ADMINISTRATIVO';
export interface Area { key: string; label: string; grupo: GrupoArea; ativa: boolean }

export const GRUPOS_AREA: Record<GrupoArea, string> = {
  PEDAGOGICO: 'Pedagógico',
  ADMINISTRATIVO: 'Administrativo e apoio',
};

export const AREAS: readonly Area[] = [
  { key: 'PROF_INFANTIL', label: 'Professor(a) — Educação Infantil', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'PROF_FUND1', label: 'Professor(a) — Fundamental I (1º ao 5º ano)', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'PROF_FUND2', label: 'Professor(a) — Fundamental II (6º ao 9º ano)', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'PROF_INGLES', label: 'Professor(a) — Inglês / Bilíngue', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'PROF_EDFISICA', label: 'Professor(a) — Educação Física', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'PROF_ARTES', label: 'Professor(a) — Artes / Música', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'AUXILIAR_SALA', label: 'Auxiliar de sala', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'MONITOR_INTEGRAL', label: 'Monitor(a) de período integral', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'COORDENACAO', label: 'Coordenação pedagógica', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'ORIENTACAO', label: 'Orientação educacional / Psicologia escolar', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'AEE', label: 'Atendimento Educacional Especializado (AEE)', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'BIBLIOTECA', label: 'Biblioteca', grupo: 'PEDAGOGICO', ativa: true },
  { key: 'SECRETARIA', label: 'Secretaria escolar', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'RECEPCAO', label: 'Recepção / Atendimento', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'FINANCEIRO', label: 'Financeiro', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'RH', label: 'Recursos Humanos / Departamento pessoal', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'MARKETING', label: 'Marketing / Comunicação', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'TI', label: 'TI / Suporte', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'MANUTENCAO', label: 'Manutenção', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'LIMPEZA', label: 'Limpeza / Serviços gerais', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'PORTARIA', label: 'Portaria / Segurança', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'COZINHA', label: 'Cozinha / Cantina / Nutrição', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'ENFERMAGEM', label: 'Enfermagem', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'ESTAGIO', label: 'Estágio (qualquer área)', grupo: 'ADMINISTRATIVO', ativa: true },
  { key: 'OUTRA', label: 'Outra', grupo: 'ADMINISTRATIVO', ativa: true },
];

export const ESCOLARIDADES = [
  { key: 'FUNDAMENTAL', label: 'Ensino Fundamental' },
  { key: 'MEDIO', label: 'Ensino Médio' },
  { key: 'TECNICO', label: 'Curso técnico' },
  { key: 'SUPERIOR_CURSANDO', label: 'Superior — cursando' },
  { key: 'SUPERIOR_COMPLETO', label: 'Superior completo' },
  { key: 'POS', label: 'Pós-graduação / Especialização' },
  { key: 'MESTRADO_DOUTORADO', label: 'Mestrado ou Doutorado' },
] as const;

/** Escolaridades em que faz sentido pedir a previsão de conclusão. */
export const ESCOLARIDADES_CURSANDO: readonly string[] = ['TECNICO', 'SUPERIOR_CURSANDO'];

export const DISPONIBILIDADES = [
  { key: 'MANHA', label: 'Manhã' },
  { key: 'TARDE', label: 'Tarde' },
  { key: 'NOITE', label: 'Noite' },
  { key: 'INTEGRAL', label: 'Período integral' },
] as const;

export const FONTES = [
  { key: 'AGENTE_IA', label: 'Atendimento do colégio no WhatsApp' },
  { key: 'SITE', label: 'Site do colégio' },
  { key: 'REDES_SOCIAIS', label: 'Instagram / redes sociais' },
  { key: 'INDICACAO', label: 'Indicação de alguém' },
  { key: 'OUTRO', label: 'Outro' },
] as const;

export const STATUS_CANDIDATO = ['NOVO', 'EM_ANALISE', 'ENTREVISTA', 'APROVADO', 'REPROVADO', 'ARQUIVADO'] as const;
export type StatusCandidato = (typeof STATUS_CANDIDATO)[number];
export const STATUS_LABELS: Record<StatusCandidato, string> = {
  NOVO: 'Novo',
  EM_ANALISE: 'Em análise',
  ENTREVISTA: 'Entrevista',
  APROVADO: 'Aprovado',
  REPROVADO: 'Reprovado',
  ARQUIVADO: 'Arquivado',
};

export const UFS: readonly string[] = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR',
  'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

/**
 * Termo de uso de dados mostrado ao candidato. Mudou o texto → mude a versão:
 * o formulário envia a versão que exibiu e o backend recusa versão antiga.
 */
export const TERMO_LGPD = {
  versao: '2026-12',
  titulo: 'Uso dos seus dados',
  texto:
    'Os dados e o currículo enviados serão usados pelo Colégio Santa Paula exclusivamente para ' +
    `processos seletivos de vagas de trabalho, e ficarão guardados por ${RETENCAO_MESES} meses a contar do ` +
    'último envio. Depois desse prazo deixam de ser consultados e podem ser apagados. Você pode pedir a ' +
    'atualização ou a exclusão dos seus dados a qualquer momento pelo atendimento do colégio. ' +
    'Base legal: Lei nº 13.709/2018 (LGPD), art. 7º, I (consentimento).',
};

const areaPorKey = new Map(AREAS.map((a) => [a.key, a]));
export const labelArea = (key: string): string => areaPorKey.get(key)?.label ?? key;
export const ehAreaAtiva = (key: string): boolean => areaPorKey.get(key)?.ativa === true;
export const labelEscolaridade = (key: string): string => ESCOLARIDADES.find((e) => e.key === key)?.label ?? key;
export const labelDisponibilidade = (key: string): string => DISPONIBILIDADES.find((d) => d.key === key)?.label ?? key;
export const labelFonte = (key: string): string => FONTES.find((f) => f.key === key)?.label ?? key;

/** O que a página pública precisa para montar o formulário. */
export function opcoesPublicas() {
  return {
    areas: AREAS.filter((a) => a.ativa).map(({ key, label, grupo }) => ({ key, label, grupo, grupoLabel: GRUPOS_AREA[grupo] })),
    escolaridades: ESCOLARIDADES,
    escolaridadesCursando: ESCOLARIDADES_CURSANDO,
    disponibilidades: DISPONIBILIDADES,
    fontes: FONTES,
    ufs: UFS,
    termo: TERMO_LGPD,
    limitePdfMb: LIMITE_PDF_MB,
    retencaoMeses: RETENCAO_MESES,
  };
}
