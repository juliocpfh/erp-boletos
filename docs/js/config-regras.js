// Regras do sistema escolhidas pelo administrador (Sistema → Regras do sistema): definição, padrão do sistema e valor em uso.
// O padrão de cada regra (PADRAO_SISTEMA) é a regra do dono, fixa no código ("padrão de fábrica"): sem nada escolhido, vale ela.
// O que o administrador muda fica na tabela `config_regras` (uma linha por regra diferente do padrão); versões salvas em `versoes_regras`.
// Regras especiais (`perfis_regras`): grupos com nome que um contrato pode seguir no lugar das do sistema (`regra(chave, contrato)`).
// Sem dependências (calculos.js importa daqui). `usarRegras(d)` é chamado por `normalizar` e ao salvar as regras.

/** Grupos da tela, na ordem. */
export const GRUPOS_REGRAS = [
  ['aluguel', 'Aluguel e cobrança'],
  ['garantia', 'Garantia e FCI'],
  ['contrato', 'Novo contrato (valores que vêm preenchidos)'],
  ['reserva', 'Reserva e termo de aceite'],
  ['rotina', 'Régua de cobrança e prazos de rotina'],
  ['nfse', 'Nota fiscal nacional (NFS-e)'],
];

const LI = 'Lei do Inquilinato (Lei 8.245/91)';

/**
 * Cada regra: chave, grupo, rótulo, tipo (opcao, simnao, inteiro, pct, dinheiro, indice, feriados, regua, dias), padrão do sistema,
 * `explica` (o que faz, com exemplo), `consequencia` (o que muda ao trocar), `lei` (fundamento) e, nas de opção, cada opção com
 * [valor, rótulo, explicação e se é legal]. Dinheiro em centavos; percentual como número (2 = 2%).
 */
export const DEFINICOES_REGRAS = [
  // ------------------------------------------------------------------ nfse (decisão do dono de 06/12/2026: o sistema emite a
  // NFS-e nacional da locação ligado direto ao governo; tudo pronto e desligado até a nota sair de verdade, nfse.js)
  { chave: 'nfse_nacional', grupo: 'nfse', rotulo: 'Emitir a nota fiscal nacional (NFS-e) pelo sistema', tipo: 'simnao', padrao: false,
    explica: 'Sim: na tela de NFs, cada NF numerada ganha o botão "Emitir a NFS-e"; o sistema monta a nota (empresa, inquilino, imóvel, valor e impostos), o programa do PC assina com o certificado digital da empresa e manda ao governo; volta o número oficial, a chave de acesso e o PDF (DANFSe), que ficam guardados na NF. Ex.: aluguel de 01/2027 pago em 05/01/2027, R$ 2.000,00, imóvel da ANK → NF nº 0123 → "Emitir a NFS-e" → em cerca de 1 minuto, "NFS-e nº 15 autorizada". Não (padrão até a nota começar de verdade): nada muda, a prévia da NFS-e continua disponível para conferir os dados.',
    consequencia: 'Ligar exige o certificado A1 de cada empresa no programa do PC (Sistema → Empresas). Comece pelo ambiente de teste do governo (regra abaixo): nada vale como nota de verdade. Desligar não cancela as notas já emitidas.',
    lei: 'LC 214/2025, arts. 252 e 254 (locação de imóvel paga CBS e IBS); Ato Conjunto RFB/CGIBS nº 7/2026 (NFS-e da locação obrigatória no ambiente nacional desde 01/01/2027, código 99.03.01).' },
  { chave: 'nfse_ambiente', grupo: 'nfse', rotulo: 'Ambiente da NFS-e', tipo: 'opcao', padrao: 'restrita',
    opcoes: [
      ['restrita', 'Teste do governo: produção restrita (padrão)', 'As notas vão para o ambiente de teste do governo: não valem, não pagam imposto e servem para conferir que tudo funciona. Use até o contador aprovar as primeiras notas.'],
      ['producao', 'Produção: notas de verdade', 'As notas valem como documento fiscal e geram o imposto. Só depois do teste e da conversa com o contador.'],
    ],
    explica: 'Para onde o programa do PC manda as notas.', consequencia: 'Trocar só vale para as notas mandadas depois; as já emitidas ficam no ambiente em que foram feitas.', lei: 'Sem lei: escolha técnica (o governo oferece os dois ambientes).' },
  { chave: 'nfse_cbs_aliquota', grupo: 'nfse', rotulo: 'CBS: alíquota cheia do ano (%)', tipo: 'pct', padrao: 10.4, min: 0, max: 30,
    explica: 'Alíquota da CBS antes do desconto da locação. Em 2027 e 2028: a de referência (10,5%, fixada pelo Senado em 10/12/2026) menos 0,1 ponto = 10,4%. Ex.: aluguel residencial de R$ 2.000,00 → base R$ 1.400,00 (tira o redutor social de R$ 600,00) × 10,4% × 30% (desconto de 70%) = R$ 43,68.',
    consequencia: 'Muda a estimativa do imposto na prévia, na nota mandada daqui em diante e a guia CBS/IBS esperada em Financeiro → Impostos (desde 03/2027). Notas já emitidas não mudam.', lei: 'LC 214/2025, arts. 261 (desconto de 70% na locação), 260 (redutor social) e 343 a 347 (alíquotas de 2027 e 2028); Resolução do Senado Federal nº 61/2026 (alíquota de referência de 10,5%).' },
  { chave: 'nfse_ibs_uf_aliquota', grupo: 'nfse', rotulo: 'IBS do Estado: alíquota cheia do ano (%)', tipo: 'pct', padrao: 0.05, min: 0, max: 30,
    explica: 'Em 2027 e 2028 o IBS é de teste: 0,05% do Estado e 0,05% do município (sobe aos poucos de 2029 a 2033). Ex.: base de R$ 1.400,00 × 0,05% × 30% = R$ 0,21.', consequencia: 'Muda a estimativa do imposto na prévia e nas notas mandadas daqui em diante.', lei: 'LC 214/2025, art. 343.' },
  { chave: 'nfse_ibs_mun_aliquota', grupo: 'nfse', rotulo: 'IBS do município: alíquota cheia do ano (%)', tipo: 'pct', padrao: 0.05, min: 0, max: 30,
    explica: 'Ver o IBS do Estado. Ex.: base de R$ 1.400,00 × 0,05% × 30% = R$ 0,21.', consequencia: 'Muda a estimativa do imposto na prévia e nas notas mandadas daqui em diante.', lei: 'LC 214/2025, art. 343.' },
  { chave: 'nfse_reducao_locacao', grupo: 'nfse', rotulo: 'Desconto na alíquota da locação (%)', tipo: 'pct', padrao: 70, min: 0, max: 100,
    explica: 'A locação de imóvel paga só 30% da alíquota (desconto de 70%).', consequencia: 'Só mude se a lei mudar ou o contador pedir.', lei: 'LC 214/2025, art. 261.' },
  { chave: 'nfse_redutor_social', grupo: 'nfse', rotulo: 'Redutor social da locação residencial (R$ por imóvel por mês)', tipo: 'dinheiro', padrao: 60000, min: 0, max: 1000000,
    explica: 'Valor tirado da base do imposto em cada aluguel residencial, por imóvel e por mês (corrigido pelo IPCA todo ano: atualize aqui quando o governo publicar). O não residencial não tem. Ex.: aluguel residencial de R$ 2.000,00 → base R$ 1.400,00; aluguel de R$ 500,00 → base zero.',
    consequencia: 'Muda a base do imposto dos aluguéis residenciais nas notas mandadas daqui em diante.', lei: 'LC 214/2025, art. 260.' },
  { chave: 'nfse_classificacao_residencial', grupo: 'nfse', rotulo: 'Classificação tributária do aluguel residencial com redutor social', tipo: 'opcao', padrao: '210003',
    opcoes: [
      ['210003', 'CST 210 / 210003: redução com redutor social (padrão do sistema)', 'A classificação da tabela geral do IBS e da CBS para a locação residencial com o redutor social. O redutor de R$ 600,00 também vai no ajuste tipo 04 da nota.'],
      ['200027', 'CST 200 / 200027: só a redução de 70%', 'A única classificação que a tabela da NFS-e (Anexo VIII, out./2026) traz para o código 99.03.01. O redutor social continua indo no ajuste tipo 04 da nota. Use se o contador ou as notas de teste mostrarem que o governo recusa o 210003 ou conta o redutor duas vezes.'],
    ],
    explica: 'Qual classificação vai na NFS-e do aluguel residencial que tem o redutor social. Ex.: aluguel de R$ 2.000,00 → nos dois casos a base esperada é R$ 1.400,00 (o redutor vai no ajuste); muda só o código que o governo confere.',
    consequencia: 'Vale para as notas mandadas daqui em diante. Decidir com o contador depois das notas de teste no ambiente do governo.', lei: 'LC 214/2025, arts. 260 e 261; NT SE/CGNFS-e nº 009 e Anexo VIII (correlação entre item, NBS e cClassTrib).' },
  // ------------------------------------------------------------------ aluguel
  { chave: 'reajuste_inicio', grupo: 'aluguel', rotulo: 'Mês do reajuste anual', tipo: 'opcao', padrao: 'mes_entrada',
    opcoes: [
      ['mes_entrada', 'O mês de entrada conta como 1º mês (padrão do sistema)', 'Entrada em 20/03/2026 → o aluguel de 03/2027 já vem corrigido. Legal, com risco pequeno: os dias 01 a 19/03/2027 pagam o valor novo pouco antes de completar 1 ano (Lei 10.192/2001, art. 2º, §1º: reajuste com menos de 1 ano é nulo). A diferença é de centavos.'],
      ['mes_seguinte', 'Sugestão: entrada depois do dia 1º, o 1º mês é o seguinte', 'Entrada em 20/03/2026 → o aluguel de 04/2027 é o 1º corrigido; entrada em 01/03/2026 → o de 03/2027. Legal e sem risco: o reajuste nunca vem antes de 1 ano (Lei 10.192/2001, art. 2º, §1º).'],
    ],
    explica: 'Em qual aluguel entra o reajuste de cada ano.',
    consequencia: 'Vale para os reajustes ainda não aplicados de todos os contratos (alerta, tela Reajustes e carta). Os já aplicados não mudam.',
    lei: 'Lei 10.192/2001, art. 2º, §1º (periodicidade mínima de 1 ano); ' + LI + ', art. 18 (o reajuste é o combinado no contrato).' },
  { chave: 'feriados_locais', grupo: 'aluguel', rotulo: 'Feriados da cidade (além dos nacionais)', tipo: 'feriados', padrao: [],
    explica: 'Vencimento em sábado, domingo ou feriado pode ser pago no próximo dia útil sem multa e juros, com a bonificação. O sistema já conhece os feriados nacionais; aqui entram os da cidade ou do estado. Um por linha: "20/01" (todo ano) ou "15/06/2028" (só naquele ano). Ex.: vence em 20/01 (feriado da cidade) → em dia até 21/01.',
    consequencia: 'Muda o último dia para pagar em dia, quando um boleto fica vencido e a inadimplência. Use os feriados da cidade da agência ou do pagador, como faz o banco.',
    lei: 'Código Civil, art. 132, §1º (prazo que vence em feriado passa ao dia útil seguinte). A prorrogação em si não é opção: o banco sempre aceita sem multa no dia útil seguinte.' },
  // melhoria 14 do Pacote 100mil (07/12/2026): dias sem atendimento bancário ao público que não são feriado (ex.: 31/12);
  // começa vazio, como sempre foi. Só muda o último dia para pagar em dia (limitePagamento), nunca os outros prazos em dias úteis.
  { chave: 'feriados_bancarios', grupo: 'aluguel', rotulo: 'Dias sem atendimento nos bancos (só para o vencimento do boleto)', tipo: 'feriados', padrao: [],
    explica: 'Dias que não são feriado, mas em que os bancos não atendem o público. O boleto que vence num desses dias pode ser pago no próximo dia útil sem multa e juros, com a bonificação. Um por linha: "31/12" (todo ano) ou "10/02/2027" (só naquele ano). Ex.: com "31/12", o boleto que vence em quinta 31/12/2026 fica em dia até segunda 04/01/2027; sem ele, quem paga em 04/01 tem multa e juros de 4 dias. A Quarta-feira de Cinzas normalmente não entra: os bancos abrem à tarde e o boleto pode ser pago no mesmo dia.',
    consequencia: 'Muda só o último dia para pagar em dia e quando um boleto fica vencido. Os outros prazos em dias úteis (vistoria, notificação, contestação) continuam contando esses dias. Confirme com o banco antes de pôr uma data: se o banco cobrar multa e o sistema não, a conferência do extrato pode recusar o pagamento.',
    lei: 'Comunicado anual da FEBRABAN: em 31/12 não há expediente ao público nem compensação, e a conta que vence em dia sem compensação pode ser paga no dia útil seguinte sem acréscimo (salvo o que o próprio boleto disser; tributos não). Código Civil, art. 132, §1º.' },
  { chave: 'base_multa', grupo: 'aluguel', rotulo: 'Sobre o que incidem multa e juros do atraso', tipo: 'opcao', padrao: 'boleto',
    opcoes: [
      ['boleto', 'Sobre o boleto inteiro: aluguel cheio, IPTU e seguro (padrão do sistema)', 'Boleto de R$ 2.300,00 (aluguel R$ 2.000,00 + IPTU R$ 200,00 + seguro R$ 100,00), multa de 2% = R$ 46,00; com a tarifa de R$ 8,50, o boleto vai a R$ 2.308,50 e a multa continua R$ 46,00. Legal: IPTU e seguro são encargos do inquilino e também ficam em atraso (Lei 8.245/91, art. 23, I, e art. 25); o contrato deve dizer que a multa é sobre o total.'],
      ['aluguel', 'Só sobre o aluguel cheio', 'Mesmo boleto: multa de 2% sobre R$ 2.000,00 = R$ 40,00. Legal e mais conservador. No C6 a multa e os juros vão em reais (valor fixo), não em %.'],
    ],
    explica: 'O FCI e a tarifa do boleto ficam sempre fora da multa e dos juros (a tarifa: advogado e dono, 24/11/2026).',
    consequencia: 'Vale para os pagamentos registrados e os boletos emitidos no banco daqui em diante. Boleto já emitido no C6 continua com a multa com que saiu.',
    lei: LI + ', arts. 23, I, e 25; Código Civil, art. 395 (o devedor em atraso responde pelos prejuízos, juros e multa).' },
  { chave: 'proporcional', grupo: 'aluguel', rotulo: 'Aluguel proporcional (mês de entrada e de saída)', tipo: 'opcao', padrao: 'mes_30',
    // decisão do dono em 17/11/2026: "considere todos os meses como 30 dias" (antes o padrão eram os dias reais)
    opcoes: [
      ['mes_30', 'Mês comercial de 30 dias (padrão do sistema)', 'Todo mês vale 30 dias: o dia 31 não conta e o último dia de fevereiro completa 30. Aluguel R$ 2.000,00: entrada em 15/02 = 16/30 = R$ 1.066,67; saída em 27/02 = 27/30 = R$ 1.800,00; saída em 28/02 (ano não bissexto) = mês inteiro, R$ 2.000,00; entrada em 02/01 = 29/30; entrada no último dia do mês (31/01) = 1/30. Legal, se estiver no contrato; é a prática do mercado.'],
      ['dias_reais', 'Pelos dias reais do mês', 'Entrada em 15/02/2027, aluguel R$ 2.000,00: 14 dias de 28 = R$ 1.000,00. Legal: não há lei sobre a conta.'],
    ],
    explica: 'Como se calcula o aluguel dos dias ocupados no mês de entrada e no de saída.',
    consequencia: 'Vale para os boletos gerados ou recalculados daqui em diante; boleto pago, alterado à mão ou emitido no banco não muda. O seguro do mês acompanha o aluguel (desde 24/11/2026); o IPTU e o FCI do mês continuam pelos dias reais.',
    lei: 'Sem lei específica: vale o combinado no contrato (' + LI + ', art. 17).' },
  { chave: 'ressarcimento_na_nf', grupo: 'aluguel', rotulo: 'Ressarcimento de condomínio sai do valor da NF', tipo: 'simnao', padrao: false,
    explica: 'Taxas do proprietário pagas pelo inquilino no condomínio (fundo de obras etc.) voltam para ele no boleto do aluguel. Não (padrão): a NF sai com o aluguel cheio e o ressarcimento conta como gasto do imóvel nos Resultados. Sim: a NF fica com o aluguel menos a taxa e ela não conta de novo como gasto. Ex.: aluguel R$ 1.215,00 e fundo de obras R$ 150,00 → NF de R$ 1.215,00 (não) ou de R$ 1.065,00 (sim).',
    consequencia: 'Vale para os boletos em aberto que têm ressarcimento e para os gerados daqui em diante; os pagos não mudam. Confirme com o contador qual forma usar.',
    lei: 'Sem lei específica: é a forma de escriturar o ressarcimento (' + LI + ', art. 22, parágrafo único: despesas extraordinárias do condomínio são do locador).' },
  { chave: 'dia_gerar_boletos', grupo: 'aluguel', rotulo: 'Dia de gerar os boletos do mês', tipo: 'inteiro', padrao: 20, min: 1, max: 28,
    explica: 'A partir deste dia o fechamento do mês pede para gerar os boletos do próprio mês (que vencem no mês seguinte). Ex.: dia 20 → a partir de 20/10, os de 10/2026.',
    consequencia: 'Muda só quando a etapa "Gerar boletos" do fechamento aparece.',
    lei: 'Sem lei: é rotina do escritório.' },

  // ------------------------------------------------------------------ garantia
  { chave: 'caucao_base', grupo: 'garantia', rotulo: 'Valor da caução: base do cálculo', tipo: 'opcao', padrao: 'bonificado',
    opcoes: [
      ['bonificado', 'Aluguel com bonificação (padrão do sistema)', '3 × R$ 1.800,00 = R$ 5.400,00. Legal e seguro: fica dentro do limite de 3 aluguéis em qualquer leitura (Lei 8.245/91, art. 38, §2º).'],
      ['cheio', 'Aluguel cheio', '3 × R$ 2.000,00 = R$ 6.000,00. Risco: se o juiz entender que o aluguel é o pago em dia (R$ 1.800,00), passa de 3 aluguéis, o que a lei proíbe (art. 38, §2º) e é contravenção (art. 43, I); o excesso teria de ser devolvido.'],
    ],
    explica: 'Caução sugerida = número de aluguéis do contrato × este aluguel. Sem bonificação no contrato, os dois dão o aluguel cheio.',
    consequencia: 'Vale para a caução sugerida em contratos novos e para o complemento depois dos reajustes. Caução já depositada não muda.',
    lei: LI + ', art. 38, §2º (caução em dinheiro até 3 meses de aluguel) e art. 43, I.' },
  { chave: 'caucao_acompanha', grupo: 'garantia', rotulo: 'A caução acompanha o reajuste do aluguel', tipo: 'simnao', padrao: true,
    explica: 'Sim: depois do reajuste, a diferença vira boleto à parte ou depósito do inquilino ("Caução a completar" na tela Reajustes). Ex.: caução de R$ 5.400,00, aluguel bonificado passa a R$ 1.881,00 → complemento de R$ 243,00.',
    consequencia: 'Não: a caução fica com o valor do início e a tela Reajustes deixa de pedir o complemento.',
    lei: 'Legal nos dois casos, se o contrato prevê. O total nunca deve passar de 3 aluguéis atuais (' + LI + ', art. 38, §2º).' },
  { chave: 'caucao_limite_aviso', grupo: 'garantia', rotulo: 'Avisar quando a caução passar de quantos aluguéis', tipo: 'inteiro', padrao: 3, min: 1, max: 12,
    explica: 'Ao salvar o contrato, o sistema avisa (não proíbe) se a caução ou o depósito de garantia passa deste número de aluguéis.',
    consequencia: 'Só muda o aviso. Acima de 3 é ilegal para caução em dinheiro (art. 38, §2º) e pedir mais do que a lei permite é contravenção (art. 43, I).',
    lei: LI + ', art. 38, §2º e art. 43, I.' },
  { chave: 'aviso_fiador_deposito', grupo: 'garantia', rotulo: 'Avisar ao escolher "Fiador + depósito"', tipo: 'simnao', padrao: true,
    explica: 'A garantia "Fiador + depósito" continua permitida. Com o aviso ligado, ao salvar aparece a explicação do risco.',
    consequencia: 'A lei (art. 37) lista caução, fiança, seguro fiança e cessão de quotas; os tribunais costumam tratar o depósito em dinheiro como caução (art. 38, §2º). Aí fiador + depósito pode ser visto como duas garantias, o que o art. 37, parágrafo único, proíbe: risco de ter de devolver o depósito e de contravenção (art. 43, II).',
    lei: LI + ', art. 37, parágrafo único, e art. 43, II.' },
  { chave: 'fci_percentual_padrao', grupo: 'garantia', rotulo: 'FCI (fundo de conservação): % que vem preenchido', tipo: 'pct', padrao: null, min: 0, max: 100,
    explica: 'Em branco: o Novo contrato vem sem FCI. Ex.: 5% de R$ 1.800,00 = R$ 90,00 por mês no boleto, guardados para os reparos na saída.',
    consequencia: 'Só muda o que vem preenchido no Novo contrato; cada contrato continua com o seu.',
    lei: 'Sem lei própria. Risco: ser visto como segunda garantia (' + LI + ', art. 37, parágrafo único); o contrato diz que o FCI não é garantia e só paga danos.' },
  { chave: 'fci_indice_padrao', grupo: 'garantia', rotulo: 'FCI: índice de correção que vem preenchido', tipo: 'opcao', padrao: '',
    opcoes: [['', 'Escolher em cada contrato', 'O campo vem vazio.'], ['Poupança', 'Poupança', ''], ['IPCA', 'IPCA', ''], ['IGP-M', 'IGP-M', ''], ['INPC', 'INPC', ''], ['IGP-DI', 'IGP-DI', ''], ['SELIC', 'SELIC', '']],
    explica: 'Índice do Banco Central que corrige o saldo do FCI mês a mês.', consequencia: 'Só muda o que vem preenchido no Novo contrato.', lei: 'Sem lei: vale o contrato.' },
  // decisão do dono, 24/11/2026: pintura nova na entrada → devolve pintado (orçamento inteiro); sem pintura nova → paga só a vida
  // que faltava da pintura (orçamento × (vida − meses de moradia) ÷ vida, mínimo zero). Vida de 48 meses desde 24/11/2026 (era 36;
  // item 3.5 do advogado, confirmado pelo dono): o padrão nunca fica gravado (config_regras e as regras especiais só guardam o que
  // difere do sistema), então todos passam a 48 sem passo no normalizar
  { chave: 'pintura_vida_meses', grupo: 'garantia', rotulo: 'Pintura na saída: vida da pintura (meses)', tipo: 'inteiro', padrao: 48, min: 1, max: 120,
    explica: 'Sugere o valor do reparo de pintura no cálculo final. Se a vistoria de entrada registrou pintura nova, o inquilino paga o orçamento inteiro (ex.: R$ 2.400,00). Sem pintura nova, paga só o que faltava da vida da pintura: orçamento de R$ 2.400,00, morou 24 meses → R$ 2.400,00 × 24/48 = R$ 1.200,00; 48 meses ou mais → nada. Bastam as fotos das vistorias e a pintura nova anotada na entrada, salvo contravistoria. O inquilino pode trazer outro orçamento, mas só antes da devolução das chaves.',
    consequencia: 'Só muda a sugestão (a equipe sempre pode mudar o valor). Vida maior cobra mais de quem morou pouco; menor cobra menos. O desgaste natural do uso não pode ser cobrado.',
    lei: LI + ', art. 23, III (devolver o imóvel no estado em que o recebeu, salvo as deteriorações do uso normal). Prova: as fotos das vistorias de entrada e de saída e a pintura nova anotada na entrada, salvo contravistoria (orientação do advogado, 24/11/2026).' },

  // ------------------------------------------------------------------ contrato
  { chave: 'prazo_residencial_padrao', grupo: 'contrato', rotulo: 'Prazo do contrato residencial (meses)', tipo: 'inteiro', padrao: 30, min: 1, max: 600,
    explica: 'Vem preenchido no Novo contrato residencial. Ao salvar um residencial com menos de 30 meses, o sistema avisa.',
    consequencia: 'Com 30 meses ou mais, no fim do contrato o locador pode pedir o imóvel sem dar motivo (art. 46). Com menos, o contrato se prorroga e só se retoma nos casos da lei ou depois de 5 anos (art. 47). Legal nos dois casos.',
    lei: LI + ', arts. 46 e 47.' },
  { chave: 'prazo_comercial_padrao', grupo: 'contrato', rotulo: 'Prazo do contrato não residencial (meses)', tipo: 'inteiro', padrao: null, min: 1, max: 600,
    explica: 'Em branco: digitar em cada contrato.',
    consequencia: 'Com 5 anos ou mais (somando os contratos seguidos), o inquilino ganha o direito de pedir a renovação na Justiça, entre 1 ano e 6 meses antes do fim (art. 51). Legal.',
    lei: LI + ', art. 51.' },
  { chave: 'indice_padrao', grupo: 'contrato', rotulo: 'Índice de reajuste que vem preenchido', tipo: 'indice', padrao: '',
    explica: 'Em branco: escolher em cada contrato (lista de índices do Novo contrato).',
    consequencia: 'Só muda o que vem preenchido. O índice é livre, mas precisa estar no contrato. O IGP-M teve picos de mais de 30% em 12 meses (2021); o IPCA costuma ser o mais aceito.',
    lei: LI + ', arts. 17 e 18; Lei 10.192/2001, art. 2º.' },
  { chave: 'bonificacao_padrao', grupo: 'contrato', rotulo: 'Novo contrato com bonificação por pontualidade', tipo: 'simnao', padrao: true,
    explica: 'Bonificação = desconto para quem paga até o vencimento. Ex.: aluguel R$ 2.000,00 com 10% → R$ 1.800,00 em dia; atrasado paga R$ 2.000,00 mais multa e juros.',
    consequencia: 'Só muda o que vem marcado no Novo contrato.',
    lei: 'Legal. O STJ aceitou desconto de pontualidade junto com multa (REsp 1.745.916, 2019, caso de escola); alguns tribunais estaduais já trataram como "multa dobrada". Desconto moderado e chamado de bonificação no contrato diminui o risco.' },
  { chave: 'bonificacao_percentual_padrao', grupo: 'contrato', rotulo: 'Bonificação: % que vem preenchido', tipo: 'pct', padrao: null, min: 0, max: 100,
    explica: 'Em branco: digitar o aluguel bonificado ou o % em cada contrato.', consequencia: 'Só muda o que vem preenchido.', lei: 'Ver a bonificação acima.' },
  { chave: 'bonificacao_limite_aviso', grupo: 'contrato', rotulo: 'Avisar quando a bonificação passar de (%)', tipo: 'pct', padrao: 10, min: 0, max: 100,
    explica: 'Ao salvar o contrato, o sistema avisa (não proíbe) se a bonificação passa deste %.',
    consequencia: 'Só muda o aviso. Quanto maior o desconto, maior o risco de um juiz ver a perda do desconto como uma segunda multa e reduzir a cobrança (Código Civil, art. 413).',
    lei: 'Código Civil, art. 413; REsp 1.745.916 (STJ, 2019).' },
  { chave: 'multa_padrao', grupo: 'contrato', rotulo: 'Multa por atraso (%) que vem preenchida', tipo: 'pct', padrao: 2, min: 0, max: 100,
    explica: 'Ex.: boleto de R$ 2.000,00 pago atrasado → multa de 2% = R$ 40,00. Acima de 10%, o sistema avisa ao salvar o contrato.',
    consequencia: 'Só muda o que vem preenchido. O limite de 2% do Código do Consumidor em regra não vale para aluguel; até 10% é aceito (Lei de Usura, art. 9º); acima disso o juiz pode reduzir (Código Civil, art. 413). 2% é o mais seguro e o que o banco usa.',
    lei: 'Decreto 22.626/33 (Lei de Usura), art. 9º; Código Civil, arts. 412 e 413.' },
  { chave: 'juros_padrao', grupo: 'contrato', rotulo: 'Juros por atraso (% ao mês) que vêm preenchidos', tipo: 'pct', padrao: 1, min: 0, max: 100,
    explica: 'Contados por dia, como no banco. Ex.: R$ 2.000,00 com 1% ao mês, 10 dias → R$ 0,66 por dia × 10 = R$ 6,60. Acima de 1% ao mês, o sistema avisa ao salvar.',
    consequencia: 'Só muda o que vem preenchido. Com inquilino pessoa física, acima de 1% ao mês pode ser reduzido (Lei de Usura, art. 1º; Código Civil, art. 406).',
    lei: 'Código Civil, art. 406 (com a Lei 14.905/2024); Decreto 22.626/33, art. 1º.' },
  // pendência antiga do Claude (24/11/2026): sugerir no cálculo final a multa pela falta do aviso de 30 dias (só sugestão, botão "Usar")
  { chave: 'falta_aviso_saida', grupo: 'contrato', rotulo: 'Saída sem o aviso de 30 dias: multa sugerida no cálculo final', tipo: 'opcao', padrao: 'proporcional',
    opcoes: [
      ['proporcional', '1 mês de aluguel e encargos, proporcional aos dias que faltaram (padrão do sistema)', 'Aluguel R$ 1.800,00, avisou em 10/11 e saiu em 25/11 (15 dias antes): faltaram 15 dias → R$ 1.800,00 × 15/30 = R$ 900,00. Sem aviso nenhum → R$ 1.800,00. Legal e com risco baixo: o juiz pode reduzir a multa quando a obrigação foi cumprida em parte (Código Civil, art. 413), e quem avisou 15 dias antes cumpriu metade.'],
      ['mes_inteiro', '1 mês inteiro sempre que avisar com menos de 30 dias (como está escrito no contrato)', 'Mesmo exemplo: R$ 1.800,00, tanto faz ter avisado 15 dias ou 29 dias antes. É o texto do contrato, mas quem avisou parte do prazo pode pedir a redução ao juiz (Código Civil, art. 413).'],
      ['nao_sugerir', 'Não sugerir', 'O cálculo final não mostra a multa; a equipe soma à mão se quiser.'],
    ],
    explica: 'O contrato manda o inquilino avisar por escrito 30 dias antes de sair; sem o aviso, ele paga 1 mês de aluguel e encargos (IPTU e seguro do boleto). A data do aviso é informada em "Saída do inquilino" (ou "Adiar ou mudar a data"). No cálculo final aparece a multa sugerida com o botão "Usar": nada entra sozinho.',
    consequencia: 'Só muda a sugestão do cálculo final; a equipe sempre pode mudar ou dispensar. Se o inquilino sair antes do fim do contrato, a multa da saída antecipada (3 aluguéis proporcionais) também aparece: o sistema sugere só a maior das duas, porque cobrar as duas pelo mesmo fato pode ser visto como multa em dobro.',
    lei: LI + ', art. 6º, parágrafo único (falta do aviso: um mês de aluguel e encargos); Código Civil, art. 413 (redução da multa).' },
  // decisão do dono de 07/12/2026 (documentacao/MULTA_SAIDA_RENOVACAO.md): renovado com prazo novo, a proporção conta desde a renovação
  { chave: 'multa_saida_base_renovacao', grupo: 'contrato', rotulo: 'Saída antes do fim, depois de uma renovação: a multa é proporcional a qual prazo', tipo: 'opcao', padrao: 'prazo_renovado',
    opcoes: [
      ['prazo_renovado', 'Só o prazo da última renovação (padrão do sistema)', 'Aluguel R$ 2.000,00 (multa de 3 aluguéis = R$ 6.000,00), contrato de 30 meses renovado por mais 24 e saída 12 meses antes do fim → R$ 6.000,00 × 12/24 = R$ 3.000,00. Contrato de 12 meses renovado por mais 12, saída 6 meses antes do fim → R$ 3.000,00. Legal, mas sem posição firme na Justiça: o único acórdão achado (TJRS) contou o prazo todo, e o juiz pode reduzir a multa (Código Civil, art. 413).'],
      ['prazo_todo', 'O prazo todo, desde o início do contrato', 'Mesmos exemplos: R$ 6.000,00 × 12/54 = R$ 1.333,33 e R$ 6.000,00 × 6/24 = R$ 1.500,00. É a leitura mais segura (multa menor), mas quem renovou paga menos do que pagaria sem renovar (sem renovação, 12 de 30 meses faltando = R$ 2.400,00).'],
    ],
    explica: 'Vale só para o contrato renovado com nova data de término (renovação registrada ou termo aditivo de prorrogação assinado). Renovado sem prazo (passou a prazo indeterminado), não há multa da saída antecipada: só a da falta do aviso de 30 dias. Contrato sem renovação: a proporção é sempre pelo prazo do contrato. A troca de titular não é renovação: o prazo continua o do contrato original. No cálculo final a multa aparece como sugestão, com o botão "Usar": nada entra sozinho.',
    consequencia: 'Só muda a multa sugerida no cálculo final dos contratos renovados com prazo; a equipe sempre pode mudar ou dispensar. Se o fiador não assinou a renovação, ele pode não responder por esta multa (Súmula 214 do STJ).',
    lei: LI + ', art. 4º (multa proporcional ao prazo que falta); Código Civil, art. 413 (o juiz reduz a multa por equidade).' },
  { chave: 'mes_seguinte_padrao', grupo: 'contrato', rotulo: 'O aluguel do mês vence no mês seguinte', tipo: 'simnao', padrao: true,
    explica: 'Sim: o aluguel de julho vence em agosto (paga-se depois de usar).',
    consequencia: 'Não: o aluguel de julho vence em julho. Cobrar antes de usar é proibido quando há garantia (art. 20; só é permitido sem garantia, art. 42, ou na temporada) e é contravenção (art. 43, III).',
    lei: LI + ', arts. 20, 42 e 43, III.' },
  // honorários da cobrança fora da Justiça (aprovados pelo advogado e pelo dono em 24/11/2026): só sugestão no acordo e no
  // cálculo final da saída, nunca no boleto do mês nem na NF
  { chave: 'honorarios_percentual', grupo: 'contrato', rotulo: 'Honorários do advogado na cobrança fora da Justiça (%)', tipo: 'pct', padrao: 10, min: 0, max: 20,
    explica: 'Sugeridos no acordo e no cálculo final da saída, para "Usar" ou "Não cobrar" (nunca entram sozinhos, nem no boleto do mês, nem na NF). Só aparecem com débito em atraso há mais dias que a regra abaixo, aviso por escrito antes e o advogado que atuou registrado em "Cobrança: registros e provas" (pode ser o sócio da ANK ou da JCK com OAB ativa). Ex.: débito atualizado de R$ 2.000,00 com 45 dias de atraso, cobrado pelo advogado → R$ 200,00. 0 = não sugerir.',
    consequencia: 'Só muda a sugestão. Sem advogado de fato atuando, os honorários viram "taxa de cobrança" (contravenção, art. 43, I, com multa a favor do inquilino). A mesma regra vale a favor do inquilino se ele precisar cobrar da empresa (cláusula do contrato). No despejo, o que vale é o fixado pelo juiz (20% quando o inquilino paga para ficar): lançado à mão, sem somar com estes.',
    lei: 'Código Civil, arts. 389, 395 e 404 (com a Lei 14.905/2024); STJ, REsp 1.274.629/AP (precisa de advogado de fato trabalhando, valor razoável); ' + LI + ', arts. 43, I, e 62, II, "d".' },
  { chave: 'honorarios_dias_atraso', grupo: 'contrato', rotulo: 'Honorários do advogado: só com atraso de mais de (dias)', tipo: 'inteiro', padrao: 30, min: 1, max: 365,
    explica: 'Os honorários só são sugeridos sobre os boletos atrasados há mais destes dias (contados do vencimento). Ex.: 30 → boleto que venceu em 10/10/2026 entra a partir de 10/11/2026.',
    consequencia: 'Só muda a sugestão. Menos de 30 dias não está na lei, mas aumenta o risco de o juiz ver os honorários como uma segunda multa (Código Civil, art. 413).',
    lei: 'Código Civil, arts. 395 e 413; STJ, REsp 1.274.629/AP (antes, tentar a solução amigável).' },
  // decisão do dono de 24/11/2026: a tarifa é sempre cobrada; o contrato sem valor próprio cobra esta (antes ela só vinha preenchida)
  { chave: 'tarifa_padrao', grupo: 'aluguel', rotulo: 'Tarifa do boleto cobrada do inquilino (R$)', tipo: 'dinheiro', padrao: null, min: 0,
    explica: 'Vale para todo contrato sem valor próprio da tarifa. No contrato dá para pôr outro valor ou marcar "Não cobrar tarifa do boleto". Em branco: sem tarifa. Ex.: R$ 8,50 por boleto.',
    consequencia: 'Os boletos em aberto dos contratos sem valor próprio são refeitos com a tarifa nova; os pagos, os emitidos no banco (ou com o PDF do banco anexado) e os alterados à mão não mudam. Os tribunais divergem sobre repassar a tarifa do banco ao inquilino: só com cláusula clara no contrato.',
    lei: LI + ', art. 22, VII (despesas de administração são do locador).' },
  { chave: 'conta_iptu_padrao', grupo: 'contrato', rotulo: 'IPTU que vem preenchido', tipo: 'opcao', padrao: 'Por conta do inquilino',
    opcoes: [['Por conta do inquilino', 'Por conta do inquilino (padrão do sistema)', 'As parcelas entram no boleto, proporcionais aos dias ocupados. Legal com cláusula no contrato (arts. 22, VIII, e 25).'],
      ['Incluso no aluguel', 'Incluso no aluguel', 'O locador paga. Legal.'], ['Não tem', 'Não tem', 'Imóvel sem IPTU.']],
    explica: 'Quem paga o IPTU nos contratos novos.', consequencia: 'Só muda o que vem preenchido.', lei: LI + ', art. 22, VIII, e art. 25.' },
  { chave: 'conta_seguro_padrao', grupo: 'contrato', rotulo: 'Seguro contra incêndio que vem preenchido', tipo: 'opcao', padrao: 'Por conta do inquilino',
    opcoes: [['Por conta do inquilino', 'Por conta do inquilino (padrão do sistema)', 'Legal com cláusula expressa no contrato (art. 22, VIII).'],
      ['Incluso no aluguel', 'Incluso no aluguel', 'O locador paga, como diz a lei quando o contrato não fala nada. Legal.']],
    // sem "Não tem" (decisão do dono de 2026-11-20: o seguro contra incêndio sempre existe); escolha antiga "Não tem" volta ao padrão
    explica: 'Quem paga o seguro obrigatório nos contratos novos (o seguro sempre existe).', consequencia: 'Só muda o que vem preenchido.', lei: LI + ', art. 22, VIII.' },

  // ------------------------------------------------------------------ reserva (termo de aceite, decisões do dono de 2026-11-24)
  { chave: 'reserva_retencao_pct', grupo: 'reserva', rotulo: 'Desistência depois do depósito: a empresa fica com (%) da reserva', tipo: 'pct', padrao: 100, min: 0, max: 100,
    explica: 'Vale para quem aceitou o termo da reserva e desistiu depois do depósito (passado o prazo de devolução total, abaixo, se houver), ou teve alguma informação ou documento que não correspondeu à realidade na conferência. 100% (padrão, decisão do dono de 24/11/2026): a reserva fica com a empresa, como sinal de arrependimento (arras penitenciais). Ex.: reserva de R$ 500,00 → fica R$ 500,00, nada é devolvido; com 40% → fica R$ 200,00 e devolve R$ 300,00. Ficha reprovada: devolve tudo. O termo avisa em destaque, antes do aceite e do pagamento, que a reserva não volta. O termo guarda o % do dia do aceite: mudar aqui não muda os termos já aceitos.',
    consequencia: 'Muda o % dos termos aceitos daqui em diante. Risco: o juiz pode reduzir a retenção que achar excessiva (Código Civil, art. 413) ou considerar abusiva a perda total do que foi pago (CDC, art. 51, IV); em decisões sobre reserva e sinal, os juízes costumam aceitar de 10% a 25%. O aviso claro antes do pagamento, guardado no aceite, é a principal proteção.',
    lei: 'Código Civil, arts. 418 e 420 (arras penitenciais: quem dá o sinal e desiste perde o sinal) e 413 (o juiz reduz a penalidade excessiva); Código de Defesa do Consumidor, art. 51, IV (cláusula que tira do consumidor vantagem demais).' },
  { chave: 'reserva_dias_arrependimento', grupo: 'reserva', rotulo: 'Dias para desistir com devolução total (contados do depósito)', tipo: 'inteiro', padrao: 0, min: 0, max: 60,
    explica: '0 (padrão, decisão do dono de 24/11/2026): não há prazo de devolução total; depois do depósito vale o % acima. Ex.: com 7, depósito em 10/12/2026 → desistência até 17/12/2026 devolve tudo; em 18/12/2026, vale o % acima.',
    consequencia: 'O prazo de 7 dias do Código do Consumidor (art. 49) é para compra feita fora do estabelecimento (internet, telefone). Aqui o interessado vê o imóvel pessoalmente antes de reservar, por isso o padrão é 0. Há decisões isoladas que aplicam o art. 49 à reserva feita ou aceita pela internet; com 7 dias aqui, esse risco some. Muda o prazo dos termos aceitos daqui em diante.',
    lei: 'Código de Defesa do Consumidor, art. 49 (direito de arrependimento de 7 dias na compra fora do estabelecimento).' },
  // a chave diz "uteis" por ser a de antes (está nos termos já aceitos, `dias_uteis_documentos`); o tipo de dia é a regra seguinte
  { chave: 'reserva_dias_uteis_documentos', grupo: 'reserva', rotulo: 'Prazo para mandar os documentos depois do depósito (dias)', tipo: 'inteiro', padrao: 7, min: 1, max: 15,
    // 7 (pedido do advogado, 24/11/2026, item 1.2, com aviso no 4º e no 7º dia); dias corridos (correção do dono, 24/11/2026)
    explica: 'O termo avisa: sem os documentos neste prazo, a reserva é cancelada e conta como desistência (com o padrão, a reserva fica com a empresa; decisão do dono de 24/11/2026). No dia do aviso (abaixo) e no último dia, se faltarem documentos, o Painel pede para a equipe falar com a pessoa, com o e-mail "Lembrete dos documentos da ficha" pronto (a empresa continua aguardando e à disposição para ajudar). Passado o prazo, o Painel avisa que conta como desistência. Ex.: depósito na quarta, 02/12/2026, e 7 dias corridos → aviso na segunda, 07/12/2026 (o 4º dia, domingo 06/12, passa para o dia útil seguinte), e documentos até quarta, 09/12/2026.',
    consequencia: 'Muda o prazo dos termos aceitos daqui em diante e os avisos do Painel. A desistência não é registrada sozinha: a equipe registra em "Desistiu antes de assinar". Era 3 dias úteis até 24/11/2026; o advogado pediu 7, com os dois avisos, e o dono decidiu que são dias corridos.',
    lei: 'Sem lei específica: é o combinado no termo (Código Civil, art. 421).' },
  { chave: 'reserva_documentos_dias_corridos', grupo: 'reserva', rotulo: 'O prazo dos documentos e o dia do aviso contam em dias corridos', tipo: 'simnao', padrao: true,
    explica: 'Sim (padrão, decisão do dono de 24/11/2026): conta todos os dias, também sábado, domingo e feriado. Ex.: depósito em 02/12/2026 e 7 dias → documentos até 09/12/2026. Não: conta só os dias úteis (o mesmo exemplo vai até 11/12/2026).',
    consequencia: 'Muda o prazo dos termos aceitos daqui em diante (o termo diz "dias corridos" ou "dias úteis"). Os termos aceitos antes de 24/11/2026 continuam em dias úteis, como foi aceito.',
    lei: 'Sem lei específica: é o combinado no termo (Código Civil, arts. 132 e 421).' },
  { chave: 'reserva_dia_aviso_documentos', grupo: 'reserva', rotulo: 'Dia do 1º aviso dos documentos que faltam (contado do depósito)', tipo: 'inteiro', padrao: 4, min: 1, max: 15,
    explica: 'Neste dia depois do depósito (corrido ou útil, como o prazo dos documentos), se a ficha ainda não tem os documentos marcados como recebidos, o Painel pede para a equipe falar com a pessoa; o 2º aviso é no último dia do prazo dos documentos. Ex.: depósito na quarta, 02/12/2026, com 4 → o 4º dia é domingo, 06/12/2026, e o aviso passa para o dia útil seguinte, segunda, 07/12/2026 (aparece no Painel desse dia até o último; dono, 25/11/2026). Igual ou maior que o prazo: só o aviso do último dia.',
    consequencia: 'Só muda quando o Painel avisa a equipe (o termo diz que a empresa entra em contato antes do fim do prazo). Vale para todas as fichas, inclusive as já aceitas.',
    lei: 'Sem lei específica: pedido do advogado (24/11/2026) para mostrar boa-fé antes de contar a desistência (Código Civil, art. 422).' },
  { chave: 'reserva_dias_validade', grupo: 'reserva', rotulo: 'A reserva segura o imóvel por (dias) depois do depósito', tipo: 'inteiro', padrao: 7, min: 1, max: 60,
    // 7 dias corridos (confirmado pelo dono em 24/11/2026): termina no mesmo dia do prazo dos documentos
    explica: 'Enquanto a ficha é analisada, o imóvel fica reservado para a pessoa. Passado o prazo sem decisão, o Painel avisa. Ex.: depósito em 02/12/2026 e 7 dias → reservado até 09/12/2026, o mesmo dia do fim do prazo dos documentos.',
    consequencia: 'Muda o prazo dos termos aceitos daqui em diante e o aviso do Painel.',
    lei: 'Sem lei específica: é o combinado no termo (Código Civil, art. 421).' },
  { chave: 'reserva_dias_reapresentacao', grupo: 'reserva', rotulo: 'Ficha reaberta: prazo para reapresentar os documentos (dias corridos)', tipo: 'inteiro', padrao: 3, min: 1, max: 30,
    // decisão do dono de 25/11/2026: os prazos de documentos e análise são flexíveis; reabrir dá mais 3 dias corridos
    explica: 'Quando a ficha reprovada é reaberta para nova análise ("Reabrir a análise"), a pessoa tem estes dias corridos para reapresentar os documentos. É só guia: aparece na ficha e no Painel, junto com o que foi combinado com a pessoa, e nada se cancela sozinho. Ex.: reaberta em 07/12/2026 com 3 → documentos novos até 10/12/2026.',
    consequencia: 'Só muda o prazo de guia das fichas reabertas daqui em diante.',
    lei: 'Sem lei específica: combinado com a pessoa (Código Civil, art. 421).' },
  { chave: 'reserva_dias_uteis_devolucao', grupo: 'reserva', rotulo: 'Prazo para devolver a reserva (dias úteis)', tipo: 'inteiro', padrao: 2, min: 1, max: 30,
    // 2 (pedido do advogado, 24/11/2026, itens 1.0 e 1.4; antes 5)
    explica: 'Contado da reprovação ou da desistência. Ex.: ficha reprovada na segunda, 14/12/2026, e 2 dias úteis → devolver até quarta, 16/12/2026. O Painel avisa quando o prazo passa. Era 5 dias até 24/11/2026; o advogado pediu 2.',
    consequencia: 'Muda o prazo dos termos aceitos daqui em diante, o e-mail da ficha reprovada e o aviso do Painel.',
    lei: 'Código de Defesa do Consumidor, art. 49, parágrafo único (devolução imediata no arrependimento); Código Civil, art. 418.' },

  // ------------------------------------------------------------------ rotina
  { chave: 'regua_cobranca', grupo: 'rotina', rotulo: 'Régua de cobrança', tipo: 'regua',
    padrao: [{ dias: 1, passo: 'Mandar o lembrete por e-mail' }, { dias: 10, passo: 'Ligar para o inquilino' }, { dias: 30, passo: 'Avaliar a negativação' }],
    explica: 'O que fazer pelo atraso do boleto vencido mais antigo (só aviso, nada é enviado sozinho). Um passo por linha: "dias: o que fazer". Ex.: "10: Ligar para o inquilino".',
    consequencia: 'Muda o passo mostrado no alerta e na tela Inadimplência. Cobrar sem ameaçar nem expor o devedor; para negativar, o órgão avisa a pessoa antes.',
    lei: 'CDC, art. 42 e art. 43, §2º; Súmula 359 do STJ; LGPD, art. 7º, X (dados para proteção do crédito).' },
  // régua por e-mail (pedido do dono em 2026-11-16): o sistema prepara, o administrador autoriza um a um (regua-email.js, #/regua)
  { chave: 'regua_email_dias', grupo: 'rotina', rotulo: 'Régua de cobrança: quando preparar o e-mail ao inquilino', tipo: 'dias', padrao: [-3, 0, 3, 10], min: -30, max: 60,
    explica: 'Dias em relação ao vencimento do boleto, separados por vírgula: número negativo é antes, 0 é no dia, positivo é depois. Ex.: "-3, 0, 3, 10" → boleto que vence em 10/12: lembrete em 07/12, "vence hoje" em 10/12 e cobrança de atraso em 16/12 (com o padrão de 3 dias úteis do banco: antes disso não sai) e 20/12. O e-mail fica em "E-mails da régua" (botão no alto da tela Boletos) esperando a sua autorização: nada é enviado sozinho. A cobrança de atraso só aparece passados os dias úteis da regra "Extrato: entrada casa com o boleto até quantos dias úteis depois do último dia para pagar" (padrão 3), contados do último dia para pagar: o prazo que o banco leva para creditar o boleto (quem pagou no dia não recebe cobrança). Em branco: nenhum e-mail é preparado.',
    consequencia: 'Só muda quando o e-mail aparece na lista. Boleto pago, em acordo ou de contrato encerrado sai da lista sozinho; e-mail já enviado ou marcado "Não enviar" não volta.',
    lei: 'CDC, art. 42 (cobrança sem constranger nem ameaçar); LGPD, art. 7º, V (dados usados para cumprir o contrato).' },
  { chave: 'regua_envio', grupo: 'rotina', rotulo: 'Régua de cobrança: botão "Autorizar e enviar" pelo Gmail da empresa', tipo: 'simnao', padrao: false,
    explica: 'Não (padrão): os e-mails da régua ficam prontos na lista e você abre cada um no Gmail (ou copia o texto) para mandar por lá. Sim: aparece também o botão "Autorizar e enviar", que manda pelo Gmail da empresa (só na nuvem, com o Gmail ligado). Mesmo ligado, nada sai sem o clique do administrador.',
    consequencia: 'Sim: o e-mail sai na hora do clique, com o boleto e o QR Code do Pix anexados, e fica em "Enviados" no Gmail. Não: o envio é sempre feito à mão pelo Gmail.',
    lei: 'CDC, art. 42; LGPD, art. 7º, V.' },
  { chave: 'meses_documentos_ficha', grupo: 'rotina', rotulo: 'Ficha reprovada: apagar os documentos depois de (meses)', tipo: 'inteiro', padrao: 3, min: 1, max: 24,
    explica: 'Os documentos pessoais da ficha reprovada são apagados este número de meses depois da decisão.',
    consequencia: 'Prazo maior guarda dados sem necessidade, o que a LGPD manda evitar; prazo curto pode apagar o que ainda seria útil numa reclamação.',
    lei: 'LGPD (Lei 13.709/2018), art. 6º, III, e arts. 15 e 16.' },
  // pasta de papel de cada inquilino (decisão do dono em 2026-11-15: começa ligada)
  { chave: 'arquivo_impresso', grupo: 'rotina', rotulo: 'Arquivo impresso (pasta física de cada inquilino)', tipo: 'simnao', padrao: true,
    explica: 'O sistema diz o que imprimir para a pasta de papel do inquilino: no fim da entrada (etapa "Montar a pasta física"), quando chega documento novo importante (termo aditivo, carta de reajuste, termo de acordo, notificação) e na saída, e guarda o que já está em papel. Ex.: Ana assina o termo aditivo nº 2 em 10/02/2027 → aviso "1 documento novo para a pasta física".',
    consequencia: 'Não: some a etapa da entrada, os avisos e a lista Arquivo impresso; a saída volta à etapa simples "Arquivo físico" (marcada à mão). O que já foi marcado como impresso fica guardado e volta se religar.',
    lei: 'Código Civil, art. 205 (prazo geral de 10 anos: por isso a pasta fica guardada 10 anos depois da saída); LGPD (Lei 13.709/2018), arts. 6º, III, e 46 (guardar só o necessário e com segurança, também no papel: a pasta não leva documentos de renda).' },
  // decisão do dono em 2026-11-16: compactar sozinho ao anexar, sem perguntar e sem guardar o original (compactar.js)
  { chave: 'compactar_anexos', grupo: 'rotina', rotulo: 'Compactar anexos (fotos e PDFs escaneados)', tipo: 'simnao', padrao: true,
    explica: 'Ao anexar, o sistema diminui sozinho as fotos e os PDFs escaneados, sem perguntar e sem guardar o original. Ex.: foto do RG de 4 MB → cerca de 400 KB; PDF escaneado de 10 páginas com 12 MB → cerca de 1,5 MB, ainda legível. PDF com texto (gerado pelo banco, por um sistema ou pelo Word) fica como está, e PDF com assinatura digital (gov.br, ICP-Brasil, banco) nunca é mexido. Os documentos que a pessoa manda pelo link da ficha são compactados depois que chegam: quando a ficha é aberta, o sistema primeiro faz a conferência de montagem (que olha dentro do arquivo como ele chegou), guarda o resultado na ficha e só então compacta. Os que já estavam no sistema: botão "Compactar os anexos" em Sistema.',
    consequencia: 'Não: os arquivos são guardados como chegaram (ocupam mais espaço e demoram mais para abrir no celular). Os que já foram compactados não voltam ao tamanho de antes.',
    lei: 'Sem lei: rotina. O documento assinado digitalmente não é mexido porque qualquer mudança no arquivo invalida a assinatura (MP 2.200-2/2001 e Lei 14.063/2020).' },
  // assinatura digital com o e-CNPJ A1 da ANK no programa do PC (pedido do dono de 2026-11-21): desligada até o certificado
  // estar instalado no computador (parte 4); ligada, os recibos e termos só vão por e-mail depois de assinados.
  // `fora`: liga e desliga na caixa do certificado (Sistema → Empresas), não na tela das regras (pedido do dono de 2026-11-22)
  { chave: 'assinatura_digital', grupo: 'rotina', fora: 'certificado', rotulo: 'Assinatura digital dos recibos e termos (certificado da empresa no PC)', tipo: 'simnao', padrao: false,
    explica: 'Sim: em cada recibo, termo e notificação aparecem "Enviar para assinar" e, depois de assinado, "Baixar PDF assinado". O programa do PC, com o certificado digital A1 (e-CNPJ) da ANK instalado (Sistema → Empresas → Anexar o certificado digital), assina sozinho os documentos da fila: acrescenta uma página "Assinatura digital" no fim do PDF, com a assinatura ICP-Brasil. O e-mail da etapa só leva o recibo depois de assinado. Se o PC estiver desligado, os documentos esperam na fila e o Painel avisa para ligá-lo. A ficha cadastral (que a pessoa preenche) não passa por aqui. Ex.: recibo da garantia → Enviar para assinar → em cerca de 1 minuto, "Assinado digitalmente em 05/12/2026 às 10:32" → o e-mail leva o PDF assinado.',
    consequencia: 'Desligada (padrão até instalar o certificado no PC): os recibos e termos saem e vão por e-mail sem a assinatura digital da empresa, como antes; a empresa assina à mão ou pelo gov.br.',
    lei: 'A assinatura com certificado ICP-Brasil tem a mesma validade da assinatura de próprio punho (MP 2.200-2/2001, art. 10, § 1º) e é a "qualificada" da Lei 14.063/2020 (art. 4º, III). A empresa assina pelo seu administrador (Código Civil, art. 47); o e-CNPJ identifica a empresa e o responsável. Quitação é de quem recebe (Código Civil, arts. 319 e 320).' },
  // mutirão 3000 (venda 49, 2026-11-17): era obrigatória fixa no código; o padrão continua obrigatória
  { chave: 'leitura_relogios_obrigatoria', grupo: 'rotina', rotulo: 'Leitura dos relógios (água, energia e gás) obrigatória na vistoria', tipo: 'simnao', padrao: true,
    explica: 'Sim (padrão): a vistoria de entrada, a de saída e o cálculo final da saída só salvam com a leitura de cada relógio que o contrato tem (o que está "Não tem" fica de fora; sem a informação, água e energia). A etapa "Contas" da saída só fecha com a leitura da saída. Ex.: vistoria de saída em 30/11/2026 sem a leitura da água → o sistema pede "Informe a leitura do relógio de água". Não: a leitura continua na vistoria e no cálculo final, mas pode ficar em branco (quem não usa relógio próprio ou cobra a conta por rateio).',
    consequencia: 'Não: sem a leitura não há prova do consumo até a entrega das chaves; conta de água ou luz que chegar depois, com consumo do inquilino, fica mais difícil de cobrar dele (e o proprietário pode acabar pagando). Leituras já gravadas não mudam.',
    lei: LI + ', art. 23, VIII (o inquilino paga a água, a luz e o gás que consumir) e art. 23, III (devolver o imóvel no estado em que recebeu); Código de Processo Civil, art. 373, I (quem cobra precisa provar: a leitura no dia da entrega é a prova do consumo). A lei não obriga a leitura: é prova.' },
  { chave: 'dias_ficha_parada', grupo: 'rotina', rotulo: 'Ficha pela internet: avisar link sem resposta depois de (dias)', tipo: 'inteiro', padrao: 2, min: 1, max: 7,
    explica: 'Link da ficha mandado e sem nenhum dado ou documento depois deste número de dias vira alerta no Painel, com o botão "Lembrar". O link vale 7 dias.',
    consequencia: 'Só muda o alerta: nada é mandado sem alguém apertar o botão.', lei: 'Sem lei: rotina.' },
  { chave: 'fim_expediente_hora', grupo: 'rotina', rotulo: 'Fim do horário comercial, segunda a sexta (hora): prazo dado depois dele começa a contar no dia seguinte', tipo: 'inteiro', padrao: 18, min: 12, max: 24,
    explica: 'Vale para o prazo que o sistema dá a alguém: a validade do link da ficha e do link do termo da reserva e o prazo que já vem no comunicado a todos. Dado a partir desta hora (de Brasília), o prazo começa a contar no dia seguinte (decisão do dono de 24/11/2026). Ex.: link de 7 dias criado às 10h de 24/11/2026 → vale até 01/12/2026; criado às 21h45 → até 02/12/2026. A data de um fato (aceite, assinatura, envio, recibo) é sempre a data real de Brasília: termo aceito às 21h47 de 24/11 sai datado de 24/11. Com 24, o dia inteiro conta como expediente. É também o fim do horário comercial para falar com inquilinos e fiadores, de segunda a sexta (veja "Início do horário comercial").',
    consequencia: 'Muda só os links e prazos dados daqui em diante; os já criados continuam com a data que têm. O link, o e-mail, o WhatsApp e a página da pessoa mostram a mesma data final. Sábado, domingo e feriado não mudam a conta (o prazo é de dias corridos).',
    lei: 'Sem lei específica: é o combinado com a pessoa (Código Civil, art. 132: na contagem do prazo, exclui-se o dia do começo e inclui-se o do vencimento).' },
  // pedido do dono de 25/11/2026: fora do horário comercial não se fala com inquilino nem fiador sem querer
  { chave: 'inicio_expediente_hora', grupo: 'rotina', rotulo: 'Início do horário comercial (hora): antes dele, o envio ao inquilino ou fiador pergunta se agenda', tipo: 'inteiro', padrao: 8, min: 5, max: 12,
    explica: 'O horário comercial para falar com inquilinos e fiadores é de segunda a sexta, desta hora até o "Fim do horário comercial" (padrão 8h às 18h), e sábado desta hora até o "Fim do horário comercial no sábado" (padrão 12h); domingo e feriado (nacional ou da cidade, cadastrado nestas regras) não contam. Fora dele, todo e-mail ao inquilino ou fiador (etapas, boleto, notificação, carta de reajuste, comunicado a todos, régua de cobrança) pergunta: "Agendar para <próximo horário comercial>" (já marcado) ou "Enviar agora mesmo". O agendado sai sozinho pela nuvem na hora marcada, mesmo com os computadores desligados. O WhatsApp só mostra o aviso (não dá para agendar). Ex.: boleto pronto às 21h30 de sexta 27/11/2026 → "Agendar para sábado, 28/11, às 8h"; às 13h de sábado → "segunda, 30/11, às 8h"; às 19h de quinta 19/11/2026 (20/11 é feriado) → "sábado, 21/11, às 8h".',
    consequencia: 'Mais cedo: os e-mails agendados saem mais cedo e a pergunta aparece menos. Só muda a pergunta e a hora proposta: "Enviar agora mesmo" continua possível a qualquer hora. Os já agendados ficam com a hora que têm. Sem a nuvem (versão PC), a opção de agendar não existe.',
    lei: 'Sem lei que proíba mandar e-mail à noite: é boa prática de cobrança. Cobrar de forma que constranja ou incomode fora de hora pode ser abuso de direito (Código Civil, art. 187); o Código de Defesa do Consumidor (art. 42, cobrança sem constrangimento) não se aplica à locação, segundo o STJ, mas serve de referência.' },
  { chave: 'fim_expediente_sabado_hora', grupo: 'rotina', rotulo: 'Fim do horário comercial no sábado (hora; 0 = sábado sem expediente)', tipo: 'inteiro', padrao: 12, min: 0, max: 18,
    explica: 'No sábado, o horário comercial para falar com inquilinos e fiadores vai do "Início do horário comercial" até esta hora (padrão 8h às 12h). Com 0, o sábado não tem expediente: e-mail pronto na sexta à noite é agendado para segunda às 8h. Ex.: com 12, às 13h de sábado 28/11/2026 → "Agendar para segunda, 30/11, às 8h".',
    consequencia: 'Só muda a pergunta de agendar e a hora proposta. Não muda os prazos (o "Fim do horário comercial" continua valendo para eles) nem os já agendados.',
    lei: 'Sem lei: rotina da empresa (Código Civil, art. 187, abuso de direito, para cobrança fora de hora).' },
  { chave: 'dias_antecipacao_banco', grupo: 'rotina', rotulo: 'Extrato: no aviso "Pix sem identificação", contar boletos que vencem até quantos dias depois', tipo: 'inteiro', padrao: 45, min: 1, max: 120,
    explica: 'Só para o aviso: entrada sem o código do boleto nunca é ligada sozinha (decisão de 17/11/2026); o aviso diz quantos boletos têm o mesmo valor. Ex.: entrada de 10/08 → conta os boletos com vencimento até 24/09 (pagamento adiantado).', consequencia: 'Mais dias: o aviso conta mais boletos possíveis. Nada é ligado nem marcado sozinho.', lei: 'Sem lei: rotina.' },
  { chave: 'tolerancia_boleto_dias', grupo: 'rotina', rotulo: 'Extrato: entrada casa com o boleto até quantos dias úteis depois do último dia para pagar', tipo: 'inteiro', padrao: 3, min: 0, max: 30,
    explica: 'São os dias úteis que o banco leva para creditar o boleto pago pelo código de barras. A conta começa no último dia para pagar (o vencimento; se cair em sábado, domingo ou feriado, o próximo dia útil) e anda só em dias úteis. Entrada com o valor em dia creditada dentro desse prazo conta como paga em dia. Ex.: 3 → boleto que vence no sábado 10/10/2026 (12/10 é feriado): o último dia para pagar é terça 13/10 e a entrada até sexta 16/10/2026 ainda conta como em dia. Vale igual na sugestão do extrato, no botão "É o pagamento do boleto" e no primeiro dia da cobrança de atraso por e-mail (régua). Pode ser outro número numa regra especial (ex.: contratos comerciais com 6 e os demais com o da empresa): cada boleto segue a regra do seu contrato.', consequencia: 'Mais dias: mais pagamentos atrasados pelo valor em dia contam como em dia, e o e-mail de cobrança de atraso demora mais para ficar pronto. Menos dias: boleto pago no último dia e creditado depois do prazo é tratado como atrasado (com multa e juros). Pix não usa este prazo: entra na hora. Só muda as contas e o aviso: nada é registrado sem a sua confirmação, e sem o código do boleto nada é ligado sozinho.', lei: 'Sem lei: rotina.' },
  { chave: 'dias_alerta_banco', grupo: 'rotina', rotulo: 'Alerta de movimentação do extrato sem destino depois de (dias)', tipo: 'inteiro', padrao: 7, min: 1, max: 90,
    explica: 'Movimentação sem destino há mais dias que isto vira alerta no Painel.', consequencia: 'Só muda o alerta.', lei: 'Sem lei: rotina.' },
  { chave: 'dias_extrato_recente', grupo: 'rotina', rotulo: 'Fechamento: extrato buscado há até (dias)', tipo: 'inteiro', padrao: 7, min: 0, max: 31,
    explica: 'No mês corrente, a etapa "Banco" do fechamento fica feita com o extrato buscado nos últimos dias.', consequencia: 'Só muda a etapa do fechamento.', lei: 'Sem lei: rotina.' },
  { chave: 'antecedencia_seguro', grupo: 'rotina', rotulo: 'Alerta do seguro: dias antes do vencimento', tipo: 'inteiro', padrao: 60, min: 1, max: 365,
    explica: 'Avisa a renovação da apólice este número de dias antes do fim.', consequencia: 'Só muda o alerta.', lei: 'Sem lei: rotina.' },
  { chave: 'antecedencia_vigencia', grupo: 'rotina', rotulo: 'Alerta do fim do contrato: dias antes', tipo: 'inteiro', padrao: 60, min: 1, max: 730,
    explica: 'Avisa o fim do contrato este número de dias antes.',
    consequencia: 'Só muda o alerta. Contrato não residencial com 5 anos ou mais: a renovação na Justiça só pode ser pedida entre 1 ano e 6 meses antes do fim; para esses, 365 dias dá tempo de negociar.',
    lei: LI + ', art. 51, §5º.' },
  { chave: 'antecedencia_iptu', grupo: 'rotina', rotulo: 'Alerta do IPTU do proprietário: dias antes do vencimento', tipo: 'inteiro', padrao: 15, min: 0, max: 365,
    explica: 'Avisa a guia do IPTU que o proprietário paga este número de dias antes do vencimento. Ex.: 15 → guia de 10/03 aparece em 23/02.',
    consequencia: 'Só muda o alerta (guia vencida continua aparecendo).', lei: 'Sem lei: rotina.' },
  { chave: 'antecedencia_fiador', grupo: 'rotina', rotulo: 'Alerta do fim do vínculo do fiador: dias antes', tipo: 'inteiro', padrao: 60, min: 1, max: 730,
    explica: 'Avisa o fim do vínculo do fiador (sem outro fiador no contrato) este número de dias antes.', consequencia: 'Só muda o alerta.', lei: 'Sem lei: rotina.' },
  { chave: 'antecedencia_reajuste', grupo: 'rotina', rotulo: 'Alerta do reajuste do aluguel: meses antes', tipo: 'inteiro', padrao: 1, min: 0, max: 3,
    explica: 'Avisa o reajuste este número de meses antes do mês do aluguel corrigido. Ex.: 1 → reajuste de 03/2027 aparece em 02/2027; 0 → só em 03/2027.',
    consequencia: 'Só muda o alerta (a correção continua no mesmo mês). O índice só sai no começo do mês do reajuste.', lei: 'Sem lei: rotina.' },
  { chave: 'antecedencia_reserva', grupo: 'rotina', rotulo: 'Alerta do uso da reserva: meses antes', tipo: 'inteiro', padrao: 1, min: 0, max: 6,
    explica: 'Avisa que a reserva vai abater o boleto este número de meses antes do mês dele. Ex.: 1 → reserva para 03/2027 aparece em 02/2027.',
    consequencia: 'Só muda o alerta.', lei: 'Sem lei: rotina.' },
  { chave: 'dias_vermelho', grupo: 'rotina', rotulo: 'Inadimplência: em vermelho a partir de (dias de atraso)', tipo: 'inteiro', padrao: 5, min: 1, max: 90,
    explica: 'O devedor fica em vermelho (alerta e tela Inadimplência) a partir deste número de dias de atraso do boleto mais antigo. Ex.: 5 → vence 10/10, em vermelho a partir de 15/10.',
    consequencia: 'Só muda a cor do alerta e da linha: a régua de cobrança e a multa não mudam.', lei: 'Sem lei: rotina.' },
  { chave: 'titularidade_dias_antes', grupo: 'rotina', rotulo: 'Troca de titularidade das contas: avisar quantos dias antes da saída', tipo: 'inteiro', padrao: 30, min: 0, max: 180,
    explica: 'Avisa para passar água, luz e gás para o nome do proprietário a partir deste número de dias antes da saída. Ex.: 30 → saída em 15/12, aviso a partir de 15/11.',
    consequencia: 'Só muda quando o alerta aparece.', lei: 'Sem lei: rotina.' },
  { chave: 'titularidade_dias_depois', grupo: 'rotina', rotulo: 'Troca de titularidade das contas: continuar avisando até quantos dias depois da saída', tipo: 'inteiro', padrao: 180, min: 1, max: 730,
    explica: 'Enquanto a troca não for registrada, o alerta continua até este número de dias depois da saída.',
    consequencia: 'Só muda até quando o alerta aparece.', lei: 'Sem lei: rotina.' },
  // mutirão 3000 (2ª rodada, itens 24, 28 e 29 da lista dados): o prazo da lixeira já existia fixo (30 dias na nuvem)
  { chave: 'dias_lixeira_anexos', grupo: 'rotina', rotulo: 'Anexos apagados: guardar na lixeira por (dias)', tipo: 'inteiro', padrao: 30, min: 1, max: 365,
    explica: 'Anexo apagado (ou trocado por outro com o mesmo nome) não some na hora: a versão de antes fica guardada este número de dias, na lixeira da nuvem e, no computador com o backup seguro, na pasta "Apagados na nuvem" ao lado de "Arquivos dos imoveis". Ex.: contrato assinado apagado por engano em 10/03 → até 09/04 dá para recuperar. Não há tela de lixeira no sistema: para recuperar, abra no computador do backup seguro a pasta "Apagados na nuvem" e anexe o arquivo de novo pelo sistema (sem esse computador, só o técnico recupera, pelo painel da nuvem).',
    consequencia: 'Prazo maior protege mais contra apagar por engano, mas guarda por mais tempo documentos pessoais que já saíram do sistema; prazo menor libera espaço mais cedo. O que já passou do prazo não volta.',
    lei: 'LGPD (Lei 13.709/2018), art. 6º, III (guardar só o necessário) e art. 46 (segurança: proteger contra perda acidental).' },
  { chave: 'dias_copias_backup', grupo: 'rotina', rotulo: 'Backup seguro: guardar as cópias de cada hora por (dias)', tipo: 'inteiro', padrao: 2, min: 1, max: 30,
    explica: 'O backup seguro guarda, além da cópia do dia (que continua igual), uma cópia de cada hora em que houve gravação, por este número de dias. Ex.: uma exclusão errada às 15h → a cópia das 14h ainda tem os dados de antes.',
    consequencia: 'Prazo maior ocupa mais espaço na pasta do backup seguro (cada cópia tem o tamanho do banco); prazo menor guarda menos pontos para voltar.',
    lei: 'Sem lei: rotina. LGPD, art. 46 (segurança: proteger contra perda acidental).' },
  // notificação ao inquilino (pedido do dono em 2026-11-17)
  { chave: 'notificacao_prazo_dias', grupo: 'rotina', rotulo: 'Notificação ao inquilino: prazo que já vem na notificação nova (dias úteis)', tipo: 'inteiro', padrao: 10, min: 1, max: 90,
    explica: 'Prazo para o inquilino resolver o que foi notificado, contado em dias úteis (sem sábado, domingo e feriado) a partir da data da notificação. Pode ser mudado em cada notificação. Ex.: 10 → notificação de 17/11/2026 vence em 02/12/2026 (20/11 é feriado).',
    consequencia: 'Só muda o prazo que vem preenchido nas notificações novas; as já feitas continuam com o prazo delas.',
    lei: 'Código Civil, art. 397, parágrafo único (a notificação constitui em mora); Lei 8.245/91, art. 9º, II (infração do contrato). O prazo deve ser razoável para o que foi pedido.' },
  { chave: 'notificacao_aviso_dias', grupo: 'rotina', rotulo: 'Notificação ao inquilino: lembrete quantos dias úteis antes do fim do prazo', tipo: 'inteiro', padrao: 3, min: 0, max: 15,
    explica: 'O alerta "Notificação ao inquilino" aparece este número de dias úteis antes do fim do prazo (e no dia), para mandar o lembrete. Ex.: 3 → prazo até 02/12/2026, lembrete a partir de 27/11/2026.',
    consequencia: 'Só muda quando o lembrete aparece. Depois do prazo, o alerta fica vermelho até a baixa, a nova notificação ou a multa.', lei: 'Sem lei: rotina.' },
  { chave: 'notificacao_multa_alugueis', grupo: 'rotina', rotulo: 'Notificação ao inquilino: multa sugerida (em aluguéis)', tipo: 'inteiro', padrao: 1, min: 0, max: 3,
    explica: 'Valor que já vem preenchido no "Gerar multa" (o administrador sempre confere e digita o valor). Ex.: 1 → aluguel de R$ 2.000,00, sugere R$ 2.000,00. 0 → vem em branco.',
    consequencia: 'Só muda a sugestão. O contrato prevê multa de até 3 aluguéis por infração; cobrar menos é sempre possível.',
    lei: 'Código Civil, arts. 408 a 413 (cláusula penal: não passa do valor da obrigação principal e o juiz pode reduzir a multa excessiva, art. 413).' },
  { chave: 'dias_sem_imovel', grupo: 'rotina', rotulo: 'Contrato sem imóvel é apagado depois de (dias)', tipo: 'inteiro', padrao: 7, min: 1, max: 90,
    explica: 'Contrato sem imóvel e sem boleto é apagado sozinho depois deste prazo.', consequencia: 'Só muda o prazo.', lei: 'Sem lei: rotina.' },
  { chave: 'meses_depois_de_alugar', grupo: 'rotina', rotulo: 'Etiqueta "alugado há pouco: veja se ficou conta nossa" por (meses)', tipo: 'inteiro', padrao: 2, min: 0, max: 12,
    explica: 'Nas contas do imóvel, lembra de contas do período vago até este número de meses depois da entrada.', consequencia: 'Só muda a etiqueta.', lei: 'Sem lei: rotina.' },
  { chave: 'dias_passado', grupo: 'rotina', rotulo: 'Aviso: data de pagamento de mais de (dias) atrás', tipo: 'inteiro', padrao: 90, min: 1, max: 3650,
    explica: 'Avisa antes de salvar (costuma ser ano digitado errado).', consequencia: 'Só muda o aviso.', lei: 'Sem lei: rotina.' },
  { chave: 'dias_futuro', grupo: 'rotina', rotulo: 'Aviso: entrada do inquilino a mais de (dias) no futuro', tipo: 'inteiro', padrao: 60, min: 1, max: 3650,
    explica: 'Avisa antes de salvar o contrato.', consequencia: 'Só muda o aviso.', lei: 'Sem lei: rotina.' },
  // registro de acessos da nuvem (mutirão 3000, 2ª rodada): quem baixou o banco, abriu anexos, mandou e-mail, ligou o programa do PC
  { chave: 'dias_registro_acessos', grupo: 'rotina', rotulo: 'Registro de acessos da nuvem: guardar por (dias)', tipo: 'inteiro', padrao: 180, min: 30, max: 730,
    explica: 'O servidor da nuvem anota quem baixou o banco inteiro, abriu ou anexou arquivos, baixou backups, mandou e-mail, mexeu na ficha pela internet e ligou o programa do PC (com a data, o endereço de internet e o tamanho). O administrador vê em Sistema → Acessos. Depois deste prazo, a anotação é apagada sozinha. Ex.: 180 dias → o acesso de 17/11/2026 sai em 16/05/2027.',
    consequencia: 'Prazo maior ajuda a descobrir um vazamento antigo, mas guarda mais dados das pessoas da equipe (e-mail e endereço de internet); prazo menor apaga antes. Vale na próxima faxina da noite.',
    lei: 'Marco Civil da Internet (Lei 12.965/2014), art. 15 (registros de acesso guardados por 6 meses); LGPD (Lei 13.709/2018), arts. 6º, III e X, 37 e 46 (registro das operações e segurança, guardando só o necessário).' },
  { chave: 'fora_do_padrao', grupo: 'rotina', rotulo: 'Aviso: aluguel, IPTU ou seguro diferente do anterior em mais de (%)', tipo: 'pct', padrao: 30, min: 1, max: 1000,
    explica: 'Ex.: seguro anterior de R$ 100,00 e novo de R$ 140,00 (40%) → avisa antes de salvar.', consequencia: 'Só muda o aviso.', lei: 'Sem lei: rotina.' },
];

const POR_CHAVE = new Map(DEFINICOES_REGRAS.map((x) => [x.chave, x]));
export const definicaoRegra = (chave) => POR_CHAVE.get(chave) || null;

const paraBusca = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/**
 * Busca da tela Regras do sistema (pedido do dono de 17/11): as chaves das regras cujo nome, explicação, consequência, lei ou
 * opções têm todas as palavras digitadas, sem ligar para acento nem maiúscula. Busca vazia: todas.
 * Ex.: "caucao reajuste" → as regras que falam da caução e do reajuste (como "A caução acompanha o reajuste").
 */
/** As regras da tela Regras do sistema (as com `fora` ficam em outra tela, ex.: a assinatura digital, na caixa do certificado). */
export const REGRAS_NA_TELA = DEFINICOES_REGRAS.filter((x) => !x.fora);

export function buscarRegras(termo) {
  const palavras = paraBusca(termo).split(/\s+/).filter(Boolean);
  return REGRAS_NA_TELA.filter((x) => {
    const texto = paraBusca([x.rotulo, x.explica, x.consequencia, x.lei, ...(x.opcoes || []).flat()].join(' '));
    return palavras.every((p) => texto.includes(p));
  }).map((x) => x.chave);
}

/** As regras do dono, fixas no código: o "padrão de fábrica" do sistema. */
export const PADRAO_SISTEMA = Object.freeze(Object.fromEntries(DEFINICOES_REGRAS.map((x) => [x.chave, x.padrao])));

const copia = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
export const mesmoValor = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

class ErroRegra extends Error {
  constructor(mensagem) { super(mensagem); this.name = 'ErroUsuario'; this.esperado = true; }
}

/** Confere e acerta o valor de uma regra (devolve o valor limpo ou lança erro com a mensagem para a tela). */
export function limparValorRegra(chave, valor) {
  const def = definicaoRegra(chave);
  if (!def) throw new ErroRegra(`Regra desconhecida: ${chave}`);
  const faixa = (n) => {
    if (def.min !== undefined && n < def.min) throw new ErroRegra(`${def.rotulo}: o mínimo é ${def.min}.`);
    if (def.max !== undefined && n > def.max) throw new ErroRegra(`${def.rotulo}: o máximo é ${def.max}.`);
    return n;
  };
  switch (def.tipo) {
    case 'opcao':
      if (!def.opcoes.some(([v]) => v === valor)) throw new ErroRegra(`${def.rotulo}: escolha uma das opções.`);
      return valor;
    case 'simnao': return valor === true || valor === 'sim' || valor === '1' || valor === 1;
    case 'indice': return valor ? String(valor).trim().slice(0, 40) : '';
    case 'inteiro': case 'pct': case 'dinheiro': {
      if (valor === null || valor === undefined || valor === '') {
        if (def.padrao === null) return null;
        throw new ErroRegra(`${def.rotulo}: informe um número.`);
      }
      const n = Number(valor);
      if (!Number.isFinite(n)) throw new ErroRegra(`${def.rotulo}: informe um número.`);
      if (def.tipo === 'inteiro' && !Number.isInteger(n)) throw new ErroRegra(`${def.rotulo}: informe um número inteiro.`);
      return faixa(def.tipo === 'pct' ? Math.round(n * 10000) / 10000 : Math.round(n));
    }
    case 'feriados': {
      const lista = Array.isArray(valor) ? valor : [];
      const ok = lista.map((x) => String(x).trim()).filter(Boolean);
      for (const x of ok) if (!/^(\d{4}-)?(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x)) throw new ErroRegra(`Feriado inválido: ${x}`);
      return [...new Set(ok)].sort();
    }
    case 'regua': {
      const passos = (Array.isArray(valor) ? valor : []).map((x) => ({ dias: Number(x && x.dias), passo: String((x && x.passo) || '').trim().slice(0, 120) }));
      for (const p of passos) {
        if (!Number.isInteger(p.dias) || p.dias < 0 || p.dias > 3650) throw new ErroRegra('Régua de cobrança: os dias vão de 0 a 3650.');
        if (!p.passo) throw new ErroRegra('Régua de cobrança: escreva o que fazer em cada passo.');
      }
      if (new Set(passos.map((p) => p.dias)).size !== passos.length) throw new ErroRegra('Régua de cobrança: dois passos com o mesmo número de dias.');
      return passos.sort((a, b) => a.dias - b.dias);
    }
    case 'dias': {
      const lista = (Array.isArray(valor) ? valor : []).map(Number);
      for (const n of lista) if (!Number.isInteger(n)) throw new ErroRegra(`${def.rotulo}: use só números inteiros (ex.: -3, 0, 3, 10).`);
      return [...new Set(lista.map(faixa))].sort((a, b) => a - b);
    }
    default: return valor;
  }
}

/**
 * Duas regras ficavam fora de "Regras do sistema" até 2026-11-13: o ressarcimento na NF (`d.ressarcimento_abate_nf`, em Empresas)
 * e a tolerância de dias do boleto (`config_banco.tolerancia_dias`, em Sistema → Banco). O valor antigo continua valendo enquanto
 * a regra nova não tem linha própria; ao salvar as regras, `salvarRegrasSistema` grava a linha e apaga o campo antigo.
 */
export function regrasAntigasDe(d) {
  const out = {};
  if (d && d.ressarcimento_abate_nf === true) out.ressarcimento_na_nf = true;
  const tol = d && d.config_banco && d.config_banco.tolerancia_dias;
  if (Number.isInteger(tol) && tol >= 0 && tol <= 30 && tol !== POR_CHAVE.get('tolerancia_boleto_dias').padrao) out.tolerancia_boleto_dias = tol;
  return out;
}

/** Valores escolhidos no banco ``d`` (só os diferentes do padrão), já conferidos: o que não passa na conferência vale o padrão. */
export function escolhasDe(d) {
  const out = regrasAntigasDe(d);
  for (const r of (d && Array.isArray(d.config_regras) ? d.config_regras : [])) {
    if (!r || !POR_CHAVE.has(r.chave)) continue;
    try { out[r.chave] = limparValorRegra(r.chave, r.valor); } catch { /* valor estragado: fica o padrão */ }
  }
  return out;
}

/** Todas as regras em uso no banco ``d``: padrão do sistema + o que o administrador escolheu. */
export const regrasDe = (d) => ({ ...copia(PADRAO_SISTEMA), ...escolhasDe(d) });

let emUso = { ...PADRAO_SISTEMA };
/**
 * Regras especiais (pedido do dono de 18/11/2026): grupos de regras com nome (ex.: "Regra especial A") que um contrato pode seguir
 * no lugar das regras do sistema. Só as regras que fazem sentido mudar de um contrato para outro entram (aluguel, garantia, valores
 * que vêm no Novo contrato, prazos de aviso, notificação e régua do inquilino); as da rotina da empresa (backup, banco, extrato,
 * dia de gerar boletos, anexos) e o ressarcimento na NF (escrituração, com o contador) valem sempre para todos.
 */
export const REGRAS_POR_CONTRATO = new Set([
  'reajuste_inicio', 'base_multa', 'proporcional', 'tarifa_padrao',
  ...DEFINICOES_REGRAS.filter((x) => x.grupo === 'garantia' || x.grupo === 'contrato').map((x) => x.chave),
  'regua_email_dias', 'notificacao_prazo_dias', 'notificacao_aviso_dias', 'notificacao_multa_alugueis',
  'antecedencia_seguro', 'antecedencia_vigencia', 'antecedencia_fiador', 'antecedencia_reajuste', 'dias_vermelho',
  'tolerancia_boleto_dias', // decisão de 24/11/2026: prazo do banco diferente por tipo de contrato
]);
export const podePorContrato = (chave) => REGRAS_POR_CONTRATO.has(chave);

/** Valores guardados de uma regra especial (tabela `perfis_regras`), conferidos: só as regras por contrato; o que estragou sai. */
export function valoresDoPerfil(p) {
  const out = {};
  for (const [k, v] of Object.entries((p && p.valores && typeof p.valores === 'object') ? p.valores : {})) {
    if (!REGRAS_POR_CONTRATO.has(k)) continue;
    try { out[k] = limparValorRegra(k, v); } catch { /* valor estragado: segue a regra do sistema */ }
  }
  return out;
}

let perfis = new Map(); // id da regra especial → { chave: valor } (só o que difere das regras do sistema)
let perfilDoContrato = new Map(); // id do contrato → id da regra especial (para quem só tem o contrato_id, como o boleto)

/** Passa a usar as regras do banco ``d`` (chamado por `normalizar` e ao salvar as regras). Sem banco: o padrão do sistema. */
export function usarRegras(d) {
  emUso = d ? regrasDe(d) : { ...PADRAO_SISTEMA };
  perfis = new Map((d && Array.isArray(d.perfis_regras) ? d.perfis_regras : []).map((p) => [p.id, valoresDoPerfil(p)]));
  perfilDoContrato = new Map((d && Array.isArray(d.contratos) ? d.contratos : []).filter((c) => c.perfil_regras_id).map((c) => [c.id, c.perfil_regras_id]));
}

/** Anota a regra especial de um contrato que acabou de ser gravado (`inserir`/`atualizar` de regras.js). */
export function lembrarContrato(c) {
  if (!c || !c.id) return;
  if (c.perfil_regras_id) perfilDoContrato.set(c.id, c.perfil_regras_id); else perfilDoContrato.delete(c.id);
}

/**
 * Regra especial que vale para ``x``: um contrato (ou o que o formulário tem, com `perfil_regras_id`) ou qualquer registro com
 * `contrato_id` (boleto, fiador, notificação). Null: regras do sistema.
 */
export function perfilDe(x) {
  if (!x || typeof x !== 'object') return null;
  const id = Object.prototype.hasOwnProperty.call(x, 'perfil_regras_id') ? x.perfil_regras_id : x.contrato_id ? perfilDoContrato.get(x.contrato_id) : null;
  return id && perfis.has(Number(id)) ? Number(id) : null;
}

/**
 * Valor em uso de uma regra. Com ``x`` (contrato, boleto ou outro registro do contrato), vale a regra especial do contrato quando
 * ela muda essa regra. Ex.: contrato na "Regra especial A" (proporcional pelos dias reais) → regra('proporcional', c) = 'dias_reais';
 * os outros contratos continuam com 'mes_30'.
 */
export function regra(chave, x) {
  if (x && REGRAS_POR_CONTRATO.has(chave)) {
    const p = perfis.get(perfilDe(x));
    if (p && chave in p) return p[chave];
  }
  return chave in emUso ? emUso[chave] : PADRAO_SISTEMA[chave];
}

/** Todos os valores de uma regra em uso (sistema e cada regra especial), ex.: para a janela da régua de cobrança. */
export const valoresEmUso = (chave) => [regra(chave), ...[...perfis.values()].filter((p) => chave in p).map((p) => p[chave])];

/**
 * Regras especiais do banco ``d`` em que ``chave`` difere das regras do sistema: [{ id, nome, valor }], para os textos de tela que
 * mostram o valor do sistema. Ex.: sistema com 5 dias e "Regra especial A" com 10 → [{ id: 1, nome: 'Regra especial A', valor: 10 }].
 */
export function especiaisDiferentes(d, chave) {
  if (!REGRAS_POR_CONTRATO.has(chave)) return [];
  return (d && Array.isArray(d.perfis_regras) ? d.perfis_regras : []).map((x) => ({ id: x.id, nome: x.nome, v: perfis.get(x.id) }))
    .filter((x) => x.v && chave in x.v && !mesmoValor(x.v[chave], regra(chave))).map((x) => ({ id: x.id, nome: x.nome, valor: x.v[chave] }));
}

/** Feriados da cidade num ano: datas "AAAA-MM-DD" (os "MM-DD" valem todo ano). */
export function feriadosLocais(ano) {
  return datasDoAno(regra('feriados_locais'), ano);
}

/** Dias sem atendimento nos bancos de um ano (regra `feriados_bancarios`, ex.: 31/12): só para o último dia de pagar em dia. */
export function diasSemBanco(ano) {
  return datasDoAno(regra('feriados_bancarios'), ano);
}

function datasDoAno(lista, ano) {
  return (lista || []).map((x) => (x.length === 5 ? `${ano}-${x}` : x)).filter((x) => x.startsWith(`${ano}-`));
}

// ---------------------------------------------------------------- arquivo das regras (baixar e carregar)
export const FORMATO_ARQUIVO_REGRAS = 'regras-imoveis-v1';

/** Conteúdo do arquivo das regras: todas as regras em uso (não só as mudadas), para recuperar mesmo se o padrão mudar. */
export const arquivoDasRegras = (d, salvoPor = '') => ({ formato: FORMATO_ARQUIVO_REGRAS, salvo_em: new Date().toISOString(), salvo_por: salvoPor, regras: regrasDe(d) });

/** Lê o arquivo das regras: devolve { chave: valor } conferido (regra desconhecida é ignorada; valor errado é recusado). */
export function lerArquivoDasRegras(texto) {
  let j;
  try { j = typeof texto === 'string' ? JSON.parse(texto) : texto; } catch { throw new ErroRegra('O arquivo não é um arquivo de regras do sistema.'); }
  if (!j || j.formato !== FORMATO_ARQUIVO_REGRAS || !j.regras || typeof j.regras !== 'object') throw new ErroRegra('O arquivo não é um arquivo de regras do sistema.');
  const out = {};
  for (const [k, v] of Object.entries(j.regras)) if (POR_CHAVE.has(k)) out[k] = limparValorRegra(k, v);
  return out;
}
