-- Banco de Talentos: só CREATE TABLE/INDEX (não toca em nenhuma tabela existente).

-- CreateTable
CREATE TABLE "Candidato" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "protocolo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailNorm" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "uf" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "areasOutras" TEXT NOT NULL DEFAULT '[]',
    "escolaridade" TEXT NOT NULL,
    "curso" TEXT,
    "previsaoConclusao" TEXT,
    "experienciaResumo" TEXT,
    "disponibilidade" TEXT NOT NULL DEFAULT '[]',
    "linkedin" TEXT,
    "comoSoube" TEXT,
    "arquivoNome" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "consentimentoEm" DATETIME NOT NULL,
    "consentimentoVersao" TEXT NOT NULL,
    "ipEnvio" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NOVO',
    "favorito" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "reenvios" INTEGER NOT NULL DEFAULT 0,
    "ultimoEnvioEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CandidatoEvento" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "candidatoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "detalhe" TEXT,
    "atorId" TEXT,
    "atorNome" TEXT NOT NULL,
    "atorEmail" TEXT,
    "ip" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CandidatoEvento_candidatoId_fkey" FOREIGN KEY ("candidatoId") REFERENCES "Candidato" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Candidato_protocolo_key" ON "Candidato"("protocolo");

-- CreateIndex
CREATE INDEX "Candidato_status_createdAt_idx" ON "Candidato"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Candidato_area_idx" ON "Candidato"("area");

-- CreateIndex
CREATE INDEX "Candidato_emailNorm_idx" ON "Candidato"("emailNorm");

-- CreateIndex
CREATE INDEX "Candidato_telefone_idx" ON "Candidato"("telefone");

-- CreateIndex
CREATE INDEX "Candidato_expiraEm_idx" ON "Candidato"("expiraEm");

-- CreateIndex
CREATE INDEX "CandidatoEvento_candidatoId_createdAt_idx" ON "CandidatoEvento"("candidatoId", "createdAt");
