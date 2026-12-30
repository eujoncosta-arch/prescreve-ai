/** "Repetir receita": leva os medicamentos de uma receita anterior para uma nova, na Prescrição rápida. Nada é emitido: o médico confere e completa. */
import type { ReceitaItem } from './receita';
import type { DoseEstruturada } from './types';

const ROTULO_FREQUENCIA: Record<string, string> = {
  '2x/dia': '2x/dia (12/12h)', '3x/dia': '3x/dia (8/8h)', '4x/dia': '4x/dia (6/6h)',
  a_cada_4h: 'A cada 4h', a_cada_6h: 'A cada 6h', a_cada_8h: 'A cada 8h', a_cada_12h: 'A cada 12h', dose_unica: 'Dose única', sos: 'Se necessário',
};

/** Dose e frequência só vêm quando foram registradas de forma estruturada; senão ficam em branco, com o texto anterior como recado ao médico. */
export function rascunhoParaRepetir(e: {
  nome: string; diagnostico?: string; orientacoes?: string; retorno?: string;
  itens: ReceitaItem[]; doses: { molecula: string; dose?: DoseEstruturada }[];
}) {
  const agora = Date.now();
  return {
    patient: { nome: e.nome, diagnostico: e.diagnostico ?? '' }, orientacoes: e.orientacoes ?? '', retorno: e.retorno ?? '', emissao: null,
    rxItems: e.itens.map((i, n) => {
      // Medicamento repetido na receita: não dá para saber qual dose é de qual linha
      const achadas = e.doses.filter((d) => d.molecula === i.molecula);
      const d = achadas.length === 1 ? achadas[0].dose : undefined;
      return {
        id: `rep-${agora}-${n}`, molecula: i.molecula, nome_comercial: i.nome_comercial, laboratorio: '', concentracao: i.concentracao, forma_farmaceutica: i.forma_farmaceutica,
        quantidade: i.quantidade ?? '', dose: d ? `${String(d.valor).replace('.', ',')} ${d.unidade}` : '', via: i.via,
        frequencia: d ? (d.frequencia_detalhe ?? ROTULO_FREQUENCIA[d.frequencia] ?? (d.frequencia === 'uso_continuo' ? '' : d.frequencia)) : '',
        duracao: i.duracao, instrucoes: i.instrucoes, uso_continuo: i.uso_continuo, tipo_receita_confirmado: i.tipo_receita_confirmado,
        aviso_medico: `Receita anterior: ${i.posologia || [i.dose, i.frequencia].filter(Boolean).join(', ')}. Confira a dose, as alergias e os dados atuais do paciente.`,
      };
    }),
  };
}
