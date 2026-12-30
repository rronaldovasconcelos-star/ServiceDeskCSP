import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Briefcase, CheckCircle2, Clock3, FileText, Mail, MapPin, Phone, ShieldCheck, Upload, User } from 'lucide-react';
import AuthShell, { AuthAlert, AuthField, AuthHeading, authInputClass } from '../components/AuthShell';
import { Button, Field, Fieldset, IconTile } from '../components/ui';
import { formatPhone, telefoneValido } from '../lib/telefone';
import { enviarCurriculoPublico, opcoes, type OpcoesTalentos, type RespostaEnvio } from '../lib/talentos';

/**
 * Página PÚBLICA do Banco de Talentos (/trabalhe-conosco): o candidato envia o
 * currículo sem login. O link é divulgado pelo atendimento do colégio e no QR.
 * Validação aqui é só conforto; quem decide é o backend (talentos.controller.ts).
 */

type Passo = 'form' | 'done';

interface Form {
  nome: string; email: string; telefone: string; cidade: string; uf: string;
  area: string; areasOutras: string[]; escolaridade: string; curso: string; previsaoConclusao: string;
  experienciaResumo: string; disponibilidade: string[]; linkedin: string; comoSoube: string; aceite: boolean;
}
const VAZIO: Form = {
  nome: '', email: '', telefone: '', cidade: '', uf: 'MG', area: '', areasOutras: [], escolaridade: '', curso: '',
  previsaoConclusao: '', experienciaResumo: '', disponibilidade: [], linkedin: '', comoSoube: '', aceite: false,
};
type Erros = Partial<Record<keyof Form | 'curriculo', string>>;

const PONTOS = [
  { icon: Briefcase, texto: 'Vagas pedagógicas e administrativas' },
  { icon: ShieldCheck, texto: 'Seus dados protegidos conforme a LGPD' },
  { icon: Clock3, texto: 'Currículo guardado por 12 meses' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_RESUMO = 2000;

export default function TrabalheConoscoPage() {
  const [opts, setOpts] = useState<OpcoesTalentos | null>(null);
  const [erroOpcoes, setErroOpcoes] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [passo, setPasso] = useState<Passo>('form');
  const [form, setForm] = useState<Form>(VAZIO);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [resposta, setResposta] = useState<RespostaEnvio | null>(null);
  const [site, setSite] = useState(''); // campo armadilha
  const inputArquivo = useRef<HTMLInputElement>(null);

  useEffect(() => { document.title = 'Trabalhe Conosco — Colégio Santa Paula'; }, []);

  useEffect(() => {
    let vivo = true;
    opcoes().then((o) => { if (vivo) setOpts(o); }).catch(() => { if (vivo) setErroOpcoes(true); });
    return () => { vivo = false; };
  }, [tentativa]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (erros[k]) setErros((e) => ({ ...e, [k]: undefined }));
  };
  const alternar = (k: 'areasOutras' | 'disponibilidade', valor: string, max?: number) => {
    const atual = form[k];
    if (atual.includes(valor)) set(k, atual.filter((x) => x !== valor));
    else if (!max || atual.length < max) set(k, [...atual, valor]);
  };

  const limiteBytes = (opts?.limitePdfMb ?? 10) * 1024 * 1024;
  const escolherArquivo = (f: File | null) => {
    setErros((e) => ({ ...e, curriculo: undefined }));
    if (!f) { setArquivo(null); return; }
    const ehPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    if (!ehPdf) { setArquivo(null); setErros((e) => ({ ...e, curriculo: 'Envie o currículo em PDF.' })); return; }
    if (f.size > limiteBytes) { setArquivo(null); setErros((e) => ({ ...e, curriculo: `O arquivo tem mais de ${opts?.limitePdfMb ?? 10} MB.` })); return; }
    setArquivo(f);
  };

  const cursando = Boolean(opts && form.escolaridade && opts.escolaridadesCursando.includes(form.escolaridade));

  const validar = (): Erros => {
    const e: Erros = {};
    if (form.nome.trim().length < 3) e.nome = 'Informe seu nome completo.';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Informe um e-mail válido.';
    if (!telefoneValido(form.telefone)) e.telefone = 'Informe um telefone válido com DDD.';
    if (form.cidade.trim().length < 2) e.cidade = 'Informe a cidade.';
    if (!form.uf) e.uf = 'Escolha o estado.';
    if (!form.area) e.area = 'Escolha a área principal.';
    if (!form.escolaridade) e.escolaridade = 'Escolha a escolaridade.';
    if (form.disponibilidade.length === 0) e.disponibilidade = 'Marque ao menos um período.';
    if (form.experienciaResumo.length > MAX_RESUMO) e.experienciaResumo = `No máximo ${MAX_RESUMO} caracteres.`;
    if (!arquivo) e.curriculo = 'Anexe o currículo em PDF.';
    if (!form.aceite) e.aceite = 'É preciso aceitar o termo de uso de dados.';
    return e;
  };

  const enviar = async (ev: { preventDefault(): void }) => {
    ev.preventDefault();
    if (!opts) return;
    setErroGeral('');
    const e = validar();
    setErros(e);
    const primeiro = Object.keys(e)[0];
    if (primeiro) { document.getElementById(`campo-${primeiro}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }

    const fd = new FormData();
    fd.append('nome', form.nome.trim());
    fd.append('email', form.email.trim());
    fd.append('telefone', form.telefone);
    fd.append('cidade', form.cidade.trim());
    fd.append('uf', form.uf);
    fd.append('area', form.area);
    fd.append('areasOutras', JSON.stringify(form.areasOutras.filter((a) => a !== form.area)));
    fd.append('escolaridade', form.escolaridade);
    if (form.curso.trim()) fd.append('curso', form.curso.trim());
    if (cursando && form.previsaoConclusao) fd.append('previsaoConclusao', form.previsaoConclusao);
    if (form.experienciaResumo.trim()) fd.append('experienciaResumo', form.experienciaResumo.trim());
    fd.append('disponibilidade', JSON.stringify(form.disponibilidade));
    if (form.linkedin.trim()) fd.append('linkedin', form.linkedin.trim());
    if (form.comoSoube) fd.append('comoSoube', form.comoSoube);
    fd.append('aceiteLgpd', 'true');
    fd.append('termoVersao', opts.termo.versao);
    fd.append('site', site);
    fd.append('curriculo', arquivo!, arquivo!.name);

    setEnviando(true);
    setProgresso(0);
    try {
      const r = await enviarCurriculoPublico(fd, setProgresso);
      setResposta(r);
      setPasso('done');
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const dados = err.response?.data as { error?: string; details?: Record<string, string[] | undefined> } | undefined;
        if (status === 429) setErroGeral('Muitos envios a partir desta conexão. Tente novamente em uma hora.');
        else if (status === 413) setErroGeral(dados?.error ?? `O arquivo tem mais de ${opts.limitePdfMb} MB.`);
        else if (status === 400 && dados?.details) {
          const porCampo: Erros = {};
          for (const [k, v] of Object.entries(dados.details)) if (v?.[0]) porCampo[(k === 'aceiteLgpd' ? 'aceite' : k) as keyof Erros] = v[0];
          setErros(porCampo);
          setErroGeral(dados.error === 'Dados inválidos' ? 'Confira os campos destacados.' : dados.error ?? 'Confira os campos destacados.');
        } else setErroGeral(dados?.error ?? 'Não foi possível enviar agora. Tente novamente em instantes.');
      } else setErroGeral('Não foi possível enviar agora. Tente novamente em instantes.');
    } finally {
      setEnviando(false);
    }
  };

  const recomecar = () => { setForm(VAZIO); setArquivo(null); setErros({}); setErroGeral(''); setResposta(null); setPasso('form'); };

  const areasPorGrupo = opts ? opts.areas.reduce<Record<string, typeof opts.areas>>((acc, a) => { (acc[a.grupoLabel] ??= []).push(a); return acc; }, {}) : {};

  return (
    <AuthShell
      subtitulo="Trabalhe Conosco"
      tituloFoto="Faça parte da nossa equipe"
      descricaoFoto="Envie seu currículo e entraremos em contato quando surgir uma vaga na sua área."
      pontos={PONTOS}
      larguraCard={620}
    >
      {passo === 'done' && resposta ? (
        <div className="text-center stack">
          <div className="flex justify-center"><IconTile tone="teal" size={56}><CheckCircle2 size={28} /></IconTile></div>
          <h1 className="auth-card-title">{resposta.reenvio ? 'Currículo atualizado!' : 'Currículo recebido!'}</h1>
          <p className="text-sm-2">Guarde o seu protocolo:</p>
          <p className="protocolo" aria-label={`Protocolo ${resposta.protocolo}`}>{resposta.protocolo}</p>
          <p className="text-sm-2">
            {resposta.reenvio
              ? 'Já tínhamos um currículo seu: substituímos pelo novo e renovamos a validade.'
              : 'Seu currículo entrou no Banco de Talentos do Colégio Santa Paula.'}
            {' '}Ele fica disponível por {opts?.retencaoMeses ?? 12} meses. Se surgir uma vaga na sua área, entraremos em contato pelo WhatsApp ou e-mail informados.
          </p>
          <p className="muted text-xs">Para atualizar o currículo, basta enviar de novo com o mesmo e-mail ou telefone.</p>
          <Button variant="secondary" onClick={recomecar} className="w-full mt-2">Enviar outro currículo</Button>
        </div>
      ) : (
        <>
          <AuthHeading title="Envie seu currículo" subtitle="Preencha seus dados e anexe o currículo em PDF. Leva menos de 5 minutos." />

          {erroOpcoes && (
            <AuthAlert kind="error">
              Não foi possível carregar o formulário.{' '}
              <button type="button" className="underline" onClick={() => { setErroOpcoes(false); setTentativa((t) => t + 1); }}>Tentar de novo</button>
            </AuthAlert>
          )}
          {erroGeral && <AuthAlert kind="error">{erroGeral}</AuthAlert>}

          {!opts && !erroOpcoes ? (
            <div className="skeleton h-[320px]" aria-busy="true" />
          ) : opts && (
            <form onSubmit={enviar} className="stack" noValidate>
              {/* Campo armadilha: pessoas não veem; robôs preenchem. */}
              <div className="hp-field" aria-hidden="true">
                <label htmlFor="site">Não preencha este campo</label>
                <input id="site" name="site" type="text" tabIndex={-1} autoComplete="off" value={site} onChange={(e) => setSite(e.target.value)} />
              </div>

              <Fieldset legend="Seus dados">
                <div id="campo-nome">
                  <AuthField label="Nome completo" icon={<User size={16} />} error={erros.nome}>
                    {(ctl) => <input {...ctl} value={form.nome} onChange={(e) => set('nome', e.target.value)} className={authInputClass} autoComplete="name" maxLength={120} required />}
                  </AuthField>
                </div>
                <div className="form-grid-2">
                  <div id="campo-email">
                    <AuthField label="E-mail" icon={<Mail size={16} />} error={erros.email}>
                      {(ctl) => <input {...ctl} type="email" inputMode="email" value={form.email} onChange={(e) => set('email', e.target.value)} className={authInputClass} autoComplete="email" maxLength={160} required />}
                    </AuthField>
                  </div>
                  <div id="campo-telefone">
                    <AuthField label="WhatsApp" icon={<Phone size={16} />} error={erros.telefone} hint="Com DDD. É por ele que falaremos com você.">
                      {(ctl) => <input {...ctl} type="tel" inputMode="tel" value={form.telefone} onChange={(e) => set('telefone', formatPhone(e.target.value))} className={authInputClass} autoComplete="tel-national" placeholder="(31) 98888-7777" required />}
                    </AuthField>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div id="campo-cidade">
                    <AuthField label="Cidade" icon={<MapPin size={16} />} error={erros.cidade}>
                      {(ctl) => <input {...ctl} value={form.cidade} onChange={(e) => set('cidade', e.target.value)} className={authInputClass} autoComplete="address-level2" maxLength={80} required />}
                    </AuthField>
                  </div>
                  <div id="campo-uf">
                    <Field label="Estado" required error={erros.uf}>
                      {(ctl) => (
                        <select {...ctl} value={form.uf} onChange={(e) => set('uf', e.target.value)} className="field">
                          {opts.ufs.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                      )}
                    </Field>
                  </div>
                </div>
              </Fieldset>

              <Fieldset legend="Área e formação">
                <div id="campo-area">
                  <Field label="Área principal" required error={erros.area}>
                    {(ctl) => (
                      <select {...ctl} value={form.area} onChange={(e) => set('area', e.target.value)} className="field">
                        <option value="">Escolha…</option>
                        {Object.entries(areasPorGrupo).map(([grupo, lista]) => (
                          <optgroup key={grupo} label={grupo}>
                            {lista.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
                          </optgroup>
                        ))}
                      </select>
                    )}
                  </Field>
                </div>
                <Field label="Outras áreas de interesse" hint="Opcional, até duas.">
                  {(ctl) => (
                    <select {...ctl} multiple size={4} value={form.areasOutras} onChange={(e) => set('areasOutras', Array.from(e.target.selectedOptions, (o) => o.value).slice(0, 2))} className="field">
                      {opts.areas.filter((a) => a.key !== form.area).map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
                    </select>
                  )}
                </Field>
                <div className="form-grid-2">
                  <div id="campo-escolaridade">
                    <Field label="Escolaridade" required error={erros.escolaridade}>
                      {(ctl) => (
                        <select {...ctl} value={form.escolaridade} onChange={(e) => set('escolaridade', e.target.value)} className="field">
                          <option value="">Escolha…</option>
                          {opts.escolaridades.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                        </select>
                      )}
                    </Field>
                  </div>
                  <Field label="Curso / formação" hint="Ex.: Pedagogia, Letras, Técnico em Informática.">
                    {(ctl) => <input {...ctl} value={form.curso} onChange={(e) => set('curso', e.target.value)} className="field" maxLength={120} />}
                  </Field>
                </div>
                {cursando && (
                  <Field label="Previsão de conclusão" hint="Mês e ano.">
                    {(ctl) => <input {...ctl} type="month" value={form.previsaoConclusao} onChange={(e) => set('previsaoConclusao', e.target.value)} className="field w-auto" />}
                  </Field>
                )}
                <div id="campo-disponibilidade">
                  <Field label="Disponibilidade" required error={erros.disponibilidade} hint="Marque todos os períodos em que pode trabalhar.">
                    {() => (
                      <div className="chip-group" role="group" aria-label="Disponibilidade">
                        {opts.disponibilidades.map((d) => (
                          <label key={d.key} className="chip-check">
                            <input type="checkbox" checked={form.disponibilidade.includes(d.key)} onChange={() => alternar('disponibilidade', d.key)} />
                            {d.label}
                          </label>
                        ))}
                      </div>
                    )}
                  </Field>
                </div>
                <div id="campo-experienciaResumo">
                  <Field label="Resumo da experiência" error={erros.experienciaResumo} hint={`Opcional. Onde trabalhou, com quais turmas ou funções. ${form.experienciaResumo.length}/${MAX_RESUMO}`}>
                    {(ctl) => <textarea {...ctl} value={form.experienciaResumo} onChange={(e) => set('experienciaResumo', e.target.value.slice(0, MAX_RESUMO))} rows={4} className="field" />}
                  </Field>
                </div>
                <div className="form-grid-2">
                  <Field label="LinkedIn ou Lattes" hint="Opcional.">
                    {(ctl) => <input {...ctl} type="url" inputMode="url" value={form.linkedin} onChange={(e) => set('linkedin', e.target.value)} className="field" placeholder="https://" maxLength={200} />}
                  </Field>
                  <Field label="Como soube da gente?">
                    {(ctl) => (
                      <select {...ctl} value={form.comoSoube} onChange={(e) => set('comoSoube', e.target.value)} className="field">
                        <option value="">Prefiro não dizer</option>
                        {opts.fontes.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                      </select>
                    )}
                  </Field>
                </div>
              </Fieldset>

              <Fieldset legend="Currículo">
                <div id="campo-curriculo">
                  <Field label="Arquivo em PDF" required error={erros.curriculo} hint={`Somente PDF, até ${opts.limitePdfMb} MB.`}>
                    {(ctl) => (
                      <>
                        <input ref={inputArquivo} id={ctl.id} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => escolherArquivo(e.target.files?.[0] ?? null)} aria-describedby={ctl['aria-describedby']} aria-invalid={ctl['aria-invalid']} />
                        <button type="button" className={`file-drop${arquivo ? ' has-file' : ''}`} onClick={() => inputArquivo.current?.click()}>
                          <IconTile tone={arquivo ? 'teal' : 'soft'} size={40}>{arquivo ? <FileText size={20} /> : <Upload size={20} />}</IconTile>
                          <span>
                            <span className="file-drop-title block">{arquivo ? arquivo.name : 'Toque para escolher o PDF'}</span>
                            <span className="file-drop-sub block">{arquivo ? `${(arquivo.size / 1024 / 1024).toFixed(1)} MB · toque para trocar` : 'Do celular ou do computador'}</span>
                          </span>
                        </button>
                      </>
                    )}
                  </Field>
                </div>
              </Fieldset>

              <Fieldset legend={opts.termo.titulo}>
                <p className="text-sm-2">{opts.termo.texto}</p>
                <div id="campo-aceite" className="field-wrap">
                  <label className="flex items-start gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={form.aceite} onChange={(e) => set('aceite', e.target.checked)} required aria-invalid={erros.aceite ? true : undefined} aria-describedby={erros.aceite ? 'aceite-erro' : undefined} className="mt-0.5" />
                    <span>Li e aceito o uso dos meus dados para processos seletivos do Colégio Santa Paula.<span className="field-req" aria-hidden="true">*</span></span>
                  </label>
                  {erros.aceite && <p id="aceite-erro" className="field-error" role="alert">{erros.aceite}</p>}
                </div>
              </Fieldset>

              {enviando && (
                <div className="progress" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Enviando">
                  <span style={{ width: `${progresso}%` }} />
                </div>
              )}
              <Button type="submit" variant="primary" loading={enviando} className="w-full mt-2">
                {enviando ? (progresso < 100 ? `Enviando… ${progresso}%` : 'Processando…') : 'Enviar currículo'}
              </Button>
            </form>
          )}
        </>
      )}
    </AuthShell>
  );
}
