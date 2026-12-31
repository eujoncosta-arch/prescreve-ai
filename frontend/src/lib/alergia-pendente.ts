/**
 * Alergia que exige justificativa e que o cruzamento por molécula não resolve: classe ("penicilina", "sulfa"), outra molécula
 * do mesmo grupo ou nome não reconhecido. Os grupos e as fontes ficam só em REGRAS_GRUPO_ALERGIA (safety-allergy.ts).
 * Os avisos que não exigem justificativa já vêm em `alertas` do resultado. Ausência de alerta não exclui reação.
 */
import { chave, fichasDaMolecula } from './marcas';
import { alergiaTemGrupo, grupoEntre, textoDoGrupo } from './safety-allergy';
import type { QuickSafetyAlert, SafetyCheckResult } from './safety-rules';

export function alertasDeAlergiaPendente(r: SafetyCheckResult | null | undefined): QuickSafetyAlert[] {
  const av = r?.avaliacao_alergias;
  if (!r || !av?.registros?.length) return [];
  const itens = [...(r.moleculas_verificadas ?? []).map((m) => ({ texto: m.entrada, molecula: m.molecula })), ...(r.moleculas_nao_verificadas ?? []).map((m) => ({ texto: m.entrada, molecula: m.entrada }))];
  const saida: QuickSafetyAlert[] = [];
  for (const reg of av.registros) {
    if (!reg.valido || reg.identificacao_molecular === 'nao_aplicavel') continue;
    if (alergiaTemGrupo([reg.substancia, reg.molecula ?? ''])) {
      for (const i of itens) {
        // Já há alerta da mesma molécula que exige justificativa. Um aviso simples não substitui este.
        if (av.alertas.some((a) => a.registro_indice === reg.indice && a.item === i.texto && a.severidade !== 'warning')) continue;
        const g = grupoEntre(reg, [i.molecula], fichasDaMolecula(i.molecula).map((d) => d.classe));
        if (g?.nivel !== 'danger') continue;
        saida.push({ id: `alergia-grupo-${reg.indice}-${chave(i.texto)}`, tipo: 'alergia', severidade: 'danger', ...textoDoGrupo(reg, i.texto, g) });
      }
    } else if (reg.identificacao_molecular !== 'confirmada' && itens.length) {
      saida.push({
        id: `alergia-nao-comparada-${reg.indice}`, tipo: 'alergia', severidade: 'danger',
        titulo: `Alergia a "${reg.substancia}" não foi comparada com a receita`,
        descricao: 'O sistema não reconheceu esta substância com segurança. Nenhum medicamento da receita foi comparado com ela.',
        acao: 'Confira você mesmo a alergia com cada medicamento, ou corrija o nome da substância.',
      });
    }
  }
  return saida;
}
