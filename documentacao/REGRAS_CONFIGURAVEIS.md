# Regras configuráveis — proposta (etapa 1, 2026-11-12)

> Trecho que saiu do lugar numa edição de 12/11 (pedaços de linhas da tabela com respostas antigas do dono; o que vale está na tabela abaixo e em `DECISOES.md`): | Fora: o dono trata em outra sessão  /  Fora: o dono trata em outra sessão  /  Fora: o dono trata em outra sessão  /  Fora: o dono trata em outra sessão  /  Sim: 30 meses, com o aviso ao lado do campo  /  B8 | Fiador + depósito de garantia | Opção existe na lista de garantias | Fica permitido | **Não proibir** (decisão do dono). Aviso ao lado: a LI art. 37 lista caução, fiança, seguro fiança e cessão de quotas; o depósito em dinheiro costuma ser tratado pelos tribunais como caução em dinheiro (art. 38, §2º), e aí fiador + depósito pode ser visto como duas garantias (art. 37, parágrafo único): risco de ter de devolver o depósito e de contravenção (art. 43, II) | Sim: permitido, com aviso  /  Pendente: é proibido (art. 38 §2º; cobrar além do permitido é contravenção, art. 43, I). Bloquear ou só avisar?  /  B2 | ~~Reserva quando o interessado desiste~~ | — | — | Tratado pelo dono em outra sessão: fora desta lista | —  /  Sim: aviso acima de 10%  /  Sim: padrão (1); a (2) aparece como sugestão, com a explicação da lei |

Objetivo: para vender o sistema a outros locadores, as regras hoje fixas no código viram opções escolhidas pelo
administrador. **O padrão de cada opção é o comportamento de hoje**: nada muda nos dados até alguém escolher outra coisa.
**Estado (2026-11-12): aprovado e programado** (tela Sistema → Regras do sistema, `config-regras.js`). O dono aprovou tudo
com as explicações e com edição; B4 só avisa (não bloqueia). Ficaram fixos, com o motivo em `DECISOES.md`: A7 (prorrogação; só os
feriados da cidade são configuráveis, A8), A13 (boleto do C6), B1, B3 e B7. B2 e C3–C6 ficam com outras sessões.

Legenda: **[S]** = seleção (lista de opções), **[C]** = campo aberto (número/texto), **[E]** = já existe por contrato
(a configuração passa a ser só o valor que vem preenchido no "Novo contrato").
Leis: LI = Lei do Inquilinato (8.245/91); CC = Código Civil; CDC = Código de Defesa do Consumidor.

**Regra da tela (dono, 2026-11-12):** toda opção aparece com a explicação, a consequência de cada escolha, se é legal ou
não e o artigo da lei. O sistema avisa, mas não proíbe as escolhas do administrador.

> Não é parecer jurídico: os fundamentos são para orientar a escolha; para vender o sistema, vale um advogado revisar
> os textos de ajuda das opções.

## A. Aluguel e cobrança

| # | Regra | Hoje (exemplo) | Opções | Padrão recomendado e por quê | Aprovado? |
|---|---|---|---|---|---|
| A1 | Mês do reajuste | O mês de entrada conta como 1º mês, qualquer dia. Entrada 20/03/2026 → aluguel de 03/2027 já corrigido (R$ 2.000,00 + 4,50% = R$ 2.090,00) | [S] (1) mês de entrada é o 1º (hoje); (2) entrada depois do dia 1º: 1º mês é o seguinte (aluguel de 04/2027); (3) a partir do dia exato (março proporcional: 19 dias velhos + 12 novos) | (1). Lei 10.192/2001, art. 2º, §1º: reajuste com menos de 1 ano é nulo. Na (1) os dias 01 a 19/03/2027 já pagam o novo valor, poucos dias antes de 1 ano: risco pequeno (centavos), mas existe; a (2) é a mais segura e a (3) a mais exata. Recomendo manter a (1) como padrão (o dono já usa) e deixar a (2) para quem quiser zero risco | |
| A2 | Índice do reajuste | Escolhido em cada contrato (IGP-M, IPCA, INPC, IGP-DI do Banco Central; IVAR digitado) | [E] índice que vem preenchido no Novo contrato | Em branco (escolher sempre). LI art. 17/18: índice é livre, mas tem que estar no contrato; IPCA é o mais aceito hoje (IGP-M teve picos de 30% em 2021) | |
| A3 | Bonificação (desconto) por pontualidade | Aluguel R$ 2.000,00 com 10% → R$ 1.800,00 se pago até o vencimento; atrasado paga R$ 2.000,00 + multa e juros | [S] usar bonificação: sim (hoje) / não; [C] % que vem preenchido (em branco); [C] limite máximo do % (aviso acima de X%) | Sim, com aviso acima de 10%. Risco: alguns tribunais estaduais já trataram desconto + multa como "multa dobrada" (multa disfarçada). O STJ aceitou os dois juntos (REsp 1.745.916, 2019, caso de escola). Fica mais seguro com desconto moderado (até 10%) e o contrato chamando de bonificação, como já está | |
| A4 | Multa por atraso | 2% (vem preenchido no Novo contrato, muda por contrato). Boleto R$ 2.000,00 → multa R$ 40,00 | [E] % padrão: 0 a 10 | 2% (hoje). O CDC (limite de 2%) em regra não vale para aluguel, e a Lei de Usura (Dec. 22.626/33, art. 9º) aceita até 10%; mas o juiz pode reduzir multa exagerada (CC art. 413). 2% é o mais seguro e é o que o banco já usa | |
| A5 | Juros por atraso | 1% ao mês, contado por dia e truncado como no banco. R$ 2.000,00, 10 dias → R$ 0,66 × 10 = R$ 6,60 | [E] % ao mês padrão | 1% (hoje). CC art. 406 e Lei de Usura: até 1% ao mês é o limite seguro com pessoa física | |
| A6 | Sobre o que incidem multa e juros | Sobre o boleto cheio (aluguel cheio + IPTU + seguro + tarifa), menos reserva e FCI | [S] boleto cheio (hoje) / só o aluguel cheio | Boleto cheio (hoje). IPTU e seguro são encargos do locatário (LI art. 23, I e art. 25), então o atraso deles também tem mora; o contrato precisa dizer isso (conferir com a sessão do contrato) | |
| A7 | Vencimento em sábado, domingo ou feriado | Vence sáb 10/10/2026, 12/10 feriado: em dia até ter 13/10; pago qua 14/10 = 4 dias de atraso | [S] próximo dia útil sem multa (hoje) / sem prorrogação | Próximo dia útil (hoje). CC art. 132, §1º: prazo que vence em feriado vai para o dia útil seguinte; é também o que o banco faz | |
| A8 | Feriados municipais/estaduais | Só feriados nacionais | [C] lista de feriados locais da cidade de cada empresa | Vazio (hoje). O banco segue os feriados da praça de pagamento; para outra cidade, cadastrar os dela | |
| A8b | Dias sem atendimento nos bancos (`feriados_bancarios`, 07/12/2026, melhoria 14; da empresa toda) | Vazio: só feriados nacionais e locais | [C] lista de dias, "31/12" (todo ano) ou "10/02/2027" (só naquele ano) | Vazio (como sempre foi). Muda só o último dia para pagar em dia (`C.limitePagamento`, `diasSemBanco`), nunca os outros prazos em dias úteis. Ex.: com "31/12", o boleto que vence na quinta 31/12/2026 fica em dia até segunda 04/01/2027. Comunicado anual da FEBRABAN; CC art. 132, §1º. Confirmar com o banco (C6) antes de pôr uma data | Feito (07/12, #466) |
| A9 | Cálculo do proporcional (entrada e saída) | Mês comercial de 30 dias (decisão do dono, 17/11/2026): dia 31 não conta, o último dia do mês completa 30. Aluguel R$ 2.000,00: entrada 15/02 = 16/30 = R$ 1.066,67; saída 27/02 = 27/30; saída 28/02 = mês inteiro; entrada 31/01 = 1/30 | [S] mês comercial de 30 dias (padrão) / dias reais do mês (14/28 = R$ 1.000,00) | Não há lei; o mês comercial é a prática do mercado e tira os saltos (antes, 30 só como divisor: 27/02 pagava 27/30 e 28/02 o mês inteiro). IPTU e FCI continuam pelos dias reais | Feito em 17/11/2026 |
| A10 | O aluguel do mês vence no mês seguinte | Sim por padrão (aluguel de julho vence em agosto) | [E] padrão sim/não | Sim (hoje). LI art. 20: cobrar o aluguel adiantado é proibido (salvo sem garantia, art. 42, ou temporada) e é contravenção (art. 43, III); vencer depois do mês usado evita o problema | |
| A11 | Tarifa do boleto cobrada do inquilino | Em branco (só se digitar no contrato) | [E] valor padrão | R$ 0,00 (hoje). Tribunais divergem sobre repassar a tarifa bancária; só com cláusula expressa no contrato | |
| A12 | Dia de gerar os boletos | A partir do dia 20, os do próprio mês (que vencem no mês seguinte) | [C] dia 1 a 28 | 20 (hoje). Regra só de rotina, sem lei | |
| A13 | Boleto no C6: como sai | Valor cheio com desconto da bonificação até o vencimento | [S] cheio com desconto (hoje) / já bonificado | Cheio com desconto (hoje): o próprio boleto mostra que é desconto e não multa, o que ajuda contra a tese da "multa dobrada" (A3) | |
| A14 | Ressarcimento de condomínio na NF (13/11/2026; antes ficava em Empresas) | NF com o aluguel cheio e o ressarcimento como gasto do imóvel. Aluguel R$ 1.215,00 e fundo de obras R$ 150,00 → NF de R$ 1.215,00 | [S] `ressarcimento_na_nf`: não (hoje) / sim (NF de R$ 1.065,00, sem contar de novo como gasto) | Não (hoje). Forma de escriturar: confirmar com o contador. Ao mudar, os boletos em aberto com ressarcimento seguem a regra nova | Feito (dono: "corrija") |

## B. Reserva, garantia e FCI

| # | Regra | Hoje (exemplo) | Opções | Padrão recomendado e por quê | Aprovado? |
|---|---|---|---|---|---|
| B1 | Reserva de ficha reprovada | Sempre devolvida (alerta até registrar a devolução) | Fixo, sem opção | Devolver sempre: não houve contrato, ficar com o dinheiro é enriquecimento sem causa (CC art. 884). **Não recomendo deixar configurável** | |
| B2 | Reserva quando o interessado desiste | Não há tratamento no sistema (a ficha só tem aprovada/reprovada) | [S] devolver tudo / reter um valor ou % (só se o recibo da reserva disser isso por escrito) | **Feito em 2026-11-13: devolver tudo, situação "Desistiu" (DECISOES.md).** Devolver tudo (a regra do dono). Para reter, a reserva teria de ser "arras" escritas (CC arts. 418 a 420) e, com consumidor, perda total pode ser abusiva (CDC art. 51). Precisa de nova situação "Desistiu" na ficha | |
| B3 | Em qual aluguel a reserva abate | No mês marcado ou, em branco, no 1º aluguel (depois da carência) | [S] 1º aluguel (hoje) / não abater (devolver à parte) | 1º aluguel (hoje). Sem lei | |
| B4 | Caução: quantos aluguéis | Escolhido em cada contrato, sem limite | [E] padrão 1, 2 ou 3; **barrar acima de 3** | 3, com bloqueio acima de 3. LI art. 38, §2º: caução em dinheiro não pode passar de 3 meses de aluguel | |
| B5 | Caução: base do cálculo | Aluguel com bonificação. 3 × R$ 1.800,00 = R$ 5.400,00 | [S] bonificado (hoje) / cheio (3 × R$ 2.000,00 = R$ 6.000,00) | Bonificado (hoje): se um juiz entender que o aluguel de verdade é o pago em dia, os R$ 6.000,00 passariam do limite de 3 meses (art. 38) | |
| B6 | Caução acompanha o reajuste | Sim: a diferença vira boleto à parte ou depósito | [S] sim (hoje) / não | Sim (hoje), sempre dentro do limite de 3 aluguéis corrigidos | |
| B7 | Correção da caução na devolução | Pela poupança | Fixo | Poupança (hoje). LI art. 38, §2º: depositada em poupança, rendimento é do inquilino | |
| B8 | Mais de uma garantia ("Fiador + depósito") | Opção existe na lista de garantias | [S] permitir / não permitir | **Não permitir**. LI art. 37, parágrafo único: é proibida mais de uma garantia no mesmo contrato; exigir duas é contravenção penal (art. 43, II). Recomendo esconder essa opção por padrão (contratos que já têm continuam) | |
| B9 | FCI (fundo de conservação) | Em branco = não cobra; % do aluguel bonificado; índice escolhido | [E] % e índice padrão | Em branco (hoje). Não há lei própria; o risco é ser visto como segunda garantia (art. 37): o contrato já diz que não é garantia e só paga danos | |

## C. Contrato e saída

- **Pintura na saída: vida da pintura** (`pintura_vida_meses`, padrão 48 meses desde 24/11/2026, advogado; era 36). Vistoria de entrada com "Pintura nova na entrada" = Sim → sugere o orçamento inteiro; Não → orçamento × (vida − meses de moradia) ÷ vida, mínimo zero (ex.: R$ 2.400,00, 24 meses → R$ 1.200,00; com 36, 12 meses → R$ 1.600,00); outro orçamento do inquilino só antes da devolução das chaves; vistoria antiga sem a resposta → sem sugestão, com aviso. Só sugestão (janela dos reparos, `K.sugestaoPintura`); a equipe muda o valor. Lei 8.245/91, art. 23, III.

| # | Regra | Hoje (exemplo) | Opções | Padrão recomendado e por quê | Aprovado? |
|---|---|---|---|---|---|
| C1 | Prazo padrão do contrato residencial | Em branco (digitado) | [E] meses padrão | 30 meses. LI art. 46: com 30 meses ou mais, no fim o locador pode retomar sem motivo; com menos, o contrato prorroga e só se retoma em casos da lei ou depois de 5 anos (art. 47) | |
| C2 | Prazo padrão do contrato comercial | Em branco | [E] meses padrão | Em branco. LI art. 51: com 5 anos ou mais (somando contratos), o inquilino ganha direito à renovação na Justiça; o locador decide | |
| C3 | Multa por sair antes do fim | No texto do contrato: residencial 3 aluguéis proporcional ao tempo que falta; comercial 10% proporcional | [S] nº de aluguéis + sempre proporcional | 3 aluguéis, proporcional. LI art. 4º: tem que ser proporcional ao tempo que falta; sem multa se o inquilino for transferido pelo emprego (aviso de 30 dias). Ex.: contrato de 30 meses, sai no mês 20 → 3 × R$ 2.000,00 × 10/30 = R$ 2.000,00. **Texto do contrato é da outra sessão**: aqui só o valor | |
| C3b | Base da multa da saída antecipada depois de renovação (`multa_saida_base_renovacao`, 07/12/2026; vale por contrato) | Antes: prazo todo desde o início | [S] só o prazo da última renovação / prazo todo | Só o prazo da renovação (decisão do dono, 07/12). LI art. 4º; CC art. 413; sem posição firme nos tribunais (TJRS usou o prazo todo). Ex.: aluguel R$ 2.000,00, multa de 3 aluguéis, 30 + 24 meses, sai faltando 12 → R$ 3.000,00 (prazo todo R$ 1.333,33); renovado por prazo indeterminado → sem multa antecipada; a troca de titular não é renovação. Pesquisa em `MULTA_SAIDA_RENOVACAO.md` | Feito (07/12, #473) |
| C4 | Aviso prévio de saída | 30 dias, no texto do contrato. Desde 24/11 a data do aviso é gravada (`contratos.aviso_saida_data`, `aviso_saida_sem`) e a multa pela falta do aviso é sugerida no cálculo final pela regra `falta_aviso_saida` (padrão proporcional aos dias que faltaram; com a multa da saída antecipada, vale a maior). Ex.: aluguel R$ 1.800,00, aviso 15 dias antes → R$ 900,00 | [C] dias; [S] proporcional / mês inteiro | 30 dias. LI art. 6º (prazo indeterminado: mínimo 30 dias) | Feito (multa, 24/11) |
| C5 | Honorários de advogado na cobrança (24/11: `honorarios_percentual`, padrão 10%, e `honorarios_dias_atraso`, padrão 30: só no acordo e no cálculo final, sobre os boletos com mais de 30 dias, com aviso e advogado de fato) | 25% no texto do residencial (até 24/11) | [C] % | **Até 20%**: na cobrança judicial o juiz fixa de 10% a 20% (CPC art. 85, §2º); 25% pode ser visto como abusivo. Texto da outra sessão | |
| C6 | Prazo da vistoria de saída | 72 h úteis (residencial), 48 h (comercial), no texto | [C] horas | Mantém. Sem lei | |
| C7 | Seguro contra incêndio pelo inquilino | Sim (por conta do inquilino, padrão) | [E] padrão | Inquilino (hoje). LI art. 22, VIII: é do locador, salvo cláusula expressa passando ao inquilino, que o contrato tem | |
| C8 | IPTU pelo inquilino | Sim (padrão), proporcional aos dias ocupados | [E] padrão | Inquilino (hoje). LI art. 22, VIII e art. 25: pode passar ao inquilino por contrato | |

## D. Régua de cobrança e prazos de rotina

| # | Regra | Hoje | Opções | Padrão recomendado e por quê | Aprovado? |
|---|---|---|---|---|---|
| D1 | Régua de cobrança | 1 dia: e-mail; 10 dias: ligar; 30 dias: avaliar negativação (só aviso) | [C] dias e texto de cada passo; incluir/tirar passos | Hoje. Cobrar sem constranger ou ameaçar (CDC art. 42). Negativar: o órgão avisa o devedor antes (CDC art. 43, §2º; Súmula 359 do STJ) e a LGPD permite usar os dados para proteger o crédito (art. 7º, X) | |
| D2 | Documentos da ficha reprovada | Apagados 3 meses depois | [C] meses (1 a 12) | 3 meses (hoje). LGPD art. 6º, III e arts. 15/16: guardar só o tempo necessário | |
| D2b | Link da ficha pela internet sem resposta vira alerta (14/11/2026, `dias_ficha_parada`) | Depois de 2 dias, com o botão "Lembrar" | [C] dias (1 a 7; o link vale 7) | 2 (pedido do dono). Rotina: só muda o alerta | Sim |
| D2c | Arquivo impresso: pasta física de cada inquilino (15/11/2026, `arquivo_impresso`) | Ligado: etapa "Montar a pasta física" na entrada e na saída, avisos de documento novo e de arquivo trocado, lista em Sistema | [C] Sim / Não (Não = etapa simples "Arquivo físico" na saída, como antes) | Sim (decisão do dono). Código Civil, art. 205 (10 anos); LGPD, arts. 6º, III, e 46 | Aprovado |
| D2d | Compactar anexos (16/11/2026, `compactar_anexos`) | Ligado: foto e PDF escaneado são compactados ao anexar, sem guardar o original; PDF com texto ou assinado não muda; documento do link da ficha é compactado depois da conferência (guardada na ficha); botão em Sistema para os já anexados | [C] Sim / Não (Não = guarda como chegou) | Sim (decisão do dono). Sem lei; assinatura digital nunca é mexida (MP 2.200-2/2001, Lei 14.063/2020) | Aprovado |
| D2e | Assinatura digital dos recibos e termos (21/11/2026, `assinatura_digital`) | (Liga e desliga na caixa do certificado, Sistema → Empresas, desde 22/11; fora da tela das regras.) Ligada: "Enviar para assinar" em cada recibo, termo e notificação; o programa do PC assina com o e-CNPJ A1 da ANK (página final "Assinatura digital"); o e-mail da etapa só leva o assinado; o Painel avisa a fila parada (PC desligado) | [C] Sim / Não | Não até o certificado estar instalado no PC (parte 4). MP 2.200-2/2001, art. 10; Lei 14.063/2020, art. 4º, III; Código Civil, arts. 47, 319 e 320 | Aprovado |
| D2e | Régua de cobrança por e-mail (16/11/2026, `regua_email_dias` e `regua_envio`) | Prepara o e-mail de cada boleto em aberto 3 dias antes, no dia e com 3 e 10 dias de atraso (cobrança de atraso só depois dos 3 dias úteis do banco), na lista Boletos → E-mails da régua (botão no alto da tela Boletos; até 17/11/2026 ficava em Financeiro); nada é enviado sozinho | [C] Dias (lista; vazia = não prepara) / Sim ou Não para o botão de envio pelo Gmail (todas as caixas desmarcadas; "Enviar os selecionados" mostra a lista final e pede confirmação) | -3, 0, 3, 10 e Não (decisão do dono). CDC, art. 42 | Aprovado |
| D2f | Lixeira dos anexos apagados (17/11/2026, `dias_lixeira_anexos`) | 30 dias na lixeira da nuvem (apagado ou trocado por outro de mesmo nome) e em "Apagados na nuvem" na pasta do backup seguro (cópia aberta, site e programa do PC) | [C] dias (1 a 365) | 30 (o prazo que já valia na nuvem). LGPD art. 6º, III e art. 46 | Mutirão 3000 (itens 24 e 28) |
| D2g | Cópias de cada hora no backup seguro (17/11/2026, `dias_copias_backup`) | A 1ª cópia de cada hora com gravação fica 2 dias em `copias-por-hora` (a do dia continua igual) | [C] dias (1 a 30) | 2. LGPD art. 46 | Mutirão 3000 (item 29) |
| D2h | Leitura dos relógios obrigatória na vistoria (17/11/2026, `leitura_relogios_obrigatoria`; mutirão 3000, venda 49) | Obrigatória: a vistoria de entrada, a de saída e o cálculo final só salvam com a leitura de cada relógio do contrato (o que está "Não tem" fica de fora). Ex.: vistoria de saída em 30/11/2026 sem a leitura da água → "Informe a leitura do relógio de água" | [S] sim (hoje) / não (a leitura pode ficar em branco; a etapa "Contas" da saída fecha só com a titularidade) | Sim (hoje). A lei não obriga, mas a leitura é a prova do consumo: o inquilino paga a água, a luz e o gás que consumir (LI art. 23, VIII) e quem cobra precisa provar (CPC art. 373, I). Sem ela, conta que chegar depois da entrega das chaves fica difícil de cobrar | Feito em 17/11/2026 (padrão igual ao de hoje) |
| D3 | Pagamento adiantado na conciliação do banco | Liga entrada a boleto que vence até 45 dias depois | [C] dias | 45 (hoje). Rotina | |
| D3b | Tolerância para casar a entrada com o boleto (13/11/2026; antes ficava em Sistema → Banco) | Entrada com o valor em dia creditada até 3 dias **úteis** depois do último dia para pagar ainda conta como em dia (decisão de 24/11/2026: dias úteis, como o sistema já contava). Ex.: vence no sábado 10/10/2026, 12/10 é feriado → último dia para pagar 13/10 → em dia até 16/10/2026. O mesmo número vale na sugestão do extrato, no botão "É o pagamento do boleto" e no início da cobrança de atraso da régua por e-mail. Pode mudar por regra especial (24/11/2026): ex.: "Comercial" com 6 e os demais com os 3 da empresa; cada boleto segue a do seu contrato | [C] `tolerancia_boleto_dias`: 0 a 30 dias úteis (também por contrato) | 3 (hoje). Rotina | Feito (dono: "corrija"; 24/11: dias úteis e o mesmo número nos três lugares) |
| D4 | Movimentação do banco sem destino vira alerta | Depois de 7 dias | [C] dias | 7 (hoje). Rotina | |
| D5 | Extrato "recente" no fechamento do mês | Buscado há até 7 dias | [C] dias | 7 (hoje). Rotina | |
| D6 | Antecedência dos alertas de seguro e de fim do contrato | 60 dias | [C] dias (cada um) | 60 (hoje). Contrato comercial com direito a renovação: a ação tem de entrar entre 1 ano e 6 meses antes do fim (LI art. 51, §5º); sugerir 365 dias para esses | |
| D6b | Antecedência dos outros alertas com prazo (13/11/2026) | IPTU do proprietário 15 dias; fim do vínculo do fiador 60 dias; reajuste 1 mês; uso da reserva 1 mês | [C] cada um (`antecedencia_iptu`, `antecedencia_fiador`, `antecedencia_reajuste` 0–3 meses, `antecedencia_reserva`) | Hoje. Rotina. Editáveis também na tela dos alertas (Painel → Alertas → Editar, coluna "Aparece"), junto com os de D6 (`ANTECEDENCIA_ALERTA`, `regras.js`) | |
| D6c | Inadimplência em vermelho e alerta da titularidade das contas (16/11/2026) | Vermelho a partir de 5 dias de atraso; titularidade de 30 dias antes a 180 dias depois da saída | [C] dias (`dias_vermelho`, `titularidade_dias_antes`, `titularidade_dias_depois`) | Hoje. Rotina (antes eram números fixos em `regras.js`) | |
| D7 | Contrato sem imóvel é apagado | Depois de 7 dias | [C] dias | 7 (hoje). Rotina | |
| D8 | Etiqueta "alugado em X: veja se ficou conta nossa" | Até 2 meses depois da entrada | [C] meses | 2 (hoje). Rotina | |
| D9 | Avisos antes de salvar | Pagamento de mais de 90 dias atrás; data até 60 dias no futuro; IPTU/seguro 30% fora do anterior | [C] cada número | Hoje. Rotina | |
| D10 | Registro de acessos da nuvem (17/11/2026, `dias_registro_acessos`) | Guardado 180 dias: quem baixou o banco, abriu/anexou/apagou arquivos, baixou backups, mandou e-mail, mexeu na ficha pela internet e ligou o programa do PC (tela Acessos, só administrador) | [C] dias (30 a 730) | 180. Marco Civil da Internet, art. 15 (6 meses); LGPD arts. 6º, 37 e 46: guardar o registro das operações, mas só pelo tempo necessário (tem e-mail e endereço de internet da equipe) | Feito (mutirão 3000) |
| D11 | Notificação ao inquilino (17/11/2026, `notificacao_prazo_dias`, `notificacao_aviso_dias`, `notificacao_multa_alugueis`) | Prazo padrão de 10 dias úteis (17/11/2026 → 02/12/2026); lembrete 3 dias úteis antes e no dia; multa sugerida de 1 aluguel (o administrador digita o valor) | [C] dias (1 a 90), dias (0 a 15), aluguéis (0 a 3) | Código Civil, art. 397, parágrafo único (notificação constitui em mora) e arts. 408 a 413 (multa não passa da obrigação; a excessiva pode ser reduzida); Lei 8.245/91, arts. 9º, II, e 23 | Feito |
| D13 | Horário comercial para falar com inquilinos e fiadores (25/11/2026, `inicio_expediente_hora`, `fim_expediente_sabado_hora`, com `fim_expediente_hora`) | Segunda a sexta 8h–18h e sábado 8h–12h; fora disso, o e-mail ao inquilino ou fiador pergunta "Agendar para <próximo horário>" ou "Enviar agora mesmo". Ex.: sexta 21h30 → sábado 8h; sábado 13h → segunda 8h | [C] horas | 8, 18 e 12 (decisão do dono; 0 no sábado = sem expediente). Rotina; lei: sem lei que proíba, boa prática (Código Civil, art. 187) | Feito |
| D12 | Fim do horário comercial (24/11/2026, `fim_expediente_hora`; desde 25/11 também o fim do horário comercial de segunda a sexta, D13) | 18h: prazo dado a alguém depois desse horário conta do dia seguinte. Ex.: link de 7 dias criado às 21h45 de 24/11 → até 02/12 (às 10h → até 01/12) | [C] hora | 18 (decisão do dono). Rotina | Feito |

## Fora desta lista (de propósito)
- Impostos (PIS/COFINS, IRPJ, CSLL, mínimo de R$ 10,00 da guia): dependem do regime da empresa; viram configuração quando o
  sistema for vendido, em outra etapa.
- Numeração das NFs, juros truncados como no banco, regras da troca de titular: são regras de funcionamento, não de escolha.

## Etapa 2 (só depois da aprovação)
Tabela nova em `TABELAS` (ex.: `config_regras`, só administrador grava), lida pelas regras com padrão igual ao de hoje,
tela em Empresas ou Sistema, testes em `tests/`, `DECISOES.md` e `REGRAS_TEXTO` atualizados. Itens C3–C6 entram no
contrato como campos que o texto do modelo usa; isso precisa ser combinado com a sessão que revisa o contrato.

## Reserva e termo de aceite (24/11/2026)

Grupo novo em Regras do sistema (`grupo: 'reserva'`, `config-regras.js`). Todas são da empresa toda (não entram em `REGRAS_POR_CONTRATO`:
a ficha ainda não tem contrato). O aceite pelo link guarda as condições do dia (`fichas.aceite_reserva.condicoes`): mudar a regra só vale
para os termos aceitos depois.

| Chave | Regra | Padrão | Exemplo | Lei |
|---|---|---|---|---|
| `reserva_retencao_pct` | Desistência depois do depósito: a empresa fica com (%) | 100 | Reserva de R$ 500,00 → fica tudo, nada é devolvido; com 40%, fica R$ 200,00 e devolve R$ 300,00. Risco: o juiz pode reduzir (CC art. 413; CDC art. 51, IV); decisões costumam aceitar 10% a 25%. O termo avisa em destaque antes do aceite e do pagamento | CC arts. 418, 420 e 413; CDC art. 51, IV |
| `reserva_dias_arrependimento` | Dias para desistir com devolução total (do depósito) | 0 | 0: nenhum. Com 7: depósito em 10/12/2026 → até 17/12/2026. O dono entende que não é compra fora do estabelecimento (o interessado vê o imóvel); há decisões isoladas aplicando o art. 49 | CDC art. 49 |
| `reserva_dias_uteis_documentos` | Prazo dos documentos (do depósito; o nome ficou o antigo) | 7 (antes 3 dias úteis; advogado e dono, 24/11) | Depósito em 02/12/2026 → até 09/12/2026 | CC art. 421 (o combinado) |
| `reserva_documentos_dias_corridos` | O prazo dos documentos é em dias corridos? (24/11) | Sim (Não = dias úteis; guardado no aceite como `documentos_corridos`) | Termo aceito sem a marca conta em dias úteis | CC art. 421 |
| `reserva_dia_aviso_documentos` | Dia do 1º aviso à equipe sobre os documentos (24/11) | 4 (corrido ou útil como o prazo; vale para todas as fichas, não é guardado no aceite; em fim de semana ou feriado passa ao dia útil seguinte, 25/11) | Depósito em 02/12/2026 → 4º dia, domingo 06/12 → aviso em 07/12 | Rotina |
| `reserva_dias_validade` | A reserva segura o imóvel por (dias) | 7 | Até 17/12/2026 | CC art. 421 |
| `reserva_dias_uteis_devolucao` | Prazo da devolução (dias úteis da decisão) | 2 (antes 5; advogado, 24/11) | Reprovada em 08/12/2026 → até 10/12/2026 | CDC art. 49, parágrafo único; CC art. 418 |
| `reserva_dias_reapresentacao` | Ficha reaberta: prazo para reapresentar os documentos (25/11) | 3 dias corridos | Reaberta em 07/12/2026 → até 10/12/2026 (só guia: nada se cancela sozinho) | Rotina |

## Regras especiais por contrato (18/11/2026)

Pedido do dono: alguns contratos fogem do habitual. Em Regras do sistema → **Regras especiais** o administrador cria grupos com nome
(ex.: "Regra especial A", "Regra 15 dias") e, no cadastro do contrato, o campo **Regras deste contrato** escolhe "Regras do sistema"
ou uma delas (só aparece quando existe alguma). No Novo contrato, o aviso do topo deixa preencher os valores com os da regra escolhida.

- Cada regra especial guarda só o que difere das regras do sistema; o resto acompanha as do sistema, mesmo se mudarem depois.
- Podem mudar por contrato (`REGRAS_POR_CONTRATO`, `config-regras.js`): reajuste, base da multa, proporcional, base da multa da saída depois de renovação (`multa_saida_base_renovacao`, 07/12), todo o grupo Garantia e FCI,
  todo o grupo Novo contrato, régua de e-mail ao inquilino, prazos e multa da notificação, avisos de seguro, fim do contrato, fiador e
  reajuste, e o vermelho da inadimplência. Ficam da empresa toda: feriados, dia de gerar boletos, ressarcimento na NF (escrituração,
  com o contador), régua de cobrança (lista de passos), banco e extrato, backup, anexos, fichas e registros.
- Exemplo: Regra especial A com proporcional pelos dias reais. Entrada em 15/02/2027, aluguel R$ 1.800,00: contrato na regra A paga
  14/28 = R$ 900,00; os outros 16/30 = R$ 960,00.
- Troca de titular leva a regra do contrato anterior. Excluir a regra especial volta os contratos dela às regras do sistema
  (boletos já gerados não mudam). Tabela `perfis_regras` (só o administrador grava, `SO_ADMIN` do cofre). Testes: `tests/regras-especiais.test.mjs`.
