import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';

// ============================================================
// RM-108 (G9-14/G9-34/G9-40) — cifra e autenticação de dados persistidos.
//
// - Dados de identificação do paciente e o documento emitido são cifrados em repouso com AES-256-GCM. O `contexto` entra como dado autenticado (AAD):
//   um valor copiado para o registro de outro médico/consulta não abre.
// - As chaves são SUBCHAVES derivadas por HKDF das chaves que o servidor já exige no startup (MFA_ENCRYPTION_KEY e IDENTIFIER_HMAC_KEY): nenhum segredo
//   novo para configurar, e cada finalidade tem a sua chave. Consequência: perder ou trocar essas chaves torna os dados ilegíveis
//   (ver docs/OPERACAO-DEPLOY.md).
// ============================================================

const VERSAO = 'v1';

function subchave(
  config: ConfigService,
  variavel: 'MFA_ENCRYPTION_KEY' | 'IDENTIFIER_HMAC_KEY',
  finalidade: string,
): Buffer {
  const mestra = Buffer.from(config.get<string>(variavel) ?? '', 'hex');
  if (mestra.length !== 32) {
    throw new Error(
      `${variavel} deve estar configurada com 32 bytes (64 caracteres hexadecimais).`,
    );
  }
  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      mestra,
      Buffer.alloc(0),
      `prescreve-ai/${finalidade}`,
      32,
    ),
  );
}

export function cifrarDado(
  config: ConfigService,
  contexto: string,
  texto: string,
): string {
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv(
    'aes-256-gcm',
    subchave(config, 'MFA_ENCRYPTION_KEY', 'dados-paciente/v1'),
    iv,
  );
  cifra.setAAD(Buffer.from(contexto, 'utf8'));
  const dados = Buffer.concat([cifra.update(texto, 'utf8'), cifra.final()]);
  return [VERSAO, iv, dados, cifra.getAuthTag()]
    .map((p) => (typeof p === 'string' ? p : p.toString('base64')))
    .join('.');
}

/** Lança se o valor foi adulterado, pertence a outro contexto ou usa outra chave. */
export function decifrarDado(
  config: ConfigService,
  contexto: string,
  valor: string,
): string {
  const [versao, iv, dados, tag] = valor.split('.');
  if (versao !== VERSAO || !iv || dados === undefined || !tag) {
    throw new Error('Formato de dado cifrado inválido.');
  }
  const decifra = crypto.createDecipheriv(
    'aes-256-gcm',
    subchave(config, 'MFA_ENCRYPTION_KEY', 'dados-paciente/v1'),
    Buffer.from(iv, 'base64'),
    { authTagLength: 16 },
  );
  decifra.setAAD(Buffer.from(contexto, 'utf8'));
  decifra.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([
    decifra.update(Buffer.from(dados, 'base64')),
    decifra.final(),
  ]).toString('utf8');
}

/** HMAC-SHA256 do valor EXATO (sem normalização), com chave própria por finalidade. */
export function autenticar(
  config: ConfigService,
  finalidade: 'auditoria' | 'prescricao' | 'documento' | 'login',
  valor: string,
): string {
  return crypto
    .createHmac(
      'sha256',
      subchave(config, 'IDENTIFIER_HMAC_KEY', `${finalidade}/v1`),
    )
    .update(valor, 'utf8')
    .digest('hex');
}
