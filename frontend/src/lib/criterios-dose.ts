/**
 * Critérios de redução da apixabana na FA, como estão na ficha (bula do Eliquis, fonte registrada no esquema): idade ≥ 80 anos, peso ≤ 60 kg, creatinina ≥ 1,5 mg/dL.
 * Antes eram só texto: a dose cheia saía sem aviso mesmo com os dados na tela. O sistema conta e avisa; não troca a dose.
 */
export function avisoApixabana(e: { esquema?: string; idade?: number; peso?: number; creatinina?: number; clcr?: number }): string | null {
  const cheia = e.esquema === 'FA não valvar';
  const reduzida = e.esquema === 'FA com ≥ 2 critérios de redução';
  if (!cheia && !reduzida) return null;
  const n = (v: number) => String(v).replace('.', ',');
  const presentes: string[] = [], faltam: string[] = [];
  if (!e.idade) faltam.push('idade'); else if (e.idade >= 80) presentes.push(`idade ${Math.floor(e.idade)} anos`);
  if (!e.peso) faltam.push('peso'); else if (e.peso <= 60) presentes.push(`peso ${n(e.peso)} kg`);
  if (!e.creatinina) faltam.push('creatinina'); else if (e.creatinina >= 1.5) presentes.push(`creatinina ${n(e.creatinina)} mg/dL`);
  if (cheia) {
    if (presentes.length >= 2) return `O paciente tem ${presentes.length} critérios de redução (${presentes.join(', ')}). A ficha indica o esquema "FA com ≥ 2 critérios de redução", 2,5 mg 2x/dia.`;
    if (presentes.length + faltam.length >= 2) return `Falta ${faltam.join(' e ')} para conferir os critérios de redução da dose.`;
    return null;
  }
  // Com ClCr de 15 a 29 a ficha também indica 2,5 mg na FA, independentemente da contagem
  if (e.clcr !== undefined && e.clcr < 30) return null;
  return presentes.length + faltam.length < 2 ? `Com os dados informados, o paciente tem ${presentes.length} critério(s) de redução, e a ficha pede pelo menos 2 para 2,5 mg.` : null;
}
