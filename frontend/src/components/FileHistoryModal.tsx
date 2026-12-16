import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import {
  actionLabel, apiErrorMessage, fetchFileLogs, fetchLogsOfFile, formatBytes,
  type FileChangeLogRecord, type FileRecord,
} from '../lib/files';
import { Button, EmptyState, Modal, Notice } from './ui';

/**
 * Histórico de alterações. Com `file`, só o daquele arquivo (é o que o dono vê em
 * "Meus arquivos"); sem `file`, o log geral do Repositório (ADMIN/GESTOR).
 */
export default function FileHistoryModal({ file, onClose }: { file?: FileRecord; onClose: () => void }) {
  const fileId = file?.id;
  const [logs, setLogs] = useState<FileChangeLogRecord[] | null>(null);
  const [error, setError] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    (fileId ? fetchLogsOfFile(fileId) : fetchFileLogs({ limit: 200 }))
      .then(setLogs)
      .catch((e: unknown) => setError(apiErrorMessage(e, 'Falha ao carregar o histórico.')));
  }, [tentativa, fileId]);

  return (
    <Modal open title="Histórico de alterações" onClose={onClose} maxWidth={640}>
      {/* Lista encostada nas bordas do painel: compensa o padding do .modal-body. */}
      <div className="-mx-[22px] -mb-[22px]">
        {file && (
          <p className="m-0 px-[22px] pb-3 text-[13px] font-semibold text-(--text) wrap-break-word">{file.originalName}</p>
        )}
        {error ? (
          <div className="p-4">
            <Notice kind="danger" actions={<Button variant="secondary" size="sm" onClick={() => { setError(''); setTentativa((n) => n + 1); }}>Tentar novamente</Button>}>
              {error}
            </Notice>
          </div>
        ) : !logs ? (
          <div className="p-4" aria-busy="true" aria-live="polite">
            <div className="skeleton skeleton-row" />
            <div className="skeleton skeleton-row" />
            <div className="skeleton skeleton-row" />
            <p className="sr-only">Carregando...</p>
          </div>
        ) : logs.length === 0 ? (
          <EmptyState icon={<History size={22} />} title="Nenhuma alteração registrada ainda." />
        ) : (
          <ul className="m-0 list-none p-0">
            {logs.map((l) => (
              <li key={l.id} className="border-t border-(--line) px-[22px] py-2.5">
                {!file && <div className="text-[13px] font-semibold text-(--text) wrap-break-word">{l.fileName}</div>}
                <div className="mt-0.5 text-xs text-(--text-2)">
                  {actionLabel(l)} <strong>{l.actorName}</strong>{l.actorEmail ? ` (${l.actorEmail})` : ''}
                </div>
                <div className="row mt-0.5 gap-2 text-xs text-(--text-2)">
                  <span>{new Date(l.createdAt).toLocaleString('pt-BR')}</span>
                  {l.oldSize != null && l.newSize != null && (
                    <span>{formatBytes(l.oldSize)} → {formatBytes(l.newSize)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
