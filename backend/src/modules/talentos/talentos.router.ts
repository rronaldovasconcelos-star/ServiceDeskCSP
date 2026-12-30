import { Router } from 'express';
import { authenticate, requireModule, requireRole } from '../../middlewares/authenticate.js';
import { rateLimit } from '../../middlewares/rateLimit.js';
import { uploadEmMemoria } from '../../lib/uploadSeguro.js';
import { env } from '../../config/env.js';
import { LIMITE_PDF_MB, MODULO_TALENTOS } from './talentos.catalogo.js';
import {
  opcoes, receberCurriculo,
  listar, exportarCsv, excluirExpirados, detalhe, baixarPdf, atualizar, anotar, excluir,
} from './talentos.controller.js';

const router = Router();
const uploadPdf = uploadEmMemoria('curriculo', LIMITE_PDF_MB);

// Página pública /trabalhe-conosco: sem login. O limite por IP é a barreira
// contra robôs (com o campo armadilha e a validação do PDF no controller).
const limiteEnvios = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: env.talentosLimiteEnviosHora,
  message: 'Muitos envios a partir deste endereço. Tente novamente em uma hora.',
});

// ─── Público — declarado ANTES do authenticate ──────────────────────────────
router.get('/publico/opcoes', opcoes);
router.post('/publico', limiteEnvios, uploadPdf, receberCurriculo);

// ─── Interno — só quem o ADMIN liberou o módulo (ADMIN passa sempre) ────────
router.use(authenticate);
const comModulo = requireModule(MODULO_TALENTOS);
const soAdmin = requireRole('ADMIN');

// Rotas fixas antes das rotas com `/:id`.
router.get('/', comModulo, listar);
router.get('/export.csv', comModulo, exportarCsv);
router.delete('/expirados', soAdmin, excluirExpirados);
router.get('/:id', comModulo, detalhe);
router.get('/:id/pdf', comModulo, baixarPdf);
router.patch('/:id', comModulo, atualizar);
router.post('/:id/anotacoes', comModulo, anotar);
router.delete('/:id', soAdmin, excluir);

export default router;
