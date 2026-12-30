/** JSON canônico determinístico. Valores não finitos (NaN/Infinity) não são serializáveis em JSON e são rejeitados (nunca "arredondados"). */
export function canonicalizar(valor: unknown): string {
  if (valor === null) return 'null';
  switch (typeof valor) {
    case 'string':
    case 'boolean':
      return JSON.stringify(valor);
    case 'number':
      if (!Number.isFinite(valor)) {
        throw new TypeError('valor numérico não finito não é canonicalizável');
      }
      return JSON.stringify(valor);
    case 'object': {
      if (Array.isArray(valor)) {
        // Elementos nulos/indefinidos de ARRAY são preservados como null (a posição faz parte do conteúdo).
        return `[${valor.map((v) => (v === undefined ? 'null' : canonicalizar(v))).join(',')}]`;
      }
      const o = valor as Record<string, unknown>;
      const chaves = Object.keys(o)
        .filter((k) => o[k] !== undefined && o[k] !== null)
        .sort();
      return `{${chaves.map((k) => `${JSON.stringify(k)}:${canonicalizar(o[k])}`).join(',')}}`;
    }
    default:
      throw new TypeError(`tipo não canonicalizável: ${typeof valor}`);
  }
}
