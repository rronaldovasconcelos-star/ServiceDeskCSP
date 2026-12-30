import { createHash, randomUUID } from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { NextFunction, Response } from 'express';
import { env } from '../config/env.js';
import { storage } from '../services/storage/index.js';

/**
 * Helpers de PDF compartilhados pelos módulos que recebem e entregam PDFs
 * (Autorizações, Banco de Talentos). Mesmo comportamento do controller de
 * autorizações, extraído para não duplicar.
 */

// O temporário nasce na raiz de uploads: o storage local move por rename, que
// não atravessa volumes (o /tmp do container fica em outro).
const DIR_TEMP = path.resolve(process.cwd(), env.uploadDir);

export const sha256 = (buf: Buffer): string => createHash('sha256').update(buf).digest('hex');

/** Nome de exibição seguro: sem caminho nem caracteres de controle, sempre .pdf. */
export function nomePdfSeguro(original: string, padrao: string): string {
  const base = path.basename(original || '').replace(/[\u0000-\u001f\u007f"\\/]/g, '').trim().slice(0, 150);
  if (!base) return padrao;
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/** Grava o buffer no storage sob `chave` e devolve a chave efetiva (no Drive, o id). */
export async function gravarPdfNoStorage(chave: string, conteudo: Buffer, prefixoTemp = 'pdf'): Promise<string> {
  await fsp.mkdir(DIR_TEMP, { recursive: true });
  const tmp = path.join(DIR_TEMP, `tmp-${prefixoTemp}-${randomUUID()}`);
  await fsp.writeFile(tmp, conteudo);
  try {
    return await storage.save(chave, tmp, 'application/pdf');
  } catch (err) {
    await fsp.rm(tmp, { force: true });
    throw err;
  }
}

/** Entrega o PDF por stream, como anexo, sem cache. */
export function entregarPdf(res: Response, next: NextFunction, storageKey: string, nome: string, sizeBytes: number): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Length', String(sizeBytes));
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`);
  res.setHeader('Cache-Control', 'private, no-store');
  const stream = storage.createReadStream(storageKey);
  stream.on('error', next);
  stream.pipe(res);
}
