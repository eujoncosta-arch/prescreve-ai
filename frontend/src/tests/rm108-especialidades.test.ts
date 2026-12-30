import { describe, it, expect } from 'vitest';
import { getAllDrugs } from '@/lib/pharma-database';
import { ESPECIALIDADES_CFM, IDS_MAPEADOS, especialidadesComMedicamentos, especialidadesDoMedicamento, filtrarPorEspecialidade } from '@/lib/especialidades';

describe('RM-108 — especialidades', () => {
  const todos = getAllDrugs();
  it('55 especialidades distintas da Resolução CFM 2.472/2026', () => { expect(new Set(ESPECIALIDADES_CFM).size).toBe(55); });
  it('todo id mapeado existe no catálogo e todo medicamento do catálogo está mapeado', () => {
    const ids = new Set(todos.map((d) => d.id));
    expect(IDS_MAPEADOS.filter((i) => !ids.has(i))).toEqual([]); expect(todos.filter((d) => !IDS_MAPEADOS.includes(d.id)).map((d) => d.id)).toEqual([]);
  });
  it('filtro: sem escolha não esconde nada; com escolha só devolve a especialidade; a contagem confere', () => {
    expect(filtrarPorEspecialidade(todos, null)).toHaveLength(todos.length);
    for (const { nome, total } of especialidadesComMedicamentos(todos.map((d) => d.id))) {
      const f = filtrarPorEspecialidade(todos, nome); expect(f, nome).toHaveLength(total); expect(f.every((d) => especialidadesDoMedicamento(d.id).includes(nome))).toBe(true);
    }
  });
});
