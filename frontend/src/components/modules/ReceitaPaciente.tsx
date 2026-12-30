// ============================================================
// RM-105.2 — Receita do PACIENTE (parte 1 da impressão)
//
// Componente deliberadamente SEM acesso a dados do motor de segurança: não recebe o resultado da
// verificação, o contexto nem as alergias. Isso garante, por construção (e por teste), que nenhuma
// informação técnica vaza para a via do paciente.
//
// RM-108: um documento por tipo de receita, com as vias que a norma pede (`receita-controle.ts`).
// Documento que depende de talonário oficial aparece só na tela, nunca no papel.
// ============================================================

import { Fragment } from 'react';
import { REGRAS_TIPO } from '@/lib/receita-controle';
import {
  AVISO_NAO_ASSINADA, documentoImprimivel, doseComUnidades, posologiaPorExtenso, formatarCrm, quantidadeComExtenso, separarDocumentos,
  type DocumentoReceita, type ReceitaItem, type ReceitaMedico, type ReceitaPacienteInfo,
} from '@/lib/receita';

export type { ReceitaItem, ReceitaMedico, ReceitaPacienteInfo };

const TEXTO_VIA: Record<string, [string, string]> = {
  // art. 52 da Portaria SVS/MS 344/1998
  controle_especial: ['1ª via: Retenção da Farmácia ou Drogaria', '2ª via: Orientação ao Paciente'],
  // art. 10 da RDC 471/2021: a farmácia retém a 2ª via
  antimicrobiano: ['1ª via: Paciente', '2ª via: Retenção da Farmácia ou Drogaria'],
  retencao_glp1: ['1ª via: Paciente', '2ª via: Retenção da Farmácia ou Drogaria'],
};

const TITULO: Record<string, string> = {
  simples: 'RECEITA MÉDICA',
  controle_especial: 'RECEITA DE CONTROLE ESPECIAL',
  antimicrobiano: 'RECEITA MÉDICA · RETENÇÃO DE RECEITA',
  retencao_glp1: 'RECEITA MÉDICA · RETENÇÃO DE RECEITA',
};

function Campo({ rotulo, valor }: { rotulo: string; valor?: string }) {
  return (
    <p>
      <span className="text-slate-500">{rotulo}: </span>
      <span className="font-medium text-slate-900">{valor?.trim() || '______________________________'}</span>
    </p>
  );
}

function Via({
  doc, rotuloVia, patient, medico, hoje, quebra, orientacoes, retorno,
}: {
  doc: DocumentoReceita;
  rotuloVia?: string;
  patient: ReceitaPacienteInfo;
  medico: ReceitaMedico;
  hoje: string;
  quebra: boolean;
  orientacoes?: string;
  retorno?: string;
}) {
  const regra = REGRAS_TIPO[doc.tipo];
  const controlada = regra.quantidade_por_extenso;
  return (
    <article data-receita-doc={doc.tipo} className={`p-8 print:p-0 ${quebra ? 'print:break-before-page border-t-2 border-dashed border-slate-300 print:border-0' : ''}`}>
      <table className="w-full border-collapse">
      {/* Receita longa: a folha seguinte saía sem o nome do paciente. O navegador repete este cabeçalho em cada página. */}
      {doc.itens.length > 3 && (
        <thead className="hidden print:table-header-group" data-receita-cabecalho-repetido><tr><td className="pb-3 text-[10px] text-slate-700">
          Paciente: {patient.nome} · {medico.nome}, {formatarCrm(medico)} · {hoje} · {doc.itens.length} medicamentos nesta receita
        </td></tr></thead>
      )}
      <tbody><tr><td className="p-0 align-top">
      <div className="border-b-2 border-slate-900 pb-4 mb-4">
        <h2 className="text-lg font-bold text-slate-900">{medico.nome}</h2>
        <p className="text-sm text-slate-700">{[medico.especialidade, formatarCrm(medico)].filter(Boolean).join(' · ')}</p>
        {medico.endereco && <p className="text-xs text-slate-600">{medico.endereco}</p>}
        {medico.telefone && <p className="text-xs text-slate-600">Tel: {medico.telefone}</p>}
      </div>

      <div className="text-center mb-4">
        <p className="text-base font-bold text-slate-800 tracking-wide border border-slate-400 inline-block px-6 py-1 rounded">{TITULO[doc.tipo] ?? regra.rotulo}</p>
        {rotuloVia && <p className="text-xs font-semibold text-slate-800 mt-1">{rotuloVia}</p>}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <Campo rotulo="Paciente" valor={patient.nome} />
        <p>
          <span className="text-slate-500">Idade: </span><span className="font-medium">{patient.idade || '______'}</span>
          <span className="text-slate-500 ml-3">Sexo: </span><span className="font-medium">{patient.sexo || '______'}</span>
        </p>
        {(controlada || patient.cpf) && <Campo rotulo="CPF ou passaporte" valor={patient.cpf} />}
        <div className="col-span-2"><Campo rotulo="Endereço" valor={patient.endereco} /></div>
        {patient.diagnostico && <div className="col-span-2 text-xs"><Campo rotulo="CID/Diagnóstico" valor={patient.diagnostico} /></div>}
      </div>

      <ol className="space-y-5">
        {doc.itens.map(({ item }, i) => {
          const temMarca = item.nome_comercial.trim() !== '' && item.nome_comercial.trim().toLowerCase() !== item.molecula.trim().toLowerCase();
          return (
            <li key={item.id} className="break-inside-avoid" data-receita-item>
              <p className="font-bold text-slate-900 flex flex-wrap justify-between gap-x-4">
                <span>{i + 1}. {[item.molecula.charAt(0).toUpperCase() + item.molecula.slice(1), item.concentracao].filter(Boolean).join(' ')}{item.forma_farmaceutica && `, ${item.forma_farmaceutica}`}</span>
                {item.quantidade && <span data-receita-quantidade>{(controlada && quantidadeComExtenso(item.quantidade)) || item.quantidade}</span>}
              </p>
              {temMarca && <p className="text-sm text-slate-700 ml-4">Marca: {[item.nome_comercial, item.concentracao].filter(Boolean).join(' ')}</p>}
              <p className="text-sm text-slate-800 ml-4">
                {posologiaPorExtenso(item.posologia ? `${item.posologia}${item.via && !new RegExp(`(?<![\\p{L}])${item.via.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(item.posologia) ? ` · ${posologiaPorExtenso(item.via) === item.via ? `Via: ${item.via}` : item.via}` : ''}` : [doseComUnidades({ dose: item.dose, concentracao: item.concentracao, forma: item.forma_farmaceutica }), item.via, item.frequencia].filter(Boolean).join(' · '))}
                {item.duracao && !(item.uso_continuo && /^uso cont[ií]nuo$/i.test(item.duracao.trim())) && ` · Duração: ${item.duracao}`}
                {item.uso_continuo && ' · USO CONTÍNUO'}
              </p>
              {item.instrucoes && <p className="text-xs text-slate-600 ml-4">{item.instrucoes}</p>}
            </li>
          );
        })}
      </ol>

      {orientacoes?.trim() && <p className="mt-6 text-sm text-slate-800 whitespace-pre-line"><strong>Orientações:</strong> {orientacoes}</p>}
      {retorno?.trim() && <p className="mt-1 text-sm text-slate-800"><strong>Retorno:</strong> {retorno}</p>}

      <div className="mt-10 pt-4 border-t border-slate-300 break-inside-avoid">
        <div className="flex justify-between items-end gap-6 text-sm text-slate-700">
          <div className="text-xs text-slate-600 max-w-[55%]">
            {regra.validade_dias && <p className="font-medium">Validade: {regra.validade_dias} dias a partir da emissão.</p>}
            <p data-receita-aviso-assinatura>{AVISO_NAO_ASSINADA}</p>
          </div>
          <div className="text-center">
            <p>{hoje}</p>
            <div className="mt-10 border-t border-slate-500 pt-1 w-56">
              <p className="text-xs">{medico.nome}</p>
              <p className="text-xs">{formatarCrm(medico)}</p>
              <p className="text-xs text-slate-500">Assinatura e carimbo</p>
            </div>
          </div>
        </div>
        {doc.tipo === 'controle_especial' && (
          <div className="mt-6 grid grid-cols-2 gap-4 text-xs text-slate-700">
            <div className="border border-slate-400 p-2 space-y-2"><p className="font-semibold">Identificação do comprador</p><p>Nome: ____________________________</p><p>CPF ou passaporte: ________________</p><p>Endereço: _________________________</p><p>Telefone: _________________________</p></div>
            <div className="border border-slate-400 p-2 space-y-2"><p className="font-semibold">Identificação do fornecedor</p><p className="pt-10">Farmacêutico: ____________________</p><p>Data: ____/____/______</p></div>
          </div>
        )}
      </div>
      </td></tr></tbody>
      </table>
    </article>
  );
}

export function ReceitaPaciente({
  patient, items, medico, hoje, orientacoes, retorno,
}: {
  patient: ReceitaPacienteInfo;
  items: ReceitaItem[];
  medico: ReceitaMedico;
  hoje: string;
  orientacoes?: string;
  retorno?: string;
}) {
  const docs = separarDocumentos(items);
  const imprimiveis = docs.filter(documentoImprimivel);
  const outros = docs.filter((d) => !documentoImprimivel(d));
  return (
    <div id="print-area" data-print-part="receita">
      {outros.map((d) => (
        <div key={d.id} data-receita-bloqueada={d.tipo} className="print:hidden m-4 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">{d.tipo in TITULO ? 'Uso restrito a estabelecimento de saúde' : REGRAS_TIPO[d.tipo].rotulo}</p>
          <p className="mt-1">{d.itens.map(({ item }) => [item.molecula, item.concentracao, item.quantidade && `(${item.quantidade})`].filter(Boolean).join(' ')).join('; ')}</p>
          <p className="mt-1 text-xs">
            {d.itens.find((i) => i.classificacao.restricao_estabelecimento)?.classificacao.restricao_estabelecimento ?? REGRAS_TIPO[d.tipo].aviso} Este item fica fora da impressão.
          </p>
        </div>
      ))}
      {imprimiveis.map((doc, n) => (
        <Fragment key={doc.id}>
          {Array.from({ length: REGRAS_TIPO[doc.tipo].vias }, (_, v) => (
            <Via
              key={v} doc={doc} rotuloVia={TEXTO_VIA[doc.tipo]?.[v]} patient={patient} medico={medico} hoje={hoje} quebra={n > 0 || v > 0}
              orientacoes={orientacoes} retorno={retorno}
            />
          ))}
        </Fragment>
      ))}
    </div>
  );
}
