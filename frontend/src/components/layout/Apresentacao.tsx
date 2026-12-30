import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Marca } from './Marca';

const RECURSOS = [
  {
    titulo: 'Receita e anexo técnico separados',
    texto: 'O paciente recebe a receita limpa. Os alertas, as fontes e as limitações da checagem ficam num anexo para o prontuário. Os dois nunca saem na mesma folha.',
  },
  {
    titulo: 'Bulas e apresentações à mão',
    texto: 'Busque por molécula, marca ou indicação e veja concentrações, contraindicações, uso na gestação e ajuste renal sem sair da consulta.',
  },
  {
    titulo: 'Se a internet cair, a prescrição não some',
    texto: 'O que ainda não chegou ao servidor fica guardado no navegador, marcado como pendente, até você conferir e reenviar. O sistema nunca diz que salvou sem confirmação.',
  },
];

const CHECAGENS: [string, string][] = [
  ['Interações', 'Entre os itens da receita e com o que o paciente já usa.'],
  ['Alergias', 'Compara o que foi informado com cada medicamento escolhido.'],
  ['Gestação e lactação', 'Avisa quando há contraindicação ou risco a pesar.'],
  ['Função renal', 'Mostra a orientação de ajuste para a faixa de filtração.'],
];

/** Página pública. Só descreve o que existe no produto hoje: sem números de desempenho, clientes ou selos. */
export function Apresentacao() {
  return (
    <div className="min-h-dvh bg-card text-foreground">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
        <Link href="/" aria-label="PRESCREVE-AI — início"><Marca /></Link>
        <Button size="lg" className="h-11 px-5" nativeButton={false} render={<Link href="/login" />}>Entrar</Button>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24 lg:pt-20">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.1] md:text-5xl">A dose calculada, com a conta à vista.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              O PRESCREVE-AI ajuda você a prescrever no consultório: calcula a dose pela apresentação que o paciente vai comprar,
              confere a segurança e monta a receita.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" className="h-12 px-6 text-base" nativeButton={false} render={<Link href="/login" />}>Entrar ou criar conta</Button>
              <Button size="lg" variant="outline" className="h-12 px-6 text-base" nativeButton={false} render={<Link href="/dosagem" />}>Ver o cálculo de doses</Button>
            </div>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Apoio à decisão, para uso por médicos. O diagnóstico, a prescrição e a conferência final são sempre do médico.
            </p>
          </div>
          <ExemploDeCalculo />
        </section>

        <section className="bg-background">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16 lg:py-24">
            <div>
              <h2 className="text-3xl font-semibold leading-tight">Quando falta um dado, ele pergunta. Não chuta.</h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Sem peso, sem idade ou sem uma regra de dose confiável, o cálculo para e diz o que está faltando.
                O mesmo vale para a checagem de segurança: o que não pôde ser verificado aparece como não verificado, nunca como “sem risco”.
              </p>
            </div>
            <dl className="divide-y divide-border border-y border-border">
              {CHECAGENS.map(([nome, texto]) => (
                <div key={nome} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                  <dt className="font-semibold">{nome}</dt>
                  <dd className="leading-relaxed text-muted-foreground">{texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 lg:py-24">
          <h2 className="max-w-2xl text-3xl font-semibold leading-tight">Feito para o ritmo da consulta</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {RECURSOS.map(r => (
              <div key={r.titulo}>
                <h3 className="text-lg font-semibold">{r.titulo}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{r.texto}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-background">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
            <h2 className="text-2xl font-semibold">O que ele não faz</h2>
            <ul className="mt-6 grid gap-x-12 gap-y-4 leading-relaxed text-muted-foreground md:grid-cols-2">
              <li>Não decide por você, nem emite receita sem a sua revisão.</li>
              <li>Não cobre todas as interações existentes. A ausência de alerta não garante que a combinação seja segura.</li>
              <li>Não substitui a bula vigente nem o protocolo da sua instituição.</li>
              <li>Não possui, hoje, registro ou certificação de órgão regulador a apresentar.</li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground md:px-8">
        <span>PRESCREVE-AI, apoio à prescrição médica.</span>
        <Link href="/login" className="py-2 font-medium text-brand hover:underline">Entrar</Link>
      </footer>
    </div>
  );
}

/** Ilustração do passo a passo. Conta aritmética conferível, sem paciente nem recomendação terapêutica. */
function ExemploDeCalculo() {
  const passos: [string, string, string][] = [
    ['Dose por tomada', '15 mg/kg × 12 kg', '180 mg'],
    ['Concentração do frasco', '160 mg em 5 mL', '32 mg/mL'],
    ['Volume por tomada', '180 mg ÷ 32 mg/mL', '5,6 mL'],
  ];
  return (
    <figure className="rounded-2xl border border-border bg-background p-5 md:p-7">
      <figcaption className="text-sm text-muted-foreground">{'Exemplo de conta: criança de 12 kg, suspensão oral de 160\u00a0mg/5\u00a0mL'}</figcaption>
      <ol className="mt-5 space-y-4">
        {passos.map(([nome, conta, resultado]) => (
          <li key={nome} className="flex items-baseline justify-between gap-4 border-b border-border pb-4 last:border-0 last:pb-0">
            <span>
              <span className="block text-sm font-medium">{nome}</span>
              <span className="block text-sm text-muted-foreground">{conta}</span>
            </span>
            <span className="whitespace-nowrap text-xl font-semibold text-brand">{resultado}</span>
          </li>
        ))}
      </ol>
      <p className="mt-5 rounded-lg bg-warning-subtle px-3 py-2.5 text-sm text-warning">Se o peso não for informado, o cálculo não é feito.</p>
    </figure>
  );
}
