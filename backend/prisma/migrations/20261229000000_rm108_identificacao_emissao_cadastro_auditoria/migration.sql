-- RM-108 (G9) — identificação do paciente, prescrição emitida, cadastro com CRM+UF, sessão e auditoria verificável.
-- ADITIVA: só cria tipos/colunas/tabela/índices e torna "pacientes.idade"/"sexo" opcionais. Nenhuma linha existente é alterada ou removida.
-- Contas existentes recebem status_cadastro = 'legado' (mantêm o acesso); prescrições antigas ficam com as colunas novas nulas.
-- Compatível com a versão anterior do backend: as colunas novas são opcionais ou têm default.
-- CreateEnum
CREATE TYPE "StatusCadastro" AS ENUM ('legado', 'pendente', 'aprovado', 'recusado');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoAuditoria" ADD VALUE 'consulta_visualizada';
ALTER TYPE "TipoAuditoria" ADD VALUE 'historico_visualizado';
ALTER TYPE "TipoAuditoria" ADD VALUE 'prescricao_visualizada';
ALTER TYPE "TipoAuditoria" ADD VALUE 'auditoria_consultada';
ALTER TYPE "TipoAuditoria" ADD VALUE 'consulta_atualizada';
ALTER TYPE "TipoAuditoria" ADD VALUE 'prescricao_emitida';
ALTER TYPE "TipoAuditoria" ADD VALUE 'prescricao_cancelada';
ALTER TYPE "TipoAuditoria" ADD VALUE 'senha_alterada';
ALTER TYPE "TipoAuditoria" ADD VALUE 'senha_redefinida';
ALTER TYPE "TipoAuditoria" ADD VALUE 'cadastro_criado';
ALTER TYPE "TipoAuditoria" ADD VALUE 'cadastro_aprovado';
ALTER TYPE "TipoAuditoria" ADD VALUE 'cadastro_recusado';
ALTER TYPE "TipoAuditoria" ADD VALUE 'login_bloqueado';

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "cadastro_avaliado_em" TIMESTAMP(3),
ADD COLUMN     "cadastro_avaliado_por" TEXT,
ADD COLUMN     "mfa_ultimo_passo" INTEGER,
ADD COLUMN     "senha_temporaria_ate" TIMESTAMP(3),
ADD COLUMN     "sessoes_validas_desde" TIMESTAMP(3),
ADD COLUMN     "status_cadastro" "StatusCadastro" NOT NULL DEFAULT 'legado';

-- AlterTable
ALTER TABLE "refresh_tokens" ADD COLUMN     "revogado_em" TIMESTAMP(3),
ADD COLUMN     "revogado_motivo" TEXT;

-- AlterTable
ALTER TABLE "medicos" ADD COLUMN     "crm_cifrado" TEXT,
ADD COLUMN     "nome_completo" TEXT;

-- AlterTable
ALTER TABLE "pacientes" ALTER COLUMN "idade" DROP NOT NULL,
ALTER COLUMN "sexo" DROP NOT NULL;

-- AlterTable
ALTER TABLE "consultas" ADD COLUMN     "paciente_nome_cifrado" TEXT;

-- AlterTable
ALTER TABLE "prescricoes" ADD COLUMN     "alertas_justificados" JSONB,
ADD COLUMN     "cancelada_em" TIMESTAMP(3),
ADD COLUMN     "cancelamento_motivo" TEXT,
ADD COLUMN     "documento_cifrado" TEXT,
ADD COLUMN     "documento_hash" TEXT,
ADD COLUMN     "emitida_em" TIMESTAMP(3),
ADD COLUMN     "emitida_por" TEXT,
ADD COLUMN     "substitui_id" TEXT;

-- AlterTable
ALTER TABLE "risk_scores" ADD COLUMN     "calculado_em" TIMESTAMP(3),
ADD COLUMN     "justificativa_global" TEXT;

-- AlterTable
ALTER TABLE "auditoria" ADD COLUMN     "cadeia" TEXT,
ADD COLUMN     "cadeia_seq" INTEGER,
ADD COLUMN     "hash_anterior" TEXT,
ADD COLUMN     "hash_versao" INTEGER;

-- AlterTable
ALTER TABLE "medical_validations" ADD COLUMN     "idempotency_key" TEXT;

-- CreateTable
CREATE TABLE "tentativas_login" (
    "chave" TEXT NOT NULL,
    "falhas" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_ate" TIMESTAMP(3),
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tentativas_login_pkey" PRIMARY KEY ("chave")
);

-- CreateIndex
CREATE INDEX "tentativas_login_atualizado_em_idx" ON "tentativas_login"("atualizado_em");

-- CreateIndex
CREATE UNIQUE INDEX "prescricoes_substitui_id_key" ON "prescricoes"("substitui_id");

-- CreateIndex
CREATE INDEX "auditoria_recurso_idx" ON "auditoria"("recurso");

-- CreateIndex
CREATE UNIQUE INDEX "auditoria_cadeia_cadeia_seq_key" ON "auditoria"("cadeia", "cadeia_seq");

-- CreateIndex
CREATE UNIQUE INDEX "medical_validations_idempotency_key_key" ON "medical_validations"("idempotency_key");

-- AddForeignKey
ALTER TABLE "prescricoes" ADD CONSTRAINT "prescricoes_substitui_id_fkey" FOREIGN KEY ("substitui_id") REFERENCES "prescricoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

