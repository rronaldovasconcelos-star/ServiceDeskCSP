import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Download, ExternalLink, Mail, MessageCircle, Plus, Star, Trash2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { Button, Card, Field, Notice } from '../components/ui';
import { CandidatoStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../lib/dates';
import { mensagemDeErro } from '../lib/beneficios';
import {
  anotar, atualizar, baixarPdf, detalhe, excluir, formatarTamanho, formatarTelefone, linkWhatsApp, diasParaExpirar,
  EVENTO_LABEL, STATUS_CANDIDATO, STATUS_LABELS,
  type CandidatoDetalhe, type StatusCandidato,
} from '../lib/talentos';

const data = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : '—');
const MAX_TAGS = 10;
/** Detalhe do evento legível: "NOVO → EM_ANALISE" vira "Novo → Em análise". */
const detalheLegivel = (tipo: string, detalhe: string | null) =>
  tipo === 'STATUS_ALTERADO' && detalhe
    ? detalhe.split(' → ').map((s) => STATUS_LABELS[s as StatusCandidato] ?? s).join(' → ')
    : detalhe;

/** Ficha do candidato: contato, perfil, currículo, gestão (situação, favorito, etiquetas), anotações e histórico. */
export default function TalentoDetalhePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const ehAdmin = user?.role === 'ADMIN';

  const [c, setC] = useState<CandidatoDetalhe | null>(null);
  const [loadError, setLoadError] = useState<'nao-encontrado' | 'erro' | null>(null);
  const [versao, setVersao] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');
  const [novaTag, setNovaTag] = useState('');
  const [anotacao, setAnotacao] = useState('');
  const [anotacaoErro, setAnotacaoErro] = useState('');

  useEffect(() => {
    let vivo = true;
    detalhe(id)
      .then((r) => { if (vivo) { setC(r); setLoadError(null); } })
      .catch((err) => { if (vivo) setLoadError((err as { response?: { status?: number } })?.response?.status === 404 ? 'nao-encontrado' : 'erro'); });
    return () => { vivo = false; };
  }, [id, versao]);

  const recarregar = () => setVersao((v) => v + 1);

  const acao = async (chave: string, fn: () => Promise<void>, erroPadrao: string, recarregarDepois = true) => {
    setBusy(chave);
    setPageError('');
    try { await fn(); if (recarregarDepois) recarregar(); } catch (err) { setPageError(mensagemDeErro(err, erroPadrao)); } finally { setBusy(null); }
  };

  const mudarStatus = (status: StatusCandidato) => { if (c && status !== c.status) void acao('status', async () => { await atualizar(c.id, { status }); }, 'Não foi possível mudar a situação.'); };
  const alternarFavorito = () => { if (c) void acao('fav', async () => { await atualizar(c.id, { favorito: !c.favorito }); }, 'Não foi possível marcar o favorito.'); };
  const salvarTags = (tags: string[]) => { if (c) void acao('tags', async () => { await atualizar(c.id, { tags }); }, 'Não foi possível salvar as etiquetas.'); };
  const adicionarTag = (ev: { preventDefault(): void }) => {
    ev.preventDefault();
    if (!c) return;
    const t = novaTag.trim().slice(0, 30);
    if (!t || c.tags.includes(t)) { setNovaTag(''); return; }
    if (c.tags.length >= MAX_TAGS) { setPageError(`No máximo ${MAX_TAGS} etiquetas.`); return; }
    setNovaTag('');
    salvarTags([...c.tags, t]);
  };
  const removerTag = (t: string) => { if (c) salvarTags(c.tags.filter((x) => x !== t)); };

  const enviarAnotacao = (ev: { preventDefault(): void }) => {
    ev.preventDefault();
    if (!c) return;
    if (anotacao.trim().length < 1) { setAnotacaoErro('Escreva a anotação.'); return; }
    setAnotacaoErro('');
    const texto = anotacao.trim();
    void acao('anotar', async () => { await anotar(c.id, texto); setAnotacao(''); }, 'Não foi possível salvar a anotação.');
  };

  const apagar = () => {
    if (!c) return;
    if (!window.confirm(`Apagar de vez o currículo de ${c.nome}? O arquivo e o histórico são apagados e não há como desfazer.`)) return;
    void acao('excluir', async () => { await excluir(c.id); navigate('/talentos', { replace: true }); }, 'Não foi possível apagar.', false);
  };

  if (loadError === 'nao-encontrado') {
    return (
      <>
        <PageHeader title="Candidato não encontrado" backTo="/talentos" backLabel="Banco de Talentos" />
        <main className="page-body"><Notice kind="warning">Esta ficha não existe mais. Pode ter sido apagada.</Notice></main>
      </>
    );
  }
  if (loadError === 'erro') {
    return (
      <>
        <PageHeader title="Banco de Talentos" backTo="/talentos" />
        <main className="page-body"><Notice kind="danger" actions={<Button size="sm" variant="secondary" onClick={recarregar}>Tentar novamente</Button>}>Não foi possível carregar a ficha.</Notice></main>
      </>
    );
  }
  if (!c) {
    return (
      <>
        <PageHeader title="Carregando…" backTo="/talentos" backLabel="Banco de Talentos" />
        <main className="page-body stack"><div className="skeleton h-[160px]" aria-busy="true" /><div className="skeleton h-[220px]" /></main>
      </>
    );
  }

  const dias = diasParaExpirar(c.expiraEm);

  return (
    <>
      <PageHeader
        title={c.nome}
        backTo="/talentos"
        backLabel="Banco de Talentos"
        meta={(
          <div className="row flex-wrap">
            <CandidatoStatusBadge status={c.status} />
            {c.expirado ? <span className="pill pill-coral">Expirado</span> : dias <= 30 ? <span className="pill pill-amber">Expira em {dias} dia(s)</span> : null}
            {c.reenvios > 0 && <span className="pill pill-muted">reenviou ×{c.reenvios}</span>}
            <span className="muted text-xs">{c.protocolo}</span>
          </div>
        )}
        description={`${c.areaLabel} · ${c.cidade}/${c.uf} · recebido em ${data(c.ultimoEnvioEm)} · válido até ${new Date(c.expiraEm).toLocaleDateString('pt-BR')}`}
        actions={(
          <div className="row flex-wrap">
            <Button variant={c.favorito ? 'secondary' : 'ghost'} icon={<Star size={16} fill={c.favorito ? 'currentColor' : 'none'} />} onClick={alternarFavorito} loading={busy === 'fav'} aria-pressed={c.favorito}>
              {c.favorito ? 'Favorito' : 'Favoritar'}
            </Button>
            <Button variant="primary" icon={<Download size={16} />} onClick={() => acao('pdf', () => baixarPdf(c), 'Não foi possível baixar o currículo.', true)} loading={busy === 'pdf'}>
              Baixar currículo
            </Button>
            {ehAdmin && <Button variant="danger" icon={<Trash2 size={16} />} onClick={apagar} loading={busy === 'excluir'}>Apagar</Button>}
          </div>
        )}
      />

      <main className="page-body stack">
        {pageError && <Notice kind="danger" onClose={() => setPageError('')}>{pageError}</Notice>}
        {c.expirado && (
          <Notice kind="warning" title="Currículo expirado">
            Passaram-se os {Math.round((new Date(c.expiraEm).getTime() - new Date(c.ultimoEnvioEm).getTime()) / 86_400_000 / 30)} meses de guarda aceitos pelo candidato. Ele some da lista por padrão; só o administrador pode apagá-lo.
          </Notice>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="stack lg:col-span-2">
            <Card title="Contato">
              <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <dt className="muted text-xs">E-mail</dt>
                  <dd><a href={`mailto:${c.email}`} className="hover:underline inline-flex items-center gap-1"><Mail size={14} aria-hidden="true" />{c.email}</a></dd>
                </div>
                <div>
                  <dt className="muted text-xs">WhatsApp</dt>
                  <dd><a href={linkWhatsApp(c.telefone)} target="_blank" rel="noopener noreferrer" className="hover:underline inline-flex items-center gap-1"><MessageCircle size={14} aria-hidden="true" />{formatarTelefone(c.telefone)}<span className="sr-only"> (abre em nova aba)</span></a></dd>
                </div>
                <div><dt className="muted text-xs">Cidade</dt><dd>{c.cidade}/{c.uf}</dd></div>
                {c.linkedin && (
                  <div>
                    <dt className="muted text-xs">LinkedIn / Lattes</dt>
                    <dd><a href={c.linkedin.startsWith('http') ? c.linkedin : `https://${c.linkedin}`} target="_blank" rel="noopener noreferrer" className="hover:underline inline-flex items-center gap-1 break-all"><ExternalLink size={14} aria-hidden="true" />{c.linkedin}</a></dd>
                  </div>
                )}
              </dl>
            </Card>

            <Card title="Perfil">
              <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                <div><dt className="muted text-xs">Área principal</dt><dd>{c.areaLabel}</dd></div>
                <div><dt className="muted text-xs">Outras áreas</dt><dd>{c.areasOutrasLabels.length ? c.areasOutrasLabels.join(', ') : '—'}</dd></div>
                <div><dt className="muted text-xs">Escolaridade</dt><dd>{c.escolaridadeLabel}{c.previsaoConclusao ? ` (conclusão ${c.previsaoConclusao.split('-').reverse().join('/')})` : ''}</dd></div>
                <div><dt className="muted text-xs">Curso / formação</dt><dd>{c.curso ?? '—'}</dd></div>
                <div><dt className="muted text-xs">Disponibilidade</dt><dd>{c.disponibilidadeLabels.join(', ') || '—'}</dd></div>
                <div><dt className="muted text-xs">Como soube</dt><dd>{c.comoSoubeLabel ?? '—'}</dd></div>
              </dl>
              {c.experienciaResumo && (
                <div className="mt-4">
                  <p className="muted text-xs">Resumo da experiência</p>
                  <p className="text-sm whitespace-pre-wrap">{c.experienciaResumo}</p>
                </div>
              )}
            </Card>

            <Card title="Currículo">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <p className="font-medium break-all">{c.arquivoNome}</p>
                  <p className="muted text-xs">{formatarTamanho(c.sizeBytes)} · enviado em {data(c.ultimoEnvioEm)} · termo aceito em {data(c.consentimentoEm)} (v. {c.consentimentoVersao})</p>
                </div>
                <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={() => acao('pdf2', () => baixarPdf(c), 'Não foi possível baixar o currículo.', true)} loading={busy === 'pdf2'}>Baixar PDF</Button>
              </div>
            </Card>

            <Card title="Anotações internas">
              <form onSubmit={enviarAnotacao} className="stack">
                <Field label="Nova anotação" error={anotacaoErro || undefined} hint="Só a equipe vê. Fica no histórico com seu nome e a data.">
                  {(ctl) => <textarea {...ctl} value={anotacao} onChange={(e) => setAnotacao(e.target.value)} rows={3} maxLength={2000} className="field" placeholder="Ex.: Ligar na segunda para agendar entrevista." />}
                </Field>
                <div className="form-actions"><Button type="submit" variant="secondary" size="sm" icon={<Plus size={14} />} loading={busy === 'anotar'}>Anotar</Button></div>
              </form>
            </Card>
          </div>

          <div className="stack">
            <Card title="Gestão">
              <div className="stack">
                <Field label="Situação">
                  {(ctl) => (
                    <select {...ctl} value={c.status} onChange={(e) => mudarStatus(e.target.value as StatusCandidato)} disabled={busy === 'status'} className="field">
                      {STATUS_CANDIDATO.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                    </select>
                  )}
                </Field>
                <Field label="Etiquetas" hint={`Até ${MAX_TAGS}. Enter para adicionar.`}>
                  {(ctl) => (
                    <div className="stack">
                      {c.tags.length > 0 && (
                        <div className="tag-list">
                          {c.tags.map((t) => (
                            <span key={t} className="tag-chip">
                              {t}
                              <button type="button" onClick={() => removerTag(t)} aria-label={`Remover etiqueta ${t}`} disabled={busy === 'tags'}><X size={12} /></button>
                            </span>
                          ))}
                        </div>
                      )}
                      <form onSubmit={adicionarTag} className="row">
                        <input {...ctl} value={novaTag} onChange={(e) => setNovaTag(e.target.value)} maxLength={30} className="field" placeholder="ex.: inglês fluente" />
                        <Button type="submit" variant="secondary" size="sm" loading={busy === 'tags'}>Adicionar</Button>
                      </form>
                    </div>
                  )}
                </Field>
              </div>
            </Card>

            <Card title="Histórico">
              {c.eventos.length === 0 ? <p className="muted text-sm">Sem eventos.</p> : (
                <ol className="stack text-sm">
                  {c.eventos.map((e) => (
                    <li key={e.id} className="border-l-2 border-(--line) pl-3">
                      <p><span className="font-medium">{e.atorNome}</span> {EVENTO_LABEL[e.tipo] ?? e.tipo.toLowerCase()}</p>
                      {e.detalhe && <p className={e.tipo === 'ANOTACAO' ? 'whitespace-pre-wrap' : 'muted'}>{detalheLegivel(e.tipo, e.detalhe)}</p>}
                      <p className="muted text-xs">{data(e.createdAt)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
