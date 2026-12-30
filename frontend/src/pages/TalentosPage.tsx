import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Download, QrCode, Search, Star, Trash2, UserSearch, X } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { Button, EmptyState, Field, Modal, Notice, Table } from '../components/ui';
import { CandidatoStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../lib/dates';
import { mensagemDeErro } from '../lib/beneficios';
import {
  atualizar, excluirExpirados, exportarCsv, listar, opcoes, linkPublico, diasParaExpirar, formatarTelefone,
  STATUS_CANDIDATO, STATUS_LABELS,
  type Candidato, type Expirados, type FiltrosTalentos, type ListaTalentos, type OpcoesTalentos, type StatusCandidato,
} from '../lib/talentos';

/** Lista do Banco de Talentos: só para quem tem o módulo `talentos` (ADMIN sempre). */
export default function TalentosPage() {
  const { user } = useAuth();
  const ehAdmin = user?.role === 'ADMIN';

  const [opts, setOpts] = useState<OpcoesTalentos | null>(null);
  const [lista, setLista] = useState<ListaTalentos | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [versao, setVersao] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');
  const [aviso, setAviso] = useState('');
  const [divulgar, setDivulgar] = useState(false);
  const [copiado, setCopiado] = useState(false);

  // Filtros
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState<StatusCandidato | ''>('');
  const [favorito, setFavorito] = useState(false);
  const [tag, setTag] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [expirados, setExpirados] = useState<Expirados>('ocultar');
  const [ordem, setOrdem] = useState<'recentes' | 'nome'>('recentes');

  const filtros: FiltrosTalentos = useMemo(() => ({ q, area, status, favorito, tag, de, ate, expirados, ordem }), [q, area, status, favorito, tag, de, ate, expirados, ordem]);
  const temFiltro = Boolean(q || area || status || favorito || tag || de || ate || expirados !== 'ocultar');

  useEffect(() => { opcoes().then(setOpts).catch(() => undefined); }, []);

  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => {
      listar(filtros)
        .then((r) => { if (vivo) { setLista(r); setLoadError(false); } })
        .catch(() => { if (vivo) setLoadError(true); });
    }, q ? 300 : 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [filtros, q, versao]);

  const recarregar = () => { setLoadError(false); setVersao((v) => v + 1); };
  const limpar = () => { setQ(''); setArea(''); setStatus(''); setFavorito(false); setTag(''); setDe(''); setAte(''); setExpirados('ocultar'); };

  const acao = async (chave: string, fn: () => Promise<void>, erroPadrao: string, recarregarDepois = true) => {
    setBusy(chave);
    setPageError('');
    try { await fn(); if (recarregarDepois) recarregar(); } catch (err) { setPageError(mensagemDeErro(err, erroPadrao)); } finally { setBusy(null); }
  };

  const alternarFavorito = (c: Candidato) => acao(`fav-${c.id}`, async () => {
    const novo = await atualizar(c.id, { favorito: !c.favorito });
    setLista((l) => (l ? { ...l, itens: l.itens.map((x) => (x.id === c.id ? { ...x, favorito: novo.favorito } : x)) } : l));
  }, 'Não foi possível marcar o favorito.', false);

  const apagarExpirados = () => {
    const n = lista?.itens.length ?? 0;
    if (!window.confirm(`Apagar de vez ${n} currículo(s) expirado(s)? Os arquivos também são apagados e não há como desfazer.`)) return;
    void acao('expurgo', async () => { const apagados = await excluirExpirados(); setAviso(`${apagados} currículo(s) expirado(s) apagado(s).`); }, 'Não foi possível apagar os expirados.');
  };

  const copiarLink = async () => {
    try { await navigator.clipboard.writeText(linkPublico()); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { setCopiado(false); }
  };

  const itens = lista?.itens ?? [];
  const porStatus = lista?.porStatus;

  const validade = (c: Candidato) => {
    if (c.expirado) return <span className="pill pill-coral">Expirado</span>;
    const d = diasParaExpirar(c.expiraEm);
    return d <= 30 ? <span className="pill pill-amber">Expira em {d} d</span> : null;
  };

  const estrela = (c: Candidato) => (
    <button
      type="button"
      className={`fav-btn${c.favorito ? ' on' : ''}`}
      onClick={() => alternarFavorito(c)}
      disabled={busy === `fav-${c.id}`}
      aria-pressed={c.favorito}
      aria-label={c.favorito ? `Tirar ${c.nome} dos favoritos` : `Marcar ${c.nome} como favorito`}
    >
      <Star size={16} fill={c.favorito ? 'currentColor' : 'none'} />
    </button>
  );

  const cabecalho = (
    <tr>
      <th><span className="sr-only">Favorito</span></th>
      <th>Candidato</th>
      <th>Área</th>
      <th>Cidade</th>
      <th>Escolaridade</th>
      <th>Situação</th>
      <th>Recebido</th>
    </tr>
  );

  const acoes = (
    <div className="row flex-wrap">
      <Button variant="secondary" icon={<QrCode size={16} />} onClick={() => setDivulgar(true)}>Divulgar</Button>
      <Button variant="secondary" icon={<Download size={16} />} onClick={() => acao('csv', () => exportarCsv(filtros), 'Não foi possível exportar.', false)} loading={busy === 'csv'}>
        Exportar CSV
      </Button>
      {ehAdmin && expirados === 'apenas' && itens.length > 0 && (
        <Button variant="danger" icon={<Trash2 size={16} />} onClick={apagarExpirados} loading={busy === 'expurgo'}>Apagar expirados</Button>
      )}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Banco de Talentos"
        description={lista ? `${lista.total} currículo(s)${temFiltro ? ' no filtro' : ''} · guardados por ${opts?.retencaoMeses ?? 12} meses a partir do envio` : 'Currículos recebidos pela página Trabalhe Conosco'}
        actions={acoes}
      />

      <main className="page-body stack">
        <Modal
          open={divulgar}
          title="Divulgar a página Trabalhe Conosco"
          onClose={() => setDivulgar(false)}
          footer={<Button variant="ghost" onClick={() => setDivulgar(false)}>Fechar</Button>}
        >
          <div className="stack">
            <p className="text-sm-2">Este é o link que o atendimento do colégio envia a quem pergunta sobre vagas. O QR code leva ao mesmo endereço.</p>
            <div className="row">
              <input readOnly value={linkPublico()} className="field" onFocus={(e) => e.currentTarget.select()} aria-label="Link público" />
              <Button variant="secondary" icon={<Copy size={16} />} onClick={copiarLink}>{copiado ? 'Copiado!' : 'Copiar'}</Button>
            </div>
            <div className="flex flex-col items-center gap-2">
              <img src="/qr-trabalhe-conosco.png" alt="QR code da página Trabalhe Conosco" width={220} height={220} className="rounded-(--radius-md) border border-(--line)" />
              <a href="/qr-trabalhe-conosco.png" download="qr-trabalhe-conosco.png" className="btn btn-ghost btn-sm">
                <Download size={14} aria-hidden="true" /> Baixar o QR em PNG
              </a>
            </div>
          </div>
        </Modal>

        {pageError && <Notice kind="danger" onClose={() => setPageError('')}>{pageError}</Notice>}
        {aviso && <Notice kind="success" onClose={() => setAviso('')}>{aviso}</Notice>}

        <div className="toolbar mb-0">
          <div className="search-bar toolbar-grow" role="search">
            <Search size={16} aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, e-mail, telefone, cidade, curso ou protocolo" aria-label="Buscar candidato" />
            {q && <button type="button" onClick={() => setQ('')} aria-label="Limpar busca"><X size={14} /></button>}
          </div>
          <Field label="Área">
            {(ctl) => (
              <select {...ctl} value={area} onChange={(e) => setArea(e.target.value)} className="field w-auto">
                <option value="">Todas as áreas</option>
                {opts?.areas.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
            )}
          </Field>
          <Field label="Situação">
            {(ctl) => (
              <select {...ctl} value={status} onChange={(e) => setStatus(e.target.value as StatusCandidato | '')} className="field w-auto">
                <option value="">Todas</option>
                {STATUS_CANDIDATO.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}{porStatus ? ` (${porStatus[s]})` : ''}</option>)}
              </select>
            )}
          </Field>
          <Field label="Etiqueta">
            {(ctl) => <input {...ctl} value={tag} onChange={(e) => setTag(e.target.value)} className="field w-auto" placeholder="ex.: inglês" />}
          </Field>
          <Field label="De">
            {(ctl) => <input {...ctl} type="date" value={de} onChange={(e) => setDe(e.target.value)} className="field w-auto" />}
          </Field>
          <Field label="Até">
            {(ctl) => <input {...ctl} type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="field w-auto" />}
          </Field>
          <Field label="Expirados">
            {(ctl) => (
              <select {...ctl} value={expirados} onChange={(e) => setExpirados(e.target.value as Expirados)} className="field w-auto">
                <option value="ocultar">Ocultar</option>
                <option value="incluir">Incluir</option>
                <option value="apenas">Só expirados</option>
              </select>
            )}
          </Field>
          <Field label="Ordem">
            {(ctl) => (
              <select {...ctl} value={ordem} onChange={(e) => setOrdem(e.target.value as 'recentes' | 'nome')} className="field w-auto">
                <option value="recentes">Mais recentes</option>
                <option value="nome">Nome</option>
              </select>
            )}
          </Field>
          <Field label="Favoritos" inline>
            {(ctl) => <input {...ctl} type="checkbox" checked={favorito} onChange={(e) => setFavorito(e.target.checked)} />}
          </Field>
          {temFiltro && <Button variant="ghost" size="sm" onClick={limpar}>Limpar filtros</Button>}
        </div>

        {loadError ? (
          <Notice kind="danger" actions={<Button size="sm" variant="secondary" onClick={recarregar}>Tentar novamente</Button>}>
            Não foi possível carregar os currículos.
          </Notice>
        ) : lista === null ? (
          <Table head={cabecalho} loading rows={6} cols={7} />
        ) : itens.length === 0 ? (
          <div className="card">
            <EmptyState icon={<UserSearch size={22} />} title={temFiltro ? 'Nenhum currículo com esses filtros' : 'Nenhum currículo recebido ainda'} action={temFiltro ? <Button variant="secondary" size="sm" onClick={limpar}>Limpar filtros</Button> : <Button variant="secondary" size="sm" icon={<QrCode size={14} />} onClick={() => setDivulgar(true)}>Divulgar a página</Button>}>
              {temFiltro ? 'Mude a busca ou inclua os expirados.' : 'Divulgue o link Trabalhe Conosco: cada currículo enviado aparece aqui.'}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table head={cabecalho}>
                {itens.map((c) => (
                  <tr key={c.id}>
                    <td className="w-10">{estrela(c)}</td>
                    <td>
                      <Link to={`/talentos/${c.id}`} className="font-medium hover:underline">{c.nome}</Link>
                      <p className="muted text-xs">{c.protocolo} · {formatarTelefone(c.telefone)}</p>
                      {c.tags.length > 0 && <div className="tag-list mt-1">{c.tags.map((t) => <span key={t} className="tag-chip">{t}</span>)}</div>}
                    </td>
                    <td>
                      {c.areaLabel}
                      {c.areasOutrasLabels.length > 0 && <p className="muted text-xs">+ {c.areasOutrasLabels.join(', ')}</p>}
                    </td>
                    <td className="whitespace-nowrap">{c.cidade}/{c.uf}</td>
                    <td>{c.escolaridadeLabel}{c.curso ? <p className="muted text-xs">{c.curso}</p> : null}</td>
                    <td>
                      <div className="row flex-wrap gap-1">
                        <CandidatoStatusBadge status={c.status} />
                        {validade(c)}
                        {c.reenvios > 0 && <span className="pill pill-muted">reenviou ×{c.reenvios}</span>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{formatDateTime(c.ultimoEnvioEm)}</td>
                  </tr>
                ))}
              </Table>
            </div>
            <div className="md:hidden stack">
              {itens.map((c) => (
                <article key={c.id} className="ticket-card">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/talentos/${c.id}`} className="ticket-card-title hover:underline">{c.nome}</Link>
                    {estrela(c)}
                  </div>
                  <div className="ticket-card-meta">
                    <CandidatoStatusBadge status={c.status} />
                    {validade(c)}
                  </div>
                  <p className="ticket-card-sub">{c.areaLabel} · {c.cidade}/{c.uf}</p>
                  <p className="ticket-card-sub">{c.escolaridadeLabel}{c.curso ? ` · ${c.curso}` : ''}</p>
                  <p className="ticket-card-sub">{c.protocolo} · {formatDateTime(c.ultimoEnvioEm)}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
