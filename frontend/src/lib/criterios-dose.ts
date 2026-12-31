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
  if (e.clcr !== undefined && e.clcr < 15) return 'ClCr abaixo de 15 mL/min: apixabana não é recomendada.';
  if (cheia) {
    if (e.clcr !== undefined && e.clcr < 30) return 'ClCr entre 15 e 29 mL/min: na FA, considerar 2,5 mg 2x/dia mesmo sem 2 critérios de redução (bula europeia e UKKA 2026; a diretriz brasileira de 2025 usa só os critérios).';
    if (presentes.length >= 2) return `O paciente tem ${presentes.length} critérios de redução (${presentes.join(', ')}). A ficha indica o esquema "FA com ≥ 2 critérios de redução", 2,5 mg 2x/dia.`;
    if (presentes.length + faltam.length >= 2) return `Falta ${faltam.join(' e ')} para conferir os critérios de redução da dose.`;
    return null;
  }
  // Com ClCr de 15 a 29 a ficha também indica 2,5 mg na FA, independentemente da contagem
  if (e.clcr !== undefined && e.clcr < 30) return null;
  return presentes.length + faltam.length < 2 ? `Com os dados informados, o paciente tem ${presentes.length} critério(s) de redução, e a ficha pede pelo menos 2 para 2,5 mg.` : null;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Nota informativa (não exige justificativa): edoxabana em dose cheia na FA com ClCr a partir de 80 mL/min. Fonte: bula do Lixiana. */
export function notaEdoxabana(e: { esquema?: string; clcr?: number }): string | null {
  if (e.esquema !== 'FA não valvar (ClCr > 50)' || e.clcr === undefined || e.clcr < 80) return null;
  return `ClCr ${String(Math.round(e.clcr * 10) / 10).replace('.', ',')} mL/min: na FA, com ClCr a partir de 80, a bula descreve tendência a menor eficácia que a varfarina. Avaliar outro anticoagulante.`;
}

/**
 * Critérios de redução da edoxabana (bula brasileira do Lixiana): basta 1 entre ClCr 15–50 mL/min, peso ≤ 60 kg e inibidor da P-gp, exceto amiodarona.
 * Verapamil e quinidina contam pela bula brasileira; a bula europeia e a diretriz brasileira de FA de 2025 não reduzem, e o aviso diz isso.
 * `medicamentosEmUso` são os nomes digitados. O sistema avisa; não troca a dose.
 */
export function avisoEdoxabana(e: { esquema?: string; peso?: number; clcr?: number; medicamentosEmUso?: string[] }): string | null {
  const cheia = e.esquema === 'FA não valvar (ClCr > 50)' || e.esquema === 'TVP/EP, após heparina inicial (≥ 5 dias)';
  const reduzida = e.esquema === 'FA com ≥ 1 critério de redução' || e.esquema === 'TVP/EP com ≥ 1 critério de redução';
  if (!cheia && !reduzida) return null;
  if (e.clcr !== undefined && e.clcr < 15) return 'ClCr abaixo de 15 mL/min: edoxabana não é recomendada.';
  const n = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
  const emUso = (e.medicamentosEmUso ?? []).map(semAcento);
  const achar = (nomes: string[]) => nomes.filter((x) => emUso.some((m) => m.includes(semAcento(x))));
  const inibidores = achar(['ciclosporina', 'dronedarona', 'eritromicina', 'cetoconazol']);
  const divergentes = achar(['verapamil', 'quinidina']);
  const presentes: string[] = [], faltam: string[] = [];
  if (e.clcr === undefined) faltam.push('ClCr'); else if (e.clcr <= 50) presentes.push(`ClCr ${n(e.clcr)} mL/min`);
  if (!e.peso) faltam.push('peso'); else if (e.peso <= 60) presentes.push(`peso ${n(e.peso)} kg`);
  if (inibidores.length) presentes.push(`uso de ${inibidores.join(' e ')}`);
  if (cheia) {
    if (presentes.length) return `O paciente tem critério de redução (${presentes.join(', ')}). Basta 1 para usar 30 mg 1x/dia.`;
    if (divergentes.length) return `Em uso de ${divergentes.join(' e ')}: a bula brasileira reduz para 30 mg 1x/dia; a bula europeia e a diretriz brasileira de FA de 2025 mantêm 60 mg.`;
    if (faltam.length) return `Falta ${faltam.join(' e ')} para conferir os critérios de redução da dose.`;
    return null;
  }
  return presentes.length + divergentes.length + faltam.length === 0 ? 'Com os dados informados, não há critério de redução, e a ficha pede pelo menos 1 para 30 mg. Dose abaixo da indicada protege menos.' : null;
}
