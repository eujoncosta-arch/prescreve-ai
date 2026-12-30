/**
 * Configurações do médico guardadas neste navegador, separadas por conta.
 *
 * A chave não usa o prefixo `prescreve_ai_` porque o logout apaga tudo que começa por ele;
 * estes dados são do próprio médico (cabeçalho da receita e preferências), sem dado de paciente.
 */
import type { AppSettings } from './types';

const PREFIXO = 'prescreve-ai-config:';
const chave = (usuarioId: string | null | undefined) => `${PREFIXO}${usuarioId || 'sem-login'}`;

/** Sem médico padrão: enquanto nome, CRM e UF estiverem vazios a receita não é gerada. */
export const CONFIG_PADRAO: AppSettings = {
  medico: { nome: '', crm: '', uf: '', especialidade: '' },
  preferencia_laboratorio: 'sem_preferencia',
  tema: 'light',
  mostrar_evidencias_painel: true,
  alertas_interacao: true,
  idioma: 'pt-BR',
};

export function carregarConfig(usuarioId: string | null | undefined): AppSettings {
  try {
    const bruto = localStorage.getItem(chave(usuarioId));
    if (!bruto) return CONFIG_PADRAO;
    const lido = JSON.parse(bruto) as Partial<AppSettings> | null;
    if (!lido || typeof lido !== 'object') return CONFIG_PADRAO;
    const medico = Object.fromEntries(Object.entries(lido.medico ?? {}).filter(([, v]) => typeof v === 'string'));
    return { ...CONFIG_PADRAO, ...lido, medico: { ...CONFIG_PADRAO.medico, ...medico } };
  } catch {
    return CONFIG_PADRAO;
  }
}

/** `false` quando o navegador recusou a gravação. */
export function salvarConfig(usuarioId: string | null | undefined, config: AppSettings): boolean {
  try {
    localStorage.setItem(chave(usuarioId), JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}
