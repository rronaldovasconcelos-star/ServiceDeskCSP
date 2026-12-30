import express from 'express';
import cors from 'cors';
import authRouter from './modules/auth/auth.router.js';
import usersRouter from './modules/users/users.router.js';
import ticketsRouter from './modules/tickets/tickets.router.js';
import reportsRouter from './modules/reports/reports.router.js';
import suprimesRouter from './modules/suprimentos/suprimentos.router.js';
import filesRouter from './modules/files/files.router.js';
import filesDavRouter from './modules/files/files.dav.js';
import whatsappRouter from './modules/whatsapp/whatsapp.router.js';
import maintenancesRouter from './modules/maintenances/maintenances.router.js';
import remindersRouter from './modules/reminders/reminders.router.js';
import backupRouter from './modules/backup/backup.router.js';
import holeritesRouter from './modules/holerites/holerites.router.js';
import beneficiosRouter from './modules/beneficios/beneficios.router.js';
import salasRouter from './modules/salas/salas.router.js';
import autorizacoesRouter from './modules/autorizacoes/autorizacoes.router.js';
import talentosRouter from './modules/talentos/talentos.router.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { env } from './config/env.js';

const app = express();

// Atrás do Traefik/Coolify: confia no primeiro proxy para que req.ip reflita o
// IP real do cliente (X-Forwarded-For), essencial para o rate-limit por IP.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Cabeçalhos de segurança em toda resposta (a API só serve JSON/arquivos).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// WebDAV do Office (Word/Excel/PowerPoint abrindo arquivos do repositório). Fica
// ANTES do cors (que responderia todo OPTIONS como preflight, sem os cabeçalhos
// DAV) e do express.json (o PUT do Office é binário). Autentica pelo token do path.
app.use('/api/dav', filesDavRouter);
// O Office sonda a raiz do servidor com OPTIONS antes de abrir o arquivo.
app.options('/', (_req, res) => {
  res.setHeader('DAV', '1,2');
  res.setHeader('MS-Author-Via', 'DAV');
  res.setHeader('Allow', 'OPTIONS, GET, HEAD, PUT, PROPFIND, PROPPATCH, LOCK, UNLOCK');
  res.status(200).end();
});

// CORS: em produção restringe à allowlist (CORS_ALLOWED_ORIGINS); em dev libera
// qualquer origem (localhost:5173 etc.). Requisições sem Origin (curl, health
// check, apps nativos) são sempre permitidas. Origem recusada → 403 (antes virava 500).
const origemPermitida = (origin?: string) =>
  !origin || env.nodeEnv !== 'production' || env.corsOrigins.includes(origin);
app.use((req, res, next) => {
  if (!origemPermitida(req.headers.origin)) {
    res.status(403).json({ error: 'Origem não permitida' });
    return;
  }
  next();
});
app.use(cors({ origin: (origin, callback) => callback(null, origemPermitida(origin)), credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/suprimentos', suprimesRouter);
app.use('/api/files', filesRouter);
app.use('/api/whatsapp', whatsappRouter);
app.use('/api/maintenances', maintenancesRouter);
app.use('/api/reminders', remindersRouter);
app.use('/api/backup', backupRouter);
app.use('/api/holerites', holeritesRouter);
app.use('/api/beneficios', beneficiosRouter);
app.use('/api/salas', salasRouter);
app.use('/api/autorizacoes', autorizacoesRouter);
app.use('/api/talentos', talentosRouter);

app.use(errorHandler);

export default app;
