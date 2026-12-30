/**
 * Alergia que o cruzamento por molécula não resolve: classe ("penicilina", "sulfa"), nome não reconhecido ou outra molécula do mesmo grupo.
 * Não afirma reação cruzada nem risco: exige que o médico confirme e justifique antes de emitir. O grupo sai do nome e da classe já cadastrados.
 */
import { chave, fichasDaMolecula } from './marcas';
import type { QuickSafetyAlert, SafetyCheckResult } from './safety-rules';

const GRUPOS: { nome: string; alergia: RegExp; farmaco: RegExp }[] = [
  { nome: 'betalactâmicos (penicilinas, cefalosporinas e carbapenêmicos)', alergia: /penicil|cefalosporin|carbapen|betalactam|ampicil|amoxicil/, farmaco: /penicil|cefalosporin|carbapen|betalactam/ },
  { nome: 'sulfonamidas', alergia: /sulfas?(?!t)$|sulfonamid|sulfamet|sulfadiaz|sulfassal|sulfasal/, farmaco: /sulfonamid|sulfamet|sulfadiaz|sulfassal|sulfasal/ },
  { nome: 'anti-inflamatórios não esteroidais', alergia: /^aines?$|antiinflamat/, farmaco: /^aine|aineanti|antiinflamatorionaoester|inibidorcox|coxibe/ },
];

const textoDoFarmaco = (molecula: string) => [chave(molecula), ...fichasDaMolecula(molecula).flatMap((d) => [chave(d.classe), chave(d.molecula)])];

export function alertasDeAlergiaPendente(r: SafetyCheckResult | null | undefined): QuickSafetyAlert[] {
  const av = r?.avaliacao_alergias;
  if (!r || !av?.registros?.length) return [];
  const itens = [...(r.moleculas_verificadas ?? []).map((m) => ({ texto: m.entrada, molecula: m.molecula })), ...(r.moleculas_nao_verificadas ?? []).map((m) => ({ texto: m.entrada, molecula: m.entrada }))];
  const saida: QuickSafetyAlert[] = [];
  for (const reg of av.registros) {
    if (!reg.valido || reg.identificacao_molecular === 'nao_aplicavel') continue;
    const textos = [chave(reg.substancia), ...(reg.molecula ? textoDoFarmaco(reg.molecula) : [])];
    const grupo = GRUPOS.find((g) => textos.some((t) => g.alergia.test(t)) || (reg.molecula && textos.some((t) => g.farmaco.test(t))));
    if (grupo) {
      for (const i of itens) {
        if (av.alertas.some((a) => a.registro_indice === reg.indice && a.item === i.texto)) continue;   // já há alerta da mesma molécula
        if (!textoDoFarmaco(i.molecula).some((t) => grupo.farmaco.test(t))) continue;
        saida.push({
          id: `alergia-grupo-${reg.indice}-${chave(i.texto)}`, tipo: 'alergia', severidade: 'danger',
          titulo: `Alergia informada a ${reg.substancia} × ${i.texto}`,
          descricao: `O paciente informou alergia a "${reg.substancia}"${reg.gravidade ? ` (${reg.gravidade})` : ''}${reg.reacao ? `, reação: ${reg.reacao}` : ''}. ${i.texto} está cadastrado no mesmo grupo: ${grupo.nome}. O sistema não avalia reação cruzada.`,
          acao: 'Confirme a alergia com o paciente antes de manter este medicamento.',
        });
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
