// Texto das regras de negócio do sistema, para o botão "Baixar regras do sistema (TXT)" em Sistema.
// Ao mudar uma regra de negócio, atualize aqui também (e em documentacao/DECISOES.md). Este texto descreve o PADRÃO do sistema;
// o botão acrescenta no fim as regras em uso hoje (textoDasRegrasEmUso, telas/regras-sistema.js), com o que o administrador mudou.
export const REGRAS_TEXTO = `REGRAS DO SISTEMA - ADMINISTRAÇÃO DE IMÓVEIS

1. FORMATOS
- Dinheiro é guardado em centavos inteiros. Datas aparecem como dia/mês/ano. Mês de referência = o mês do aluguel ou da conta (ex.: 10/2026).
- Empresas: as cadastradas em Empresas. Cada imóvel tem um percentual entre elas, usado para dividir as NFs. Nos documentos do inquilino (contrato, vistoria, recibo, carta, e-mails) aparece como locadora só a empresa marcada em "Assina os documentos do inquilino" (sem nenhuma marcada, as empresas do imóvel).
- CPF e CNPJ são conferidos pelos dígitos, só como ajuda: se falhar, avisa, mas não é grave.

2. CONTRATO
- O contrato liga o inquilino ao imóvel (a mesma pessoa pode ter vários contratos). O imóvel é escolhido só no "Novo contrato" e é obrigatório.
- O prazo conta da "Data de vigência inicial": término = mesma data, X meses depois (ex.: 05/01/2026 + 30 meses = 05/07/2028).
- Renovação com nova data de término: o fim e o prazo do contrato passam a ser os da renovação (ex.: 05/03/2024 + 30 meses = 05/09/2026, renovado até 05/09/2028 → 54 meses). Editar o cadastro não volta o fim; o prazo de um contrato renovado muda só por outra renovação. Na troca de titular o prazo não recomeça: o novo titular fica com o fim do contrato assumido.
- A "Data do contrato" é a das assinaturas. Contrato novo não herda condições do inquilino anterior do imóvel: tudo é escolhido de novo.
- Troca de titular ("Continua o contrato de"): o anterior tem fim do vínculo na véspera da troca (não é saída). O novo herda contrato, vistoria, termo das chaves, aluguel, o imóvel e o que está incluso (gás, condomínio etc.) e, na garantia que continua, a garantia; a reserva não passa (é de quem sai). Garantia em dinheiro nunca passa: quem entra presta a sua. O termo aditivo da troca é obrigatório; com a garantia que continua, o fiador do contrato entra no termo e assina concordando. Os boletos continuam com o anterior até a véspera da troca; com data futura, garantia, seguro e reserva passam só no dia.
- Rotina de entrada na página do inquilino: reserva, contrato (gerar e assinar), garantia, vistoria e termo das chaves (gerar e assinar), troca de titularidade da água, energia, gás e condomínio (quando por conta do inquilino) e seguro. O que já está registrado marca sozinho (documento registrado como perdido conta como feito, também quando a perda foi registrada no titular anterior; com assinatura faltante, continua faltando); o resto se marca com a data ou "não se aplica".
- Contrato sem imóvel há 7 dias (e sem boleto) é apagado sozinho.
- Contrato gerado por modelo editável. Documentos de entrada (contrato, vistoria, termo das chaves; o que falta aparece no alerta "Rotina de entrada") só são marcados como assinados com o arquivo assinado anexado. Podem ser anexados com assinatura faltante ou registrados como perdidos (os de operador aguardam o administrador).
- Termo aditivo: sempre com o arquivo assinado. Trocar o dia do vencimento muda só o dia, sem cobrança proporcional.

3. SAÍDA DO INQUILINO
- Duas etapas: 1) informar a data de saída quando ele avisa (o último boleto sai proporcional); 2) fazer o cálculo final.
- O inquilino fica inativo só pela saída, quando a data passou e o boleto do último mês já existe. Mudar a data de saída para mais tarde volta o inquilino a ativo (ex.: saída 15/10 mudada para 15/11: sai o boleto de 01 a 15/11).
- Boleto em aberto de um mês sem nenhum dia ocupado (ex.: dezembro já gerado e saída em 15/11) é excluído ao salvar a saída; se já foi emitido no C6, fica e aparece nos alertas para cancelar no banco.
- Leitura dos relógios (água e energia; gás quando o contrato tem) é obrigatória na vistoria de entrada e na de saída (padrão; o administrador pode deixar opcional em Regras do sistema).
- Arquivo impresso (pasta de papel de cada inquilino, regra que se liga e desliga): última etapa da entrada "Montar a pasta física" e, na saída, depois da devolução da garantia; durante o contrato, aviso de documento novo (termo aditivo, carta de reajuste, termo de acordo assinado, notificação) e de arquivo trocado depois de impresso. Não vão para a pasta: NF, comprovantes, boletos, WhatsApp, documentos de renda e Serasa, fotos da vistoria, apólices e e-mails. Recibos do sistema saem como "cópia da locadora". Na troca de titular, a pasta do anterior vai dentro da nova. Guardar 10 anos depois da saída.
- A vistoria de saída é comparada com a vistoria de entrada do contrato (pendência = item pior que na entrada). Quem continua o contrato de outro (troca de titular) é comparado com a vistoria de entrada do titular anterior; se fez a própria vistoria de entrada na troca, vale a dele.

4. REAJUSTE DO ALUGUEL
- O mês de entrada conta como 1º mês, qualquer que seja o dia. O aluguel do 13º mês já vem corrigido.
- Usa o índice acumulado dos últimos 12 meses até o mês anterior ao corrigido (IGP-M, IPCA, INPC e IGP-DI vêm do Banco Central para conferir; outros, como o IVAR, são digitados).
- Reajustes são aplicados e desfeitos só na tela Reajustes, na ordem (o de ano anterior primeiro).
- Antes de aplicar, dá para mudar o índice (recalcula os aluguéis), o aluguel cheio ou o bonificado (recalculam o índice e o outro aluguel), por exemplo para arredondar.
- O boleto anterior ao corrigido leva um aviso de que haverá reajuste, sem o valor (o índice ainda não saiu), no demonstrativo e no e-mail do boleto.
- A carta de reajuste vai junto com o boleto do aluguel já corrigido e só no reajuste do ano corrente, com os valores aplicados. Cita o índice aplicado (e, se foi digitado, também o acumulado do índice).
- Corrigir o aluguel inicial refaz os reajustes já lançados em cadeia (mesmo percentual).
- O percentual de bonificação sai do aluguel inicial e vale também para o aluguel corrigido.

5. GARANTIAS
- Tipos: caução, depósito de garantia, fiador, seguro fiança.
- Caução necessária = número de aluguéis x aluguel corrigido com bonificação (sem bonificação, o aluguel cheio).
- Caução e depósito podem ser pagos em depósitos de valores diferentes; a garantia fica registrada quando a soma chega ao valor do contrato. O comprovante é opcional, mas fica o alerta "Comprovante a buscar no banco" até anexar.
- Quando o aluguel é corrigido, a caução acompanha: a diferença (complemento) é tratada só na tela Reajustes ("Caução a completar"), em boleto separado (sem tarifa, sem IPTU, sem seguro, sem NF; à vista por padrão ou parcelado, cada parcela com a sua data e o seu valor) ou por depósito do inquilino. Cada parcela paga soma na caução.
- A garantia pode ser aplicada na empresa ou na conta de outra pessoa; na saída, a devolução sai de onde foi depositado, na proporção do aplicado.
- Fiador é incluído, trocado ou tirado pela troca de garantia, que pode ser cancelada (só a mais recente).
- Garantia na troca de titular: escolhida na janela da troca. "Continua a mesma": passa ao novo e é cuidada no contrato do titular anterior (aplicação lançada lá passa ao novo, com o comprovante). "Garantia nova": a caução ou o depósito do anterior é devolvido a ele (corrigido pela poupança, descontados os débitos até a véspera; registrado na página dele, com comprovante) e o novo presta a sua, de qualquer tipo, com depósito e comprovante próprios. A escolha entra no termo aditivo da troca. Trocas antigas: a garantia continua.

6. BOLETOS
- Gerados por mês: aluguel proporcional, bonificação, IPTU, seguro, FCI, tarifa, reserva e ressarcimentos.
- Gerados a partir do dia 20 do mês, já com o aluguel do próprio mês, vencendo no mês seguinte (ex.: a partir de 20/10, os de 10/2026, que vencem em 11/2026). A carta de reajuste vai junto com o boleto do aluguel corrigido.
- Aluguel com bonificação vale quando pago em dia; atrasado, paga o aluguel cheio mais multa e juros.
- Vencimento em sábado, domingo ou feriado nacional: pode pagar no próximo dia útil sem multa e juros, com a bonificação. Pago depois dele, o atraso conta desde o vencimento, como no banco (ex.: vence sábado 10/10/2026, 12/10 é feriado: em dia até terça 13/10; pago na quarta 14/10 = 4 dias de atraso). Só então o boleto aparece como vencido e na inadimplência.
- Troca de titular: o contrato só passa ao novo inquilino com o termo aditivo da troca assinado (outro termo assinado, como o de troca do vencimento, não conta); até lá, boletos e correções continuam no anterior.
- Multa e juros são cobrados pelo banco no próprio boleto. Juros ao dia são truncados, como no banco. Boleto do complemento da caução nunca tem multa nem juros. A tarifa do boleto fica fora da multa e dos juros (advogado e dono, 24/11/2026: aluguel R$ 1.900,00 + tarifa R$ 8,50, multa de 2% = R$ 38,00).
- Boleto pago não é excluído (desfaça o pagamento antes). Boleto com valor editado à mão não é refeito no recálculo.
- A baixa em lote é separada por vencimento. Boleto vencido pede, cada um, o dia em que pagou (multa e juros até esse dia) ou "Pago em dia" (pagou até o vencimento, o banco compensou depois: sem multa e juros); sem um dos dois, nada é baixado (decisão do dono de 07/12/2026).
- Boleto de controle (inquilino sem NF) fica fora das somas e dos resultados.
- Acordo de dívida (Financeiro → Inadimplência → "Fazer acordo"): não existe "baixar como perda" (o boleto é título executável). Os boletos vencidos escolhidos ficam "Em acordo" (saem da inadimplência e não se cobram mais) e saem boletos novos com o total combinado, divididos em parcelas mensais a partir do 1º vencimento. Ex.: boleto de R$ 1.350,00 vencido há 40 dias, acordo de R$ 1.500,00 em 3: boletos de R$ 500,00 vencendo 10/12, 10/01 e 10/02. Parcela do acordo atrasada: o inquilino volta para a inadimplência. Na NF de cada parcela vai a parte do aluguel com a multa e os juros do acordo (IPTU, seguro, tarifa e FCI dos boletos originais ficam fora, como sempre; a reserva já abatida no boleto original e o ressarcimento de condomínio entram, como no pagamento normal, com o aluguel cheio: ex. aluguel R$ 1.350,00 com R$ 500,00 de reserva, acordo de R$ 937,80 → NF de R$ 1.437,80), com o período dos aluguéis que ela paga. O acordo só se desfaz enquanto nenhuma parcela foi paga nem emitida no C6 nem entrou num acordo mais novo (desfaça antes o mais novo); boleto original emitido no C6 precisa ser cancelado no banco antes do acordo.

7. PAGAMENTO E NOTAS FISCAIS (NF)
- Cada pagamento tem a data contábil (data em que o dinheiro entrou).
- A numeração das NFs é contínua, pela data em que o dinheiro entrou, e dividida entre as empresas.
- As NFs de um mês são numeradas só depois da virada do mês, com as NFs avulsas e as do Airbnb do mês já lançadas (ex.: a partir de 01/11, as de outubro). Na tela NF, a fila vem separada por mês, com caixas de seleção: os meses fechados (do dia 1º ao último dia) vêm marcados e o mês em andamento desmarcado; só os marcados são numerados. Antes de numerar, o sistema lembra do Airbnb (entrada no extrato sem destino, ganho sem NF gerada, ou nenhum ganho lançado no mês).
- Valor da NF = aluguel com bonificação (pago em dia) ou com multa e juros (atrasado). Não inclui IPTU, seguro nem tarifa. O padrão é NF com o aluguel cheio e o ressarcimento de condomínio como gasto.
- Valor recebido diferente do previsto para a data: pede justificativa e a NF é digitada à mão (a justificativa fica só no sistema).
- Para corrigir uma NF errada há dois caminhos, na tela NFs: (1) "Cancelar" a NF: o número fica cancelado (não é reaproveitado) e o pagamento volta para a fila e recebe um número novo; o administrador pode depois apagar a NF cancelada da lista (fica só no Histórico). (2) "Voltar a última numeração" (ou "desfazer a partir de um número", para NFs numeradas antes de existir o ciclo ou para voltar mais de um ciclo): as NFs saem da lista (ficam no Histórico), os pagamentos voltam para a fila e os mesmos números são usados de novo, na ordem das datas. Assim a sequência nunca fica com buraco: ou o número consta como cancelado, ou é reaproveitado.
- O sistema não emite NFS-e na prefeitura.

8. IPTU
- O proprietário paga todas as guias na prefeitura. O inquilino devolve no boleto só os dias em que ocupou (mês de entrada e de saída proporcionais); o resto é do proprietário.
- Cobrado a partir do mês de vencimento do 1º boleto, sempre pelo valor parcelado.
- Imóvel vazio, contrato sem IPTU ou carência sem IPTU: a parcela toda é do proprietário, com alerta.
- A parte do inquilino é a cobrada nos boletos (também de quem já saiu e ficou inativo; boleto alterado à mão vale o valor dele); para os meses ainda sem boleto, a prevista pelos dias ocupados. A tela IPTU, os totais e o Financeiro usam a mesma conta.
- IPTU pago à vista pelo proprietário: no Financeiro entra a cota única menos o que os inquilinos devolvem nos boletos (ex.: pagou R$ 900,00 à vista e o inquilino devolve R$ 1.000,00 parcelado: sobra R$ 100,00 para o proprietário).

9. SEGURO
- O seguro obrigatório é do inquilino: cada contrato tem a sua apólice; quem sai leva, quem entra precisa de outra. Na troca de titular, a apólice em vigência passa ao novo titular. Deve ser de 1 ano e não pode se sobrepor ao anterior.
- Pode ser salvo sem o arquivo da apólice, com confirmação e alerta até anexar. O arquivo da apólice vigente se apaga pelo "x" ao lado dela; o de uma vigência anterior, só depois de abrir e conferir o arquivo.
- FCI (fundo de conservação do imóvel): % do aluguel bonificado no boleto, fora da NF, da multa e dos juros; corrigido mês a mês (juros compostos) a partir do mês seguinte a cada depósito, nunca abaixo do pago. Na saída, paga só reparos de danos; a sobra volta ao inquilino. Não é garantia locatícia nem cobre aluguel.

10. RESERVA
- Na troca de titular, a reserva vai para o novo com o comprovante e mostra o que já foi usado no anterior e em que mês; não abate de novo.
- A reserva começa exatamente no aluguel marcado e segue nos seguintes só se sobrar. Pode ser marcada como já abatida em aluguel antigo.
- Sem mês marcado, vai para o primeiro aluguel: o mês de entrada ou, com carência, o 1º mês depois dela (ex.: entrada 07/06/2026 com 1 mês de carência → boleto de 07/2026). Nunca abate o boleto da carência; se a carência cobra IPTU, esse boleto é cobrado normalmente.

11. CONTAS (ÁGUA, ENERGIA, GÁS, CONDOMÍNIO, INTERNET)
- Contas pagas por nós (custos do imóvel) podem ser lançadas em qualquer imóvel, com mês de referência, vencimento, data do pagamento e valor (Financeiro → Resultado bruto → "+ custo", ou pelo destino do extrato). A etiqueta do imóvel orienta: "vago"; "alugado em X: veja se ficou conta nossa pendente" até 2 meses depois da entrada; conta "incluso no contrato" (nossa); sem etiqueta, o inquilino paga pelo contrato.
- Ganho do Airbnb: só em imóvel vago, lançado por imóvel (data em que entrou, mês de referência, valor). O Airbnb informa só o total, então a NF do Airbnb é UMA por mês, sem imóvel, com a soma dos ganhos de todos os imóveis, gerada depois da virada do mês (Financeiro → Airbnb do mês); NF já numerada trava o mês.
- Ressarcimento de taxa extraordinária de condomínio é abatido no boleto seguinte (Lei 8.245/91, art. 22, X).

12. IMPOSTOS (aba Impostos em Financeiro)
- Base = valor das NFs emitidas no mês (data de emissão, sem canceladas).
- Até 02/2027: PIS/COFINS 3,65% mensal, vence dia 25. Desde 03/2027 (adiado pelo STF em 21/12/2026): CBS/IBS no lugar do PIS/COFINS, (CBS 10,4% + IBS 0,1%) × 30% = 3,15% (locação), base sem o redutor social do residencial (R$ 600,00 por imóvel no mês, na parte de cada empresa), vence no último dia útil do mês seguinte (Resolução do Senado 61/2026; LC 214/2025). IRPJ 4,80% e CSLL 2,88% (presunção de 32%) trimestrais, no último dia útil do mês seguinte ao trimestre. Fim de semana e feriado nacional antecipam.
- Adicional do IRPJ: 10% do lucro presumido acima de R$ 60.000,00 no trimestre. Acréscimo da LC 224/2025 na receita acima de R$ 1,25 milhão por trimestre.
- Guia abaixo de R$ 10,00 não se paga: o valor passa para a guia seguinte do mesmo imposto.
- Resultado líquido por imóvel (Financeiro): receita (aluguel + NFs avulsas do imóvel + Airbnb) − IPTU − custos − impostos = líquido. Imposto de cada recebimento = valor da NF × parte do faturamento da empresa que foi para PIS/COFINS (CBS/IBS desde 01/2027), IRPJ e CSLL no mês da NF; estimado (11,33% até 12/2026; 10,83% desde 01/2027) até as três guias do contador serem informadas, aí se corrige sozinho. A NF do Airbnb é dividida pelos ganhos de cada imóvel.
- Reforma fica à parte e abate só no fim (lucro depois das reformas): no lucro presumido o imposto é sobre o faturamento, então a reforma não diminui o imposto. Créditos da reforma tributária (2027) ainda não entram.

13. ARQUIVOS
- Excluir ou desfazer um lançamento apaga também o arquivo anexado (se nenhum outro lançamento o usa). O "x" ao lado do clipe apaga só o arquivo e deixa o lançamento esperando novo anexo.
- Excluir o contrato (só o administrador) apaga tudo o que é dele (boletos, garantia e depósitos, vistorias, termos aditivos, cartas de reajuste, titularidades, acordos) e os arquivos desses lançamentos; documentos postos à mão na pasta do inquilino ficam, e a pasta com eles.
- Nomes de arquivos gravados pelo sistema não têm acento.
- Ao abrir o Painel, o sistema confere os arquivos dos lançamentos: o que estiver em outra pasta volta ao lugar; o que sumiu vira alerta para anexar de novo. Arquivo de lançamento não se apaga pela lista de arquivos.
- Termos aditivos, cartas de reajuste enviadas (PDF) e outras comunicações ficam na pasta "Aditivos, correções e comunicação" do inquilino.

14. ALERTAS E AVISOS
- Régua de cobrança (só aviso, nada é enviado sozinho): pelo boleto vencido mais antigo, a partir de 1 dia de atraso mandar o lembrete por e-mail, de 10 dias ligar para o inquilino, de 30 dias avaliar a negativação. Aparece no alerta de Inadimplência e na tela Inadimplência.
- Régua de cobrança por e-mail (pedido do dono em 16/11/2026: nada é enviado sem a autorização dele): o sistema prepara o e-mail de cada boleto em aberto 3 dias antes do vencimento, no dia e com 3 e 10 dias de atraso (regra "Régua de cobrança: quando preparar o e-mail"), com o boleto do C6 e o QR Code do Pix anexados, e o põe na lista Boletos → E-mails da régua (botão no alto da tela Boletos), esperando o administrador. A cobrança de atraso só aparece passados os dias úteis da regra da tolerância do boleto (padrão 3) depois do último dia para pagar (prazo do banco para creditar o boleto). Boleto pago, em acordo ou de contrato encerrado sai da lista; o que foi enviado ou marcado "Não enviar" não volta. Com a regra "botão Autorizar e enviar" desligada (padrão), cada e-mail é aberto no Gmail e mandado por lá; ligada, o administrador marca os e-mails (todos começam desmarcados) e clica em "Enviar os selecionados", que mostra a lista final e pede confirmação.
- Vigência do contrato no topo, em vermelho forte; reajuste logo abaixo, em laranja. Cor, prioridade e quanto tempo antes cada alerta com prazo aparece (fim do contrato e seguro 60 dias, fiador 60 dias, IPTU do proprietário 15 dias, reajuste e uso da reserva 1 mês) são editáveis pelo administrador.
- Avisos antes de salvar: data de pagamento de mais de 90 dias atrás, datas no futuro, endereço sem número, telefone sem DDD, e-mail com erro, leitura menor que a anterior, IPTU ou seguro 30% fora do anterior, lançamento repetido.
- Banco (C6): quando um campo passa do limite do banco (nome 40 caracteres, rua e número 40, e-mail 70 etc.), o sistema avisa em vez de cortar em silêncio.

15. USUÁRIOS E SEGURANÇA
- Regras do sistema (Sistema → Regras do sistema, só o administrador muda): reajuste, feriados da cidade, base da multa, proporcional, dia de gerar boletos, caução, valores que o Novo contrato traz, régua de cobrança e prazos. Cada regra mostra a explicação, a consequência e a lei; o sistema avisa quando a escolha tem risco legal, mas não proíbe. As regras deste texto são o padrão do sistema: valem enquanto nada for mudado, e dá para voltar a elas, a uma versão salva ou a um arquivo das regras.
- Papéis: administrador (tudo, desfaz alterações de cadastro, backup seguro), operador (lança e edita) e consulta (só vê).
- Senhas guardadas com PBKDF2-SHA256. Todas as alterações ficam no histórico.
- Backup diário (na nuvem: 30 dias no servidor, com "Backups da nuvem" para baixar ou voltar a um dia), ZIP com os anexos e backup seguro cifrado numa segunda pasta, só do administrador (também na nuvem).

16. BANCO E CONCILIAÇÃO (C6)
- Cada conta bancária (uma por empresa) tem extrato separado, buscado pelo programa "Ponte C6" no computador. Cada lançamento do banco entra uma vez só (pela chave "reference" do C6); buscar de novo não duplica. O extrato é pedido em janelas de até 30 dias.
- Cada movimentação precisa de um destino: conta do imóvel (água, luz, gás, condomínio, internet, outra), aluguel recebido (boleto), IPTU pago na prefeitura, imposto da empresa, tarifa do banco, transferência entre as nossas contas, outro ou ignorar. O sistema sugere o destino (matrícula/UC cadastrada no imóvel, valor do boleto, descrição, última movimentação igual), mas nada é gravado sem alguém confirmar.
- Dar destino "conta do imóvel" cria a conta em "Contas pagas por nós" com o valor e a data do extrato (em qualquer imóvel); desfazer o destino exclui a conta criada (e os comprovantes guardados). IPTU marca a parcela paga pelo proprietário; a transferência liga as duas pontas (a conta que enviou e a que recebeu) para não virar conta duas vezes.
- Aluguel: a entrada do extrato (ou a lista de pagos do Bolepix) confirma o pagamento do boleto com a data em que o dinheiro entrou (data contábil). Valor diferente do previsto segue o fluxo de divergência (NF digitada com justificativa). Boleto já pago não é confirmado de novo; desfazer o pagamento devolve a movimentação a "sem destino".
- Comprovante: PDF do banco com nome padrão "AAAA-MM-DD Empresa Imóvel Conta Valor" (ex.: "2026-11-05 Empresa Loja 1 Agua 123,45.pdf"), sem acento, modelo editável em Sistema → Banco. Guardado na pasta do imóvel ("Contas pagas/ano"; IPTU em "IPTU (guias)/ano") e numa cópia para o contador ("_Contador/Empresa/AAAA-MM").
- Pagamentos pelo banco: nunca automáticos. Alguém prepara (rascunho) e o banco lê os códigos; o administrador confere e aprova numa janela só, digitando o valor total ("Aprovar e enviar"), o pedido vai ao C6 como lote e é aprovado no app do banco por quem tem poderes (duas confirmações ao todo: uma aqui, outra no app). Cancelar antes do envio tira o item do lote lido pelo banco; pagamento enviado que o C6 cancelou ou recusou sem avisar, o administrador marca com "Foi cancelado no C6". Boleto (código de barras), Pix copia e cola ou chave Pix; limite por pagamento e liga/desliga em Sistema → Banco. Pago, a conta do imóvel é lançada (ou marcada) com a data do pagamento e o comprovante; a saída no extrato confirma e fecha o ciclo.
- Boleto emitido no C6: valor cheio do aluguel, com o desconto da bonificação válido até o vencimento (valor fixo; prazo configurável). Multa e juros sobre o valor cheio, como o sistema já calcula. Quem paga atrasado perde o desconto — isso não é multa.
- Notificação ao pagador (e-mail/SMS) automática e personalizável por conta e por contrato. Negativação disponível, só pelo administrador, com confirmação dupla.
- Fechamento do mês ganha a etapa "Banco" (extrato buscado e tudo com destino) e o Painel avisa movimentações sem destino há mais de 7 dias, comprovantes não baixados e pagamentos enviados sem confirmação. O histórico registra tudo; movimentações e pagamentos não se desfazem pelo Histórico.
`;
