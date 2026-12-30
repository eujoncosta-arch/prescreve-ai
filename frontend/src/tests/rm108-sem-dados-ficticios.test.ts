// RM-108 (G9-22 a 26, 49): fora do modo demonstração o produto não inventa
// pacientes, médicos nem indicadores.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import { semEventosDeExemplo, type TimelineEvent } from '@/lib/timeline';

const APP = join(__dirname, '..', 'app');
const ler = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('RM-108 — sem dados fictícios', () => {
  it('evolução: retira o paciente de exemplo já gravado e preserva o que o médico escreveu', () => {
    const exemplo = {
      id: 'x', tipo: 'exame', titulo: 'Solicitação de exames laboratoriais',
      descricao: 'HbA1c, glicemia de jejum, creatinina, ureia, K+, Na+, lipidograma, EAS, microalbuminúria, ECG e fundo de olho.',
      data: '2026-01-01T00:00:00Z', paciente: 'Carlos Eduardo Souza', status: 'concluido', tags: [],
    } as TimelineEvent;
    const real = { ...exemplo, id: 'y', descricao: 'Texto do médico' } as TimelineEvent;
    expect(semEventosDeExemplo([exemplo, real], false)).toEqual([real]);
    expect(semEventosDeExemplo([exemplo, real], true)).toEqual([exemplo, real]);
  });

  it('nenhuma página cita o médico fictício', () => {
    const paginas = readdirSync(APP, { recursive: true }).map(String).filter(f => f.endsWith('page.tsx'));
    const comMedico = paginas.filter(f => /(nome|\?\?|autor):?\s*'Dr\. João Silva'/.test(readFileSync(join(APP, f), 'utf8')));
    expect(comMedico).toEqual([]);
  });

  it('início e apresentação não trazem percentuais, tempos médios nem alegações de validação', () => {
    for (const f of ['app/page.tsx', 'components/layout/InicioDoMedico.tsx', 'components/layout/Apresentacao.tsx']) {
      const src = ler(f).replace(/className=(\{[^}]*\}|"[^"]*")/g, '');
      expect(src, f).not.toMatch(/\d+\s*%|validad[oa]s?|SaMD|economia|tempo médio|certificad[oa] pel/i);
    }
  });

  it('fontes: --font-sans não referencia a si mesma', () => {
    expect(ler('app/globals.css')).not.toMatch(/--font-sans:\s*var\(--font-sans\)/);
    expect(existsSync(join(APP, 'not-found.tsx'))).toBe(true);
  });
});
