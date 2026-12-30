/** Confere os dígitos verificadores do CPF (com ou sem pontuação). Sequências repetidas (111…) são inválidas. */
export function cpfValido(valor: unknown): boolean {
  if (typeof valor !== 'string') return false;
  const d = valor.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number): number => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

export const UFS = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

/** Só dígitos, sem zeros à esquerda: "012.345" e "12345" são o mesmo CRM. */
export function normalizarCrm(crm: string): string {
  return crm.replace(/\D/g, '').replace(/^0+/, '');
}
