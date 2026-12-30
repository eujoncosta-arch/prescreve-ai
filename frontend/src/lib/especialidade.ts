import { ESPECIALIDADE_LABEL } from './physician-profile';

/** Cadastros antigos guardam o código ("clinica_medica"); a receita precisa do nome por extenso. */
export const rotuloEspecialidade = (v: string): string => (ESPECIALIDADE_LABEL as Record<string, string>)[v] ?? v;
