import { useEffect, useRef, useState } from 'react';
import { Download, Eye, FilePenLine, History, Replace, Trash2 } from 'lucide-react';
import {
  apiErrorMessage, downloadFile, isPreviewable, markOpenedForEdit,
  officeAppFor, officeLabel, openOfficeSession, type FileRecord,
} from '../lib/files';
import { Button } from './ui';

interface Props {
  f: FileRecord;
  canDelete: boolean;
  onDelete: (f: FileRecord) => void;
  canReplace?: boolean;
  onReplace?: (f: FileRecord) => void;
  /** dono ou ADMIN/GESTOR: abre no Word/Excel/PowerPoint instalado, salvando direto no portal. */
  canEditOffice?: boolean;
  onPreview: (f: FileRecord) => void;
  /** Abre o histórico de alterações deste arquivo. */
  onHistory?: (f: FileRecord) => void;
  size?: number;
}

/**
 * Ações de uma linha de arquivo: Abrir (PDF/imagem) · Abrir no Word/Excel/PowerPoint
 * (docx/doc/xlsx/pptx…) · Baixar · Substituir · Excluir. Usado na tabela, nos cards e na árvore.
 * O "Editar no Google" saiu em 27/10/2026 (decisão do Ronaldo: o Google converte e
 * desconfigura os modelos da escola); o backend continua servindo a rota.
 */
export default function FileActionButtons({ f, canDelete, onDelete, canReplace, onReplace, canEditOffice, onPreview, onHistory, size = 16 }: Props) {
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const office = officeAppFor(f.mimeType);

  function mostrar(set: (s: string) => void, msg: string, ms: number) {
    set(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setErro(''); setAviso(''); }, ms);
  }

  async function abrirNoOffice() {
    if (busy) return;
    setBusy(true);
    try {
      const { url, app } = await openOfficeSession(f.id);
      markOpenedForEdit(f.id);
      // Esquema ms-word:/ms-excel:/ms-powerpoint: o navegador pergunta "Abrir o Word?"
      // e a página continua onde está. Sem o Office instalado, nada acontece — daí o aviso.
      window.location.assign(url);
      mostrar(setAviso, `Abrindo no ${officeLabel(app)}… Se nada acontecer, o ${officeLabel(app)} não está instalado neste computador. Salve no ${officeLabel(app)} e o portal atualiza sozinho.`, 9000);
    } catch (e: unknown) {
      mostrar(setErro, apiErrorMessage(e, 'Não foi possível abrir no Office. Tente novamente.'), 6000);
    } finally {
      setBusy(false);
    }
  }

  const tituloOffice = office ? (busy ? 'Abrindo...' : `Abrir no ${officeLabel(office)} (salva direto no portal)`) : '';

  return (
    <span className="inline-flex items-center gap-0.5">
      {erro && (
        <span role="alert" aria-live="polite" className="mr-1.5 max-w-[260px] text-left text-xs whitespace-normal text-(--danger-ink)">
          {erro}
        </span>
      )}
      {aviso && !erro && (
        <span role="status" aria-live="polite" className="mr-1.5 max-w-[260px] text-left text-xs whitespace-normal text-(--text-2)">
          {aviso}
        </span>
      )}
      {isPreviewable(f.mimeType) && (
        <Button variant="ghost" size="sm" iconOnly onClick={() => onPreview(f)} title="Abrir" aria-label="Abrir" icon={<Eye size={size} />} />
      )}
      {canEditOffice && office && (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          className="text-(--primary-ink)"
          onClick={abrirNoOffice}
          loading={busy}
          title={tituloOffice}
          aria-label={tituloOffice}
          icon={<FilePenLine size={size} />}
        />
      )}
      <Button variant="ghost" size="sm" iconOnly onClick={() => downloadFile(f.id, f.originalName)} title="Baixar" aria-label="Baixar" icon={<Download size={size} />} />
      {onHistory && (
        <Button variant="ghost" size="sm" iconOnly onClick={() => onHistory(f)} title="Histórico de alterações" aria-label="Histórico de alterações" icon={<History size={size} />} />
      )}
      {canReplace && onReplace && (
        <Button variant="ghost" size="sm" iconOnly onClick={() => onReplace(f)} title="Substituir arquivo" aria-label="Substituir" icon={<Replace size={size} />} />
      )}
      {canDelete && (
        <Button variant="ghost" size="sm" iconOnly className="text-(--danger)" onClick={() => onDelete(f)} title="Excluir" aria-label="Excluir" icon={<Trash2 size={size} />} />
      )}
    </span>
  );
}
