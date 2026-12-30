# RM-108 — Reavaliação completa: doses, marcas, interações, telas e servidor

Este relatório descreve correções técnicas e conferência contra bulas. **Não é validação clínica nem homologação regulatória.** Nenhuma regra recebeu selo de "validada".

## O que mudou

**Doses (falha fechada).** O sistema só mostra dose quando valor, unidade, base (kg, m², dia), população, via e apresentação são inequívocos. Nos demais casos bloqueia, mostra o texto do cadastro e oferece a prescrição manual com ciência do médico.
- Criança sem regra pediátrica nunca recebe dose de adulto. Adolescente com menos de 40 kg não recebe dose fixa de adulto.
- Com TFG abaixo de 30, ficha que manda mudar a dose bloqueia o número. Os esquemas renais declaram a faixa de ClCr em que valem.
- "Evitar", "contraindicado" e "não usar" bloqueiam na faixa renal ou hepática do paciente.
- Apresentação injetável nunca recebe posologia oral, nem o contrário.
- Falta de dado renal ou hepático gera aviso; nunca passa em silêncio.
- Quando há mais de um regime, o médico escolhe o esquema.

**Catálogo.** 422 fichas, 40 delas novas (essenciais que faltavam). Correções de composição, concentração, marca e laboratório contra bulas. Marcas digitadas passaram a ser reconhecidas na checagem de interações.

**Interações.** 335 registros novos com fonte nos essenciais. Códigos ATC completados em cerca de 60 fichas, que antes ficavam fora das regras por classe. A gravidade é classificação do projeto: as bulas quase não graduam.

**Especialidades.** 55 cadastradas; 40 têm medicamentos associados.

**Telas.** Início, menu, busca, login, calculadoras e apresentação refeitos. Telas com dados simulados ficam indisponíveis fora do modo demonstração.

**Servidor.** Nome do paciente, receita emitida e CRM cifrados; histórico de auditoria encadeado; contas novas só emitem receita após conferência do CRM por um administrador.

**Conteúdo fixo que parecia calculado (achado ao percorrer a consulta).** Retirados da consulta:
- O cartão de prognóstico, que mostrava "Framingham 22%", "tabagismo ativo" e "função renal preservada" para qualquer hipertenso, sem usar os dados do paciente.
- O percentual "Framingham em 10 anos", a meta de LDL e a intensidade de estatina do painel de risco, que vinham de uma pontuação interna dividida por 5.
- O texto genérico de "benefício demonstrado em ensaios" para moléculas sem estudo cadastrado.

O painel de risco agora responde "dados insuficientes" e lista o que falta. Ele usa a idade do campo próprio, ignora doença negada ("nega diabetes") e só avalia os medicamentos escolhidos. Uma hipótese não aparece mais só pela ausência de sintomas. A sociedade exibida é a da diretriz citada, e notas técnicas de dose não saem mais como posologia da receita.

## Conferência

Oito grupos de auditoria leram as bulas; outros revisores aplicaram as correções relendo a fonte. Ao final, dois fiscais independentes conferiram 143 pontos por amostragem (doses de alto risco e de consultório). Acharam 1 divergência crítica (enoxaparina na insuficiência renal grave) e outras de gravidade alta; todas essas foram corrigidas e ganharam teste ou trava no motor quando o defeito era de cálculo. **A amostra não cobre o catálogo inteiro.** Parte das bulas foi lida em sites que as reproduzem, não no bulário da Anvisa.

## Decisões que cabem a médicos

- Hipercalemia: velocidade do gluconato de cálcio (rótulo até 200 mg/min; diretriz britânica usa mais rápido).
- Hidroclorotiazida: 12,5–25 mg (prática e diretrizes) ou 50–100 mg (bula).
- Nitrofurantoína 6/6 h ou 12/12 h; amoxicilina em dose alta; hidromorfona (fator de conversão); faixa da epinefrina em infusão.
- Uso pediátrico: furosemida, losartana, metoclopramida, biperideno, propiltiouracila, gabapentina.
- Digoxina com ClCr abaixo de 15; hepatopatia grave com perindopril, clopidogrel, acarbose; tionamidas na lactação.
- Rifampicina na profilaxia meningocócica; isoniazida a partir de 60 kg; metotrexato semanal intramuscular (teto).
- Gravidade das interações; sertralina, citalopram e escitalopram com tamoxifeno.
- Sem fonte suficiente, por isso bloqueados ou ausentes: rotação de metadona e buprenorfina, sulfametoxazol-trimetoprima na pneumocistose, doses subcutâneas paliativas, heparina em TVP/TEP, ciclofosfamida IV.
- Itens de UTI não conferidos: limites de norepinefrina, infusões de fentanil e cetamina, succinilcolina acima de 1,1 mg/kg, vancomicina por peso.

## Limites

- Falta revisão por outros médicos e avaliação do enquadramento na RDC 657/2022 (software como dispositivo médico).
- Adequação à LGPD não foi avaliada por especialista.
- A receita não tem assinatura ICP-Brasil: precisa ser impressa e assinada.
- Não há recuperação de senha por e-mail nem consulta automática ao CFM.
- Não existe rotação das chaves que cifram os dados.

## Próximos passos

1. Revisão das decisões acima por médicos de cada área.
2. Assinatura digital ICP-Brasil e serviço de e-mail.
3. Avaliação regulatória e de LGPD.
4. Rotação de chaves e exportação periódica da auditoria.
5. Conferência do restante do catálogo no bulário da Anvisa.

## Conferência final na tela (30/12/2026)

Percurso feito no navegador com conta e paciente fictícios, em banco local: consulta completa, receita emitida, confirmada pelo servidor, reaberta e cancelada. Corrigido nessa passagem:

- não havia botão para cancelar receita emitida; agora há, com motivo obrigatório, e a cancelada não imprime;
- a avaliação final pedia opinião sobre todas as opções; agora só sobre o que foi prescrito;
- posologias repetiam unidade e intervalo ("4 mg 1x/dia mg — 1x/dia");
- risco sem dados suficientes era gravado como "baixo"; agora não é gravado;
- a prescrição rápida ficava ilegível no celular.

Verificações: 2.409 testes do frontend, 209 do backend e 29 no navegador, sem falhas. Isso é aprovação técnica, não validação clínica.
