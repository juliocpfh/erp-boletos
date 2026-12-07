# Pacote melhorias 100mil (06/12/2026)

Busca geral em 8 frentes, só erros confirmados (cada um com a prova: script com dados fictícios ou passo a passo no navegador), e levantamento de melhorias para o dono escolher. Scripts das provas ficaram fora do Git.

**Resultado: 54 erros confirmados** (10 altos, 24 médios, 20 baixos; o número repetido da NFS-e foi achado por duas frentes e conta uma vez) e **101 melhorias**.

| Frente | Erros (alta/média/baixa) | Melhorias |
|---|---|---|
| 1. Dinheiro e cálculos | 9 (3/4/2) | 13 |
| 2. NF e NFS-e nacional | 8 (3/2/3) | 15 |
| 3. Telas no computador | 4 (0/3/1) | 14 |
| 4. Celular e sem internet | 7 (0/1/6) | 12 |
| 5. Nuvem e sincronia | 6 (1/4/1), 1 repetido com a frente 2 | 12 |
| 6. Segurança e LGPD | 4 (1/2/1) | 9 |
| 7. Documentos e comunicações | 12 (2/5/5) | 13 |
| 8. Dados, desempenho e banco | 5 (0/4/1) | 13 |

Testes de tela feitos na busca: kit (`--rapido`) passou no computador e no celular, com os links (2 min 24 s); percorredor de 600 telas sem erro no console nem botão sem ação.

## Correções e respostas (07/12/2026)

**Corrigidos nas PRs #456 a #462** (todas na `main` em 07/12; kit dos 7 juntos passou nos 4 lugares, 6 min 54 s). Ficaram: aluguel descontado da garantia na fila de NF e classificação 210003 (contador, 16/12), vencimento em 31/12 (C6), CNPJ alfanumérico no cadastro do inquilino. As melhorias estão em `MELHORIAS_100MIL.md`.

Respostas do dono (07/12): 1 = não volta e avisa (também no "Substituir…"); 2 = sim, 2% e 1% (os 0 já gravados vão para Pendências, opção a); 3 = pergunta a data, com o quadradinho "Pago em dia"; PC do certificado ligado com o usuário Júlio; fiador que sai assina o termo de troca.

## Perguntas ao dono (06/12, respondidas acima)

1. **"Voltar para este dia" volta o número da NF?** Recomendação: não. Ex.: em 10/12 a última NF é a 120; volta-se para 05/12 (era 112); a próxima continua 121. O mesmo para o número da NFS-e (obrigatório: o governo não aceita número repetido).
2. **Multa e juros em branco no cadastro do contrato:** hoje o contrato impresso diz 2% e 1%, mas o boleto, a notificação e o acordo usam 0%. Sugestão: em branco = 2% e 1% em todo lugar. Ex.: R$ 1.800,00 pago 10 dias atrasado: hoje R$ 0,00 a mais; com a sugestão, R$ 36,00 + R$ 6,00 = R$ 42,00.
3. **Baixa em lote de boletos vencidos:** hoje registra como "pago em dia" se ninguém marcar "pagaram atrasado" (no kit, boleto com 15 dias de atraso perdeu R$ 49,90 de multa e juros sem pergunta). Sugestão: boleto vencido no lote pergunta a data do pagamento (ou vem marcado "atrasado").
4. **Contador (16/12):** aluguel descontado da garantia deve ter NF? (hoje nunca entra na fila); classificação tributária do residencial na NFS-e (o sistema usa 210003; a tabela oficial de 26/10/2026 lista para a locação 200027, 200026 e 221001); as perguntas novas da frente 2 (B, no fim dela).
5. **C6:** vencimento em 31/12 (sem expediente ao público) pode ser pago no 1º dia útil de janeiro sem acréscimo? (FEBRABAN diz que sim; confirmar com o banco).

## Lotes de correção (cada um uma PR, com o kit de teste)

1. Segurança: frente 6, erros 1 a 4.
2. Dinheiro: frente 1, A1 a A6 e A9 (A7 espera o contador, A8 o C6).
3. NFS-e: frente 2, erros 1 a 4 e 6 a 8; frente 5, erros 2 e 3 (depois da pergunta 1).
4. Nuvem: frente 5, erros 1, 4, 5 e 6.
5. Documentos: frente 7, os 12 (o de multa e juros depois da pergunta 2).
6. Dados e banco: frente 8, os 5.
7. Telas e celular: frente 3, os 4; frente 4, os 7.

As melhorias ficam para o dono escolher (lista em B de cada frente).

---

## Frente 1: regras de dinheiro e cálculos (Pacote melhorias 100mil, 06/12/2026)

Arquivos olhados: `docs/js/calculos.js`, `brasilia.js`, `poupanca.js`, `config-regras.js`, `conciliacao.js` e as partes de dinheiro de `regras.js` (boletos, recálculo, reserva, caução, FCI, IPTU, seguro, ressarcimentos, acordos, honorários, saída, troca de titular, reajuste, impostos), mais as telas que chamam essas regras (`telas/cadastros.js`, `telas/cobrancas.js`).
Antes de entrar na lista, cada erro foi procurado em `MUTIRAO_3000.md`, `MUTIRAO_19_11.md`, `BUSCA_24_11.md` e `DECISOES.md`.
A suíte inteira (`node --test tests/*.test.mjs`) passou: 1410 de 1410.

**Scripts de prova:** `(fora do Git) frente1-scripts/` (`base.mjs` + `p01` a `p08`; rodar com `node p01-ressarcimento-descontado.mjs` etc.). Eles importam os módulos de `docs/js` como os `tests/` fazem e usam dados fictícios (CPF de teste `529.982.247-25`). Nada no repositório foi mudado.

Contrato fictício de todos os scripts: aluguel R$ 2.000,00 (R$ 1.800,00 em dia, bonificação de 10%), tarifa de R$ 8,50, multa de 2%, juros de 1% ao mês, vencimento dia 10 do mês seguinte. Boleto do mês inteiro: R$ 1.808,50 em dia.

---

### A) Erros confirmados (9: 3 altos, 4 médios, 2 baixos)

#### A1. [alta] Ressarcimento ou ajuste lançado num boleto já "Descontado da garantia" some: o inquilino perde o dinheiro
- **Onde:**
  - `regras.js:8231-8233` (`aplicarRessarcimentos` só recusa boleto pago ou em acordo);
  - `regras.js:2950-2955` (`conferirAjustavel`, a mesma falha);
  - `telas/cadastros.js:455-470` (o `ajustar` do ressarcimento barra boleto pago e em acordo, mas não o descontado);
  - `telas/cobrancas.js:388` (a caixa "Ajuste deste mês" aparece também no boleto descontado).
- **Como foi provado:** `p01-ressarcimento-descontado.mjs`.
  - Maria sai em 30/11/2026. O boleto 11/2026 (R$ 1.808,50, vence 10/12) é descontado da caução no cálculo final: saldo de R$ 3.591,50 a devolver.
  - Depois, o comprovante do fundo de obras de R$ 50,00, pago em 05/11, vai para o boleto 11/2026. O boleto passa a R$ 1.758,50, mas não é mais cobrado. `ressarcimentosEmCredito` = [], `creditosDaSaida` = R$ 0,00, nenhum alerta, e o saldo gravado continua R$ 3.591,50.
  - O mesmo com o ajuste: `adicionarAjuste(-R$ 150,00, "Reforma do banheiro")` é aceito no boleto descontado e o dinheiro some.
  - Saída: `{"boletoNovRessarc":5000,"boletoNovAgora":175850,"aCobrar":false,"emCredito":[],"creditosDaSaida":0,"saldoGravado":359150,"alertaCredito":null}` e `{"ajusteAceito":true,"outros":-15000,"situacao":"Descontado da garantia","saldoGravado":359150}`.
  - Vale também para o boleto descontado na devolução da troca de titular (`quitado_devolucao`).
- **Solução:**
  - Uma função só, `boletoTravado(cb)`, verdadeira para pago, em acordo, `quitado_saida` ou `quitado_devolucao`, usada em `aplicarRessarcimentos`, `conferirAjustavel`, `caixaAjuste` e no `ajustar` do ressarcimento.
  - O ressarcimento com mês de boleto descontado vira crédito: entra em `ressarcimentosEmCredito` e aparece em `alertaCreditoRessarcimento` como "cálculo feito sem ele".

#### A2. [alta] Saída com reserva ainda não usada: a sobra não entra no cálculo final e o aviso diz que ela "será usada"
- **Onde:**
  - `regras.js:8159-8165` (`creditosDaSaida` só soma a reserva parada na troca de titular, `reservaParadaNaTroca`);
  - `telas/cadastros.js:1257-1273` (o padrão do cálculo final não traz a reserva);
  - `alertas.js:48-58` e `regras.js:4594` (texto do aviso).
- **Como foi provado:** `p05-reserva-sobra-saida.mjs`.
  - Entrada em 20/11/2026 com reserva de R$ 2.000,00 e saída em 05/12/2026.
  - Boletos: 11/2026 (11/30) de R$ 668,50 e 12/2026 (5/30) de R$ 308,50, os dois "Quitado pela reserva".
  - Sobram R$ 1.023,00 de reserva (`saldoReserva`), mas `creditosDaSaida` = R$ 0,00 e o cálculo final vem com créditos zerados.
  - O alerta do contrato ainda diz: "Reserva de R$ 1.023,00 será usada para abater o boleto de referência 11/2026 (vence 10/12/2026)". Esse boleto já usou a reserva e não há mais boleto.
  - Na troca de titular existe o acerto (decisão de 25/11: crédito ou "Devolvi"); na saída normal, não existe caminho nenhum.
- **Solução:**
  - Em `creditosDaSaida`, somar também a reserva parada na saída normal: `saldoReserva` quando há `data_saida` e nenhum boleto em aberto a receber.
  - O texto fica "Reserva não usada (dada em 10/11/2026): R$ 1.023,00", como `textoCreditoReserva`.
  - `alertaReserva` não deve dizer "será usada" quando o boleto do mês alvo já recebeu a reserva ou o contrato tem saída.
  - Confirmar o caminho com o dono: "devolver a sobra no cálculo final", com exemplo em reais.

#### A3. [alta] Ressarcimento do condomínio maior que o boleto: a sobra continua sumindo (continua: Mutirão 3000, item 13, feito só em parte)
- **Onde:** `calculos.js:438-448` (`totaisCobranca`: `a_pagar_* = Math.max(…, 0)`) e `regras.js:8231` (`aplicarRessarcimentos`, sem limite nem sobra).
- **Como foi provado:** `p04-ressarcimento-maior.mjs`.
  - Chamada extra de obra de R$ 2.500,00, paga em 05/11/2026, no boleto 11/2026 de R$ 1.808,50.
  - O boleto fica em R$ 0,00 em dia e sem desconto, e R$ 691,50 somem: o boleto 12/2026 continua R$ 1.808,50 e não há crédito.
  - A confirmação de pagamento aceita R$ 0,00 e a NF sai por R$ 1.800,00.
  - Com a regra "ressarcimento na NF" ligada, a NF desse boleto ficaria negativa (R$ 1.800,00 − R$ 2.500,00).
  - O Mutirão 3000 (item 13) pediu "limitar ao total e levar o resto ao próximo boleto". Foi feito só o "nunca negativo" (item 14); a sobra continua se perdendo, sem aviso no formulário (`conferirRessarcimento`, `telas/avisos.js:196`).
- **Solução:**
  - Abater no boleto só até o total e levar o resto ao próximo boleto em aberto (lista `ressarcimento_sobra`, como as `diferencas_cobradas`).
  - Sem próximo boleto, o resto vira crédito na saída.
  - No formulário, avisar "passa do boleto em R$ 691,50: o resto vai para o boleto de 12/2026".

#### A4. [média] FCI do boleto descontado da garantia: o inquilino paga, mas o valor não volta com o fundo
- **Onde:** `regras.js:1530-1538` (`depositosFci` só conta boleto com `data_pagamento`); `telas/cadastros.js:1267` (`fci_credito` = `saldoFci`); `regras.js:3157` (`calcularEncerramento`).
- **Como foi provado:** `p06-fci-descontado.mjs`.
  - FCI de 5%: R$ 90,00 por boleto. Setembro e outubro pagos (fundo de R$ 180,00). O boleto 11/2026, de R$ 1.898,50 com o FCI, é descontado da caução.
  - Os débitos levam os R$ 90,00 do FCI, mas `fci_devolver` = R$ 180,00, quando deveria ser R$ 270,00. Sem nenhum dano, o inquilino perde R$ 90,00 por boleto descontado.
  - Saída: `{"fciPorBoleto":9000,"debitos":189850,"fundoPago":18000,"fciDevolver":18000,"fciQueDeveriaVoltar":27000}`.
  - É o mesmo defeito do Mutirão 3000, item 9 (FCI no acordo), agora no cálculo final. Também vale para a devolução da troca de titular.
- **Solução:** no cálculo final, somar ao `fci_credito` o FCI dos boletos que a descrição dos débitos desconta (`boletosDescontadosNaSaida`), ou contar em `depositosFci` os boletos `quitado_saida` com a data do cálculo.

#### A5. [média] Boleto de mês sem nenhum dia ocupado (que ficou por ter o PDF do banco ou ter sido emitido no C6) entra cheio nos débitos do cálculo final
- **Onde:** `regras.js:3013` (`cobrancasEmAberto`) e `regras.js:3129-3137` (`debitosDaSaida`, sem o filtro `boletoSemOcupacao`).
- **Como foi provado:** `p02-debito-sem-ocupacao.mjs`.
  - O boleto 12/2026 foi feito à mão no banco (PDF anexado) e a saída é em 15/11/2026.
  - O alerta certo aparece ("cancele no banco e depois exclua"), mas o cálculo final já vem com "Aluguel 12/2026 em aberto: R$ 1.808,50" nos débitos: total de R$ 2.717,00 em vez de R$ 908,50.
  - Se o operador confirmar, o inquilino paga um mês inteiro em que não morou, e o boleto vira "Descontado da garantia".
- **Solução:** `debitosDaSaida` deixa fora os boletos de `boletoSemOcupacao` e o cálculo final mostra o aviso "o boleto 12/2026 não tem nenhum dia ocupado: cancele no banco".

#### A6. [média] Multa da notificação retirada depois que o boleto dela entrou num acordo (ou foi descontado da garantia): sai do boleto original, mas continua sendo cobrada
- **Onde:** `regras.js:7631-7636` (`multaPresa` só barra boleto pago ou emitido no banco) e `regras.js:7565` (`sincronizarMultas` mexe no boleto em acordo ou descontado).
- **Como foi provado:** `p03-retirar-multa-acordo.mjs`.
  - Multa de R$ 2.000,00 no boleto 10/2026, que fica com R$ 4.008,50.
  - Acordo em 01/12/2026: 2 × R$ 2.100,00.
  - "Retirar a multa" é aceito: o boleto original perde os R$ 2.000,00, mas as parcelas do acordo continuam 2 × R$ 2.100,00, sem nenhum aviso.
  - Saída: `{"retirada":true,"outros10":0,"multaNotif":null,"parcelasDepois":[210000,210000]}`.
  - Com o boleto descontado no cálculo final, acontece o mesmo: o cálculo já gravado continua com a multa.
- **Solução:** em `multaPresa`, recusar quando o boleto está em acordo ("desfaça o acordo antes") ou descontado da garantia ("desfaça o cálculo final antes"). No `sincronizarMultas`, não mexer em boleto travado (ver A1).

#### A7. [média] Aluguel descontado da garantia nunca entra na fila de NF (receita sem nota e fora dos impostos)
- **Onde:** `regras.js:2460-2465` (`pendentesDeFatura` exige `data_pagamento`) e `regras.js:3909-3912` (`encerrarContrato` marca `quitado_saida` sem `data_pagamento` nem `valor_nf`).
- **Como foi provado:** `p07-nf-descontado.mjs`. O aluguel de 11/2026 (R$ 1.800,00) é descontado da caução e fica com `valor_nf` nulo; a fila de NF só tem o boleto de 10/2026. Esse aluguel foi recebido (retido da caução), mas não tem NF nem entra em `impostosDoMes`.
- **Solução:** pergunta ao dono e ao contador antes de mexer.
  - Proposta: o desconto na garantia gera a NF do aluguel com a data do cálculo final, pelo valor do aluguel daquele dia: em dia, R$ 1.800,00; vencido, cheio + multa + juros, como em `C.liquidar`.
  - Esse valor fica no boleto (`valor_nf`) e entra na fila.

#### A8. [baixa] Vencimento em 31/12 tratado como dia útil (sem expediente bancário ao público)
- **Onde:** `calculos.js:232-247` (`feriados`) e `calculos.js:289-294` (`limitePagamento`).
- **Como foi provado:** `p08-31-dezembro.mjs`.
  - `diaUtil('2026-12-31')` = true e `limitePagamento('2026-12-31')` = 31/12.
  - Pago na segunda, 04/01/2027: 4 dias, multa de R$ 40,00 e juros de R$ 2,64 sobre R$ 2.000,00.
  - Pela FEBRABAN, o boleto que vence em 31/12 pode ser pago sem acréscimo no 1º dia útil de janeiro. Se o banco aceitar o valor em dia, a conferência do extrato recusa o pagamento como "pagamento a menos".
  - Só pega o vencimento exatamente em 31/12 (dia 31 de vencimento, ou vencimento mudado à mão).
- **Solução:** confirmar com o C6. Se confirmado, 31/12 não conta como dia útil para o limite de pagamento (`limitePagamento`), sem mudar os outros prazos.

#### A9. [baixa] Aviso da reserva aponta o mês errado quando a reserva passa do 1º boleto
- **Onde:** `alertas.js:48-58` (`alertaReserva` usa sempre o mês alvo) e `regras.js:4594`.
- **Como foi provado:** `p05-reserva-sobra-saida.mjs` (mesmo caso do A2). Sem a saída, também acontece: a reserva de R$ 2.000,00 cobre o boleto 11/2026 (R$ 668,50) e o aviso diz "Reserva de R$ 1.331,50 será usada para abater o boleto de referência 11/2026", mas os R$ 1.331,50 vão para o boleto 12/2026.
- **Solução:** o aviso usa o próximo boleto em aberto que vai receber a sobra (ou "o próximo boleto a ser gerado").

---

### B) Melhorias (13)

1. **Uma trava só para boleto que não pode mudar** (`boletoTravado`: pago, em acordo, descontado da garantia, quitado pela reserva já registrado). Hoje cada função repete a lista e algumas esquecem um caso (A1, A6). Evita que um ajuste ou ressarcimento caia num boleto que ninguém mais cobra. Esforço: pequeno.
2. **"Dinheiro do inquilino parado" num lugar só** (Painel ou página do inquilino): reserva não usada, créditos de ressarcimento, pago a mais a devolver, sobra de ressarcimento e garantia a devolver. Exemplo: "Maria: R$ 1.023,00 de reserva + R$ 50,00 de fundo de obras a devolver". O dono vê de uma vez o que deve aos inquilinos. Esforço: médio.
3. **Simulação da saída antes de informar a data:** "se Maria sair em 15/01/2027: aluguel de 15/30 = R$ 900,00, multa antecipada de R$ 2.000,00 ou pela falta do aviso de R$ 900,00 (vale a maior), devolve R$ 2.700,00 da caução". Ajuda a responder o inquilino no telefone. Esforço: médio (as regras já existem: `multasDaSaida`, `debitosDaSaida`, `calcularEncerramento`).
4. **Multa da saída antecipada depois de uma renovação** (pergunta ao dono). Hoje a proporção é sobre o prazo inteiro, do início ao fim renovado: 30 meses renovados por mais 24 e saída 12 meses antes do fim → 3 × R$ 2.000,00 × 12/54 ≈ R$ 1.333,00. Pelo período renovado seriam 12/24 → R$ 3.000,00. Fazer uma regra configurável com exemplo. Esforço: pequeno.
5. **Conferência automática "nada se perde" no kit de teste:** para cada contrato do banco fictício, o que foi gerado menos o pago, o descontado, a reserva e os ressarcimentos tem que fechar com zero. Pegaria A1 a A5 sozinho. Esforço: médio.
6. **Lembrete e 2ª via com a conta da multa:** "multa de 2% sobre R$ 1.800,00 (sem a tarifa) = R$ 36,00". Hoje o texto diz "R$ 1.808,50 mais multa de 2%", o que faz o inquilino calcular sobre a tarifa e achar diferença de centavos. Esforço: pequeno.
7. **Aviso ao gerar ou recalcular boleto com total R$ 0,00 que não é da reserva** (ressarcimento ou ajuste do tamanho do boleto): "o boleto de 11/2026 ficou em R$ 0,00 por causa do ressarcimento de R$ 2.500,00: confira". Esforço: pequeno.
8. **Cálculo final com o detalhe de cada boleto descontado** (aluguel, IPTU, seguro, tarifa, FCI, multa, juros) no termo de quitação. Hoje sai uma linha por boleto com o total; o detalhe evita discussão com o inquilino e com o advogado. Esforço: pequeno.
9. **Feriados bancários especiais configuráveis** (31/12 sem atendimento, como no A8; Quarta-feira de Cinzas com expediente só à tarde), com a explicação da regra. Esforço: pequeno.
10. **Honorários no acordo pelo valor combinado** (pergunta ao dono). Hoje são 10% da dívida do dia, mesmo quando o acordo dá desconto. Exemplo: dívida de R$ 4.000,00 combinada por R$ 3.500,00 → honorários de R$ 400,00 (sobre a dívida) ou R$ 350,00 (sobre o combinado). Esforço: pequeno.
11. **Abatimento da reserva no cálculo final da troca e da saída num só caminho:** a troca já tem crédito e "Devolvi" (`acertoDaReservaNaTroca`); a saída normal deveria usar a mesma função, o que corrige o A2 sem código novo duplicado. Esforço: pequeno.
12. **Mostrar no boleto descontado da garantia em qual cálculo final ele entrou e por quanto** (link para o cálculo, valor descontado e data), em vez de só "Descontado da garantia". Fica claro na hora de conferir o extrato e as NFs. Esforço: pequeno.
13. **Teste de borda das regras configuráveis nas duas opções** (`base_multa`, `proporcional`, `caucao_base`, `falta_aviso_saida`, `reajuste_inicio`), com um contrato do kit em cada opção. Hoje a maior parte dos testes usa o padrão. Isso continua o aprimoramento 15 do Mutirão 3000. Esforço: médio.

---

### O que foi olhado e não é erro (para não repetir)
- **Itens decididos:** IPTU e FCI do mês incompleto pelos dias reais, com o aluguel no mês de 30 dias (DECISOES de 17/11); devolução em dobro na desistência da empresa sem justificativa; multa sobre o IPTU e o seguro na NF do pagamento atrasado; juros desde o vencimento original quando ele cai em dia não útil.
- **Conferidos e certos:**
  - `diasComerciais`, também na continuação: troca em 28/02 = 27 + 3, em 31/03 = 30 + 0, em 29/02/2028 = 28 + 2.
  - Guias de PIS/COFINS (dia 25) e IRPJ/CSLL (último dia útil); adicional do IRPJ; mínimo do DARF de R$ 10,00.
  - Leitura de valores do OFX e do CSV do banco.
  - Poupança: aniversário dos dias 29 a 31 no dia 1º; mês incompleto não rende.

---

## Frente 2: nota fiscal e NFS-e nacional (pacote melhorias 100mil, 06/12/2026)

Escopo lido: `docs/js/nfse.js`, `docs/js/telas/nfse.js`, `nuvem/nfse.mjs`, `atualizador-pc/nfse.mjs` e `nfse-windows.mjs`,
`R.nfseVale` e o resto da numeração da NF em `docs/js/regras.js` (2410-2750), as regras `nfse_*` de `config-regras.js`, o atalho
da tela de NFs e os documentos `NFSE_NACIONAL.md` e `CBS_2027.md`. Os testes atuais passam (`tests/nfse.test.mjs` e
`tests/nfse-pc.test.mjs`: 12 de 12).

Conferido contra o leiaute oficial (só leitura, nada chamado na API do governo):
- NT SE/CGNFS-e nº 009 **v1.02** (23/10/2026) e o anexo **AnexoVI-LeiautesRN_RTC_IBSCBS-v1.04.02** (abas "LEIAUTE DPS_NFS-e - RT"
  e "RN DPS_NFS-e"): https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc
- Anexo VIII v1.02.00 (26/10/2026), correlação entre item, NBS, cClassTrib e cIndOp.
- Formato do evento de cancelamento: em 2026 o `nPedRegEvento` saiu e o Id passou a 59 posições (fórum ACBr e portalspedbrasil). O
  sistema já faz assim.

**O que está certo** (conferido campo a campo com o AnexoVI v1.04.02): a ordem das tags da `infDPS` (tpAmb … dCompet, tpEmit,
finNFSe, cLocEmi, prest, toma, indDest, serv, valores, IBSCBS), `indDest` logo depois de `toma` (item 2.11 da NT 009),
a ordem de `IBSCBS` (cIndOp, imovel{cMun, gLocacao{pCopropriedade, vTotOper, dVencOrig}, gUnidImob{inscImobFisc, cCIB **ou** end,
gAjusteBCLocImoveis}}, valores/trib{CST, cClassTrib}), o NBS 1.1002.10.00/1.1002.20.00 (regra "99.03 exige um desses dois"), o
cIndOp 020101 (regra E0902: 99.03 pede um 02XXXX), o tipo de ajuste 04 só no residencial (E0944), o redutor pelo valor inteiro
e não pela parte da empresa (o leiaute pede assim), a tolerância de 1 centavo em `vServ = pCopropriedade × vTotOper` (o leiaute
diz "half even com tolerância de R$ 0,01"), o Id da DPS com 45 posições, o Id do cancelamento com 59 posições, `tpOper` de fora
(item 2.20 da NT 009: a locação não usa mais) e dCompet ≤ dhEmi (E0015). A assinatura (C14N, enveloped, X509Data) segue o
padrão. A recuperação da DPS repetida (E0014) funciona quando o **mesmo** pedido volta ao governo.

Provas em `(fora do Git) frente2-scripts/`: `comum.mjs` importa os
módulos do repositório como os `tests/` fazem e usa as rotas reais da fila (`nuvem/nfse.mjs` com o R2 falso dos testes), a
rodada real do PC (`rodadaNfse` + `emitir`/`cancelar` de `atualizador-pc/nfse.mjs`) e um "governo de mentira" que guarda as
notas pelo Id da DPS e responde E0014 à repetida. A tela (que importa `app.js`, do navegador) foi imitada linha a linha
(`pedirNfseComoATela`, `conferirComoATela`). Cada `provaN-*.mjs` tem a saída em `provaN-saida.txt`.

---

### A) Erros confirmados

Total: **8 erros**. Gravidade: **3 altos, 2 médios, 3 baixos.**

#### 1. ALTA: a mesma NF vira DUAS NFS-e quando a resposta do governo se perde

**Onde:** `atualizador-pc/nfse.mjs:158-170` (rodadaNfse: qualquer falha vira `POST /erro`), `nuvem/nfse.mjs:194-198` (o erro do PC
vira `situacao: 'erro'`, `recusada: false`), `nuvem/nfse.mjs:203-205` (resposta 5xx/HTML do governo vira "recusada"),
`nuvem/nfse.mjs:104` e `117` (o 2º pedido **troca** o pedido com erro), `nuvem/nfse.mjs:136-138` (DELETE liberado 10 min depois
de `enviando_em`), `docs/js/nfse.js:240` (`podeEmitir` aceita erro e recusada), `docs/js/telas/nfse.js:94` ("peça a nota de
novo: o sistema usa o próximo número"), `docs/js/telas/nfse.js:258` (número novo).

**O que acontece:** o sistema só se protege da nota em dobro quando a **mesma** DPS (mesmo número) volta ao governo, que então
responde E0014 ("DPS já existe em uma NFS-e"). Mas cinco caminhos levam a NF para "erro" ou "recusada" **sem saber** se o governo
já fez a nota. Daí o usuário pede de novo, como a tela manda, o site gasta o **número seguinte** e o governo faz uma segunda nota
válida para o mesmo aluguel:
- A) o PowerShell esgota o tempo (80 a 90 s) depois de o governo gravar a nota;
- B) o governo grava e o balanceador responde 504 (HTML): vira "recusada (504)";
- C) o PC cai depois de mandar; passados 10 minutos, a nuvem deixa "Tirar da fila" (a mensagem da tela diz "Só dá se o programa
  do PC ainda não mandou ao governo", mas a nuvem não tem como saber);
- D) o governo autoriza, mas a nuvem falha uma vez ao receber o resultado (PUT `/resultado` com 503) e o `POST /erro` seguinte
  funciona;
- E) o governo diz "repetida" (E0014), mas a consulta da nota já feita (`GET /dps/<id>`) não responde.

Além disso, `R.nfseVale` (regras.js:2438) não trava a NF nesses estados ("erro"/"rejeitada"). Com uma nota de verdade valendo no
governo, a NF do sistema pode ser cancelada, desfeita ou renumerada.

**Como foi provado:** `prova1-nota-duplicada.mjs` (casos A, B e C) e `prova1b-resultado-perdido.mjs` (casos D e E). Saída (resumo):
```
A) resposta do governo não chega ... NF "erro" (podeEmitir = true) ... 2º pedido: DPS nº 2 (aceito pela fila)
  ==> NFS-e no governo para a MESMA NF 1 (R$ 2000.00): 2 -> DPS nº 1 e DPS nº 2
B) governo responde 504 ... NF "rejeitada" ... ==> 2 notas
C) "Tirar da fila" 11 min depois: HTTP 200 ... ==> 2 notas
D) PUT /resultado falha uma vez (503) ... ==> 2 notas
E) DPS repetida (E0014) e a consulta da nota já feita não responde ... ==> 2 notas
```
Exemplo: aluguel de R$ 2.000,00 pago em 05/01/2027 → NFS-e nº 1 e nº 2 do mesmo aluguel. A empresa recolhe a CBS duas vezes até
alguém perceber e cancelar uma (dentro do prazo do município).

**Solução:**
1. Separar o erro **certo** (o governo respondeu com códigos de recusa: 4xx com `erros`, menos E0014/E1268) do erro **incerto**
   (exceção, tempo esgotado, 5xx, resposta sem JSON, falha ao devolver o resultado, falha na consulta da repetida). No incerto, o
   pedido continua `pendente` (ou vira um estado "incerto") e o PC manda **a mesma DPS** de novo na rodada seguinte: o E0014 resolve.
2. O PC guarda o resultado num arquivo local antes do PUT e reenvia ao voltar (nunca `POST /erro` depois de um governo que
   respondeu OK).
3. "Pedir de novo" de uma NF com erro incerto reaproveita o mesmo `numero_dps`/`id_dps` (o pedido guardado na nuvem), em vez do
   próximo número. Se for mesmo preciso trocar a DPS, antes o PC consulta `GET /dps/<id>` de todas as tentativas anteriores da NF
   (guardar a lista `tentativas` na NF).
4. DELETE/"Tirar da fila" só para pedido que **nunca** foi baixado pelo PC (`!enviando_em`); depois disso, só "Conferir no governo".
5. `R.nfseVale` também trava a NF com tentativa incerta.

#### 2. ALTA: dois aparelhos pegam o mesmo número de DPS, e o PC dá a nota de uma NF para outra

**Onde:** `docs/js/telas/nfse.js:258` (o número sai do `d()` local, fora do `alterar`), `docs/js/nfse.js:75-78` (`nfse_numeros`
é um campo comum da raiz), `nuvem/cofre.mjs:35` (`CONTADORES = ['proxima_fatura']`: só o número da NF tem conferência) e
`nuvem/cofre.mjs:777-781` (o valor igual vindo do 2º aparelho é aceito), `atualizador-pc/nfse.mjs:67-71` (`mesmaNota` compara só
`vServ` e o CPF/CNPJ do tomador).

**O que acontece:** com o dono num computador e a funcionária em outro (ou duas abas), cada um emitindo uma NF da mesma empresa
antes de a mudança do outro chegar, os dois usam a DPS nº 1. A nuvem aceita as duas gravações de `nfse_numeros` (o contador da NF
daria 409). O governo autoriza a primeira. A segunda volta "repetida" e o PC busca a nota já feita. Se o inquilino e o valor forem
iguais (o caso comum: o mesmo inquilino pagando dezembro e janeiro, R$ 2.000,00 cada), `mesmaNota` diz "é a mesma" e a NF de
janeiro fica marcada como autorizada **com a chave da nota de dezembro**. Janeiro fica sem nota de verdade e o sistema mostra que tem.

**Como foi provado:** `prova2-numero-repetido.mjs` (cofre real em SQLite, como `tests/cofre.test.mjs`). Saída:
```
nfse_numeros do aparelho 1: [{"ok":true}]
nfse_numeros do aparelho 2 (mesmo número, sem saber do 1): [{"ok":true}]
comparação, proxima_fatura (contador da NF) no mesmo caso: "ERRO 409: O número da NF mudou em outro aparelho..."
NF 1 (dez, R$ 2000.00) -> DPS nº 1; NF 2 (jan, R$ 2000.00) -> DPS nº 1; mesmo Id? true
pedido da NF id 1: feito, chave 4106902211222333...0100, ja_existia=false
pedido da NF id 2: feito, chave 4106902211222333...0100, ja_existia=true
notas de verdade no governo: 1; a NF de janeiro ficou com a nota da de dezembro: true
```
**Solução:** (a) pôr `nfse_numeros` em `CONTADORES` (cofre e `nuvem.js`), com conferência `antes`→`depois` e 409 como a NF, ou
dar o número **dentro** do `alterar`, relendo o valor; (b) `mesmaNota` compara a `infDPS` inteira (sem a assinatura) ou, no mínimo,
`nDPS`, `dCompet`, `cIntContrib`, `dVencOrig` e `xDescServ`. Assim, uma nota de outro mês nunca é "aproveitada"; (c) a nuvem recusa
dois pedidos com o mesmo `id_dps` para NFs diferentes.

#### 3. ALTA: pedido "órfão": a nota é autorizada e nunca chega à NF

**Onde:** `docs/js/telas/nfse.js:268-274` (se a resposta do `POST /api/nfse` não chega em 20 s, a NF vira "erro" **sem**
`pedido_id`, mas a nuvem já guardou o pedido), `docs/js/telas/nfse.js:192` e `200` (`conferirRespostas` só olha NF "preparada",
"na_fila" e "cancelando"), `nuvem/nfse.mjs:102` (o POST lê a fila inteira antes de gravar, o que deixa o tempo maior a cada mês;
ver a melhoria 2), `nuvem/nfse.mjs:56-57` (faxina de 120 dias).

**O que acontece:** o PC manda e o governo autoriza. A NF continua "não foi mandada" para sempre. "Pedir de novo" recebe 409 ("Esta
NF já tem a NFS-e emitida neste ambiente: cancele a NFS-e antes"), mas a tela não deixa cancelar, porque o cancelamento exige
"autorizada". O XML e o PDF nunca vão para a pasta do contador e somem da nuvem 120 dias depois. Na nota de verdade, `R.nfseVale`
fica falso e a NF pode ser cancelada ou desfeita com a NFS-e valendo.

**Como foi provado:** `prova3-pedido-orfao.mjs`. Saída:
```
nuvem guardou o pedido? HTTP 200 — mas a resposta "não chegou" ao navegador (tempo esgotado)
notas no governo: 1; NF no sistema: "erro" sem chave (nenhuma)
pedir de novo: HTTP 409 Esta NF já tem a NFS-e emitida neste ambiente: cancele a NFS-e antes de pedir outra.
R.nfseVale(NF) com a nota de verdade autorizada no governo (se fosse produção): false -> a NF pode ser cancelada/desfeita
```
**Solução:** quando o POST falhar, gravar a NF como "incerta" (não "erro"), com o `id_dps`; `conferirRespostas` procura também
**por `fatura_id` + `id_dps`** na fila (não só por `pedido_id`), inclusive para NF em "erro"; o 409 de "já emitida" devolve o
pedido feito, e a tela o liga à NF; o site manda um `id` de pedido gerado por ele (idempotente: repetir o POST não cria outro).

#### 4. MÉDIA: cancelamento com resposta perdida: o governo cancelou e o sistema diz "autorizada"

**Onde:** `atualizador-pc/nfse.mjs:117-128` (`cancelar` não tem a recuperação que `emitir` tem), `docs/js/telas/nfse.js:214`
(erro do cancelamento volta a NF para "autorizada"), `docs/js/regras.js:2438` (continua travando a NF).

**O que acontece:** o PowerShell esgota o tempo depois de o governo registrar o cancelamento. O sistema mostra "NFS-e nº 15
autorizada · O cancelamento não foi aceito" e não deixa cancelar nem corrigir a NF. Pedindo de novo, o governo recusa o 2º
cancelamento porque a nota já está cancelada, e o sistema mostra outra vez "não aceito".

**Como foi provado:** `prova5-cancelamento-perdido.mjs`. O código do governo para "já cancelada" foi simulado; o caminho do código
não depende dele. Saída:
```
tentativa 1: governo diz cancelada = true; sistema diz "autorizada" (não consegui falar com o governo (A operação expirou.)); R.nfseVale = true
tentativa 2: governo diz cancelada = true; sistema diz "autorizada" (O governo recusou a nota: veja os motivos. NFS-e já cancelada ...); R.nfseVale = true
```
**Solução:** no erro incerto do cancelamento (e na recusa por "evento já registrado/nota cancelada"), o PC consulta a nota
(`GET /nfse/<chave>` ou os eventos da chave) e devolve "cancelada" se o evento existir; a tela mostra um estado "a confirmar" em
vez de "autorizada".

#### 5. MÉDIA: classificação tributária do residencial diferente da tabela oficial da NFS-e

**Onde:** `docs/js/nfse.js:21` e `149` (residencial com redutor = CST 210 / cClassTrib **210003**; o resto = 200 / 200027).

**O que foi provado:** no Anexo VIII v1.02.00 (26/10/2026), a tabela oficial de correlação da NFS-e, o item 99.03.01 com NBS
1.1002.10.00 (residencial) admite só os cClassTrib **200027**, 200026 e 221001. O mesmo vale para 1.1002.20.00. O 210003 não
aparece (linhas copiadas em `frente2-scripts/anexoviii-linhas-99.03.01.txt`). No leiaute da NFS-e, o redutor social entra pelo
grupo `gAjusteBCLocImoveis` tipo 04 (AnexoVI v1.04.02, que o sistema também manda), e não pela classificação.

**Não provado (conferir no ambiente de teste do governo):** se o 210003 será recusado (regra E0958, "não suportado para prestação
de serviços") ou aceito com o redutor contado duas vezes (pela classificação e pelo ajuste 04). A página do governo diz que o
Anexo VIII ainda é "em construção". Isso não está nas perguntas ao contador de `NFSE_NACIONAL.md`.

**Solução:** usar 200/200027 nos dois casos (residencial e comercial), mantendo o ajuste 04 do redutor no residencial. Emitir as
2 ou 3 notas de teste com as duas opções e ficar com a que o governo calcular certo (base = aluguel − R$ 600,00).

#### 6. BAIXA: a série da DPS aceita valores que o governo recusa (E0010)

**Onde:** `docs/js/nfse.js:59` (`/^([0-9]{1,4}|[0-8][0-9]{4})$/`).
**Regra oficial:** AnexoVI v1.04.02, `serie`: "00001 a 49999 - Emissão com aplicativo próprio" (regra E0010: série fora da faixa
do tipo de emissor = recusa).
**Prova:** `prova4-formatos.mjs`: `serieDa` devolve "0" para "0" e "0000", e aceita "50000", "70000" e "89999" (faixas do emissor
móvel, do web e da transcrição manual). Toda nota da empresa com essa série seria recusada.
**Solução:** aceitar só 1 a 49999 no cadastro da empresa e em `serieDa`, com o aviso "use uma série que nenhum outro sistema da
empresa use".

#### 7. BAIXA: nome do inquilino cortado em 300 letras, mas o leiaute aceita 150

**Onde:** `docs/js/nfse.js:173` (`textoXml(x.toma.nome, 300)`).
**Regra oficial:** AnexoVI v1.04.02, `toma/xNome` "E C 1-1 150". Um nome maior falha na validação do esquema.
**Prova:** `prova4-formatos.mjs`: a razão social de 151 letras de um inquilino empresa vai inteira para `<xNome>`.
**Solução:** cortar em 150. Conferir também os outros cortes da DPS contra a tabela (hoje estão certos: IM 15, xLgr 255, nro 60,
xCpl 156, xBairro 60, xDescServ 2000).

#### 8. BAIXA: inquilino com CNPJ alfanumérico não consegue NFS-e

**Onde:** `docs/js/nfse.js:30` e `122-125` (`so()` tira as letras), `docs/js/formularios.js:36-41` (`cnpjValido` só com números),
`nuvem/nfse.mjs:73-74` e o regex `DPS\d{42}`.
**Regra oficial:** NT 009 v1.02, item 2.1: "Todos os campos CNPJ tiveram seus tipos alterados: de numérico (N) para caractere (C)"
(CNPJ alfanumérico da Receita, emitido desde julho de 2026).
**Prova:** `prova4-formatos.mjs`: com o exemplo público da Receita "12.ABC.345/01DE-35", `cnpjValido` dá false e a prévia diz
"CPF ou CNPJ ausente ou inválido". Uma empresa aberta depois de julho de 2026 que alugue um imóvel fica sem nota. O problema
aparece na prévia, mas a nota não sai. Atinge o sistema todo (cadastro do inquilino), não só a NFS-e.
**Solução:** `cnpjValido` e `so()` aceitando letras nas 12 primeiras posições (cálculo do dígito com o valor ASCII − 48, regra da
Receita); a NFS-e manda o CNPJ em maiúsculas, sem máscara.

---

### B) Melhorias (para ligar a nota com segurança e para o dia a dia)

1. **Aviso de "PC sem o certificado" e "PC desligado" na tela da NFS-e.** A nuvem já devolve `pc` (CNPJs do computador e
   `visto_em`) em `GET /api/nfse`, e a tela não usa. Hoje, uma NF da JCK pedida sem o certificado da JCK no PC fica "na fila"
   para sempre, sem explicação. Exemplo: "O programa do PC não tem o certificado da JCK" ou "O PC não aparece desde 06/01 às 18h12".
   Esforço: pequeno.
2. **Fila da nuvem sem ler todos os pedidos a cada minuto.** `todos()` (`nuvem/nfse.mjs:47-63`) lê, um por um, todos os JSON dos
   últimos 120 dias em cada consulta do PC (a cada minuto), em cada POST e em cada abertura da fila. Exemplo: 40 aluguéis por mês ×
   2 empresas × 4 meses = 320 leituras por minuto, cerca de 14 milhões por mês (o plano grátis do R2 tem 10 milhões de leituras por
   mês). O tempo do POST também cresce, e isso leva ao erro 3. Guardar um índice dos pendentes (um arquivo `_pendentes.json`)
   ou usar `customMetadata` no `list`. Esforço: médio.
3. **Não emitir NFS-e de pagamento anterior a 01/01/2027** (ou a uma data de início em Regras). Hoje a prévia e o botão aparecem
   para uma NF de dezembro de 2026, e a nota sairia com a regra de 2026 (base com PIS/COFINS, regra E1530). Esforço: pequeno.
4. **"Emitir as NFS-e do mês" em lote**, com a lista conferida antes (o que tem problema de cadastro fica de fora e aparece com o
   motivo). Hoje é uma NF por vez, com confirmação. Exemplo: 40 aluguéis de janeiro = 80 cliques. Esforço: médio.
5. **Alertas no Painel:** "NF paga sem NFS-e há mais de 2 dias", "NFS-e recusada/não foi" e "NFS-e incerta: conferir no governo".
   Esforço: pequeno.
6. **Hora da emissão (`dhEmi`) posta pelo PC na hora de mandar** (relógio do Windows acertado pela internet), e não pelo navegador
   no momento do pedido. Um celular ou notebook com o relógio 2 minutos adiantado faz o governo recusar (E0008: emissão depois do
   processamento). Para não perder a proteção do E0014, o PC guarda a DPS assinada e reenvia sempre a mesma. Esforço: pequeno.
7. **Conferir a DPS contra o XSD oficial no `checar`** (baixar o pacote de esquemas uma vez e validar a DPS dos testes com um
   validador). Pegaria mudanças de leiaute: o código diz "NT 009 v1.01", e o governo já está na v1.02 (23/10/2026). Hoje a ordem
   bate, mas a próxima nota técnica pode mudar. Esforço: médio.
8. **Versão do leiaute (`versao="1.01"`) numa regra ou constante fácil de trocar**, com aviso na tela se o governo responder E0001
   ou E1260 (prazo da versão expirado). Esforço: pequeno.
9. **Rua e número em campos separados no imóvel.** `ruaENumero` adivinha a partir de uma linha só e erra:
   "Av. Sete de Setembro, 1.500 - fundos" → número "S/N"; "Rua XV de Novembro 1200" → "S/N" (prova em `prova6-endereco.mjs`).
   Sem CIB, o endereço vai para a nota assim. Esforço: pequeno a médio (migração em `normalizar`).
10. **Conferir o dígito do CIB** (as regras E0373/E0933 dizem "7 caracteres + DV"). Hoje basta ter 8 letras ou números, e um CIB
    digitado errado só aparece na recusa do governo. Esforço: pequeno, quando o cálculo do dígito for publicado.
11. **Contador da DPS pela empresa (CNPJ), não pelo número interno da empresa** (`chaveContador`, `nfse.js:62`). Se a empresa for
    cadastrada de novo, o contador volta a 1. Cada nota bate num número já usado (E0014) e precisa de "pedir de novo", uma a uma.
    Esforço: pequeno.
12. **Perguntas novas ao contador (16/12), com efeito no imposto:** (a) IPTU e condomínio que estão na NF podem ir como ajuste
    tipo 01 e 03 do `gAjusteBCLocImoveis` (o leiaute prevê) para sair da base? Exemplo: R$ 150,00 de IPTU no boleto × 11,2% × 30% =
    R$ 5,04 por mês a menos por imóvel. (b) O redutor social de R$ 600,00 vale em cada pagamento ou uma vez por imóvel por mês?
    Hoje vai em toda NF, inclusive em 2 aluguéis atrasados pagos no mesmo mês e em cada parcela de acordo (parcela de R$ 500,00 →
    base zero). (c) A série 1 é usada por outro sistema da empresa? Esforço: pequeno, depois da resposta.
13. **Mandar a NFS-e ao inquilino.** Botão "Enviar a NFS-e por e-mail" com o PDF e o link de consulta do governo, e a chave da
    NFS-e impressa na NF/recibo do sistema. Hoje a nota fica só na pasta do contador. Esforço: pequeno.
14. **Fechamento do mês para o contador:** baixar num .zip todos os XML autorizados e cancelados do mês por empresa e uma planilha
    com o imposto que o governo calculou (CBS, IBS, base) ao lado da estimativa. Hoje são arquivos soltos, um por nota. Esforço:
    pequeno a médio.
15. **Teste real antes de ligar:** um roteiro de 5 casos no ambiente de teste do governo, para rodar no dia em que o certificado
    estiver no PC: residencial 100%, comercial 60/40, nome com "&", cancelamento, e a mesma DPS mandada duas vezes (deve voltar
    E0014 e a mesma nota). Hoje só há testes com o governo falso. Esforço: pequeno.

Nada disso consta como decisão ou pendência em `NFSE_NACIONAL.md` ou `DECISOES.md` (conferido com Grep; a única coisa parecida é a
pergunta ao contador sobre IPTU e condomínio "na base", que não fala dos ajustes 01/03 do leiaute).

Fontes: [Documentação técnica RTC da NFS-e (NT 009 v1.02, AnexoVI v1.04.02, Anexo VIII v1.02.00)](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc) ·
[NT 009 v1.02](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc/nt-009-se-cgnfse-v1-02.pdf) ·
[Fórum ACBr: cancelamento da NFS-e nacional](https://www.projetoacbr.com.br/forum/topic/90347-erro-cancelamento-nfs-e-padrao-nacional/) ·
[portalspedbrasil: retirada do nPedRegEvento](https://portalspedbrasil.com.br/?p=20616)

---

## Frente 3: telas e uso no dia a dia, no computador (busca de 06/12/2026)

Base: `main` 215d0e1, modo `?teste`, banco fictício do kit (`tests/kit/banco.mjs`, relógio em 25/11/2026 12h de Brasília),
servidor próprio de `docs/` na porta 8131, Edge pelo Playwright, links `imoveis-…:` e impressão barrados antes da página.
Scripts e saídas em `(fora do Git) frente3-scripts\`.

### O que foi rodado

| Teste | Resultado |
|---|---|
| `node tools/kit-teste.mjs --rapido` | Computador: passou (50 telas, 1 min 30 s) · Celular: passou (45 telas, 50 s) · Links: passou (60 páginas) · 2 min 24 s (`kit-rapido.txt`) |
| `percorrer.mjs`: todas as rotas de `TELAS`, cada contrato, imóvel, boleto, ficha, notificação, todo `#/novo/<cadastro>` e `#/editar/<cadastro>/<id>`, e os links `#/` achados em cada tela (600 páginas, 34 delas de impressão) | Nenhum erro no console, nenhuma tela com erro, nenhum botão `data-acao` sem ação, nenhum `data-form` sem envio, nenhum link vazio, nenhum `id` repetido, nenhum rótulo `for` solto, nenhuma imagem quebrada, nenhum "undefined/NaN/null/[object" nem texto em inglês, nenhuma tela acima de 2,5 s (a maioria 0,4 a 0,6 s; Painel 0,48 s; página do inquilino 0,6 s) (`percorrer-saida.json`). Os "não encontrado" foram só as telas internas abertas sem parâmetro (`#/vistoria`, `#/aditivo`…), de propósito |
| `formas.mjs`: nas 566 telas não impressas, compara o HTML montado com o que o navegador montou (formulário dentro de formulário, `<a>` dentro de `<a>`, tag sem fechar somem em silêncio) | Nenhuma diferença em formulários, links, botões, tabelas e caixas de seleção (o gancho foi conferido: viu os desenhos do `#app`) |
| `fluxos.mjs`, `fluxos2.mjs`, `fluxos3.mjs`, `fluxos4.mjs`: uso como o dono faria | Ver erros e melhorias abaixo; saída em `fluxos*-saida.txt` |

Passaram sem problema nos fluxos: "Sair sem salvar?" pelo menu e pelo Voltar do navegador (o que foi digitado continua);
formulário com erro mantém o que foi digitado (imóvel e contrato novos); janela de pagamento recusa valor menor
("Não existe pagamento em parte") e data no futuro; busca por nome, CPF sem pontos, telefone e valor (`1.808,50`, `1808,5`,
`1808.50`); gerar os boletos de 12/2026 (10 boletos em 1,3 s); ajuste vazio avisa; nova notificação; numeração de NFs (24 de 30
marcados, só os meses fechados).

---

### A) Erros confirmados (4): 0 altos, 3 médios, 1 baixo

Procurado antes em `MUTIRAO_3000.md`, `MUTIRAO_19_11.md`, `BUSCA_24_11.md`, `DECISOES.md` e `PENDENCIAS_DO_DONO.md`: nenhum
dos quatro aparece (as telas Ressarcimentos e Mensagens são de 26 e 27/11, depois dessas buscas).

#### E1 · Média · Ressarcimentos: conferir (ou lançar a taxa de) um mês dá como conferidos os meses anteriores que ninguém conferiu

- **Tela:** Inquilinos → Ressarcimentos (`#/ressarcimentos`), também "Lançar ressarcimento" na página do inquilino.
- **O que acontece:** Otávio está "conferido até 09/2026"; o condomínio de 10/2026 está "a conferir". O operador vai para
  11/2026 (o boleto do condomínio de novembro chega antes do fim do mês, caso real do Ascot de 24/11) e clica em
  "Conferido: sem taxa" para Otávio. O de 10/2026 passa a aparecer "conferido: sem taxa" sem ninguém ter olhado, e o alerta
  "Condomínio" de outubro some. Se outubro tinha um fundo de obras de R$ 150,00 pago pelo inquilino, ele nunca é lançado e
  o inquilino não recebe o ressarcimento (art. 22, X, da Lei 8.245/91).
- **Causa:** a conferência é guardada como um "até" (`contratos.condominio_conferido_ate`), e qualquer mês maior empurra o
  "até" para frente: `docs/js/regras.js:8298-8302` (`marcarCondominioConferido`: `if (mes > c.condominio_conferido_ate) …`).
  A tela oferece o botão em qualquer mês, sem olhar se o anterior está pendente (`docs/js/telas/ressarcimentos.js:51`) e
  considera conferido tudo até o "até" (`ressarcimentos.js:35`). Lançar a taxa de um mês posterior faz o mesmo:
  `docs/js/telas/cadastros.js:479` chama `marcarCondominioConferido` com o mês da taxa. Excluir essa taxa depois não volta o
  "até". Na página do inquilino o botão é sempre o do mês mais antigo (`contrato.js:504`), por isso lá não acontecia.
- **Como foi provado (navegador, `fluxos.mjs`, passo `ressarcimento-pula-mes`):**
  ```
  10/2026 antes:  Otávio Condomínio Teste  a conferir  conferido até 09/2026  [Lançar taxa] [Conferido: sem taxa]
  11/2026 antes:  Otávio Condomínio Teste  a conferir  conferido até 09/2026  [Lançar taxa] [Conferido: sem taxa]
  (clique em "Conferido: sem taxa" na tela de 11/2026)
  11/2026 depois: Otávio Condomínio Teste  conferido: sem taxa  conferido até 11/2026
  10/2026 depois (nunca conferido): Otávio Condomínio Teste  conferido: sem taxa  conferido até 11/2026
  ```
- **Solução:** na tela, quando o inquilino tem mês mais antigo pendente (`R.condominioAConferir(c, hoje, { ate: mes })`
  menor que o mês da tela), trocar o botão por "Falta conferir 10/2026 antes" (link para aquele mês). Em
  `marcarCondominioConferido`, só avançar o "até" se o mês for o seguinte ao "até" (ou guardar a lista de meses conferidos).
  Lançar a taxa de um mês posterior não deve fechar os meses do meio. Teste em `tests/` com o caso do Otávio.

#### E2 · Média · Nova mensagem: o modelo que abre pronto ("Aviso geral") sai com "Escreva aqui o aviso." para todos

- **Tela:** Inquilinos → Comunicações → Nova mensagem (`#/comunicacoes?ver=escrever`).
- **O que acontece:** a tela abre com o modelo "Aviso geral", cujo e-mail e WhatsApp dizem "Escreva aqui o aviso.". O sistema
  só barra texto entre colchetes (`[data]`), e esse não tem colchete: escrevendo só o e-mail e esquecendo a caixa do
  WhatsApp (ou o contrário), ou clicando "Continuar" sem mexer, a mensagem fica pronta e o "WhatsApp a todos" leva
  "Olá, Carla! Aqui é a EMPRESA TESTE. Escreva aqui o aviso. …" para cada inquilino.
- **Causa:** `docs/js/mensagens.js:47-58` (texto do modelo sem colchetes), `docs/js/telas/mensagens.js:29` (abre sempre nele),
  `docs/js/mensagens.js:156-166` (`novaMensagem` só recusa `marcasParaCompletar`, isto é, colchetes).
- **Como foi provado (`fluxos3.mjs`, passo `mensagem-padrao-sem-mexer`):** abrir a tela, pôr só o telefone da empresa,
  "Todos os inquilinos", "Continuar para o envio": nenhuma janela de erro, endereço `#/comunicacoes?ver=mensagem&id=1`,
  "Mensagem pronta. Confira e envie."; a prévia mostra "Olá, Carla. / Escreva aqui o aviso." e o WhatsApp
  "Olá, Carla! Aqui é a EMPRESA TESTE. Escreva aqui o aviso. Qualquer dúvida, ligue para (41) 3333-0000.", 12 pessoas.
- **Solução:** escrever o lugar do aviso entre colchetes no modelo (`[escreva aqui o aviso]`), como já é nos outros modelos
  ("[data]", "[hora]"); o bloqueio que existe passa a pegar. Mensagens já salvas não mudam.

#### E3 · Média · Nova mensagem sem o telefone da empresa: salva sem aviso e depois ninguém recebe, com a culpa no "cadastro" e o nome técnico do campo

- **Tela:** Nova mensagem → tela da mensagem (`#/comunicacoes?ver=mensagem&id=…`).
- **O que acontece:** os modelos terminam com `{telefone_empresa}`. Com o campo "Telefone da empresa" vazio (vem vazio quando a
  empresa não tem telefone em Empresas e ainda não houve mensagem ou comunicado com telefone), a mensagem é salva sem
  nenhum aviso. Ao enviar, cada pessoa é pulada com "Carla Acordo Teste: falta um dado no cadastro (telefone_empresa).
  Pulado."; na prévia, as 12 pessoas aparecem com "falta no cadastro: telefone_empresa" e a frase "Quem tem dado faltando não
  recebe até corrigir o cadastro". O dono vai procurar o erro no cadastro de 12 inquilinos, mas o que falta é um campo
  desta própria tela, e o telefone não dá mais para pôr na mensagem salva (só "Usar o texto numa nova").
- **Causa:** `docs/js/telas/mensagens.js:72` (campo opcional), `:177`, `:208` e `:239` (mensagens com o nome do campo e
  "cadastro"); `docs/js/mensagens.js:149` (`faltando` devolve o nome técnico; o rótulo "Telefone da empresa" existe em
  `CAMPOS`, linha 32) e `:156-166` (`novaMensagem` não confere os campos da empresa).
- **Como foi provado (`fluxos2.mjs` passo `mensagem-escrever` e `fluxos3.mjs` passo `mensagem-sem-telefone`):** prévia com
  "Carla Acordo Teste: falta no cadastro: telefone_empresa / Lia Acordo Refeito Teste: falta no cadastro: telefone_empresa /
  …" para todos; salvar passou sem janela (`#/comunicacoes?ver=mensagem&id=2`); botão WhatsApp da 1ª pessoa → aviso
  "Carla Acordo Teste: falta um dado no cadastro (telefone_empresa). Pulado.".
- **Solução:** em `novaMensagem`, recusar ao salvar quando o texto usa `{telefone_empresa}`/`{email_empresa}` e o campo da
  tela está vazio ("Preencha o Telefone da empresa, nesta tela, ou tire {telefone_empresa} do texto"). Nas mensagens de
  "falta", usar o rótulo de `CAMPOS` e separar o que é da empresa ("falta o Telefone da empresa da mensagem") do que é do
  cadastro da pessoa.

#### E4 · Baixa · Mensagem sem nome fica com o assunto cru, com o código do campo, no título e na lista

- **Tela:** Comunicações → lista "Mensagens aos inquilinos" e título da mensagem.
- **O que acontece:** sem preencher "Nome da mensagem", o nome vira o assunto sem preencher os campos: o título da página e a
  lista mostram "Aviso da administração ({imovel_curto})".
- **Causa:** `docs/js/mensagens.js:169` (`titulo: … || String(assunto || '').trim()`).
- **Como foi provado (`fluxos3.mjs`):** depois de "Continuar", a tela mostrou "Aviso da administração ({imovel_curto})" como
  título e em "Criada em 25/11/2026, 12:00:03 · assunto: Aviso da administração ({imovel_curto})".
- **Solução:** sem nome, usar o assunto sem os `{…}` (ex.: "Aviso da administração") mais a data ("Aviso da administração,
  25/11/2026"), ou pedir o nome.

---

### B) Melhorias de uso (14)

Conferido que nenhuma está decidida em `DECISOES.md` nem já pedida nas listas de aprimoramento do `MUTIRAO_3000.md` (as de
16/11, como atalhos de teclado e rascunho automático, ficaram de fora para não repetir).

1. **Baixa em lote de boletos vencidos: escolher sempre "em dia" ou "atrasado".** Hoje, no grupo vencido, sem marcar "pagaram
   atrasado" a baixa é feita como em dia, sem multa e juros (`cobrancas.js:117-133`; o texto pequeno avisa). Provado no kit:
   Bruno, R$ 2.000,00, venceu em 10/11, 15 dias depois a baixa em lote disse "1 pagamento(s) confirmado(s) em dia" e a multa e
   os juros (R$ 49,90) sumiram sem pergunta. Sugestão: no grupo vencido, duas opções sem nenhuma marcada ("pagaram até o
   vencimento, o banco compensou depois" / "pagaram atrasado, em [data]"). Esforço: pequeno.
2. **Janela "Confirmar pagamento" (lista de Boletos) mostrando o valor da data digitada.** Ela diz "Se pago hoje: R$ 2.049,90
   (15 dias de atraso)" e, ao trocar "Pagou em" para 12/11, o valor continua o de hoje (provado, `fluxos4.mjs`). Quem recebeu
   no dia 12 só descobre o valor certo depois de confirmar. Sugestão: recalcular a linha com `C.liquidar` a cada mudança das
   datas e da caixa "pagou em dia". Esforço: pequeno.
3. **Mesmo campo de valor nas duas formas de confirmar.** Na página do boleto o "Valor recebido" vira "2.049,90" ao sair do
   campo (`data-dinheiro`, `cobrancas.js:69`); na janela da lista não (`acoes.js:1858`, provado). Ex.: digitar 2049,9 e ver
   "2.049,90" antes de confirmar. Esforço: mínimo.
4. **Uma pergunta em vez de três campos na confirmação.** "Dia em que o dinheiro entrou", "Pagou em (só se atrasou)" e a caixa
   "pagou em dia" se contradizem com facilidade (ex.: marcar "pagou em dia" e preencher "Pagou em" 20/11). Sugestão: "Quando
   pagou? ( ) até o vencimento ( ) atrasado, em [data]" e, embaixo, "dinheiro entrou em [data]". Esforço: médio.
5. **"Confirmar e ir para o próximo" na janela de pagamento.** No dia 10/12, com 8 boletos pagos em vencimentos diferentes
   (a baixa em lote só junta o mesmo vencimento), são 8 vezes "Confirmar pagamento" → janela → confirmar → a lista redesenha.
   Um botão que já abre a janela do próximo boleto em aberto da lista economiza um clique e a procura na lista a cada um.
   Esforço: pequeno.
6. **Ressarcimentos: "Conferido: sem taxa" para o prédio inteiro.** O boleto do condomínio é do prédio: no mês sem fundo de obras,
   os apartamentos todos estão sem taxa. Hoje é um clique por inquilino (Nina e Otávio no kit; num prédio de 10 apartamentos,
   10 cliques todo mês). Um botão no cabeçalho de cada prédio, que só confere os que estão "a conferir" naquele mês (e
   respeita a ordem dos meses, ver E1). Esforço: pequeno.
7. **Ressarcimentos: mostrar na linha o mês mais antigo a conferir.** Junto com a correção do E1: "a conferir desde 10/2026"
   na linha de 11/2026, com link. Evita conferir fora de ordem. Esforço: pequeno.
8. **Pendências com os botões dos alertas.** A lista de alertas das Pendências não tem "Adiar 7 dias", "Já estou cuidando" nem
   "Desligar"; o texto manda voltar ao Painel (`fechamento.js:101`). Com 46 alertas no kit, quem trabalha pela lista precisa ir e
   voltar a cada um. Reaproveitar o `adiar(a)` do Painel. Esforço: pequeno.
9. **Empresas que emitem a NF: percentual já com o que falta para 100%.** O campo vem sempre com 50 (`imovel.js:33`). Imóvel novo
   com uma empresa só (o caso mais comum): quem clica "Adicionar" sem mudar fica com 50% e o aviso "Os percentuais precisam
   somar 100%". Sugestão: começar com 100 − o que já está lançado (100 no primeiro, 50 no segundo depois de 50). Esforço:
   mínimo.
10. **Contas do imóvel: "repetir o valor do mês passado".** O campo de valor mostra o último valor como texto cinza
    (`financeiro.js:119`), que parece preenchido; quem passa direto não lança nada. Um botão "usar R$ 187,40 (10/2026)" ao lado,
    ou o cinza com "último:" na frente. Esforço: pequeno.
11. **Inquilinos: "Inativos e histórico de quem saiu" recolhido.** A caixa vem sempre aberta, abaixo dos ativos
    (`consultas.js:127`). Com os anos, são dezenas ou centenas de linhas que só servem para consulta. Recolher (com o número
    no título) quando passar de uns 10, como as Pendências já fazem. Esforço: mínimo.
12. **Busca do topo com um resultado só abre direto.** Buscar "ana" no kit dá 1 inquilino e a tela de resultados pede mais um
    clique. Com um único resultado, ir direto para a página dele (e deixar "Voltar à busca"). Esforço: mínimo.
13. **Nova mensagem: "Salvar como modelo" já aparece em "Começar de um modelo".** Hoje o modelo salvo só entra na lista depois de
    sair e voltar à tela (a lista é montada no desenho, `mensagens.js:363`, e salvar não redesenha). Acrescentar a opção na hora.
    Esforço: mínimo.
14. **Gerar boletos do mês com o resumo do que mudou.** Ao gerar, aparece só "10 boleto(s) gerado(s) para 12/2026". O texto da tela
    diz "você confere antes de mandar"; um quadro "diferente do mês passado: Ana R$ 1.808,50 → R$ 1.866,00 (reajuste),
    Diego (proporcional saiu)…" mostra só o que precisa de olho. Esforço: médio.

---

### Para o olhar humano (não coberto aqui)

Aparência e texto das 34 páginas de impressão (só se conferiu que abrem sem erro), PDFs, nuvem com o Gmail ligado (envio
real das mensagens), arrastar as caixas (☰ do administrador) e o celular de verdade (outras frentes).

---

## Frente 4: celular, aplicativo instalado e sem internet

Pacote melhorias 100mil, busca em 06/12/2026 na `main` (215d0e1). Nada foi mudado no repositório.
Scripts e saídas: `(fora do Git) frente4-scripts/`
(rodar da raiz do repositório: `node <script> .`).

### O que foi conferido e está certo (não é erro)

- **Todo `import()` está em ADIADOS** (`adiados.mjs`, saída em `saida-adiados.txt`): os 14 módulos carregados com `import()`
  estão em ADIADOS ou já no fecho estático da página. As duas "faltas" que o script mostra não são erro: `js/arquivo.js` é um
  exemplo num comentário (`telas/comum.js:48`) e `js/simulado-banco.js` só existe no modo `?teste`. O fecho estático de cada
  adiado não puxa nenhum módulo de fora. Os testes já cobrem isso (`tests/sw.test.mjs:434`, `tests/telas.test.mjs:332`).
- `node --test tests/sw.test.mjs tests/publicar-site.test.mjs`: **25 de 25 passaram**.
- CSP: `connect-src` igual no `index.html` e no `gerar-offline.mjs`; todos os domínios chamados por `fetch` estão nela.
- Larguras fixas (`larguras.mjs`, saída em `saida-larguras.txt`): as de 860 px são caixas escondidas fora da tela (para o PDF);
  `.grade-vistoria` (560 px) fica dentro de `.rolagem`; o resto tem `max-width:100%` ou cabe em 375 px.
- Alvos de toque: a regra de 40 px no celular (`estilo.css:766-779` e `:817-839`) já cobre botões, links-botão, ×, caixinhas,
  `summary`, janelas e visualizador.

### A) Erros confirmados

Resumo: **0 altos, 1 médio, 6 baixos** (7 no total).

#### 1. [média] "Atualizar agora" (Sistema) apaga a cópia do aplicativo inteira: se a internet cair nessa hora, o aplicativo não abre mais sem internet

- **Onde:** `docs/js/telas/acoes.js:2550-2554` (`atualizarSistema`: `caches.delete` de todas as cópias e depois `location.reload()`);
  o botão sai de `docs/js/telas/admin.js:342`.
- **O que acontece:** o dono vê "há versão nova", toca em "Atualizar agora" no celular com sinal fraco (ou entra num elevador). A
  cópia guardada (telas e as bibliotecas de 3 MB) é apagada antes de a nova chegar. Sem internet, a página não abre (tela de
  "sem conexão" do navegador) até a internet voltar. Com sinal fraco, a abertura espera o site sem limite (`docs/sw.js:464-468`:
  sem cópia, `await doSite`). Isso desmonta a proteção do próprio `sw.js` ("nunca fica uma mistura; se a internet cair no meio,
  abre a versão anterior inteira"). E o apagar nem é necessário: só recarregar já faz o `sw.js` baixar a versão nova (mantendo
  a antiga até a nova chegar inteira). Também faz o celular baixar de novo as bibliotecas (3 MB de dados móveis), que não mudam
  a cada publicação (`VERSAO_VENDOR`).
- **Como foi provado:** `sw-cenarios.mjs` (mesmo "mundo falso" de `tests/sw.test.mjs`), saída em `saida-sw-cenarios.txt`:
  ```
  2) sem internet, sem apagar a cópia: a página abre? sim
     depois do "Atualizar agora" sem internet: a página abre? não (ERRO Failed to fetch)
     só recarregar (sem apagar) com versão nova no site: arquivos novos? true
  ```
- **Solução:** `atualizarSistema` só pede `reg.update()` e recarrega (sem `caches.delete`). Se quiser forçar, apague só a marca
  da versão (`__versao-publicada`) e nunca os arquivos. Antes de recarregar, conferir `navigator.onLine` e avisar "sem internet
  agora: tente quando tiver sinal".

#### 2. [baixa] Versão PC (backup seguro): o sistema pode gravar a versão anterior com a data da nova, e o aparelho guarda e baixa de novo um arquivo de 5 MB a cada publicação

- **Onde:** `docs/js/app.js:296-300` (`atualizarProgramaSeguro`: confere a data com HEAD, que não passa pelo service worker, e
  baixa com GET, que passa) e `docs/sw.js:436-440` (o `fetch` do service worker não deixa de fora `offline/`).
- **O que acontece:** (a) quando a abertura foi com sinal fraco (a conferência da versão não respondeu a tempo e ficou a cópia
  guardada) e o site já tem versão nova, o HEAD diz "versão de 08/11" mas o GET devolve o arquivo da cópia do aparelho, de
  07/11. O sistema grava o programa de 07/11 com a data de 08/11 e não baixa mais até a próxima publicação. (b) A versão PC
  (`docs/offline/administracao-imoveis.html`, 5 MB) fica guardada na cópia do aplicativo e, a cada publicação, o service worker
  a baixa de novo em segundo plano, sem ninguém pedir (o conteúdo muda sempre, então a lista de resumos não ajuda).
- **Como foi provado:** `sw-cenarios.mjs`:
  ```
  1) versão PC guardada pelo service worker na cópia do aparelho? true
     HEAD do site diria: Sun, 08 Nov 2026 10:00:00 GMT
     GET (cache: no-cache) devolveu: conteudo de /offline/administracao-imoveis.html @ Sat, 07 Nov 2026 12:41:50 GMT | foi ao site? não
  3) publicação nova: o service worker baixa a versão PC de novo sem ninguém pedir? [ 'GET /offline/administracao-imoveis.html?v=… (reload)' ]
  ```
- **Solução:** no `sw.js`, deixar passar direto (sem guardar) o que estiver em `/offline/` (como já faz com `/api/`), e um teste
  em `tests/sw.test.mjs`. Só acontece no computador com o backup seguro ligado.

#### 3. [baixa] Boletos no celular: some a caixa "Selecionar todos" (e o "Marcar todos" da Régua de cobrança)

- **Onde:** `docs/js/telas/cobrancas.js:258-259` (a caixa fica na linha de títulos de uma tabela `responsiva`) e
  `docs/css/estilo.css:629` (`table.responsiva tr:first-child { display: none; }` no celular). Na Régua: `docs/js/telas/regua.js:79-80`;
  a tabela tem 8 colunas, vira cartões sozinha (`cartoesNoCelular`, `app.js:1336`, que põe a mesma classe `responsiva`) e a
  linha de títulos some.
- **O que acontece:** para imprimir ou excluir os 30 boletos do mês pelo celular, é preciso marcar um a um. Na Régua, o
  administrador marca cada e-mail antes de "Enviar os selecionados".
- **Como foi provado:** `controles-no-cabecalho.mjs` lista as tabelas que têm um controle na linha de títulos (saída em
  `saida-controles.txt`): só essas duas, `cobrancas.js:258` e `regua.js:79`. A regra do CSS que esconde a 1ª linha está em
  `estilo.css:629`. A tela de NFs não tem o problema: o "marcar todos" dela fica fora da tabela (`faturas.js:84`, `:95`).
- **Solução:** pôr o "Selecionar todos" também fora da tabela (como em `faturas.js:84`), visível só no celular (`so-celular`),
  nas duas telas.

#### 4. [baixa] Girar o celular (deitado → em pé) deixa as tabelas largas cortadas: os cartões só são montados ao desenhar a tela

- **Onde:** `docs/js/app.js:1287-1303` (`arrumarTabelas`/`cartoesNoCelular`): só rodam no desenho (`:1255`), quando chegam os
  anexos (`:1283`) e ao abrir caixa (`:1308-1309`). Não há ouvinte de `resize` nem de `orientationchange` em `docs/js`.
- **O que acontece:** quem abre uma tela com o celular deitado (largura acima de 760 px, ex.: 844 px num iPhone) recebe as
  tabelas normais; ao virar o celular em pé, elas não viram cartões e passam da borda, sem o aviso "arraste para o lado"
  (a medição de `tem-rolagem` também não se repete). Só arruma ao trocar de tela. O mesmo vale para o tablet em tela dividida.
- **Como foi provado:** `saida-sem-resize.txt` (busca por `'resize'`, `orientationchange` e `matchMedia(...).addEventListener`
  em `docs/js`: nenhum) e os 5 únicos pontos que chamam `arrumarTabelas` (`app.js:1255, 1283, 1308, 1309` e a definição).
- **Solução:** `matchMedia('(max-width: 760px)').addEventListener('change', …)` chamando `arrumarTabelas(document.querySelector('main'))`
  (e um `resize` com espera de 300 ms para refazer a medição das caixas com rolagem).

#### 5. [baixa] Visualizador de PDF: girar o celular com o PDF aberto deixa as páginas esticadas

- **Onde:** `docs/js/visualizador.js:103-110` (largura e altura de cada página fixadas em pixels no estilo do elemento, calculadas
  uma vez na abertura, `:94`) com `docs/css/estilo.css:680` (`.vis-pagina { max-width: 100%; height: auto }`: a altura do
  estilo do elemento vale mais que a do CSS) e `:681` (`canvas { width: 100%; height: 100% }`).
- **O que acontece:** PDF aberto com o celular deitado e depois virado em pé: o `max-width: 100%` diminui só a largura e a
  altura fica a mesma; a folha aparece esticada para cima (o mesmo defeito que o comentário de `visualizador.js:93` diz ter
  corrigido para 320 px, agora na rotação). No sentido contrário (em pé → deitado), as páginas ficam estreitas no meio.
- **Como foi provado:** leitura do código acima; não há ouvinte de rotação no arquivo (`saida-sem-resize.txt`).
- **Solução:** guardar só a proporção (`aspect-ratio` em vez de `height` em px, com `width: 100%; max-width: <largura>px`) ou,
  na mudança de orientação, refazer as caixas com a largura nova.

#### 6. [baixa] Janelas de pergunta e de erro encostam nas bordas da tela no celular

- **Onde:** `docs/css/estilo.css:302` (`dialog.janela-erro { max-width: 460px }`) e `:306` (`janela-pergunta`, 560 px).
- **O que acontece:** o navegador dá às janelas (`dialog`) uma margem de 1 em em volta (`max-width: calc(100% - 6px - 2em)`);
  a regra própria troca isso por 460/560 px, que no celular de 375 px é maior que a tela: a janela ocupa a largura toda, colada
  nas bordas (no iPhone de cantos arredondados, a borda e o canto dos botões ficam na curva da tela). Cosmético.
- **Como foi provado:** cascata do CSS (a regra do autor substitui o `max-width` do navegador para `dialog:modal`); nenhuma
  regra de celular para `janela-erro`/`janela-pergunta` (só a `janela-email`, `estilo.css:316-320`).
- **Solução:** `max-width: min(460px, calc(100% - 24px))` (e 560 px na de pergunta).

#### 7. [baixa] Tabela do FCI: com a 2ª parte (`tbody`) própria, o 1º depósito sumiria se a tabela virar cartões (risco latente)

- **Onde:** `docs/js/telas/contrato.js:440` (`<table><tr><th>…</th></tr><tbody data-linhas-fci>…</tbody></table>`: o navegador
  cria dois `tbody`) com `estilo.css:629` (`table.responsiva tr:first-child { display:none }`, que vale para a 1ª linha de
  **cada** `tbody`).
- **O que acontece:** se essa tabela for larga demais e virar cartões, a 1ª linha de depósito some junto com os títulos. Hoje
  ela tem só data, valor e ×, e os campos com `width:100%` encolhem: na conta, cabe em 375 px. **Não reproduzi a tabela virando
  cartões** (não abri navegador): fica anotado como risco, não como defeito visto.
- **Como foi provado:** é a única tabela com `<tbody>` explícito em `docs/js` (`grep "<tbody"`: `contratos.js:598`, que é a
  moldura do contrato, fora dos cartões, e `contrato.js:440`).
- **Solução:** trocar o seletor por `table.responsiva tr:first-child:has(> th)` (ou `table.responsiva > tbody:first-child > tr:first-child`).

### B) Melhorias para o celular no dia a dia (12)

1. **Aviso "versão nova pronta" com o aplicativo aberto.** Porquê: no celular o aplicativo fica aberto por dias (o Android só
   tira da memória quando quer) e a troca de tela é só no endereço (`#/…`): a conferência da versão só acontece ao abrir de novo
   a página. Hoje a versão nova só aparece em Sistema (`admin.js:330-343`). Exemplo: publicado na segunda às 22h; na terça 9h,
   ao voltar ao aplicativo, aparece a faixa "Versão nova de 08/12 pronta: tocar para atualizar" (que só recarrega; ver erro 1).
   Como: ao voltar ao aplicativo (`visibilitychange`), um HEAD no `index.html` no máximo uma vez por hora, ou o `sw.js` avisa a
   página (`postMessage`) quando a versão nova entra em uso. Esforço: pequeno.
2. **Mandar o PDF do boleto, recibo ou demonstrativo direto no WhatsApp.** Porquê: o `wa.me` (`acoes.js:736` e mais 5 telas)
   só leva texto; o PDF precisa ser baixado e anexado à mão. Exemplo: na página do boleto, "Compartilhar PDF" abre a lista do
   celular (WhatsApp, e-mail…) com `boleto-12-2026.pdf` já anexado e o texto pronto. Como: `navigator.share({ files, text })`
   quando `navigator.canShare` aceitar arquivo; senão, o botão de hoje. Esforço: médio.
3. **Receber o comprovante compartilhado pelo aplicativo do banco.** Porquê: na rua, o inquilino manda o comprovante no
   WhatsApp; hoje é baixar, abrir o sistema, achar o boleto e anexar. Exemplo: no WhatsApp, segurar o comprovante →
   Compartilhar → "Imóveis" → o sistema abre a baixa com o arquivo anexado e sugere o boleto pelo valor (só sugere; quem
   confirma é a pessoa, como na regra do banco). Como: `share_target` no `manifest.webmanifest` + o `sw.js` recebe o arquivo
   (só Android). Esforço: médio a alto.
4. **Tela "Hoje" para o celular.** Porquê: na rua, o que importa é o dia: quem vence hoje, quem atrasou, vistoria e entrega de
   chaves marcadas. Exemplo: "Vence hoje: 3 boletos (R$ 4.350,00)", cada um com Lembrete/WhatsApp; "14h: vistoria de saída, Rua
   X, 123" com "Abrir no mapa" e "Ligar". Esforço: médio.
5. **"Ligar" e "Abrir no mapa" nas páginas do inquilino, do fiador e do imóvel.** Porquê: o link de ligar (`tel:`) só existe na
   lista de Inquilinos (`consultas.js:105`); na página do contrato o telefone é texto (`contrato.js:949`), e o endereço do imóvel
   não abre no mapa. Exemplo: tocar em "(41) 98888-0000" liga; tocar no endereço abre o Google Maps. Esforço: pequeno.
6. **"Selecionar todos" fora da tabela no celular** (é a correção do erro 3), também para "Imprimir/Excluir selecionados" ficar
   ao lado. Esforço: pequeno.
7. **Atalhos no ícone do aplicativo.** Porquê: segurar o ícone no Android/iPhone mostra atalhos. Exemplo: "Boletos em aberto",
   "Buscar inquilino", "Painel". Como: `shortcuts` no `manifest.webmanifest` (endereços `#/…` já existentes). Esforço: pequeno.
8. **Número no ícone do aplicativo.** Porquê: ver sem abrir quantas pendências há. Exemplo: o ícone com "4" = 4 boletos vencidos
   ainda sem baixa. Como: `navigator.setAppBadge(n)` ao abrir e ao gravar (Android com o aplicativo instalado; iPhone 16.4+ com
   o aviso ligado). Esforço: pequeno.
9. **Barra de botões no pé da tela (uso com uma mão).** Porquê: hoje o menu é o ☰ no alto, longe do polegar. Exemplo: Painel ·
   Boletos · Inquilinos · Buscar · Mais. Esforço: médio.
10. **Visualizador: aumentar e diminuir.** Porquê: as páginas são desenhadas na largura da tela (no máximo 2× de nitidez); o
    "pinça" amplia a página inteira, com letra borrada, e matrícula/contrato têm letra pequena. Exemplo: botões "+ / −" (ou
    toque duplo) que redesenham a página no tamanho novo; junto, redesenhar ao girar (erro 5). Esforço: pequeno a médio.
11. **Anexos abertos recentemente disponíveis sem internet no celular.** Porquê: no celular o anexo só abre com internet (a
    cópia aberta é só do Windows). Exemplo: o contrato e a vistoria de entrada abertos no escritório continuam abrindo no imóvel
    sem sinal. Cuidado de LGPD: só os abertos nos últimos 7 dias, guardados no aparelho e apagados ao "Sair". Esforço: médio.
12. **Rascunho guardado também em outros formulários longos.** Porquê: o Android mata o aplicativo em segundo plano (ex.: ao
    abrir a câmera ou o WhatsApp) e o que estava sendo digitado se perde; hoje só a vistoria guarda rascunho
    (`telas/campos.js:394-420`). Exemplo: registrar solicitação, fiador, notificação, saída. Esforço: médio.

Já sugeridos antes (não repeti): aviso no celular quando entrar pagamento (MUTIRAO_3000, aprimoramento 13), vistoria pelo
celular (MUTIRAO_3000, 8), avisos para inquilino/proprietário (MUTIRAO_3000, 19), Histórico já em cartões (MUTIRAO_3000, 12).

---

## Frente 5 — Nuvem, sincronia entre aparelhos e programa do PC (pacote melhorias 100mil, 06/12/2026)

Escopo lido: `nuvem/cofre.mjs` (lote, conflito, raiz, contadores, faixas, importar, backups), `nuvem/agendados.mjs`, `nuvem/gmail.mjs` (erros), `nuvem/nfse.mjs` e `nuvem/assinaturas.mjs` (filas), `nuvem/aparelhos.mjs`, `nuvem/worker.mjs` (rotas do aparelho, cron), `docs/js/nuvem.js` (Sincronia inteira), `docs/js/pasta-nuvem.js` (gravar, apagar, mover, fila de anexos), `docs/js/app.js` (alterar, trava), `docs/js/agendados.js` e `telas/agendados.js`, `docs/js/copia-aberta.js`, `docs/js/backup-seguro.js` (nomes), `atualizador-pc/se-atualizar.mjs`, `programa.mjs` (tarefas e rodadas), `atualizador.mjs` (início), `atualizador-pc/nfse.mjs` (mesmaNota).

Conferido antes de anotar (Grep em MUTIRAO_3000, MUTIRAO_19_11, BUSCA_24_11, DECISOES, ROTINA_DE_MELHORIA, NFSE_NACIONAL): nenhum dos 6 erros abaixo aparece como tratado ou decidido. `TABELAS_CONHECIDAS` está igual às tabelas de `regras.js` (`tests/seguranca-nuvem.test.mjs` confere): nada a anotar.

Scripts de prova: `(fora do Git) frente5-scripts/` (`comum.mjs` monta o cofre em memória com `node:sqlite` e os aparelhos com a `Sincronia`, igual a `tests/sincronia.test.mjs`; saídas juntas em `saidas.txt`). Rodar: `node e1-puxar-baixa-tudo.mjs` etc. Nada do repositório foi alterado; não foi preciso subir a nuvem local.

---

### A) ERROS CONFIRMADOS (6: 1 alta, 4 médias, 1 baixa)

#### E2 — [alta] Duas "voltas para um dia" no mesmo dia apagam a cópia "antes da substituição" (dados do dia perdidos)
- **Onde:** `nuvem/cofre.mjs:1227` — o nome da cópia é `backups/imoveis-dados-<dia>-antes-da-substituicao`, sem a hora. A 2ª substituição do mesmo dia grava por cima da 1ª.
- **Exemplo:** 06/12, 10h. O administrador clica "Voltar para este dia" no backup de 01/12 por engano. A nuvem guarda a cópia de como estava (com tudo lançado de manhã). Ele percebe e volta para o de 05/12: a cópia "antes" passa a ser a do dia 01 (errada). O que foi lançado em 06/12 até as 10h some do R2 (o backup diário é das 3h). Só sobra se o computador do administrador tiver gravado a cópia por hora do backup seguro naquela manhã. A tela promete o contrário: "antes, a nuvem guarda uma cópia de como estava agora" (`telas/nuvem.js:182`).
- **Como foi provado:** `e2-copia-antes-da-substituicao.mjs` (CofreDO de verdade, rota `/importar` duas vezes):
  ```
  cópias "antes-da-substituicao" no R2: [ 'backups/imoveis-dados-2026-12-06-antes-da-substituicao.json' ]
  ...antes-da-substituicao.json → tem o imóvel de hoje? false | listas: {"tipos":["backup do dia 01"]}
  ```
- **Solução:** pôr a hora no nome (`<dia>-<HHhMM>-antes-da-substituicao`, hora de Brasília) e ajustar a regex da faxina (`faxinaDeBackups`) e a lista da tela. Continuam ficando as 5 mais recentes (`MANTER_SUBSTITUICOES`). Teste: duas substituições no mesmo dia deixam duas cópias.

#### E4 — [média; vira alta quando a NFS-e for ligada] "Voltar para este dia" faz voltar os contadores que nunca deveriam voltar; o PC aceita uma nota velha como se fosse a nova
- **Onde:** `nuvem/cofre.mjs:395` (`importar` apaga toda a `raiz` e grava a do backup, inclusive `proxima_fatura` e `nfse_numeros`. Para os códigos dos registros a mesma função já evita isso: a tabela `tabelas` fica). Junto vem `atualizador-pc/nfse.mjs:67-71` (`mesmaNota` só compara o valor e o CPF/CNPJ do inquilino).
- **Exemplo:** de 01/12 a 06/12 saíram as DPS nº 11 a 24 (notas de verdade). Volta-se para 01/12 e o contador cai para 10. O próximo pedido usa o nº 11, e o governo responde "DPS repetida". O PC busca a nota nº 11 (aluguel de novembro do mesmo inquilino, R$ 1.500,00). Como valor e CPF batem, `mesmaNota` diz "é a mesma": a NF de dezembro fica com a nota de novembro (`ja_existia`) e a de dezembro nunca é emitida. O número da NF interna também volta: 171 → 157, e as NFs 157 a 170 já foram entregues.
- **Como foi provado:** `e4-voltar-backup-numeros.mjs`:
  ```
  antes de voltar: proxima_fatura = 171 | nfse_numeros = {"1:producao:1":24}
  depois de "Voltar para 01/12": proxima_fatura = 157 | nfse_numeros = {"1:producao:1":10}
  próximo número de DPS que o site usaria: 11 (o 11 já é uma nota de verdade no governo)
  mesmaNota(DPS de dezembro, nota de novembro) = true → a NF de dezembro ficaria com a nota de novembro ("ja_existia")
  ```
- **Solução:** (1) em `importar` com `substituir`, manter `nfse_numeros` pelo maior de cada chave entre hoje e o backup. (2) `mesmaNota` passa a comparar também `dCompet` e `dhEmi` da DPS: a mesma DPS reenviada tem os mesmos; a de outro mês, não. (3) Para `proxima_fatura`, **o dono decide**: manter o maior número (nunca repete NF) ou voltar (refazer as NFs com os mesmos números). Recomendo manter o maior.

#### E3 — [média] Dois aparelhos (ou duas abas) pedindo NFS-e ao mesmo tempo usam o mesmo número de DPS
- **Onde:** `docs/js/telas/nfse.js:258` calcula o número antes da gravação e com a cópia local. `nfse_numeros` é um campo comum da raiz (`nuvem/cofre.mjs:780` aceita "já está assim"), e não um contador conferido como `proxima_fatura` (`CONTADORES`, `cofre.mjs:35` / `nuvem.js:8`).
- **Exemplo:** o dono emite a NFS-e da NF 157 no computador e a sócia emite a da NF 158 no celular, no mesmo minuto. Os dois veem o contador em 10 e mandam a DPS nº 11. A nuvem aceita os dois, sem conflito. O governo recusa a segunda ("número usado") e é preciso pedir de novo. Se as duas NFs fossem do mesmo inquilino e do mesmo valor, o `mesmaNota` do E4 ainda ligaria a segunda NF à nota da primeira.
- **Como foi provado:** `e3-numero-dps-repetido.mjs` (2 aparelhos, cofre de verdade, `proximoNumeroDps`/`guardarNumeroDps` do sistema):
  ```
  número da DPS da NF 1 = 1 | da NF 2 = 1
  contador nfse_numeros na nuvem: {"1:restrita:1":1}
  recusas A/B: 0 0 | conflitos abertos: 0
  ```
- **Solução:** tratar `nfse_numeros` como contador. O cofre só aceita se o `antes` da chave for o atual, senão devolve 409 e o site refaz com o número seguinte (igual a `alterarComContador`). A NFS-e já exige internet. Outra saída: a fila `/api/nfse` dá o número (no servidor) antes de montar o XML. Calcular o número dentro do `alterar`, não antes.

#### E1 — [média] A conferência de 30 s baixa o banco INTEIRO quando um registro é criado e logo alterado
- **Onde:** `docs/js/nuvem.js:941` — antes de aplicar a página de mudanças, procura "alteração de registro que não existe na cópia" e, se acha, chama `baixarTudoAgora()`. A busca olha a base de antes da página e não vê o registro criado na mesma página, pouco antes.
- **Exemplo:** a sócia cadastra um imóvel e logo anexa um arquivo ou corrige o nome: são duas gravações em sequência. Na próxima conferência, o computador do dono baixa o banco todo (vários MB, com o registro de acesso "dados/tudo") em vez de duas linhas. O aparelho da própria sócia também baixa tudo depois de enviar. No celular gasta dados e deixa lento. Não perde dado.
- **Como foi provado:** `e1-puxar-baixa-tudo.mjs`:
  ```
  B depois de enviar e puxar o próprio lote: 2 downloads do banco inteiro (GET tudo) no total; o 1º é o da abertura
  A na conferência seguinte: [ 'GET mudancas', 'GET tudo' ]
  ```
- **Solução:** conferir mudança por mudança dentro do laço (aplica o `registro` e então o `campos` já acha), ou juntar ao conjunto os códigos inseridos na mesma página. Teste: inserir e alterar no mesmo lote dá 0 "GET tudo".

#### E6 — [média] O limite POR SEGUNDO do Gmail é tratado como limite DIÁRIO: o e-mail agendado vai para o dia seguinte
- **Onde:** `nuvem/gmail.mjs:381` transforma qualquer 429 ou `rateLimit`/`userRateLimit`/`RESOURCE_EXHAUSTED` em "Limite de envios". `nuvem/agendados.mjs:325` → `limite: true`, e `:217` → `limiteDoDia` reagenda para o próximo dia comercial.
- **Exemplo:** 20 comunicados ou e-mails da régua agendados para segunda 08:00 saem na mesma rodada, um atrás do outro. A Gmail API aceita ~2 envios por segundo por usuário (cota de 250 unidades/s, cada envio custa 100) e responde 429 "User-rate limit exceeded" aos que passam. Esses vão para terça 08:00, com o aviso "Reagendado: limite diário do Gmail". Deveriam tentar de novo em 10 minutos, como os outros erros passageiros.
- **Como foi provado:** `e6-limite-por-segundo-vira-amanha.mjs` (rota real `/api/email/agendar` + `rodarAgendados`, Gmail de mentira respondendo 429 `rateLimitExceeded`):
  ```
  rodada de segunda 08:00: {"enviados":0,"falhas":0,"de_novo":1}
  agendado agora: {"quando":"2026-12-01T11:00:00.000Z",...,"erro":"Reagendado: limite diário do Gmail"} → 01/12/2026, 08:00:00
  ```
  O que se provou é o caminho do código. Que o Gmail responde 429 nesse ritmo vem da documentação de cotas do Google.
- **Solução:** separar no `erroDoGmail`: `dailyLimitExceeded` ou mensagem de "sending limit" = limite do dia; `rateLimitExceeded`/`userRateLimitExceeded` = passageiro (tentar em 1 a 10 minutos). Na rodada, pausar ~0,5 s entre um e-mail e outro.

#### E5 — [baixa] Efeito do comunicado/mensagem agendada marcado como "feito" sem ter sido aplicado
- **Onde:** `docs/js/agendados.js:81` marca `efeito_feito: true` mesmo quando a condição de `:58` (ou a da mensagem) falha porque o destino ainda não tem o `agendado_id`. A tela grava esse `agendado_id` **depois** de agendar (`telas/comunicacoes.js:323-327`, igual em `telas/mensagens.js`).
- **Exemplo:** o celular agenda o comunicado para segunda 8h e perde o sinal logo depois. A marcação do `agendado_id` fica na fila dele. Segunda 9h o dono abre o Painel: o efeito é marcado "feito" sem mudar nada. Quando o celular sobe a fila, a pessoa aparece como "agendado" para sempre, embora o e-mail tenha saído, e o lembrete pode ser mandado de novo por engano.
- **Como foi provado:** `e5-efeito-comunicado-perdido.mjs`:
  ```
  envio.efeito_feito = true | destino = {"chave":"c1","contrato_id":1}
  pendentes depois que o agendado_id chegou: 0 | destino continua: {...,"agendado_id":"abc",...} (sem email_em: aparece como "agendado" para sempre)
  ```
- **Solução:** só marcar `efeito_feito` quando o efeito foi aplicado ou quando não há mais o que esperar (comunicado excluído, destino já com `email_em`). Para comunicado e mensagem, aceitar também o destino sem `agendado_id` quando a `chave` bate e o envio tem `registro.comunicado_id`/`mensagem_id`.

---

### B) MELHORIAS (12)

1. **Filas de assinatura e NFS-e com índice, sem ler cada pedido a cada minuto** (`nuvem/assinaturas.mjs` e `nuvem/nfse.mjs`, função `todos`). Hoje o programa do PC chama as duas filas a cada minuto, e cada chamada lê no R2 **todos** os pedidos guardados (90 e 120 dias). Exemplo: com 300 pedidos em cada fila são ~26 milhões de leituras por mês. O grátis é 10 milhões; o resto custa ~US$ 6/mês, e cada consulta fica lenta (centenas de leituras seguidas). Também se aproxima do limite de chamadas por pedido do Worker. Passar a lista para uma tabela do cofre (como `envios_agendados`) ou para um `_indice.json`. Esforço: médio.
2. **Agendar e-mail com código gerado no site (sem dobrar o envio)** (`gmail.js` `agendarEmail` → `agendados.mjs` `agendar`). Se a resposta se perde (sinal fraco) e a pessoa clica de novo, ficam dois agendados e o inquilino recebe dois e-mails. Com o código vindo do site, o 2º pedido é reconhecido como repetido, como os lotes já são. Esforço: pequeno.
3. **"Voltar para este dia" mostrando o que se perde** (`telas/nuvem.js:378`): antes de confirmar, dizer quantos lançamentos, NFs, NFS-e e e-mails foram feitos depois daquele dia (ex.: "14 NFs e 3 notas do governo emitidas depois de 01/12 somem do sistema"). Complementa o E4. Esforço: pequeno.
4. **Backup diário da nuvem com a lista dos e-mails agendados** (`backupDoDia`, `cofre.mjs:1220`): hoje o backup leva só os dados. A tabela `envios_agendados`, os aparelhos e as filas ficam de fora. Se o cofre tiver de ser refeito, os agendados esperando somem sem aviso. Guardar ao menos a lista (para quem, quando, assunto, efeito). Esforço: pequeno.
5. **Atualização do programa do PC conferida por assinatura própria** (`se-atualizar.mjs`): hoje o SHA-256 vem do `programa-pc.json` da mesma release do .exe. Quem invadisse a conta do GitHub trocaria os dois, e todos os PCs instalariam sozinhos em até 1 hora. Assinar o aviso com uma chave cuja parte pública vai dentro do programa. Esforço: médio.
6. **Rodada dos agendados com pausa entre e-mails** (`rodarAgendados`): além do E6, espalhar os envios (~0,5 s) evita o 429 do Gmail. Exemplo: 20 e-mails das 8h saem em ~10 s em vez de alguns ficarem para depois. Esforço: pequeno.
7. **Tentativa que falhou não gasta o limite de 150 e-mails/dia** (`agendados.mjs` `vencidos` chama `registrarEmail` antes de mandar): um agendado que falha 3 vezes (Gmail fora do ar) conta 3. Registrar só depois que saiu, ou descontar na falha. Esforço: pequeno.
8. **Faixa do topo dizendo há quanto tempo a mudança mais velha espera** (`Sincronia.pendentes[0].em`): "3 mudanças esperando desde ontem 18h" avisa que aquele aparelho está sem subir (ex.: o celular que ficou sem internet), antes de virar conflito ou passar dos 60 dias (`DIAS_LOG`). Esforço: pequeno.
9. **Conflitos de outra aba aparecem sem recarregar** (`nuvem.js` `lerRecusa` usa `this.recusas` da memória): a recusa recebida em outra aba do mesmo navegador só aparece em Conflitos depois de recarregar. Reler `recusas` do aparelho ao abrir a tela. Esforço: pequeno.
10. **Mudança de outro aparelho: aplicar só o que chegou, sem baixar tudo, também quando falta a cópia de um registro antigo** (complementa o E1): pedir à nuvem só os registros que faltam (`GET registros?ids=`) em vez de `dados/tudo`. Esforço: médio.
11. **Número da NFS-e dado pela nuvem na hora de pôr na fila** (complementa o E3): o servidor da fila (`/api/nfse`) reserva o número por empresa, ambiente e série e o devolve para o site montar o XML. Nenhum aparelho escolhe o número sozinho, e a volta a backup não mexe no número (E4). Esforço: médio.
12. **Cópia aberta: nomes que só diferem em maiúsculas e minúsculas** (`copia-aberta.js` `caminhoLocal`, e o mesmo em `atualizador.mjs`): na nuvem "Contrato.pdf" e "contrato.pdf" são dois arquivos, no Windows são um só. Se um deles é apagado na nuvem, o do outro some da cópia e o registro diz que está lá. Juntar pelo caminho em minúsculas e dar nome "(2)" ao segundo. Não provado com dado real (o sistema quase sempre gera nomes iguais em minúsculas). Esforço: pequeno.

---

## Frente 6 — Segurança e LGPD (Pacote melhorias 100mil, 06/12/2026)

Revisão só de leitura na `main` (215d0e1). Nada do repositório foi alterado. Scripts e saídas em
`(fora do Git) frente6-scripts/` (rodam com `node <script>`,
sem servidor nem navegador: chamam o Worker, o cofre e as páginas públicas direto, com o R2 de mentira dos testes).

Antes de anotar, procurei em `AUDITORIA_SEGURANCA.md`, `MUTIRAO_3000.md`, `MUTIRAO_19_11.md`, `BUSCA_24_11.md`, `SEGURANCA.md`,
`DECISOES.md` e `ROTINA_DE_MELHORIA.md`: nenhum dos 4 erros abaixo foi tratado nem decidido. (A troca automática do cadastro
pelo link de contatos foi decisão do dono em 18/11, então entra só como melhoria.)

Também olhei, sem achar erro: login do Access no Worker, `exigirPapel`/`/papel`, `soProprioAcesso` e o papel consulta no cofre,
`usuarioParaAparelho` (em `tudo` e em `mudancas`), histórico sem senha (`OCULTOS`), extensões proibidas (Worker, site e cópia aberta,
também com `:` e ponto no fim), CSP com sandbox nos anexos, Gmail (OAuth com `state` de uso único + PKCE, token cifrado, MIME sem
injeção de cabeçalho), códigos por e-mail (5 códigos × 6 tentativas, com etag), ficha pela internet (esc em tudo, tipo do arquivo
pelos bytes, limites de envios e arquivos), protocolos `imoveis-…:` sem `%1`, servidor local do certificado (Host + Origin exatos),
pdf.js com `isEvalSupported: false`, ponte do C6 (senha em tempo constante, CORS fixo, limite de tentativas).

---

### A) ERROS CONFIRMADOS (4: 1 alta, 2 médias, 1 baixa)

#### A1. [ALTA] O crachá do programa do PC de um usuário "Consulta" (só vê) grava nas filas da assinatura digital e da NFS-e: marca documento como "assinado digitalmente" sem assinatura e põe nota "autorizada" inventada

- **Onde:** `nuvem/worker.mjs:490-504` (rotas `aparelho/assinaturas` e `aparelho/nfse`: só `conferirCracha`, nenhum papel);
  `nuvem/worker.mjs:442` (`conferirCracha` devolve só o e-mail e joga fora o `papel` que o cofre manda, `nuvem/aparelhos.mjs:231`);
  `nuvem/assinaturas.mjs:139-186` e `nuvem/nfse.mjs:170-212` (não conferem papel nem se o computador tem o certificado).
- **O que acontece:** qualquer usuário ativo (até Consulta) liga um computador com e-mail e senha e recebe o crachá. Com ele:
  1. `PUT /api/aparelho/nfse/<id>/resultado` com uma "nota autorizada" inventada (basta uma chave de 50 letras e um XML que a
     contenha, `nfse.mjs:159`): a fila fica "feito", e ao abrir a tela de NFs o site grava sozinho na NF a nota falsa
     (`telas/nfse.js:221-232`, `gravarNfse`), guarda o XML falso na pasta do contador e a NF fica travada para cancelar e desfazer
     (`R.nfseVale`).
  2. `PUT /api/aparelho/assinaturas/<id>/assinado` com o original + um pedaço no fim que só tem as palavras `/ByteRange [` e
     `adbe.pkcs7.detached` (`assinaturas.mjs:177`; não há conferência criptográfica). O pedaço pode trocar o conteúdo da página
     (atualização incremental do PDF): no exemplo, "Valor R$ 1.500" vira "Valor R$ 9.999". O site manda esse PDF ao inquilino
     como "assinado digitalmente pela empresa".
  3. Troca o "certificado instalado" que aparece em Empresas (e o aviso de renovação) e a lista de CNPJs do PC (`_pc.json`,
     `assinaturas.mjs:147`, `nfse.mjs:174`); e o `GET …/pedido.xml` marca `enviando_em`, o que impede o operador de tirar o
     pedido da fila por 10 minutos.
- **Como foi provado:** `frente6-scripts/p1-cracha-consulta.mjs` (cofre de verdade + Worker + R2 em memória; usuário consulta
  `leitor@exemplo.com.br` com crachá). Saída (`p1-saida.txt`):
  ```
  site, leitor põe NFS-e na fila: 403
  site, operador põe NFS-e na fila: 200 mxcivfpt5m620r1m6n16
  crachá do leitor, GET aparelho/nfse: 200
  crachá do leitor, PUT resultado (nota "autorizada" inventada): 200 {"ok":true}
  situação na fila vista pelo dono: feito feito_por = leitor@exemplo.com.br chave = AAAAAAAAAA…
  crachá do leitor, PUT assinado (sem assinatura real, valor trocado): 200
  fila da assinatura vista pelo dono: assinado assinado_por = leitor@exemplo.com.br certificado = ANK LTDA:11222333000181
  certificado mostrado ao dono: {"nome":"FALSO","cnpj":"11.222.333/0001-81","validade":"2099-12-31","emissor":"X","instalado_em":null}
  ```
  Pelo site o mesmo usuário recebe 403; pelo crachá, 200.
- **Solução:** no `conferirCracha`, guardar também o `papel` (o cofre já devolve) e, nas duas filas, só aceitar gravação
  (PUT/POST e o GET do `pedido.xml`, que marca `enviando_em`) de crachá de **administrador** (quem instala o certificado é o
  administrador). Melhor ainda: o cofre marcar qual aparelho tem o certificado (o `--certificado-sistema` avisa a nuvem ao instalar,
  `informarNuvem`) e só esse crachá gravar nas filas e no `_pc.json`. Teste novo em `tests/seguranca-nuvem.test.mjs`: crachá de
  consulta e de operador recebe 403 em `aparelho/assinaturas/<id>/assinado` e `aparelho/nfse/<id>/resultado`.

#### A2. [MÉDIA] O XML da NFS-e devolvido pelo PC é servido na origem do sistema como `application/xml`, sem CSP nem "baixar": XML com script roda com o login de quem abrir

- **Onde:** `nuvem/nfse.mjs:123-130` (`GET /api/nfse/<id>/nfse.xml`: `Content-Type: application/xml`, sem
  `Content-Security-Policy: sandbox` e sem `Content-Disposition: attachment`). Compare com `lerArquivo` (`worker.mjs:244-263`),
  que põe `sandbox; default-src 'none'` em todo anexo, e com a regra do sistema de não guardar `.xml` solto (`nomeProibido`).
- **O que acontece:** o XML vem de quem tem um crachá (ver A1: até um Consulta; ou um computador ligado que foi invadido). Um XML
  com elementos XHTML (`<html xmlns="http://www.w3.org/1999/xhtml"><script>…`) é aberto pelo navegador como página e o script
  roda em `erp.ankjck.com.br`, com o login do Access de quem abriu o endereço: lê os dados (`/api/dados/tudo`), grava como
  administrador, lê a senha da ponte guardada no navegador (`MUTIRAO_3000` item 15) e fala com o servidor local do certificado
  (mesma origem). Precisa que alguém da equipe abra o endereço (um link mandado a ele); a tela do sistema baixa por `fetch` e não
  roda o script sozinha. A regra do Cloudflare (`X-Frame-Options`/`frame-ancestors`) não impede script.
- **Como foi provado:** mesma `p1-cracha-consulta.mjs`, parte 2 (o XML do teste busca `/api/dados/tudo`). Saída:
  ```
  GET nfse.xml (dono): 200 Content-Type = application/xml; charset=utf-8 | CSP = null | Content-Disposition = null
  corpo contém <script>: true
  comparação, anexo comum CSP = sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'
  ```
  (Não abri navegador, como pedido: que XML com XHTML executa script é comportamento conhecido do Chrome e do Firefox.)
- **Solução:** nas respostas de arquivo das filas (`nfse.mjs:129`, também `danfse.pdf`, e por garantia `assinaturas.mjs:126`)
  pôr `Content-Disposition: attachment` e `Content-Security-Policy: sandbox; default-src 'none'`, como `lerArquivo`; servir o XML
  como `application/octet-stream` (o site só lê o texto). Na volta do PC, recusar XML que não comece com `<NFSe`/`<evento` do
  namespace da NFS-e (`conferirResultado`, `nfse.mjs:148-167`).

#### A3. [MÉDIA, LGPD] Links de contatos e do termo da reserva continuam mostrando nome, e-mail, celular, endereço e conta de depósito por até 2 anos depois do prazo

- **Onde:** `nuvem/contatos-publico.mjs:235-254` (`lerContatosPublico`) e `nuvem/aceite-reserva.mjs:219-238` (`lerAceitePublico`):
  `registroDaChave` sem `gravar` não confere o prazo, e a resposta leva o `contexto` inteiro mesmo com `vencido: true`; o ponteiro
  do link só sai na faxina, 730 dias depois (`DIAS_GUARDA_CONTATOS`, `DIAS_GUARDA_ACEITE`). A página esconde quando está vencido,
  mas a API devolve tudo a quem tem o link (encaminhado no WhatsApp, por exemplo).
- **Por que é erro:** a ficha já foi corrigida para isso (`ficha-publica.mjs:492-502`: "passado o prazo, a página mostra só a
  situação: um link encaminhado não expõe CPF, renda e documentos"). Os dois links novos ficaram sem a mesma proteção.
- **Como foi provado:** `frente6-scripts/p2-links-vencidos.mjs`. Saída (`p2-saida.txt`):
  ```
  CONTATOS vencido em 2025-04-03T02:59:59.000Z -> status 200 vencido = true
    contexto devolvido: {"nome":"Maria Exemplo da Silva","email":"maria@exemplo.com.br","telefone":"41999990000","imovel":"Rua Exemplo, 100, ap 604 - Curitiba"}
  ACEITE vencido em 2025-11-02T00:20:30.080Z -> status 200 vencido = true
    contexto devolvido: {"nome":"João Exemplo","email":"joao@exemplo.com.br","imovel":"Rua Exemplo, 200","deposito":"Banco X, ag 0001, conta 12345-6, PIX 11.222.333/0001-81"}
  FICHA vencida -> status 200 nome = Ana | imovel = "" | valores = {}
  ```
  Exemplo: comunicado com prazo 01/02/2025, link vence em 02/04/2025; em 06/12/2026 o link ainda devolve o e-mail e o celular.
- **Solução:** igual à ficha: vencido, devolver só `{ empresa, logo, primeiro nome, vencido: true, resposta: {em} }` (sem e-mail,
  celular, imóvel, termo, conta, aviso); e apagar o ponteiro do link (`publico/tokens-contatos/…`, `publico/tokens-aceite/…`)
  depois do prazo + uns 30 dias, mantendo o registro com a prova pelos 730 dias. Teste em `tests/comunicado-contatos.test.mjs` e
  no do aceite.

#### A4. [BAIXA] Contatos e termo da reserva leem o corpo do pedido inteiro antes de conferir o tamanho

- **Onde:** `nuvem/contatos-publico.mjs:65-71` e `nuvem/aceite-reserva.mjs:53-59` (`request.text()` e só depois `t.length > maximo`;
  o `Content-Length` pode faltar). A ficha usa `lerAteLimite` (`ficha-publica.mjs:71-93`), que para de ler no máximo.
- **Como foi provado:** `frente6-scripts/p3-corpo-sem-limite.mjs`, com um link válido e 40 MB sem `Content-Length`. Saída:
  ```
  contatos: resposta 413 Pedido grande demais. | MB lidos antes de recusar: 40
  ficha (lerAteLimite 128 KB): devolveu null | MB lidos antes de parar: 1
  ```
  Precisa de um link válido; o risco é derrubar o Worker por memória (128 MB) com poucos pedidos.
- **Solução:** usar `lerAteLimite` (já exportado por `ficha-publica.mjs`) no `lerJson` dos dois módulos.

---

### B) MELHORIAS (9)

1. **Matriz de papéis automática no Worker, também com crachá** — um teste que passa por todas as rotas (`/api/…` e
   `/api/aparelho/…`) com consulta, operador e administrador e confere o que cada um pode. Teria pegado o A1. Ex.: rota nova
   `aparelho/xyz` sem papel → o teste falha antes da PR. Esforço: médio (1 dia).
2. **Só o computador do certificado grava nas filas** — o cofre guarda qual aparelho instalou o certificado (o programa já avisa
   a nuvem em `informarNuvem`) e só esse crachá devolve "assinado"/"resultado" e mexe no `_pc.json`. Hoje um PC de operador sem
   certificado pode, por engano ou invasão, mexer no que aparece em Empresas. Esforço: médio.
3. **Conferir a assinatura de verdade antes de mandar ao inquilino** — o Worker não consegue validar CMS no limite de tempo; o site
   (ou o próprio programa do PC, ao devolver) pode mandar a impressão digital do certificado e o resumo assinado, e o site confere
   com o certificado registrado em Empresas. Protege contra "assinado" falso (A1, item 2). Esforço: médio a alto.
4. **Todo arquivo que o Worker devolve sai com `sandbox` e `attachment`** — uma função única de resposta de arquivo (anexos, filas,
   versão PC) com os cabeçalhos certos e um teste que procura `new Response(o.body` sem ela em `nuvem/*.mjs`. Fecha a classe do A2.
   Esforço: baixo.
5. **Aviso ao contato antigo quando o link de contatos troca o e-mail ou o celular** (a troca automática foi decisão do dono em
   18/11) — mandar ao e-mail antigo "seu e-mail no cadastro foi trocado para m***@g***.com em 06/12 às 14h; se não foi você, ligue
   (41) …", e mostrar "contato trocado pelo link" na tela do inquilino. Protege contra o golpe do boleto com link encaminhado
   (alguém confirma o próprio e-mail e passa a receber boletos e NFs da pessoa). Esforço: baixo.
6. **Uma leitura de corpo só para todos os módulos públicos** — `lerJsonLimitado(request, max)` em um lugar e um teste que barra
   `request.text()`/`request.json()` em `nuvem/*.mjs` (A4 e os próximos). Esforço: baixo.
7. **Fila da assinatura só para documentos conhecidos** — hoje qualquer operador põe qualquer PDF para a empresa assinar com o
   e-CNPJ (valor legal de representação). Aceitar só chaves de documento do sistema (`recibo:`, `doc:`) e pedir aprovação do
   administrador para o resto; e anotar no registro de Acessos o título de cada pedido. Esforço: baixo a médio.
8. **Limite por endereço de internet nas rotas públicas** (`/api/publico/…` do endereço da ficha) — uma regra de limite do Cloudflare
   (ex.: 60 pedidos por minuto por IP) ou o mesmo `limitarIp` do `/api/aparelho/`. A chave do link é forte, mas cada pedido custa
   leituras no R2 e e-mails à equipe. Esforço: baixo.
9. **`_pc.json` por computador** — guardar a situação de cada PC (`_pc/<aparelho>.json`) e mostrar a mais nova com certificado, em
   vez de um arquivo só que o último PC a consultar sobrescreve (com dois PCs ligados, a caixa do certificado pode mudar sozinha).
   Esforço: baixo.

(Já sugerido antes e ainda útil: aviso ao dono quando ligarem um computador novo — `MUTIRAO_3000.md`, aprimoramento 8 da 2ª parte.)

---

## Frente 7: Documentos, contratos e comunicações

Busca de 06/12/2026, sem mexer no repositório. Para gerar os textos, os scripts usam o cenário fictício de `tests/mercado-fixo.mjs`: Maria Souza, caução, residencial; João, comercial; CPF 529.982.247-25; CNPJ 11.222.333/0001-81. Alguns campos foram mudados em cada script. Os scripts estão em
`(fora do Git) frente7-scripts/`. Para rodar, use `node <script>.mjs [variante]`.

Antes de cada item, procurei em MUTIRAO_3000, MUTIRAO_19_11, BUSCA_24_11, DECISOES e PENDENCIAS_DO_DONO. Nenhum dos itens abaixo aparece como tratado ou decidido. Já decidido e por isso fora da lista: a cláusula da tarifa fica sempre no contrato; a garantia em dinheiro nunca passa ao novo titular.

Conferido e sem erro:
- Valores e números por extenso: 0, 1, 21, 100, 101, 1.000, 1.001.000, centavos e percentuais com vírgula (`extenso.mjs`).
- Ordinais das cláusulas.
- Vagas do arquivo impresso.
- `perguntarQuando` em todos os envios diretos de e-mail.
- Termo da troca de titular com garantia nova (`troca.mjs`): garantia antiga devolvida, garantia nova, data do contrato original e assinaturas das três partes.
- Multa da saída antecipada e fim do contrato coerentes com `R.fimDoContrato`.

---

### A) Erros confirmados

Resumo: **2 de gravidade alta, 5 média e 5 baixa**, 12 no total.

#### A1. ALTA: o e-mail informa um primeiro vencimento que não existe (dia 31 em fevereiro)
- **Onde:** `docs/js/email-dados.js:67` (`primeiroBoleto`). A data é montada à mão: `` `${mês}-${String(c.dia_vencimento || 10).padStart(2,'0')}` ``. Não limita o dia ao fim do mês e não passa pela regra do vencimento.
- **Prova:** `node emails1.mjs dia31`. Contrato com vencimento dia 31, entrada em 05/01/2027, sem boleto gerado. Os e-mails "Contrato assinado" e "Vistoria assinada" dizem:
  > O primeiro boleto (aluguel de 01/2027, vence em **31/02/2027**) chega por este e-mail…
  > o primeiro: aluguel de 01/2027, vence em 31/02/2027

  O sistema gera esse boleto para 28/02/2027.
- **Solução:** quando o boleto ainda não existe, calcular a data com a mesma função dos boletos (`R.vencimentoDoContrato` ou `C.vencimentoDaCompetencia`). Ela limita o dia ao último do mês e leva ao dia útil seguinte.

#### A2. ALTA: o termo de troca de garantia pode sair com a garantia errada e sem o fiador
- **Onde:** `docs/js/modelos-documentos.js:165` (cláusulas `[se caucao]`/`[se fiador]` do `aditivo_garantia`) e `dadosDoDocumento` em `docs/js/contratos.js:~880`. As condições vêm da garantia que o contrato tem hoje, não da garantia nova.
- **Prova:** `node docs1.mjs`. Contrato em caução. O termo foi gerado para trocar a caução por fiador, que é o caminho natural: gera-se o termo e só depois de assinado se registra a troca. Trechos do resultado:
  > CLÁUSULA 3ª – A caução nova será depositada pelo LOCATÁRIO em caderneta de poupança…

  > [ASSINATURAS: ANK … LOCADORA | MARIA SOUZA … LOCATÁRIO]

  O termo fala de "caução nova" quando a garantia nova é o fiador, não traz a cláusula do fiador e não tem a assinatura do fiador nem do cônjuge dele. O documento sai com a garantia e as partes erradas.
- **Solução:** ao gerar, perguntar qual é a garantia nova (campo `garantia_nova`, como já existe no termo da troca de titular) e escolher as condições e as assinaturas por ela. Se não der, barrar a geração com o aviso "registre a troca de garantia antes de gerar o termo".

#### A3. MÉDIA: documentos do novo titular citam a data errada do contrato
- **Onde:** `docs/js/contratos.js:795` (`dadosDoAditivo`), `:821` (`dadosDoAditivoValor`) e `:890` (`dadosDoDocumento`) usam `c.vigencia_inicio` do próprio contrato. Só `dadosDoAditivoTroca` (`:947`) sobe até o contrato original.
- **Prova:** `node docs1.mjs`. O contrato original foi firmado em 01/12/2026 e a troca de titular foi em 01/03/2027. O aditivo de novo valor, a declaração de locação e o aviso de desocupação do novo titular dizem:
  > …Contrato de Locação residencial … **firmado em 01 de março de 2027**…

  O contrato firmado é o de 01/12/2026. O novo titular entrou por termo aditivo, e o próprio termo da troca diz "firmado em 01 de dezembro de 2026". Os dois documentos se contradizem.
- **Solução:** usar nos três a mesma busca do contrato original que `dadosDoAditivoTroca` faz. Na declaração, a data de início do novo titular pode continuar como está.

#### A4. MÉDIA: o e-mail anuncia como primeiro boleto um mês que está em carência
- **Onde:** `docs/js/email-dados.js:62-67` (`primeiroBoleto`). Pega o primeiro boleto sem filtrar a situação "Carência". Quando não há boleto, calcula pelo mês de entrada sem descontar os meses de carência.
- **Prova:** `node carencia.mjs`. Contrato com 2 meses de carência:
  > 2026-12 vence 2027-01-10 situação=Carência aluguel=0
  > 2027-01 vence 2027-02-10 situação=Carência aluguel=0
  > O primeiro boleto (aluguel de 12/2026, vence em 10/01/2027) chega por este e-mail.

  O primeiro boleto que de fato chega é o de 02/2027, que vence em 10/03/2027. A inquilina espera um boleto que não vem.
- **Solução:** escolher o primeiro boleto com `aCobrar` (ou com situação diferente de Carência). Sem boleto, pular `c.carencia_meses` ao montar o mês.

#### A5. MÉDIA: "depósito de garantia" fica com a concordância errada em 6 e-mails
- **Onde:** `docs/js/email-dados.js:222` (`tipo_deposito: g.caucao ? 'caução' : 'depósito de garantia'`). Os modelos de `docs/js/modelos-email.js` usam o artigo feminino nas linhas 95, 125, 177, 191, 273 e 287, além do texto do acerto final.
- **Prova:** `node emails1.mjs deposito`:
  > 2. Deposite **a depósito de garantia** de R$ 5.000,00 e mande o comprovante:
  > Falta o depósito **da depósito de garantia** de R$ 5.000,00
  > contrato para assinar…, depósito da depósito de garantia, nossa assinatura…
  > o valor do orçamento é descontado **da depósito de garantia**
  > Acerto final: **depósito de garantia corrigida** menos o que estiver em aberto
- **Solução:** criar o campo `{a_garantia}`, que vale "a caução" ou "o depósito de garantia", e `{da_garantia}`, que vale "da caução" ou "do depósito de garantia". Trocar nos modelos por meio de `ATUALIZACOES` (os modelos já gravados também precisam receber). Outra opção é chamar sempre de "caução em dinheiro".

#### A6. MÉDIA: com multa e juros em branco, o contrato diz 2% e 1%, mas o boleto e a notificação usam 0%
- **Onde:** o contrato usa o padrão `?? 2` e `?? 1` (`docs/js/contratos.js:352` e `:369`). O boleto usa `|| 0` (`docs/js/regras.js:1978`; também `:4019` no saldo da saída e `:9048`). A notificação usa `pct(c.multa_percentual)` (`docs/js/notificacoes.js:197`). O termo do acordo usa `String(c.multa_percentual || 0)` (`docs/js/recibos.js:577`).
- **Prova:** `node multa-branco.mjs`. Contrato sem os dois campos preenchidos:
  > (contrato) …ficará sujeito a multa de 2% (dois por cento) e juros de 1% (um por cento) ao mês…
  > Boleto 12/2026: multa_percentual = 0 | juros = 0
  > (notificação de atraso) …fica sujeito à multa de 0% e aos juros de 0% ao mês…

  O inquilino assina 2% e 1%, mas o sistema cobra zero, e a notificação oficial diz zero.
- **Solução:** usar um padrão único, por exemplo `C.multaDoContrato(c)` e `C.jurosDoContrato(c)`, em todos esses pontos. Melhor ainda: exigir os dois campos no cadastro do contrato (ver B5).

#### A7. MÉDIA: o e-mail de aviso de saída promete a dispensa da multa para empresa
- **Onde:** `docs/js/modelos-email.js:246` (modelo `saida_aviso`). A frase "Se for transferência pelo seu empregador, avise: a lei dispensa a multa (Lei 8.245/91, art. 4º)." está fora de `[se não pj]`.
- **Prova:** `node saida-pj.mjs`. Contrato comercial de pessoa jurídica: o e-mail traz a frase, mas o resumo do próprio contrato da empresa não fala nisso ("Resumo do contrato (PJ) fala do empregador? false"). A revisão jurídica (item 5.2) diz que a dispensa do art. 4º é só da pessoa física transferida pelo empregador.
- **Solução:** cercar a frase com `[se pf]…[fim]` (ou `[se não pj]`), igual ao resumo do contrato.

#### A8. BAIXA: o termo das chaves diz "horas"; o contrato diz "horas úteis"
- **Onde:** `docs/js/recibos.js:632` (termo de devolução das chaves): "em até ${horas} horas desta devolução". O contrato (`docs/js/modelos-contrato.js:354`) diz "72 (setenta e duas) | 48 (quarenta e oito) horas úteis".
- **Prova:** `node chaves.mjs`:
  > A vistoria de saída será feita pela LOCADORA em até 48 (quarenta e oito) horas desta devolução…

  Chaves entregues na sexta à tarde: pelo termo, o prazo acaba no domingo; pelo contrato, na terça.
- **Solução:** acrescentar "úteis" no termo, que é texto do sistema e não cláusula do advogado.

#### A9. BAIXA: concordância e repetição dos encargos incluídos no aluguel
- **Onde:** `docs/js/modelos-contrato.js:121` ("O valor do aluguel contempla {encargos_inclusos}, que ficam a cargo…") e `:334` (resumo: "Já estão incluídos… : {encargos_inclusos}." e logo depois "O seguro contra incêndio… já está no aluguel.").
- **Prova:** `node contrato-pj.mjs` (veja `out-contrato-pj.txt`). Com só o seguro incluso:
  > O valor do aluguel contempla seguro incêndio, que **ficam** a cargo da LOCADORA.
  > Já estão incluídos no aluguel, por conta da LOCADORA: seguro incêndio. O seguro contra incêndio é contratado pela LOCADORA e já está no aluguel.
- **Solução:** usar `{s:fica|ficam}` (ou uma quantidade `encargos_inclusos`) para a concordância. No resumo, tirar o seguro da lista quando `seguro_incluso` já tiver frase própria.

#### A10. BAIXA: o exemplo de atraso fala do resto do boleto mesmo quando a multa é só sobre o aluguel
- **Onde:** `docs/js/contratos.js:288` (`exemploAtraso`). O final "(o exemplo usa só o aluguel; o que mais estiver no boleto entra na mesma conta)" é fixo e não olha `regra('base_multa', c)`.
- **Prova:** `node base-multa.mjs`. Contrato com regra especial `base_multa = 'aluguel'` (`regra('base_multa', c)` devolve "aluguel"). O resumo continua dizendo:
  > …= R$ 2.558,30 (o exemplo usa só o aluguel; o que mais estiver no boleto entra na mesma conta)

  Com essa regra, o sistema calcula multa e juros só sobre o aluguel: IPTU e seguro do boleto não entram na conta. `contratos.js` não consulta `base_multa` em lugar nenhum.
- **Solução:** escolher o final pela regra. Com "aluguel", escrever "(multa e juros só sobre o aluguel; IPTU e seguro não entram)".

#### A11. BAIXA: WhatsApp do link da ficha e do termo de aceite sem aviso fora do horário
- **Onde:** `docs/js/telas/fichas.js:632` e `docs/js/telas/termo-reserva.js:106` (botões "Copiar e abrir o WhatsApp"). Nenhum dos dois arquivos chama `avisoForaDoHorario`. O CLAUDE.md diz que "envio novo ao inquilino usa os dois".
- **Prova:** busca no código. `grep -n "avisoForaDoHorario\|perguntarQuando" telas/fichas.js telas/termo-reserva.js` não acha nada. O aviso aparece nas janelas de `telas/mensagens.js`, `comunicacoes.js`, `emails.js` e `acoes.js`.
- **Solução:** acrescentar `avisoForaDoHorario()` nas duas janelas, igual às outras.

#### A12. BAIXA (texto aprovado: só apontar): "bonificação" em contrato sem bonificação
- **Onde:** cláusula do atraso (`docs/js/modelos-contrato.js:~94`, "além de não fazer jus à bonificação de pontualidade") e `textoGarantia` (`docs/js/email-dados.js:33`, "(3 aluguéis com bonificação)").
- **Prova:** `node emails1.mjs sembonif` e `node contrato1.mjs`. Contrato com `bonificacao: false` e caução de 3 aluguéis cheios: o e-mail diz "caução de R$ 7.500,00 (3 aluguéis com bonificação)", e o contrato fala da bonificação de pontualidade que não existe.
- **Solução:** no e-mail, que é texto do sistema, usar `[se bonificacao]` para o "com bonificação". Na cláusula, que passou pelo advogado, só registrar a dúvida para ele.

---

### B) Melhorias para o dia a dia (13)

| # | Melhoria | Por quê / exemplo | Esforço |
|---|---|---|---|
| B1 | Prévia do "primeiro boleto" no e-mail de boas-vindas com o boleto de verdade (gerar antes de mandar ou mostrar "a data será confirmada") | Evita A1 e A4. Ex.: carência de 2 meses mostra "primeiro boleto: aluguel de 02/2027, vence em 10/03/2027" | Pequeno |
| B2 | Termo de troca de garantia com o campo "garantia nova" (fiador, caução, seguro fiança), com nomes e valores digitados ali | Corrige A2 e evita digitar o fiador duas vezes. Ex.: escolhe "Fiador", informa o fiador já cadastrado, o termo sai com a cláusula e as assinaturas dele | Médio |
| B3 | Data do contrato original em todo documento do novo titular | Corrige A3. Uma função `contratoOriginal(d, c)` usada nos 4 `dadosDo…` | Pequeno |
| B4 | Lista "o que falta" antes de gerar documento ou termo (campos em branco que viram "____") | Hoje o documento sai com `LINHA_EM_BRANCO` sem aviso. Ex.: "Falta o CPF do fiador e o número do medidor" antes de imprimir | Pequeno |
| B5 | Multa e juros obrigatórios no cadastro do contrato (já preenchidos com 2% e 1%) | Corrige A6 de vez: o que está escrito é o que se cobra | Pequeno |
| B6 | "O fiador e o cônjuge dele também assinam" só quando o fiador é casado | Hoje o e-mail da ficha aprovada sempre fala do cônjuge. Ex.: fiador solteiro sai "o fiador também assina" | Pequeno |
| B7 | Concordância automática nas listas (`{s:fica|ficam}` pela quantidade de itens) | Corrige A9 e casos parecidos ("despesas de água", "contas" no singular) | Pequeno |
| B8 | Aviso fora do horário em todo botão de WhatsApp, por um componente único | Corrige A11 e impede que tela nova esqueça | Pequeno |
| B9 | Anexo obrigatório conferido pelo tipo (ex.: o e-mail "Contrato para assinar" só aceita o PDF do contrato gerado ou da fila de assinatura) | Hoje qualquer arquivo serve. Ex.: anexar a ficha por engano passaria | Médio |
| B10 | Notificação com o número da cláusula tirado do contrato assinado | Se o modelo do contrato mudou depois da assinatura, a cláusula citada pode não bater. Ex.: "cláusula 9ª do contrato de 01/12/2026" | Médio |
| B11 | Documentos com os valores de hoje (aluguel reajustado, garantia corrigida) e a data do valor ao lado | Ex.: a declaração de locação sai com "aluguel atual de R$ 2.587,50 (desde 01/12/2027)" em vez do inicial | Pequeno |
| B12 | Selo "gerado e não assinado há X dias" nos termos aditivos e documentos | Um termo gerado e esquecido não aparece hoje. Ex.: "Termo de troca de garantia aguardando assinatura há 12 dias" no Painel | Pequeno |
| B13 | Campos `{a_garantia}`/`{da_garantia}` com artigo certo | Corrige A5 sem reescrever cada modelo à mão | Pequeno |

---

## Frente 8 — Dados, desempenho e banco (Pacote melhorias 100mil, 06/12/2026)

Nada do repositório foi mudado. Scripts e saídas em `(fora do Git) frente8-scripts/`.
Bancos fictícios montados pelas próprias regras (`banco-grande.mjs`): **grande** = 300 imóveis, 300 contratos ativos, 36 meses (12/2023 a 11/2026),
10.800 boletos, 10.483 NFs, 33.167 linhas de histórico, 31,4 MB; **médio** = 150 imóveis, 300 contratos (150 ativos de cada vez), 5.400 boletos, 16 MB.
Tempos no Node 24 deste computador (outras sessões rodavam ao mesmo tempo: vale o menor de 3 a 5 medidas). No celular, conte de 3 a 5 vezes mais.

Conferido antes de anotar: MUTIRAO_3000.md, MUTIRAO_19_11.md, BUSCA_24_11.md, DECISOES.md, ROTINA_DE_MELHORIA.md. Os 5 erros abaixo não estão lá.

Conferências que passaram (sem erro):
- `docs/js/mapa-c6.js` e `ponte-c6/mapa-c6.mjs` idênticos (`cmp`).
- `node --test tests/ponte-c6.test.mjs`: 5/5. `node --test "ponte-c6/testes/*.test.mjs"`: 29/29.
- Nenhum caminho registra pagamento sem clique: `lerAvisosAgora` (telas/banco.js:166) só consulta e avisa; `registrarPagamentoDoBanco`/`confirmarPagamentoPeloBanco` só são chamados por botões (telas/banco.js:1176, 1361).
- `normalizar()` rodado duas vezes não muda nada na 2ª (kit e banco grande: `normalizar-idempotente.mjs`); 5 ms no banco grande.
- Excluir cada um dos 14 contratos do kit (`orfaos.mjs`): nenhuma referência solta, menos o caso do item B11 (barrado pela tela).
- Ações em lote no banco grande (`medir-acoes.mjs`): gerar os 300 boletos do mês 372 ms, baixa de 300 pagamentos 401 ms, numerar 500 NFs 322 ms. Aceitável.

---

### A) Erros confirmados

#### A1. [média] Painel lento com banco grande: 0,7 s só de contas, e cresce ao quadrado
- **Onde:** `docs/js/regras.js:937` (`boletoDoMes` = `d.cobrancas.find` em todos os boletos), chamado por contrato dentro de `eventosDoMes` (regras.js:8451, 2 vezes por contrato, e ainda 2 `etapasFechamento`), `etapasFechamento` (regras.js:8324), `alertaReajuste` → `vencimentoDoReajuste` (regras.js:8608); mais `saldoReserva` (regras.js:1300) e `boletosParaReemitir` (regras.js:4660), que também varrem todos os boletos para cada contrato. São 33 lugares em regras.js com `d.cobrancas.filter/find(... contrato_id === ...)`.
- **Como foi provado:** `medir.mjs` + `prof.mjs` + `prototipo.mjs`.
  - Banco médio: alertas 62 ms + fechamento 13 ms + calendário 55 ms ≈ 130 ms.
  - Banco grande (2× os boletos): alertas 254 ms + fechamento 88 ms + calendário 451 ms ≈ **700 ms** por desenho do Painel (cada gravação monta outro banco, então o cálculo se repete a cada clique que volta ao Painel). A ROTINA_DE_MELHORIA (M1-M2) dizia "Painel 0,06 s": voltou a ficar lento.
  - Perfil (`prof.mjs eventosDoMes`, 3 chamadas): 1.567 ms dos 1.788 ms dentro de `boletoDoMes`. `prof.mjs todosAlertas`: `boletosParaReemitir` 337 ms, `saldoReserva` 319 ms, `boletoDoMes` 308 ms de 1.177 ms.
  - Protótipo (cópia em `proto/`, índice dos boletos por contrato em `boletoDoMes`, `saldoReserva` e `boletosParaReemitir`): **Painel 695 ms → 101 ms**, resultado idêntico (mesmo SHA-256 dos 486.859 caracteres). Fechamento do mês 80 → 17 ms.
- **Solução:** `boletosDoContrato(d, id)` com índice montado uma vez (Map contrato → boletos). Atenção: `atualizar` muda `contrato_id` de boleto na troca de titular sem mudar o tamanho da lista; o índice precisa ser invalidado em `inserir`/`atualizar`/`excluir` de `cobrancas` (contador de versão) ou montado por desenho e passado, como `indiceFaturas`. Trocar os 33 laços aos poucos, começando pelos 5 do Painel.

#### A2. [média] Número qualquer na descrição de um Pix vira "o código do banco é o do boleto" de outra pessoa, mesmo com outro valor
- **Onde:** `docs/js/conciliacao.js:734-737` (`identificadoresDaMov` pega todo trecho de 6+ letras/números da descrição) e `:756-768` (`casarBoletos`, passo 0: achou o identificador, propõe com `certeza: 'exata'` e `peloId`, sem conferir o valor, só recusa se for menor que o devido). O nosso número do C6 tem de 1 a 10 dígitos (C6_CAMPOS_CONFIRMADOS.md:15) e os zeros à esquerda são tirados (`idNormal`).
- **Como foi provado:** `prova-id-citado.mjs`. Boleto de Ana (R$ 1.500,00) emitido com nosso número `0000204518`; entrada de **R$ 2.300,00** de outra pessoa com a descrição "PIX RECEBIDO DE CARLOS OUTRO AG 0001 CC 20451-8". Saída: identificadores da linha `['204518']`; sugestão `classificacao: 'boleto', cobranca_id: 1, peloId: true, confianca: 'alta', motivo: 'o código do banco (Pix ou nosso número) é o do boleto de Ana Teste (11/2026)'`. Com o mesmo valor do boleto, o "Usar sugestão" grava sem abrir janela (`destinoDaSugestao`, telas/banco.js:898 aceita `peloId`). Vai contra a decisão de 17/11 (DECISOES.md:351: Pix feito à mão nunca liga sozinho).
- **Solução:** identificador tirado do texto livre só vale com valor igual ao devido e com 8 ou mais dígitos (ou só a linha digitável / código de barras inteiros); nosso número e referência do Pix comparados só com campos próprios do banco (`end_to_end_id`, `local_reference`, listagem do Bolepix). Com valor diferente, nunca `peloId`.

#### A3. [média] "Apagar pessoa (LGPD)" diz que limpou, mas o CPF e o nome continuam no extrato e nos pagamentos pelo banco
- **Onde:** `docs/js/pessoa.js:260-265` (`apagarPessoa`): campo achado dentro de objeto (`contrapartida.documento`, `beneficiario.documento`) é tratado como item de lista; `Number('contrapartida')` é NaN e nada é apagado, mas o registro entra em "limpos".
- **Como foi provado:** `prova-lgpd.mjs`. Contrato encerrado em 2014, movimentação com `contrapartida: { nome, documento: CPF }` e pagamento pelo banco com `beneficiario: { nome, documento: CPF }`. Depois de `apagarPessoa` (permitido em 06/12/2026): "limpos: movimentacoes_banco, pagamentos_banco", e `ondeAparece` continua achando os dois; `contrapartida = {"nome":"MARIA ANTIGA TESTE","documento":"529.982.247-25"}`, `beneficiario` igual.
- **Solução:** para caminho que termina em objeto (não lista), limpar `documento` e `nome` daquele objeto; teste em `tests/lgpd-pessoa.test.mjs` com movimentação e pagamento.

#### A4. [média] Quem recebeu um Pix pelo C6 (ex.: devolução da caução) nunca pode ser apagado pela LGPD
- **Onde:** `docs/js/pessoa.js:191` (`vinculos`): o fim do vínculo de um registro solto é `r.data || r.data_emissao || r.vencimento || r.decisao_data`. Pagamento por Pix é gravado com `vencimento: null` e a data em `data_pagamento` (conciliacao.js:1738), então fica "Ainda vale" para sempre.
- **Como foi provado:** `prova-lgpd-pix.mjs`. Sem o Pix: pode apagar. Com um Pix pago em 10/01/2015: `false · Ainda vale (ou está sem data de fim): Pagamento pelo banco nº 1.` em 2026, 2040 e 2099.
- **Solução:** incluir `data_pagamento` e `pago_em` (e `data_saida` do contrato ligado) na data do fim do vínculo.

#### A5. [baixa] Importar ZIP aceita qualquer arquivo de dados: a conferência "não é uma exportação deste sistema" nunca recusa
- **Onde:** `docs/js/armazenamento.js:459-460`: `normalizar()` roda antes de conferir `formato`, e `normalizar` põe `formato: 'imoveis-v1'` em qualquer JSON que não o tenha (`bancoVazio`, regras.js:84 e 93).
- **Como foi provado:** `prova-formato.mjs`: `{}` e `{"clientes":[...],"versao":3}` dão `formato=imoveis-v1 → ACEITO`, com 0 contratos e 0 imóveis. Na importação, os dados da pasta seriam trocados por um banco vazio (fica só a cópia em `backups/antes-da-importacao-…`).
- **Solução:** ler o JSON, conferir `formato === 'imoveis-v1'` e `Array.isArray(contratos)` antes de normalizar.

---

### B) Melhorias

1. **Índice de boletos por contrato** (é a solução do A1). Painel 695 → 101 ms e Fechamento 80 → 17 ms no banco grande, resultado idêntico (`prototipo.mjs`, `comparar-outras.mjs`). Esforço: médio (1 função nova, 33 trocas, contador de versão em inserir/atualizar/excluir de `cobrancas`).
2. **Calendário do Painel sem refazer o fechamento:** `eventosDoMes` chama `etapasFechamento` 2 vezes e o Painel chama mais 1 para o mesmo mês (telas.js:321 e regras.js:8531-8537). Passar as etapas já calculadas (como já se faz com `pendentes`) e guardar `eventosDoMes` por banco, como `alertasDaTela`. Hoje: 88 ms por chamada no banco grande. Esforço: pequeno.
3. **Teste de desempenho com banco grande** em `tools/` (o `banco-grande.mjs` daqui monta em 80 s; `medir.mjs` mede as funções do Painel, Boletos, Pendências e Fechamento), com limite por tela (ex.: Painel até 200 ms). O "0,06 s" da ROTINA voltou a 0,7 s sem ninguém ver. Esforço: pequeno.
4. **Montar o banco grande mais rápido / gerar boletos em lote:** cada mês gerado leva mais que o anterior (0,3 s no 1º mês, 3,5 s no 30º) porque `gerarCobrancas` e `registrarPagamento` procuram boletos e NFs em toda a lista (`boletoDoMes`, `faturasDe`, `proximoCodigo` com `some`). Com o índice do item 1 cai junto. Esforço: pequeno depois do 1.
5. **Tamanho dos dados (Sistema) sob demanda:** `tamanhoDoBanco` (regras.js:5948) codifica o banco inteiro 3 vezes (banco, cada tabela, histórico): **581 ms** a cada abertura de Sistema depois de uma gravação (`medir-sistema.mjs`). Usar o tamanho do texto (`JSON.stringify(x).length`, quase igual sem acento) ou só calcular no botão "Medir". Esforço: pequeno.
6. **Prévia do Desfazer sem copiar o banco inteiro:** `previaDoDesfazer` (regras.js:654) faz `structuredClone(d)`: **889 ms** por clique em "Desfazer" no banco grande. Copiar só o histórico (raso), `cobrancas` e as tabelas dos itens desfeitos. Esforço: pequeno.
7. **Histórico guardado à parte:** 19,7 MB dos 31,5 MB do banco grande (63%) são histórico; gravar (stringify 270 ms) e copiar (565 ms) pesam por causa dele. Mover as linhas com mais de 2 anos para um arquivo anual (fora do JSON principal, ainda pesquisável no Histórico). Esforço: grande (nuvem e backup).
8. **Identificador do extrato mais seguro** (solução do A2): só campos estruturados ou valor igual + 8 dígitos; teste com a descrição citando conta/agência. Esforço: pequeno.
9. **LGPD completa** (soluções do A3 e A4): limpar campos de objetos aninhados e usar `data_pagamento`/`pago_em` no fim do vínculo; acrescentar movimentação e pagamento pelo banco ao teste. Esforço: pequeno.
10. **Importação com a conferência do formato antes de normalizar** (solução do A5) e mensagem dizendo quantos contratos e imóveis o ZIP tem antes de trocar ("O ZIP tem 0 contratos: continuar?"). Esforço: pequeno.
11. **`excluirContrato` com a mesma barreira da tela:** a regra (regras.js:3752) não confere `continuadoPor`; só a tela confere (`motivoNaoExcluirContrato`, telas/acoes.js:236). Chamada direta deixa o novo titular apontando para um contrato apagado (`orfaos.mjs`: excluir Elisa deixa `contratos nº 6.contrato_anterior_id = 5 (não existe)`). Hoje os outros caminhos (`desistirAntesDeAssinar`, limpeza dos sem imóvel) não chegam a esse caso, por isso é melhoria e não erro. Esforço: pequeno.
12. **`pendentesDeFatura` sem `buscar` por boleto** (regras.js:2464): usa `buscar(d, 'contratos')` para cada boleto pago sem NF; trocar por um Map dos contratos. Hoje 4 ms (fila de 200); com fila grande depois de meses sem numerar, cresce. Esforço: muito pequeno.
13. **Exclusão de boleto sem a imagem do Pix no histórico:** `excluir` grava o registro inteiro (`visivel(r)`, regras.js:690), com `banco.pix_qr_base64` (alguns KB); `atualizar` já tira a imagem (`semPeso`). Usar `semPeso` também na exclusão. Esforço: muito pequeno.

---

### Arquivos de prova (frente8-scripts)
- `banco-grande.mjs` (monta `banco-grande.json`, 31 MB; `IMOVEIS=150 CONTRATOS=300` dá o médio, guardado como `banco-medio.json`)
- `medir.mjs`, `prof.mjs`, `medir-acoes.mjs`, `medir-sistema.mjs`, `prototipo.mjs` (+ cópia `proto/docs/js` com o índice), `comparar-outras.mjs`
- `prova-id-citado.mjs` (A2), `prova-lgpd.mjs` (A3), `prova-lgpd-pix.mjs` (A4), `prova-formato.mjs` (A5)
- `orfaos.mjs` (referências soltas depois de excluir contrato), `normalizar-idempotente.mjs`

---

