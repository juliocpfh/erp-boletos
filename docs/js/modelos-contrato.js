// Modelos padrão de contrato, montados a partir dos contratos da ANK/JCK (residencial e não residencial).
// Linguagem: veja montarContrato em contratos.js. Os modelos podem ser copiados e editados na tela "Modelos de contrato".
import { atualizarTextoDocumento, modelosDocumentos } from './modelos-documentos.js';

/**
 * Trechos revisados em 2026-11-12 (documentacao/REVISAO_JURIDICA_CONTRATO.md). Os modelos já gravados recebem cada um
 * em normalizar() (regras.js), trocando o texto antigo exato (ATUALIZACOES_MODELO); texto editado à mão fica como está.
 */
/**
 * Vistoria de entrada (revisão de 2026-11-13): feita pela locadora com o imóvel vazio, antes da entrega das chaves, e entregue
 * ao inquilino com as chaves; ele tem 5 dias úteis para apontar o que não estiver descrito (Lei 8.245/91, arts. 22, V, e 23, III).
 */
export const VISTORIA_ENTRADA = `**CLÁUSULA #vistoria** – O LOCATÁRIO recebe o imóvel na data da entrega das chaves, em perfeitas condições de ser ocupado, conforme o relatório de vistoria de entrada, com fotos, feito {l:pela LOCADORA|pelas LOCADORAS} com o imóvel desocupado, antes da entrega, e entregue ao LOCATÁRIO junto com as chaves, que passa a fazer parte deste contrato, obrigando-se a manter tudo como recebeu e a restituí-lo no mesmo estado de conservação, higiene e perfeito funcionamento, ressalvado o desgaste natural decorrente do uso normal.

**Parágrafo único** – O LOCATÁRIO terá 5 (cinco) dias úteis, contados da entrega das chaves, para comunicar por escrito, por e-mail, defeitos ou divergências não descritos na vistoria de entrada, de preferência com fotos. Passado esse prazo sem comunicação, a vistoria de entrada vale como aceita, ressalvados os vícios ocultos.`;

/** Texto da vistoria de entrada da revisão de 2026-11-12 (10 dias): sai dos modelos já gravados em ATUALIZACOES_MODELO. */
const VISTORIA_ENTRADA_1211 = "**CLÁUSULA #vistoria** – O LOCATÁRIO recebe o imóvel na data da entrega das chaves, em perfeitas condições de ser ocupado, conforme o relatório de vistoria de entrada feito e assinado pelas partes nessa data, que passa a fazer parte deste contrato, obrigando-se a manter tudo como recebeu e a restituí-lo no mesmo estado de conservação, higiene e perfeito funcionamento, ressalvado o desgaste natural decorrente do uso normal.\n\n**Parágrafo único** – O LOCATÁRIO terá 10 (dez) dias corridos, contados da entrega das chaves, para comunicar por escrito, por e-mail, defeitos ou divergências não descritos na vistoria de entrada. Passado esse prazo sem comunicação, a vistoria de entrada vale como aceita, ressalvados os vícios ocultos.";

/** Falta do aviso de 30 dias: um mês de aluguel e encargos (Lei 8.245/91, art. 6º, parágrafo único), não a multa de 3 aluguéis. */
export const SEM_AVISO = 'Caso não proceda desta forma, pagará a quantia correspondente a 1 (um) mês de aluguel e encargos vigentes na data da desocupação, nos termos do art. 6º, parágrafo único, da Lei nº 8.245/91.';

/**
 * Representação perante as companhias (água, energia, gás, internet, administradora do condomínio): a lista sai do cadastro
 * do imóvel e das contas "por conta do inquilino" (`representacao`, em dadosDoContrato), com o número de cada relógio quando há.
 */
export const REPRESENTACAO = `[se representacao]**CLÁUSULA #** – DA REPRESENTAÇÃO PERANTE AS CONCESSIONÁRIAS E PRESTADORES DE SERVIÇO: o LOCATÁRIO autoriza expressamente {l:a LOCADORA|as LOCADORAS} (ou seu administrador devidamente constituído) a representá-lo perante {representacao}, no início e ao fim da locação, para solicitar a alteração de titularidade das contas, pedidos de ligação nova e de instalação de relógio, leitura final, desligamento, religação, parcelamentos de débitos gerados no período da locação, segunda via de faturas e histórico de consumo, obrigando-se a fornecer a documentação necessária e a assinar os formulários exigidos, sob pena de responder por perdas e danos decorrentes do atraso na regularização das contas.[fim]`;

/** Tratamento dos dados pessoais (Lei 13.709/2018, arts. 7º, II, V, VI e X, e 16, I). */
export const LGPD = `**CLÁUSULA #** – DOS DADOS PESSOAIS: os dados pessoais do LOCATÁRIO[se fiador], {f:do FIADOR|dos FIADORES}[fim][se solidario], do LOCATÁRIO SOLIDÁRIO[fim] e de seus representantes são tratados {l:pela LOCADORA|pelas LOCADORAS} conforme a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados), somente para a análise cadastral, a celebração e a execução deste contrato, a cobrança, a proteção do crédito e o cumprimento de obrigações legais e fiscais, podendo ser compartilhados, na medida do necessário, com instituições financeiras, seguradoras, contador, órgãos de proteção ao crédito, concessionárias de serviços, condomínio e autoridades. Os dados e documentos serão guardados pelo prazo exigido em lei e para a defesa em eventual processo, e depois eliminados. O titular pode pedir acesso, correção e informações sobre o tratamento pelo e-mail da administradora.`;

const PARTES = `**#i. {l:LOCADORA|LOCADORAS}:** {locadoras}, doravante {l:denominada|denominadas} simplesmente {l:LOCADORA|LOCADORAS}.

**#i. LOCATÁRIO:** {locatarios}, doravante denominado simplesmente LOCATÁRIO.

[se solidario]**#i. LOCATÁRIO SOLIDÁRIO:** {solidario}, que responde solidariamente com o LOCATÁRIO por todas as obrigações deste contrato.[fim]

[se fiador]**#i. {f:FIADOR|FIADORES}:** {fiadores}, doravante {f:denominado|denominados} simplesmente {f:FIADOR|FIADORES}.[fim]`;

const ITENS = `**#i. DO OBJETO E SUA FINALIDADE DA LOCAÇÃO**

{l:A LOCADORA dá|As LOCADORAS dão} em locação ao LOCATÁRIO {objeto}, com finalidade exclusivamente {finalidade}.

**#i. DO PRAZO DE LOCAÇÃO**

[se indeterminado]A locação é por prazo indeterminado, a contar da data de {data_inicio}.[senão]O prazo de locação é de {prazo_meses} meses, a contar da data de {data_inicio}, com término em {data_fim}, data em que o LOCATÁRIO restituirá {l:à LOCADORA|às LOCADORAS} o imóvel objeto desta locação inteiramente desocupado e nas mesmas condições e estado em que o recebeu, conforme a vistoria de entrada.[fim]

[se bonificacao]**#i. DO VALOR MENSAL DO ALUGUEL COM BONIFICAÇÃO**

O LOCATÁRIO pagará por esta locação o aluguel mensal de **{aluguel_bonificado}** até a data do vencimento, com bonificação por pagamento pontual.

**#i. DO VALOR MENSAL DO ALUGUEL SEM BONIFICAÇÃO**

Para pagamentos após a data de vencimento, o aluguel mensal é de **{aluguel_cheio}**, sem direito à bonificação.[senão]**#i. DO VALOR MENSAL DO ALUGUEL**

O LOCATÁRIO pagará por esta locação o aluguel mensal de **{aluguel_cheio}**.[fim]

**#i. DO DIA DO VENCIMENTO**

O aluguel mensal e demais encargos previstos neste contrato vencem todo dia {dia_vencimento} de cada mês[se bonificacao], com direito a bonificação por pontualidade no pagamento, conforme já ajustado neste documento[fim].

**#i. DA FORMA DE PAGAMENTO**

O pagamento dos aluguéis será feito mediante boleto bancário, que será enviado ao LOCATÁRIO por e-mail.

Os signatários que contratam nas qualidades indicadas neste contrato têm entre si ajustada a presente locação, mediante as seguintes cláusulas e condições, celebrada conforme a Lei nº 8.245/91, na qual as partes contratadas se obrigam mutuamente:`;

/** Fim do prazo: com menos de 30 meses no residencial, a retomada só nos casos do art. 47 (A3 da revisão, 2026-11-13). */
const PRAZO_ANTIGO = "**Parágrafo único** – Findo o prazo acima, se o LOCATÁRIO continuar na posse do imóvel sem que seja assinado novo contrato, a locação passará a vigorar por prazo indeterminado, podendo {l:a LOCADORA|as LOCADORAS} rescindi-la a qualquer tempo, mediante notificação por escrito ao LOCATÁRIO, que ficará obrigado a desocupar o imóvel no prazo de 30 (trinta) dias, a contar do recebimento da notificação, continuando em vigor as demais cláusulas e condições do presente contrato.";
const PRAZO_PARAGRAFO = `[se retomada_livre]${PRAZO_ANTIGO}[senão]**Parágrafo único** – Findo o prazo acima, se o LOCATÁRIO continuar na posse do imóvel por mais de 30 (trinta) dias sem oposição {l:da LOCADORA|das LOCADORAS}, a locação prorroga-se por prazo indeterminado, mantidas as demais cláusulas e condições do presente contrato, e o imóvel só poderá ser retomado nas hipóteses do art. 47 da Lei nº 8.245/91.[fim]`;

/**
 * Tarifa do boleto (pedido do dono em 24/11/2026; desfaz a retirada de 2026-10-20): o inquilino reembolsa a tarifa bancária
 * de emissão do boleto, com o valor de hoje tirado do contrato (`taxa_boleto`); sem valor no contrato, a cláusula fica sem o "hoje de".
 * Modelos gravados recebem por ATUALIZACOES_MODELO, antes do parágrafo das despesas cobradas a qualquer tempo.
 */
export const TARIFA_BOLETO = '**Parágrafo** – O LOCATÁRIO reembolsará, junto com cada aluguel, a tarifa bancária de emissão do boleto[se tarifa_boleto], hoje de {tarifa_boleto}[fim], pelo valor cobrado pelo banco. A multa e os juros por atraso não incidem sobre a tarifa.';
/** Cláusula da tarifa antes do ajuste do advogado (24/11/2026, item 2.1): os modelos gravados com ela recebem a frase da multa. */
const TARIFA_BOLETO_SEM_MULTA = '**Parágrafo** – O LOCATÁRIO reembolsará, junto com cada aluguel, a tarifa bancária de emissão do boleto[se tarifa_boleto], hoje de {tarifa_boleto}[fim], pelo valor cobrado pelo banco.';
const DESPESAS_A_QUALQUER_TEMPO = '**Parágrafo** – As despesas de responsabilidade do LOCATÁRIO poderão ser cobradas a qualquer tempo';

/** Despesas extraordinárias do condomínio são da locadora (A20; Lei 8.245/91, art. 22, X e parágrafo único). */
export const EXTRAORDINARIAS = '[se condominio]**Parágrafo** – As despesas extraordinárias de condomínio, como obras de reforma ou acréscimo à estrutura do prédio, pintura das fachadas e áreas externas, indenizações trabalhistas anteriores ao início da locação, equipamentos de segurança, lazer e esporte e a constituição do fundo de reserva, são de responsabilidade {l:da LOCADORA|das LOCADORAS} (Lei nº 8.245/91, art. 22, X).[fim]\n\n';

/**
 * Atraso, honorários e despesas de cobrança (aprovados pelo advogado em 24/11/2026, itens 3.1, 3.4 e 4.2 a 4.5 da conferência):
 * multa e juros; correção pelo IPCA; 10% fora da Justiça só depois de 30 dias, com aviso e advogado atuando, e a mesma regra a
 * favor do inquilino; 20% na purgação da mora do despejo; despesas só pelo comprovante; pagamento estornado não quita.
 * O texto não cobra nada sozinho: o sistema ainda não calcula honorários, despesas nem IPCA (só guarda as provas da cobrança).
 * Substitui o parágrafo segundo antigo (ATRASO_ANTIGO, com "departamento jurídico" e os honorários em qualquer cobrança).
 */
const ATRASO_ANTIGO = (honorarios) => `**Parágrafo segundo** – O aluguel não pago no seu vencimento, além de não fazer jus à bonificação de pagamento com pontualidade, estará sujeito a cobrança pelo departamento jurídico, judicial ou extrajudicial, arcando o LOCATÁRIO com as despesas dela decorrentes, multa de {multa}, juros de {juros} ao mês e ${honorarios}.`;
const MARCA_HONORARIOS = 'Passados 30 (trinta) dias de atraso e depois de aviso por escrito ao LOCATÁRIO';
export const ATRASO_E_COBRANCA = `**Parágrafo segundo** – O aluguel não pago no vencimento[se bonificacao], além de não fazer jus à bonificação de pontualidade,[fim] ficará sujeito a multa de {multa} e juros de {juros} ao mês, contados por dia de atraso.

**Parágrafo terceiro** – Os valores pagos com atraso serão atualizados monetariamente pela variação do IPCA (IBGE), do vencimento até o pagamento, além da multa e dos juros previstos neste contrato.

**Parágrafo quarto** – ${MARCA_HONORARIOS}, {l:a LOCADORA poderá|as LOCADORAS poderão} passar a cobrança a advogado com inscrição ativa na OAB, que pode ser sócio {l:da própria LOCADORA|de uma das LOCADORAS}; nesse caso, e somente se houver efetiva atuação do advogado (notificação assinada por ele, negociação ou preparação de ação), o LOCATÁRIO pagará honorários de 10% (dez por cento) sobre o valor devido. A mesma regra vale em favor do LOCATÁRIO, se ele precisar contratar advogado para cobrar {l:da LOCADORA|das LOCADORAS} obrigação vencida deste contrato.

**Parágrafo quinto** – Se o débito for pago para evitar a rescisão na ação de despejo (Lei nº 8.245/91, art. 62, II), serão devidos também os honorários do advogado {l:da LOCADORA|das LOCADORAS}, de 20% (vinte por cento) sobre o valor devido; nas demais cobranças judiciais, valem os honorários fixados pelo juiz.

**Parágrafo sexto** – Em caso de atraso, o LOCATÁRIO reembolsará as despesas efetivamente pagas a terceiros para a cobrança (como notificação por cartório ou carta registrada, protesto, certidões e custas), pelo valor exato do comprovante, que ficará à sua disposição.

**Parágrafo sétimo** – Pagamento devolvido ou estornado não quita o aluguel; serão devidos a multa, os juros e a tarifa bancária comprovada.`;

/** Serviços extras pedidos pelo inquilino, pelo custo comprovado (item 3.3 do advogado, 24/11/2026). Antes das extraordinárias. */
export const SERVICOS_EXTRAS = '**Parágrafo** – Serviços pedidos pelo LOCATÁRIO que não sejam obrigação {l:da LOCADORA|das LOCADORAS} (como cópia de chaves, troca de fechadura ou de segredo, controle de portão) serão cobrados pelo custo comprovado, no boleto seguinte.';

const ALUGUEL = `## ALUGUEL E ENCARGOS

[se indeterminado]**CLÁUSULA #** – A locação é por prazo indeterminado, a contar de {data_inicio}, podendo qualquer das partes encerrá-la mediante notificação por escrito com 30 (trinta) dias de antecedência, devendo o imóvel ser restituído nas mesmas condições em que o LOCATÁRIO o recebeu, conforme relatório de vistoria.[senão]**CLÁUSULA #** – O prazo de locação é de {prazo_meses} meses, a contar de {data_inicio}, com término em {data_fim}, data esta em que cessará de pleno direito a presente locação, independentemente de qualquer aviso ou notificação judicial ou extrajudicial, devendo o imóvel ser restituído nas mesmas condições em que o LOCATÁRIO o recebeu, conforme relatório de vistoria.

${PRAZO_PARAGRAFO}[fim]

**CLÁUSULA #** – O aluguel mensal é de {aluguel_cheio}[se bonificacao], passível de bonificação para pagamento pontual conforme os itens do início deste contrato,[fim] e será reajustado anualmente pela variação d{indice}. Os reajustes ocorrerão sempre a cada 12 (doze) meses, com base de cálculo sobre o valor do aluguel anteriormente corrigido.

**Parágrafo primeiro** – Caso o índice acumulado no período seja negativo, o valor do aluguel permanecerá inalterado, vedada qualquer redução no valor nominal da locação.

${ATRASO_E_COBRANCA}

**CLÁUSULA #** – As despesas de {encargos_inquilino}, assim como suas respectivas majorações, ficam a cargo do LOCATÁRIO.[se tem_incluso] O valor do aluguel contempla {encargos_inclusos}, que {i:fica|ficam} a cargo {l:da LOCADORA|das LOCADORAS}.[fim]

[se tem_incluso]**Parágrafo** – Tarifas e taxas adicionais além das contas incluídas, como contratações adicionais, serviços solicitados unilateralmente, multas aplicadas pelo condomínio e pelo poder público e a responsabilidade civil e criminal perante o condomínio e terceiros, são de responsabilidade do LOCATÁRIO, que se obriga a ter consumo responsável de energia elétrica, água e gás e a comunicar imediatamente qualquer vazamento.[fim]

${SERVICOS_EXTRAS}

${EXTRAORDINARIAS}[se iptu_inquilino]**Parágrafo** – Fica estabelecido entre as partes que o Imposto Predial e Territorial Urbano (IPTU) correrá por conta do LOCATÁRIO e será cobrado junto com o vencimento do aluguel[se seguro_inquilino], bem como o seguro incêndio do imóvel[fim].[fim]

${TARIFA_BOLETO}

**Parágrafo** – As despesas de responsabilidade do LOCATÁRIO poderão ser cobradas a qualquer tempo, mesmo após a rescisão do contrato e a restituição do imóvel, quando forem detectadas despesas, reparações de danos, multas, contas em atraso, execuções judiciais ou extrajudiciais e tudo o mais concernente ao período em que o imóvel foi ocupado pelo LOCATÁRIO.`;

/** Visita ou vistoria perdida (item 3.2 do advogado, 24/11/2026): custo comprovado, aviso de 48 horas por escrito, no boleto seguinte. */
const VISTORIA_AGENDADA = '{l:à LOCADORA|às LOCADORAS} examinar ou vistoriar o imóvel locado quando entender conveniente, mediante agendamento prévio.';
export const VISITA_PERDIDA = '**Parágrafo único** – Se o LOCATÁRIO não comparecer ou não permitir o acesso na data e hora marcadas com pelo menos 48 (quarenta e oito) horas de aviso por escrito, pagará o custo comprovado da nova visita ou vistoria, cobrado no boleto seguinte.';

const CONSERVACAO = `## UTILIZAÇÃO E CONSERVAÇÃO

**CLÁUSULA #conservacao** – O LOCATÁRIO, salvo as obras que importem na segurança do imóvel, obriga-se por todas as outras, devendo trazer o imóvel locado em boas condições de higiene e limpeza, com os aparelhos sanitários e de iluminação, manutenção e limpeza de telhados e calhas, vidraças, torneiras, pias, banheiros, ralos, trincos, piso, pintura de paredes e demais acessórios em perfeito estado de conservação e funcionamento, para assim restituí-los quando findo ou rescindido este contrato, sem direito a retenção ou indenização por quaisquer benfeitorias, ainda que necessárias ou úteis, as quais ficarão desde logo incorporadas ao imóvel.

**CLÁUSULA #** – O LOCATÁRIO não poderá modificar a estrutura com reformas, mudar a fachada, ampliar o imóvel, derrubar paredes ou fazer transformações no imóvel sem a prévia autorização por escrito {l:da LOCADORA|das LOCADORAS}, sob pena de pagar multa no valor correspondente a três meses de aluguel por infração contratual. Ainda que se trate de benfeitorias úteis e necessárias, se o LOCATÁRIO as fizer sem consentimento por escrito, elas se incorporarão ao imóvel, sem que possa exigir indenização de qualquer espécie ou nelas fundar direito de retenção.

[se area_comum]**CLÁUSULA #** – DA DESOBSTRUÇÃO DA FRENTE DO IMÓVEL, ACESSO AO IMÓVEL E GARAGEM: o LOCATÁRIO compromete-se a manter a parte frontal do imóvel permanentemente livre e desobstruída de quaisquer objetos, entulhos, lixo, mercadorias ou veículos que impeçam ou dificultem o livre trânsito de pedestres e o acesso ao imóvel ou que poluam a visão.

**Parágrafo único** – O descumprimento desta obrigação, após notificação prévia, ensejará a aplicação das penalidades e multas previstas neste contrato.

**CLÁUSULA #** – DO USO COMUM E DESOBSTRUÇÃO DO PÁTIO: fica expressamente estabelecido que o pátio interno e externo do imóvel é de uso comum entre os ocupantes do local. O LOCATÁRIO deverá zelar pela boa convivência, sendo-lhe proibido obstruir, delimitar ou privatizar qualquer área deste espaço com móveis, materiais, veículos de grande porte ou objetos de uso pessoal.

**Parágrafo único** – O pátio deve ser mantido sempre limpo e com circulação totalmente desimpedida, garantindo o direito de ir e vir de todos.

**CLÁUSULA #** – DA MANUTENÇÃO DO PORTÃO ELETRÔNICO: a manutenção preventiva, a conservação e os consertos decorrentes do desgaste pelo uso ou por mau uso do portão eletrônico de acesso ao imóvel serão de inteira responsabilidade dos locatários que dele fazem uso.

**Parágrafo primeiro** – Em caso de defeito, quebra ou necessidade de substituição de peças (como motores, placas, controles ou engrenagens), o valor do conserto deverá ser integralmente custeado pelos locatários.

**Parágrafo segundo** – O conserto deverá ser providenciado imediatamente após a constatação do problema, por profissional qualificado, de modo a não comprometer a segurança do imóvel e dos moradores.[fim]

**CLÁUSULA #** – Obriga-se o LOCATÁRIO, no curso da locação, a satisfazer todas as exigências do Poder Público a que der causa, não motivando elas a rescisão deste contrato.

**CLÁUSULA #** – No caso de desapropriação do imóvel locado, {l:ficará a LOCADORA desobrigada|ficarão as LOCADORAS desobrigadas} de todas as cláusulas deste contrato, ressalvando ao LOCATÁRIO tão somente a faculdade de haver do poder desapropriante a indenização a que, porventura, tiver direito.

**CLÁUSULA #** – Não é permitida a transferência deste contrato, nem a sublocação, cessão ou empréstimo total ou parcial do imóvel, sem o prévio consentimento por escrito {l:da LOCADORA|das LOCADORAS}.

**CLÁUSULA #** – O LOCATÁRIO desde já faculta {l:à LOCADORA|às LOCADORAS} examinar ou vistoriar o imóvel locado quando entender conveniente, mediante agendamento prévio.

${VISITA_PERDIDA}`;

/**
 * FCI (fundo de conservação do imóvel): só entra no contrato com o FCI ativado em "O que está incluso no contrato".
 * Redigido como antecipação dos reparos (Lei 8.245/91, art. 23, III e V), e não como garantia (art. 37) nem encargo:
 * nunca paga aluguel ou contas, danos só pela vistoria de saída comparada com a de entrada, com orçamentos ou
 * comprovantes, e o saldo volta corrigido. Os modelos já gravados recebem este bloco em normalizar() (regras.js).
 */
export const CLAUSULAS_FCI = `[se fci]## FUNDO DE CONSERVAÇÃO DO IMÓVEL (FCI)

**CLÁUSULA #fci** – Além do aluguel, o LOCATÁRIO pagará mensalmente, no mesmo boleto e vencimento do aluguel, a contribuição ao Fundo de Conservação do Imóvel (FCI), correspondente a {fci_percentual} do valor do aluguel com bonificação do mês, calculada proporcionalmente aos dias de ocupação no primeiro e no último mês da locação. Nos meses sem cobrança de aluguel (carência), não há contribuição.

**Parágrafo primeiro** – O FCI é uma antecipação, feita pelo LOCATÁRIO, dos recursos destinados aos reparos de sua responsabilidade e à restituição do imóvel no estado em que o recebeu, nos termos da cláusula {cl:vistoria} e do art. 23, incisos III e V, da Lei nº 8.245/1991. O FCI não é aluguel nem encargo da locação, não constitui garantia locatícia e não se confunde com a garantia prevista neste contrato.

**Parágrafo segundo** – O FCI não poderá ser utilizado para pagar aluguéis, encargos, contas de consumo, tributos, multas ou quaisquer débitos que não sejam reparos de danos ao imóvel, nem poderá o LOCATÁRIO compensá-lo com aluguéis ou encargos vencidos ou a vencer.

**Parágrafo terceiro** – Cada contribuição será corrigida mês a mês pela variação d{fci_indice}, a partir do mês seguinte ao de seu pagamento e até a data da devolução, e o saldo do FCI nunca será inferior à soma das contribuições pagas. O LOCATÁRIO poderá solicitar, a qualquer tempo, o extrato das contribuições e do saldo corrigido.

**Parágrafo quarto** – A multa e os juros por atraso previstos neste contrato não incidem sobre a contribuição ao FCI, que não integra a base de cálculo da bonificação por pontualidade e acompanha automaticamente os reajustes do aluguel.

**Parágrafo quinto** – Finda a locação, com a entrega das chaves e a vistoria de saída, que o LOCATÁRIO poderá acompanhar, {l:a LOCADORA poderá|as LOCADORAS poderão} utilizar o saldo corrigido do FCI exclusivamente para custear os reparos dos danos apurados em comparação com a vistoria de entrada, excluído o desgaste natural decorrente do uso normal do imóvel, mediante apresentação ao LOCATÁRIO do relatório da vistoria e dos orçamentos ou comprovantes dos serviços.

**Parágrafo sexto** – O saldo remanescente do FCI, corrigido conforme o parágrafo terceiro, será devolvido ao LOCATÁRIO em até 30 (trinta) dias contados da vistoria de saída ou da conclusão dos reparos, o que ocorrer por último, por depósito na conta por ele indicada. Não havendo danos, o saldo integral corrigido será devolvido no mesmo prazo.

**Parágrafo sétimo** – Se o custo dos reparos ultrapassar o saldo do FCI, a diferença continuará devida pelo LOCATÁRIO, nos termos deste contrato.

**Parágrafo oitavo** – Havendo transferência do contrato a novo titular, com a anuência {l:da LOCADORA|das LOCADORAS}, o saldo do FCI acompanha a locação e será acertado com o titular que entregar as chaves, salvo ajuste diverso, por escrito, entre os titulares.[fim]`;

/** Seguro incêndio por conta do inquilino (texto até 2026-11-20): sai dos modelos gravados (ATUALIZACOES_MODELO). */
const SEGURO_ANTIGO = "[se residencial]**Parágrafo primeiro** – Diante da responsabilidade acima, o LOCATÁRIO autoriza desde já que seja feito o seguro de incêndio do imóvel locado, sendo seus prêmios e despesas por sua exclusiva conta, cobrados juntamente com o aluguel, já a partir do primeiro a vencer.[senão]**Parágrafo primeiro** – Diante da responsabilidade acima, o LOCATÁRIO deve apresentar apólice de cobertura de incêndio em até 30 (trinta) dias corridos da data de assinatura deste contrato ou contratá-la junto à administradora, sendo os prêmios e despesas por sua exclusiva conta, cobrados juntamente com o aluguel, já a partir do primeiro a vencer.[fim]\r";
/** Seguro incluso no aluguel: a locadora contrata e o custo já está no aluguel (mutirão de 19/11, entrada-024). */
const SEGURO_INCENDIO = `[se seguro_incluso]**Parágrafo primeiro** – O seguro contra incêndio do imóvel é contratado {l:pela LOCADORA|pelas LOCADORAS} e o seu custo já está incluído no valor do aluguel, sem cobrança à parte do LOCATÁRIO.[senão]${SEGURO_ANTIGO}[fim]`;

/**
 * Pintura na entrega do imóvel (item 3.5 do advogado, 24/11/2026): pintura nova na entrada = devolve pintado (ou o orçamento);
 * sem ela, a parte que falta da vida útil ({pintura_vida}, regra pintura_vida_meses); o outro orçamento do inquilino vem
 * antes da devolução das chaves. A conta da sugestão no cálculo final é K.sugestaoPintura (contratos.js).
 */
const ENTREGA = '**CLÁUSULA #** – Na ocasião do encerramento da relação locatícia, seja por término do contrato, rescisão ou despejo, o imóvel deverá ser entregue {l:à LOCADORA|às LOCADORAS} livre e desocupado de pessoas ou coisas, de forma a poder ser imediatamente ocupado por outrem, sem depender de reparos, limpezas ou reformas, na mesma forma e condições de apresentação e conservação em que foi entregue ao LOCATÁRIO.';
export const PINTURA_SAIDA = '**Parágrafo único** – Quanto à pintura, na entrega do imóvel: (a) se o relatório de vistoria de entrada registrar pintura nova, o LOCATÁRIO devolverá o imóvel pintado, nas mesmas cores e com material de qualidade equivalente, ou pagará {l:à LOCADORA|às LOCADORAS} o valor do orçamento da pintura; (b) se o relatório não registrar pintura nova, o LOCATÁRIO pagará a parte do orçamento da pintura proporcional ao tempo que faltar para completar a vida útil da pintura, de {pintura_vida} contados da entrada no imóvel, nada sendo devido a esse título depois de {pintura_vida} de ocupação. O relatório de vistoria de entrada, com fotos, basta para provar o estado da pintura recebida, salvo contravistoria. Em qualquer caso, o LOCATÁRIO responde também pelos danos que não decorram do uso normal (como furos, manchas, riscos, rabiscos, marcas de fita e mofo por falta de ventilação), pelo valor do orçamento ou da nota do serviço. O orçamento ficará à disposição do LOCATÁRIO, que poderá apresentar outro, de profissional da sua escolha, até a devolução das chaves.';

const RESTITUICAO = `${VISTORIA_ENTRADA}

${ENTREGA}

${PINTURA_SAIDA}

**CLÁUSULA #** – Responderá o LOCATÁRIO pelo incêndio do imóvel, se não provar caso fortuito ou força maior, vício de construção ou propagação de fogo originado de outro prédio.

${SEGURO_INCENDIO}

**Parágrafo segundo** – Até a data da emissão da apólice de seguro, responde o LOCATÁRIO[se fiador], solidariamente com {f:seu FIADOR|seus FIADORES},[fim] pelo incêndio do imóvel.

**CLÁUSULA #** – No caso de o imóvel ser colocado à venda, obedecido o direito de preferência do LOCATÁRIO na compra, conforme valor e condições apresentadas, este se obriga a permitir a visita de possíveis interessados, em horário de no mínimo duas horas diárias, nunca antes das 8h nem após as 20h.

**Parágrafo único** – Com o objetivo de defender o imóvel e acautelar sua integridade contra possíveis esbulhos e depredações, {l:fica a LOCADORA autorizada|ficam as LOCADORAS autorizadas} a retomar a posse do imóvel se ficar comprovado o abandono pelo LOCATÁRIO, por ata notarial ou declaração de 2 (duas) testemunhas, depois de notificar o LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES}[fim] por escrito, com prazo de 5 (cinco) dias úteis para se manifestar. Os bens deixados no imóvel serão relacionados em inventário, com fotos, e ficarão à disposição do LOCATÁRIO por 30 (trinta) dias.

${CLAUSULAS_FCI}

## RENOVAÇÃO DO CONTRATO

**CLÁUSULA #** – O presente contrato poderá ser renovado, desde que haja concordância e interesse de ambas as partes.

**Parágrafo único** – No caso de renovação deste contrato, {l:a LOCADORA poderá|as LOCADORAS poderão} exigir novo contrato escrito e a substituição de garantias, se {l:entender|entenderem} que as anteriormente dadas não são suficientes.`;

/** Parágrafo primeiro da multa: antigo (honorários em qualquer caso) e o de 24/11/2026 (item 4.2 do advogado). */
const MULTA_ENCARGOS_ANTIGO = (honorarios) => `**Parágrafo primeiro** – Além da multa, a parte infratora arcará com todas as despesas e custas judiciais ou extrajudiciais, juros de mora e ${honorarios}.`;
const MULTA_ENCARGOS = '**Parágrafo primeiro** – Além da multa, a parte infratora arcará com os juros de mora, as custas e as despesas comprovadas da cobrança e os honorários previstos na cláusula do aluguel e encargos.';

const MULTA = (saida) => `## MULTA CONTRATUAL

**CLÁUSULA #multa** – Fica estipulada a multa no valor de três meses de aluguel, a ser paga pela parte que infringir qualquer cláusula do contrato[se fiador], obrigando também {f:o FIADOR|os FIADORES} a pagar pelo LOCATÁRIO[fim][se caucao], autorizado o pagamento desta multa com o valor dado em caução[fim], inclusive no caso de despejo por falta de pagamento de aluguel, com a faculdade, para a parte inocente, de considerar simultaneamente rescindida a locação, independentemente de qualquer formalidade.

${MULTA_ENCARGOS}

**Parágrafo segundo** – No caso de desocupação do imóvel antes do fim do contrato, será cobrada ${saida}. A desocupação deverá ser comunicada por escrito, com 30 (trinta) dias de antecedência, por e-mail {l:à LOCADORA|às LOCADORAS}.`;

const RESCISAO = (horas) => `## RESCISÃO CONTRATUAL

**CLÁUSULA #** – Findo o prazo contratual e não tendo interesse na renovação da locação, ou havendo interesse na rescisão antes do término do prazo, assume o LOCATÁRIO o compromisso formal de comunicar por escrito {l:à LOCADORA|às LOCADORAS}, com 30 (trinta) dias de antecedência, a desocupação do imóvel. ${SEM_AVISO} O imóvel deverá ser entregue conforme a vistoria inicial.

**CLÁUSULA #** – Desocupado completamente o imóvel e devolvidas as chaves, {l:a LOCADORA terá|as LOCADORAS terão} o prazo de ${horas} úteis para providenciar a vistoria do imóvel. ${CONVITE_SAIDA} O aluguel e os encargos são devidos até a data da devolução das chaves. Os reparos necessários para o imóvel voltar ao estado da vistoria de entrada, ressalvado o desgaste natural do uso, serão descontados da garantia em dinheiro, quando houver, ou cobrados do LOCATÁRIO, com base em orçamento ou nota do serviço.

**CLÁUSULA #** – O LOCATÁRIO, ao término da locação, obriga-se a apresentar, na entrega das chaves, a quitação de todos os impostos e taxas (contas de água e esgoto, luz, condomínio, IPTU etc.) que forem de sua responsabilidade durante a vigência da locação.

**CLÁUSULA #** – O presente contrato considerar-se-á rescindido de pleno direito, independentemente de qualquer formalidade judicial ou extrajudicial, nos casos de desapropriação, incêndio ou desabamento do imóvel locado[se fiador], bem como de falecimento, insolvência, recuperação judicial ou falência {f:do fiador|de qualquer dos fiadores}, de sua exoneração da fiança, da venda ou oneração dos imóveis que garantiam a fiança, ou de sua mudança para outra localidade, se não for substituído em até 30 (trinta) dias, contados da notificação ao LOCATÁRIO, por outro idôneo a critério {l:da LOCADORA|das LOCADORAS}, ficando neste caso o LOCATÁRIO em mora e sujeito a imediata ação de despejo[fim].`;

const GARANTIA = `[se fiador]## GARANTIA DO CONTRATO – {f:FIADOR|FIADORES}

**CLÁUSULA #** – {f:Assina o presente contrato o FIADOR|Assinam o presente contrato os FIADORES} {fiadores}, que {f:fica|ficam} como {f:responsável|responsáveis}, solidariamente com o LOCATÁRIO, por todas as cláusulas do presente contrato, como {f:fiador e principal pagador|fiadores e principais pagadores}, até a entrega real e definitiva das chaves do imóvel locado.

[se imovel_fiador]**Parágrafo único** – A título de registro, {f:o FIADOR declara ser proprietário do seguinte imóvel|os FIADORES declaram ser proprietários dos seguintes imóveis}: {fiadores_imoveis}.[fim]

**CLÁUSULA #** – O LOCATÁRIO nomeia e constitui {f:o FIADOR seu procurador|os FIADORES seus procuradores}, para fim especial, conjunta ou separadamente, de receber citações iniciais em ações de despejo ou de rescisão da locação e todas e quaisquer intimações ou notificações judiciais ou extrajudiciais referentes à presente locação, mandato este aceito com a assinatura do presente.[fim]

[se caucao]## GARANTIA DO CONTRATO – CAUÇÃO

**CLÁUSULA #** – O LOCATÁRIO concorda, desde já, em dar em caução, a título de garantia, o valor de {caucao_valor}, equivalente a {caucao_meses_aluguel} de aluguel.

**Parágrafo único** – A cada 12 (doze) meses, concomitantemente ao reajuste estabelecido, o LOCATÁRIO pagará a diferença do reajuste, atualizando assim o valor da caução conforme o valor do aluguel.

**CLÁUSULA #** – O valor da caução será usado {l:pela LOCADORA|pelas LOCADORAS} em todas as hipóteses em que se fizerem necessários recursos do LOCATÁRIO e este não responda. Sendo aplicado, tal valor será imediatamente reposto pelo LOCATÁRIO.

**CLÁUSULA #** – Finda a locação, com a entrega das chaves e observados os requisitos deste contrato, assim como a entrega do imóvel nas mesmas condições em que lhe foi entregue, conforme vistoria, {l:a LOCADORA realizará|as LOCADORAS realizarão} o saque do montante depositado com os rendimentos apurados e o repassará ao LOCATÁRIO.

**CLÁUSULA #** – Na inobservância da cláusula {cl:vistoria}, {l:fica a LOCADORA autorizada|ficam as LOCADORAS autorizadas} a ser {l:indenizada|indenizadas} pelo valor depositado em caução, pelos danos, reparos e despesas pelos quais o LOCATÁRIO não responda.[fim]

[se deposito]## GARANTIA DO CONTRATO – DEPÓSITO

**CLÁUSULA #** – O LOCATÁRIO entrega, a título de depósito de garantia, o valor de {deposito_valor}[se deposito_uso], que será utilizado da seguinte forma: {deposito_uso}[fim].

**CLÁUSULA #** – Ao final da locação, o depósito será utilizado para quitar eventuais débitos, danos ou reparos de responsabilidade do LOCATÁRIO, e o saldo, se houver, lhe será devolvido.[fim]

[se seguro_fianca]## GARANTIA DO CONTRATO – SEGURO FIANÇA

**CLÁUSULA #** – A presente locação é garantida por seguro fiança locatícia, contratado pelo LOCATÁRIO e mantido vigente durante todo o prazo da locação e suas prorrogações, sob pena de rescisão deste contrato.[fim]`;

/** Vistoria de saída (A10 da revisão, 2026-11-13): convite por escrito, sem a presença obrigatória, e 5 dias úteis para contestar. */
export const CONVITE_SAIDA = "O LOCATÁRIO será convidado por escrito, por e-mail, a acompanhar a vistoria; se aceitar, a acompanhará do início ao fim. Sua ausência ou recusa não impede a vistoria, que será feita com fotos e vídeo, comparando o imóvel com a vistoria de entrada. Na devolução das chaves, o LOCATÁRIO assinará termo registrando se acompanhará a vistoria, e o recebimento das chaves não dá quitação. O relatório da vistoria de saída será enviado ao LOCATÁRIO por e-mail, e ele terá 5 (cinco) dias úteis para contestá-lo por escrito; passado esse prazo, o relatório vale como aceito, ressalvado o direito de provar o contrário.";

/** Negativação nos dois modelos, depois do aviso do próprio órgão (A18; CDC, art. 43, § 2º; Súmula 359 do STJ). */
export const NEGATIVACAO = '**CLÁUSULA #** – Em caso de atraso no pagamento de aluguéis e encargos, {l:a LOCADORA poderá|as LOCADORAS poderão} incluir o nome do LOCATÁRIO[se fiador] e {f:do FIADOR|dos FIADORES}[fim] nos órgãos de proteção ao crédito (SERASA, SCPC e similares), depois do aviso prévio feito pelo próprio órgão.';

/** Fim dos contratos (antes do resumo): só nos contratos, não nos termos aditivos. */
const FECHO_CONTRATO = 'herdeiros e sucessores a qualquer título.\n\n> {cidade}, {data_assinatura}.\n\n[assinaturas]';

/** Tarifa do boleto no resumo (24/11): sempre, como a cláusula (TARIFA_BOLETO); o valor de hoje só com a tarifa no cadastro. */
const TARIFA_RESUMO = ' O LOCATÁRIO também paga, junto com cada aluguel, a tarifa bancária de emissão do boleto[se tarifa_boleto], hoje de {tarifa_boleto}[fim], pelo valor cobrado pelo banco.';
/** Frase do resumo antes de a tarifa ir sempre ao contrato (só com valor): os modelos gravados trocam por TARIFA_RESUMO. */
const TARIFA_RESUMO_ANTIGA = '[se tarifa_boleto] O LOCATÁRIO também paga, junto com cada aluguel, a tarifa bancária de emissão do boleto, hoje de {tarifa_boleto}.[fim]';

/** Pergunta 5 do resumo: a dispensa da multa por transferência do empregador (art. 4º) só sai para inquilino pessoa física (item 5.2 do advogado, 24/11/2026). */
const TRANSFERIDO = ' A lei dispensa essa multa quando o LOCATÁRIO é transferido pelo empregador para outra cidade e avisa com 30 (trinta) dias de antecedência (Lei nº 8.245/91, art. 4º).';
const TRANSFERIDO_PF = `[se não pj]${TRANSFERIDO}[fim]`;

/**
 * Resumo do contrato em perguntas e respostas (pedido do dono em 24/11/2026; sem a pergunta dos animais e com o vencimento em dia não útil como regra dos bancos, decisões do mesmo dia): última página dos contratos, em linguagem simples,
 * com os valores do próprio contrato ({campo} e [se x]), para quem lê (ou passa o contrato numa ferramenta de busca ou de IA) achar
 * as respostas sem voltar com dúvidas que o contrato já responde. Texto visível e normal, sem instrução escondida. Não substitui
 * as cláusulas (a última resposta diz isso). Pode ser reaproveitado em outro documento com os dados do contrato (dadosDoContrato).
 */
export const RESUMO_CONTRATO = `[nova página]

## RESUMO DO CONTRATO EM PERGUNTAS E RESPOSTAS

Este resumo explica, em palavras simples, os pontos que mais geram dúvida. Ele faz parte do contrato acima e usa os mesmos valores e datas; se houver qualquer diferença, valem as cláusulas do contrato.

**1. Qual é o valor do aluguel e quando vence?**

[se bonificacao]O aluguel é de {aluguel_cheio}. Pagando até o vencimento, há bonificação de {bonificacao_percentual} e o valor fica em {aluguel_bonificado}.[senão]O aluguel é de {aluguel_cheio}.[fim] Ele vence todo dia {dia_vencimento} de cada mês e é pago por boleto bancário, enviado por e-mail.[se iptu_inquilino] O IPTU vem no mesmo boleto[se seguro_inquilino], assim como o seguro contra incêndio[fim].[fim]${TARIFA_RESUMO} Pela regra dos bancos (não é uma cláusula deste contrato), o boleto que vence em sábado, domingo ou feriado pode ser pago no dia útil seguinte, sem multa.

**2. O que acontece se eu pagar atrasado?**

[se bonificacao]Perde-se a bonificação e paga-se o aluguel cheio, com[senão]Paga-se o valor com[fim] multa de {multa} e juros de {juros} ao mês, contados por dia de atraso. {exemplo_atraso} Se for preciso cobrar, entram também as despesas da cobrança e os honorários do advogado. Depois do aviso feito pelo próprio órgão, o nome do LOCATÁRIO[se fiador] e {f:do FIADOR|dos FIADORES}[fim] pode ir para os cadastros de proteção ao crédito (SERASA, SCPC e similares).

**3. Quando o aluguel é reajustado e por qual índice?**

A cada 12 (doze) meses, sempre sobre o último valor corrigido, pela variação acumulada no período d{indice}. Se o índice do período for negativo, o aluguel continua o mesmo (não diminui).[se caucao] A caução acompanha o reajuste: a diferença é paga junto, para a caução continuar equivalente a {caucao_meses_aluguel} de aluguel.[fim]

**4. Quanto tempo dura o contrato?**

[se indeterminado]A locação é por prazo indeterminado, a partir de {data_inicio}. Qualquer das partes pode encerrá-la avisando a outra por escrito com 30 (trinta) dias de antecedência.[senão]O prazo é de {prazo_meses} meses, de {data_inicio} a {data_fim}. Se o LOCATÁRIO continuar no imóvel depois disso sem um contrato novo, a locação continua por prazo indeterminado, com as mesmas regras.[fim]

**5. Posso sair antes do fim do contrato?**

Pode. É preciso avisar por escrito, por e-mail, com 30 (trinta) dias de antecedência. Sem esse aviso, paga-se o valor de 1 (um) mês de aluguel e encargos.[se não indeterminado] Saindo antes de {data_fim}, há também a multa de 3 (três) meses de aluguel, proporcional ao tempo que falta para terminar o contrato. {exemplo_saida}${TRANSFERIDO_PF}[fim]

**6. Quem paga as contas e os impostos do imóvel?**

Ficam com o LOCATÁRIO: {encargos_inquilino}.[se outros_inclusos] Já estão incluídos no aluguel, por conta {l:da LOCADORA|das LOCADORAS}: {outros_inclusos}.[fim][se seguro_incluso] O seguro contra incêndio é contratado {l:pela LOCADORA|pelas LOCADORAS} e já está no aluguel.[fim][se condominio] As despesas extraordinárias do condomínio (obras na estrutura do prédio, pintura das fachadas, fundo de reserva e outras da mesma natureza) são {l:da LOCADORA|das LOCADORAS}.[fim] Contas e impostos do período da locação que chegarem depois da saída continuam sendo do LOCATÁRIO.

**7. Quem cuida dos consertos do imóvel?**

O LOCATÁRIO cuida da conservação do dia a dia: limpeza, torneiras, pias, ralos, vasos sanitários, iluminação, trincos, vidros, calhas e telhado, piso e pintura, para devolver tudo como recebeu. As obras que afetam a segurança do imóvel (como a estrutura) são {l:da LOCADORA|das LOCADORAS}.

**8. Posso fazer reformas ou mudanças no imóvel?**

Só com autorização por escrito {l:da LOCADORA|das LOCADORAS}. Sem ela, a multa é de 3 (três) meses de aluguel. Mesmo autorizadas, as melhorias ficam no imóvel, sem direito a indenização ou a reter o imóvel por causa delas.

**9. Posso sublocar, emprestar ou passar o contrato para outra pessoa?**

Não, a não ser com o consentimento por escrito {l:da LOCADORA|das LOCADORAS}. Isso vale para todo o imóvel ou só para uma parte dele.

**10. Qual é a garantia do contrato e como ela é devolvida?**

[se caucao]A garantia é uma caução de {caucao_valor}, depositada em caderneta de poupança. Ao fim da locação, depois da entrega das chaves e da vistoria de saída, ela é devolvida com os rendimentos da poupança, descontados os aluguéis, as contas e os reparos que estiverem em aberto.[fim][se deposito]A garantia é um depósito de {deposito_valor}. Ao fim da locação, ele paga os débitos, danos e reparos que estiverem em aberto, e o que sobrar é devolvido ao LOCATÁRIO.[fim][se fiador][se deposito] Além do depósito, há a fiança[senão]A garantia é a fiança[fim]: {f:o FIADOR responde|os FIADORES respondem} junto com o LOCATÁRIO por todas as obrigações do contrato, até a entrega das chaves.[fim][se seguro_fianca]A garantia é um seguro fiança locatícia, contratado pelo LOCATÁRIO e mantido em vigor durante toda a locação.[fim][se sem_garantia]Este contrato não tem garantia.[fim]

**11. Como é a entrega das chaves e a vistoria de saída?**

Depois do aviso de saída, o LOCATÁRIO devolve o imóvel vazio, limpo e como recebeu, conforme a vistoria de entrada, e entrega os comprovantes das últimas contas pagas (água, luz, condomínio, IPTU e outras que forem dele). O aluguel e os encargos são devidos até o dia da devolução das chaves. A vistoria de saída é feita em até [se residencial]72 (setenta e duas)[senão]48 (quarenta e oito)[fim] horas úteis, com fotos e vídeo; o LOCATÁRIO é convidado por e-mail e pode acompanhá-la, mas ela acontece mesmo sem ele. O relatório é enviado por e-mail, e o LOCATÁRIO tem 5 (cinco) dias úteis para contestar por escrito.

**12. O que pode ser cobrado na saída?**

Os reparos necessários para o imóvel voltar ao estado da vistoria de entrada, como pintura, limpeza e consertos, com base em orçamento ou nota do serviço. O desgaste natural do uso não é cobrado. Também entram os aluguéis e as contas em aberto e, quando for o caso, as multas das perguntas 2, 5 e 8.[se caucao] Esses valores são descontados da caução; se ela não bastar, a diferença é cobrada.[fim][se deposito] Esses valores são descontados do depósito; se ele não bastar, a diferença é cobrada.[fim][se fci] O Fundo de Conservação do Imóvel (FCI) paga primeiro os reparos, e o que sobrar dele é devolvido corrigido.[fim]

**13. A empresa pode entrar no imóvel?**

Pode vistoriar o imóvel com agendamento prévio. Se o imóvel for colocado à venda, o LOCATÁRIO tem preferência para comprar nas mesmas condições e deve permitir as visitas dos interessados, pelo menos 2 (duas) horas por dia, entre 8h e 20h.

**14. Como recebo os avisos sobre o contrato?**

Por e-mail ou por carta com aviso de recebimento, que valem como entregues. Por isso, avise sempre que mudar de endereço, de e-mail ou de telefone.

**15. Este resumo substitui o contrato?**

Não. Ele só ajuda a entender o contrato. Em caso de dúvida ou de diferença, valem as cláusulas do contrato e a Lei nº 8.245/91 (Lei do Inquilinato).`;

/**
 * Resumo gravado com a primeira versão (#374, 24/11): tinha a pergunta 10 dos animais (as seguintes iam até a 16) e o dia não útil
 * sem dizer que é regra dos bancos. Os modelos gravados trocam pelo texto de hoje (ATUALIZACOES_MODELO); a troca é do trecho inteiro,
 * da pergunta 10 até o fim, para a numeração nunca ficar pela metade (trecho editado à mão fica como está).
 */
const DIA_NAO_UTIL_ANTIGO = ' Se o vencimento cair em sábado, domingo ou feriado, o pagamento pode ser feito no dia útil seguinte, sem multa.';
const DIA_NAO_UTIL = ' Pela regra dos bancos (não é uma cláusula deste contrato), o boleto que vence em sábado, domingo ou feriado pode ser pago no dia útil seguinte, sem multa.';
const RESUMO_FIM = RESUMO_CONTRATO.slice(RESUMO_CONTRATO.indexOf('**10. Qual é a garantia do contrato'));
const RESUMO_FIM_COM_ANIMAIS = `**10. Posso ter animais de estimação?**

O contrato não proíbe. O LOCATÁRIO responde pelos danos que os animais causarem ao imóvel e deve respeitar as regras do condomínio, quando houver.

${RESUMO_FIM.replace(/^\*\*(1[0-5])\./gm, (_, n) => `**${Number(n) + 1}.`)}`;

/** Cláusula dos honorários "em qualquer caso" (até 24/11/2026): sai com o texto novo dos honorários (itens 4.1 e 4.2 do advogado). */
const HONORARIOS_EM_QUALQUER_CASO = '**CLÁUSULA #** – Tudo quanto for devido em razão deste contrato e que não comporte o processo executivo será cobrado em ação competente, ficando a cargo do devedor, em qualquer caso, os honorários do advogado que o credor constituir para o ressarcimento de seus débitos.\n\n';

const FINAIS = (extra) => `## DISPOSIÇÕES FINAIS

${REPRESENTACAO}
${extra}
${NEGATIVACAO}

**CLÁUSULA #** – O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES} aceitam[senão] aceita[fim] como válidas todas as comunicações ou notificações enviadas por via postal com aviso de recebimento (AR) ou por mensagem eletrônica (e-mail).

**Parágrafo único** – As partes se obrigam a comunicar qualquer mudança de endereço, inclusive de endereço eletrônico.

${LGPD}

## FORO

**CLÁUSULA #** – Para todas as questões oriundas deste contrato será competente o foro da situação do imóvel, com renúncia a qualquer outro, por mais especial que se apresente.

E por assim estarem justos e contratados, e após terem os contratantes lido e esclarecido todos os itens, cientes e de inteiro acordo com as condições e responsabilidades assumidas neste contrato, assinam este contrato por assinatura eletrônica, que reconhecem como válida (Lei nº 14.063/2020 e Medida Provisória nº 2.200-2/2001), ou, no papel, em duas vias de igual teor e forma, na presença de 2 (duas) testemunhas, obrigando-se ao seu fiel cumprimento não só os contratantes, como solidariamente seus herdeiros e sucessores a qualquer título.

> {cidade}, {data_assinatura}.

[assinaturas]

${RESUMO_CONTRATO}`;

const CONDOMINIO = `[se nao_residencial]**CLÁUSULA #** – O LOCATÁRIO se obriga a cumprir as determinações do condomínio a que o imóvel pertence e seu regimento interno, principalmente no que se refere à manutenção da ordem e respeito ao condomínio, suas coisas e condôminos, ao silêncio após os horários determinados, à utilização de áreas comuns e privativas, aos horários de mudança e ao tratamento com os funcionários do condomínio, respondendo pelas despesas e danos causados por si e por outros sob sua responsabilidade.[fim]`;

/** Termo aditivo de troca do dia do vencimento, a pedido do inquilino (modelo C): campos e condições em dadosDoAditivo (contratos.js). */
const ADITIVO_VENCIMENTO = `# {numero_aditivo} TERMO ADITIVO AO CONTRATO DE LOCAÇÃO

## ALTERAÇÃO DO DIA DO VENCIMENTO

${PARTES}

As partes acima, já qualificadas no Contrato de Locação {finalidade} que tem por objeto {objeto}, firmado em {data_contrato}, resolvem, de comum acordo e a pedido do LOCATÁRIO, celebrar o presente Termo Aditivo, conforme o art. 18 da Lei nº 8.245/91, mediante as cláusulas a seguir:

**CLÁUSULA #** – O aluguel mensal e os demais encargos da locação passam a vencer todo dia {dia_vencimento_novo} de cada mês, e não mais no dia {dia_vencimento_anterior}, a partir do vencimento de {primeiro_vencimento}, referente ao mês de {mes_referencia}.

**CLÁUSULA #** – Muda apenas o dia do vencimento: cada pagamento continua se referindo ao [se mes_seguinte]mês anterior ao do vencimento[senão]próprio mês do vencimento[fim], sem cobrança ou desconto de dias por causa da alteração.

**CLÁUSULA #** – Esta alteração não modifica o valor do aluguel, a data-base e o índice de reajuste, nem o prazo da locação.[se bonificacao] A bonificação por pontualidade passa a valer para o pagamento feito até o novo dia do vencimento.[fim]

[se fiador]**CLÁUSULA #** – {f:O FIADOR declara|Os FIADORES declaram} estar de acordo com esta alteração e {f:mantém|mantêm} a fiança prestada no contrato de locação, nas mesmas condições.[fim]

**CLÁUSULA #** – Permanecem em vigor todas as demais cláusulas e condições do contrato de locação não alteradas por este Termo Aditivo, que passa a fazer parte integrante dele.

E por estarem de acordo, as partes assinam este Termo Aditivo em duas vias de igual teor e forma[se testemunhas], na presença das testemunhas abaixo[fim].

> {cidade}, {data_assinatura}.

[assinaturas]`;

/**
 * Termo aditivo de novo valor do aluguel (pedido do dono, 2026-11-13): sai sozinho ao registrar "Novo valor negociado" e fica
 * aguardando a assinatura (o aceite), que é anexada no sistema. O fiador assina concordando: sem a anuência dele, a fiança não
 * cobre o aumento (Código Civil, art. 819; STJ, Súmula 214).
 */
const ADITIVO_VALOR = `# {numero_aditivo} TERMO ADITIVO AO CONTRATO DE LOCAÇÃO

## NOVO VALOR DO ALUGUEL

${PARTES}

As partes acima, já qualificadas no Contrato de Locação {finalidade} que tem por objeto {objeto}, firmado em {data_contrato}, resolvem, de comum acordo, fixar novo valor para o aluguel, conforme o art. 18 da Lei nº 8.245/91, mediante as cláusulas a seguir:

**CLÁUSULA #** – A partir de {data_novo_valor}, o aluguel mensal passa de {aluguel_anterior} para **{aluguel_novo}**[se bonificacao], com bonificação de {bonificacao_novo} para pagamento até o vencimento, ficando em {aluguel_bonificado_novo}[fim].

**CLÁUSULA #** – O novo valor vale para o aluguel referente ao mês de {mes_novo_valor} em diante. O dia do vencimento, o prazo da locação e o índice de reajuste continuam os do contrato; o próximo reajuste anual incide sobre o novo valor.

[se caucao]**CLÁUSULA #** – A caução acompanha o novo valor, nos termos do contrato: o LOCATÁRIO deposita a diferença para completá-la, conforme o boleto que receber.[fim]

[se fiador]**CLÁUSULA #** – {f:O FIADOR declara|Os FIADORES declaram} estar de acordo com o novo valor do aluguel e {f:mantém|mantêm} a fiança prestada no contrato de locação, que passa a garantir o novo valor, nas mesmas condições.[fim]

**CLÁUSULA #** – Permanecem em vigor todas as demais cláusulas e condições do contrato de locação não alteradas por este Termo Aditivo, que passa a fazer parte integrante dele.

E por estarem de acordo, as partes assinam este Termo Aditivo por assinatura eletrônica, que reconhecem como válida (Lei nº 14.063/2020), ou, no papel, em duas vias de igual teor e forma[se testemunhas], na presença das testemunhas abaixo[fim].

> {cidade}, {data_assinatura}.

[assinaturas]`;

/**
 * Valor da garantia em dinheiro com os rendimentos da poupança até a troca ({garantia_corrigida}, guardado no termo com o depositado, {garantia_depositada};
 * decisão de 2026-11-13). A garantia continua: é o que quem entra paga a quem sai, e os rendimentos passam a ser de quem
 * entra (a caução depositada não muda: o complemento nos reajustes segue o contrato). Garantia nova: é o valor devolvido
 * a quem sai, antes dos débitos. Sem o valor no termo, o texto não aparece.
 */
const ACERTO_POUPANCA = '[se garantia_corrigida] Para esse acerto, o valor depositado, de {garantia_depositada}, com os rendimentos da caderneta de poupança até {data_vespera}, soma {garantia_corrigida}, que {s:o LOCATÁRIO ENTRANTE paga|os LOCATÁRIOS ENTRANTES pagam} diretamente {a:ao LOCATÁRIO SAINTE|aos LOCATÁRIOS SAINTES}; os rendimentos já creditados e os futuros passam a pertencer {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES} e serão devolvidos com a garantia ao fim da locação.[fim]';
const DEVOLUCAO_POUPANCA = '[se garantia_corrigida] (com os rendimentos da caderneta de poupança até {data_vespera}, {garantia_corrigida})[fim]';
const ACERTO_CAUCAO_ANTIGO = 'o direito à devolução da caução, {a:declara|declaram} ter feito diretamente com {s:ele|eles} o acerto desse valor e nada ter a reclamar {l:da LOCADORA|das LOCADORAS} a esse respeito.';
const ACERTO_DEPOSITO_ANTIGO = 'o direito ao saldo do depósito, {a:declara|declaram} ter feito diretamente com {s:ele|eles} o acerto desse valor e nada ter a reclamar {l:da LOCADORA|das LOCADORAS} a esse respeito.';
const DEVOLUCAO_ANTIGA = 'será devolvida {a:ao LOCATÁRIO SAINTE|aos LOCATÁRIOS SAINTES}, com a correção prevista no contrato, descontados';

/**
 * Garantia no termo de troca quando quem entra presta garantia nova (escolha na troca de titular): a caução ou o depósito
 * de quem sai é devolvido a ele (corrigido, descontados os débitos até a véspera); fiança ou seguro fiança de quem sai vale
 * só até a véspera; a garantia de quem entra é a do cadastro dele (caução, depósito, fiador, seguro fiança ou nenhuma).
 * Também entra nos modelos de troca já gravados (normalizar, em regras.js).
 */
export const GARANTIA_NOVA_TROCA = `[se garantia_anterior_dinheiro]**CLÁUSULA #** – A garantia prestada no contrato {a:pelo LOCATÁRIO SAINTE|pelos LOCATÁRIOS SAINTES}, {garantia_anterior}, não passa {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES}: será devolvida {a:ao LOCATÁRIO SAINTE|aos LOCATÁRIOS SAINTES}, com a correção prevista no contrato${DEVOLUCAO_POUPANCA}, descontados os débitos do período até {data_vespera} de sua responsabilidade.[fim]

[se garantia_anterior_fianca]**CLÁUSULA #** – A garantia prestada no contrato ({garantia_anterior}) responde só pelas obrigações do período até {data_vespera} e não se estende {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES}.[fim]

[se caucao]**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE presta|Os LOCATÁRIOS ENTRANTES prestam}, como garantia da locação, caução em dinheiro de {caucao_valor}, correspondente a {caucao_meses} aluguéis, que será atualizada a cada reajuste anual do aluguel, conforme o contrato, e devolvida ao fim da locação, com os rendimentos, observadas as condições do contrato.[fim]

[se deposito]**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE presta|Os LOCATÁRIOS ENTRANTES prestam}, como garantia da locação, depósito de garantia de {deposito_valor}, nas condições do contrato.[fim]

[se fiador]**CLÁUSULA #** – {f:O FIADOR declara|Os FIADORES declaram} conhecer e aceitar as condições do contrato e {f:garante|garantem} as obrigações {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}, solidariamente, como {f:fiador e principal pagador|fiadores e principais pagadores}, nas condições do contrato, até a entrega real e definitiva das chaves.[fim]

[se seguro_fianca]**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE apresentará|Os LOCATÁRIOS ENTRANTES apresentarão}, em até 30 (trinta) dias, o seguro fiança locatícia em seu nome, sob pena de infração contratual.[fim]

[se sem_garantia]**CLÁUSULA #** – A partir de {data_troca}, a locação fica sem garantia.[fim]

**CLÁUSULA #** – {a:O LOCATÁRIO SAINTE|Os LOCATÁRIOS SAINTES} e {s:o LOCATÁRIO ENTRANTE|os LOCATÁRIOS ENTRANTES} declaram ciência de que a garantia prestada no contrato não continua na locação[se não sem_garantia] e é substituída pela garantia descrita acima[fim].`;

/**
 * Termo aditivo de troca de inquilino (herança do contrato): sai o titular anterior, entra o novo, com a anuência da
 * locadora (Lei 8.245/91, art. 13). Campos e condições em dadosDoAditivo (contratos.js); {a:...|...} = saintes, {s:...|...} = entrantes.
 * Débitos até a véspera ficam com quem sai (sem quitação). Garantia, conforme a escolha na troca: continua na locação e passa
 * a ser devolvida a quem entra, ou (garantia_nova) a de quem sai é devolvida a ele e quem entra presta a sua (GARANTIA_NOVA_TROCA).
 */
/** Contas de consumo na troca, texto até 2026-11-13 (o novo inquilino transferia sozinho): sai dos modelos gravados (ATUALIZACOES_MODELO). */
const CONTAS_TROCA_ANTIGA = '**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE transferirá|Os LOCATÁRIOS ENTRANTES transferirão} para o seu nome, em até 30 (trinta) dias, a titularidade das contas de consumo que estejam a seu cargo no contrato, com a colaboração {a:do LOCATÁRIO SAINTE|dos LOCATÁRIOS SAINTES}.[se seguro_inquilino] O seguro contra incêndio em vigor continua até o fim da apólice e será renovado em nome {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}.[fim]';
/**
 * Contas de consumo na troca (pedido do dono, 2026-11-13): a troca da titularidade para quem entra é feita pela empresa
 * (decisão de 2026-11-12), com a autorização de quem sai e de quem entra junto às concessionárias ({representacao}).
 */
const CONTAS_TROCA = `**CLÁUSULA #** – DAS CONTAS DE CONSUMO: a partir de {data_troca}, a titularidade das contas de consumo que estejam a cargo do locatário no contrato passa para o nome {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}. A troca é providenciada {l:pela LOCADORA|pelas LOCADORAS} (ou por seu administrador), com a leitura dos relógios na data da troca.

[se representacao]**Parágrafo** – Para isso, {a:o LOCATÁRIO SAINTE|os LOCATÁRIOS SAINTES} e {s:o LOCATÁRIO ENTRANTE|os LOCATÁRIOS ENTRANTES} autorizam expressamente {l:a LOCADORA|as LOCADORAS} (ou seu administrador devidamente constituído) a representá-los perante {representacao}, para pedir a alteração de titularidade das contas para o nome {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}, a leitura na data da troca, segunda via de faturas, histórico de consumo e o parcelamento de débitos do período de cada um, obrigando-se a fornecer os documentos necessários e a assinar os formulários exigidos.[fim]

**Parágrafo** – Enquanto a troca não for concluída, as contas que chegarem em nome {a:do LOCATÁRIO SAINTE|dos LOCATÁRIOS SAINTES} pelo consumo a partir de {data_troca} são pagas {s:pelo LOCATÁRIO ENTRANTE|pelos LOCATÁRIOS ENTRANTES}; as do consumo até {data_vespera} continuam {a:do LOCATÁRIO SAINTE|dos LOCATÁRIOS SAINTES}.

[se seguro_inquilino]**CLÁUSULA #** – O seguro contra incêndio em vigor continua até o fim da apólice e será renovado em nome {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}.[fim]`;

const ADITIVO_TROCA = `# {numero_aditivo} TERMO ADITIVO AO CONTRATO DE LOCAÇÃO

## SUBSTITUIÇÃO DO LOCATÁRIO (TRANSFERÊNCIA DO CONTRATO)

**#i. {l:LOCADORA|LOCADORAS}:** {locadoras}, doravante {l:denominada|denominadas} simplesmente {l:LOCADORA|LOCADORAS}.

**#i. {a:LOCATÁRIO SAINTE|LOCATÁRIOS SAINTES}:** {saintes}, doravante {a:denominado simplesmente LOCATÁRIO SAINTE|denominados simplesmente LOCATÁRIOS SAINTES}.

**#i. {s:LOCATÁRIO ENTRANTE|LOCATÁRIOS ENTRANTES}:** {entrantes}, doravante {s:denominado simplesmente LOCATÁRIO ENTRANTE|denominados simplesmente LOCATÁRIOS ENTRANTES}.

[se fiador]**#i. {f:FIADOR|FIADORES}:** {fiadores}, doravante {f:denominado|denominados} simplesmente {f:FIADOR|FIADORES}.[fim]

As partes acima qualificadas, de comum acordo, resolvem aditar o Contrato de Locação {finalidade} que tem por objeto {objeto}, firmado em {data_contrato}, para substituir o locatário, com o consentimento prévio e por escrito {l:da LOCADORA|das LOCADORAS} exigido pelo art. 13 da Lei nº 8.245/91, mediante as cláusulas a seguir:

## DA SUBSTITUIÇÃO DO LOCATÁRIO

**CLÁUSULA #** – A partir de {data_troca}, {a:o LOCATÁRIO SAINTE retira-se|os LOCATÁRIOS SAINTES retiram-se} da locação e {a:transfere|transferem} {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES} a sua posição no contrato, com todos os direitos e obrigações dele decorrentes. {s:O LOCATÁRIO ENTRANTE aceita e assume|Os LOCATÁRIOS ENTRANTES aceitam e assumem} a condição de {s:locatário|locatários} para todos os fins de direito, e {l:a LOCADORA consente|as LOCADORAS consentem} expressamente com esta transferência.

[se varios_entrantes]**Parágrafo único** – Os LOCATÁRIOS ENTRANTES respondem solidariamente entre si por todas as obrigações da locação (art. 2º da Lei nº 8.245/91).[fim]

**CLÁUSULA #** – Continuam as condições em vigor do contrato, inclusive o prazo da locação, que não recomeça com esta transferência[se indeterminado] (prazo indeterminado)[senão] e termina em {data_fim}[fim]: aluguel mensal de **{aluguel_atual}**[se bonificacao], com bonificação de {bonificacao_percentual} para pagamento até o vencimento[fim], com vencimento todo dia {dia_vencimento} de cada mês e reajuste anual pela variação d{indice}, no aniversário do contrato original.

## DOS DÉBITOS ATÉ A DATA DA TROCA

**CLÁUSULA #** – {a:O LOCATÁRIO SAINTE responde|Os LOCATÁRIOS SAINTES respondem} pelos aluguéis, encargos, contas de consumo (água, energia elétrica e gás), taxas de condomínio, IPTU e demais obrigações da locação referentes ao período até {data_vespera}, ainda que cobrados ou apurados depois desta data. A partir de {data_troca}, essas obrigações passam a ser {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}.

**Parágrafo único** – Este termo não dá quitação dos valores do período {a:do LOCATÁRIO SAINTE|dos LOCATÁRIOS SAINTES}, que poderão ser cobrados a qualquer tempo. Eventual acerto entre quem sai e quem entra sobre esses valores vale só entre eles e não obriga {l:a LOCADORA|as LOCADORAS}.

## DO ESTADO DO IMÓVEL

**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE declara|Os LOCATÁRIOS ENTRANTES declaram} conhecer o estado de conservação do imóvel, conforme o relatório da vistoria de entrada que integra o contrato, e {s:assume|assumem} a obrigação de restituí-lo, ao fim da locação, no estado descrito nessa vistoria, ressalvado o desgaste natural pelo uso normal.

## DA GARANTIA

[se garantia_nova]${GARANTIA_NOVA_TROCA}[senão][se caucao]**CLÁUSULA #** – A caução de {caucao_valor} prestada no contrato continua depositada como garantia da locação e passa a garantir as obrigações {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}, sem prejuízo de seu uso para os débitos do período anterior a esta data. {a:O LOCATÁRIO SAINTE transfere|Os LOCATÁRIOS SAINTES transferem} {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES} o direito à devolução da caução, {a:declara|declaram} ter feito diretamente com {s:ele|eles} o acerto desse valor e nada ter a reclamar {l:da LOCADORA|das LOCADORAS} a esse respeito.${ACERTO_POUPANCA}

**Parágrafo único** – A caução continua a ser atualizada a cada reajuste anual do aluguel, conforme o contrato, e será devolvida {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES} ao fim da locação, com os rendimentos, observadas as condições do contrato.[fim]

[se deposito]**CLÁUSULA #** – O depósito de garantia de {deposito_valor} prestado no contrato continua como garantia da locação e passa a garantir as obrigações {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}, sem prejuízo de seu uso para os débitos do período anterior a esta data. {a:O LOCATÁRIO SAINTE transfere|Os LOCATÁRIOS SAINTES transferem} {s:ao LOCATÁRIO ENTRANTE|aos LOCATÁRIOS ENTRANTES} o direito ao saldo do depósito, {a:declara|declaram} ter feito diretamente com {s:ele|eles} o acerto desse valor e nada ter a reclamar {l:da LOCADORA|das LOCADORAS} a esse respeito.${ACERTO_POUPANCA}[fim]

[se fiador]**CLÁUSULA #** – {f:O FIADOR declara|Os FIADORES declaram} conhecer e aceitar a substituição do locatário e {f:garante|garantem} as obrigações {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}, solidariamente, como {f:fiador e principal pagador|fiadores e principais pagadores}, nas condições do contrato, até a entrega real e definitiva das chaves.[fim]

[se seguro_fianca]**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE apresentará|Os LOCATÁRIOS ENTRANTES apresentarão}, em até 30 (trinta) dias, o seguro fiança locatícia em seu nome, ou o endosso da apólice em vigor, sob pena de infração contratual.[fim]

[se sem_garantia]**CLÁUSULA #** – A locação continua sem garantia, como no contrato.[fim][fim]

## DISPOSIÇÕES FINAIS

${CONTAS_TROCA}

**CLÁUSULA #** – Permanecem em vigor todas as demais cláusulas e condições do contrato de locação não alteradas por este Termo Aditivo, que passa a fazer parte integrante dele.

E por estarem de acordo, as partes assinam este Termo Aditivo em vias de igual teor e forma, uma para cada parte[se testemunhas], na presença das testemunhas abaixo[fim].

> {cidade}, {data_assinatura}.

[assinaturas]`;

/** ``tipo``: "aditivo" (troca do vencimento) e "aditivo_troca" (troca de inquilino) para os termos aditivos (sem tipo: contrato). */
export const MODELOS_PADRAO = [
  {
    nome: 'Residencial',
    texto: `# CONTRATO DE LOCAÇÃO RESIDENCIAL

${PARTES}

${ITENS}

${ALUGUEL}

${CONSERVACAO}

${RESTITUICAO}

${MULTA('a multa de 3 (três) meses de aluguel, proporcional ao tempo restante do contrato')}

${RESCISAO('72 (setenta e duas) horas')}

${GARANTIA}

${FINAIS('')}`,
  },
  {
    nome: 'Não residencial (comercial)',
    texto: `# CONTRATO DE LOCAÇÃO NÃO RESIDENCIAL

${PARTES}

${ITENS}

${ALUGUEL}

${CONSERVACAO}

${CONDOMINIO}

${RESTITUICAO}

${MULTA('a multa de 3 (três) meses de aluguel, proporcional ao tempo restante do contrato')}

${RESCISAO('48 (quarenta e oito) horas')}

${GARANTIA}

${FINAIS('')}`,
  },
  {
    nome: 'Aditivo de vencimento (a pedido do inquilino)',
    tipo: 'aditivo',
    texto: ADITIVO_VENCIMENTO,
  },
  {
    nome: 'Aditivo de troca de inquilino (herança do contrato)',
    tipo: 'aditivo_troca',
    texto: ADITIVO_TROCA,
  },
  {
    nome: 'Aditivo de novo valor do aluguel (negociado)',
    tipo: 'aditivo_valor',
    texto: ADITIVO_VALOR,
  },
  // outros documentos da locação (24/11/2026, modelos-documentos.js): sempre no fim (o id negativo dos padrões é a posição)
  ...modelosDocumentos(PARTES),
];

const ENDERECO_PARAGRAFO = '**Parágrafo único** – As partes se obrigam a comunicar qualquer mudança de endereço, inclusive de endereço eletrônico.';
/**
 * Revisão jurídica de 2026-11-12 nos modelos de contrato já gravados: [texto antigo exato, texto novo]. Só troca o que
 * ainda está igual ao antigo (texto editado à mão fica como está). Aplicada em normalizar() (regras.js).
 */
export const ATUALIZACOES_MODELO = [
  ['**CLÁUSULA #vistoria** – O LOCATÁRIO recebe, no ato da assinatura do presente contrato, as dependências do imóvel em perfeitas condições de serem ocupadas, conforme relatório de vistoria anexo a este contrato, obrigando-se a manter tudo como recebeu e a restituí-lo no mesmo estado de conservação, higiene e perfeito funcionamento.', VISTORIA_ENTRADA],
  ['conforme documento de vistoria em anexo.[fim]', 'conforme a vistoria de entrada.[fim]'],
  ['Caso não proceda desta forma, incidirá a multa prevista na cláusula {cl:multa}.', SEM_AVISO],
  ['[se residencial]**CLÁUSULA #** – DA REPRESENTAÇÃO PERANTE AS CONCESSIONÁRIAS DE SERVIÇOS PÚBLICOS: o LOCATÁRIO autoriza expressamente {l:a LOCADORA|as LOCADORAS} (ou seu administrador devidamente constituído) a representá-lo perante a Companhia Paranaense de Energia (COPEL) e a Companhia de Saneamento do Paraná (SANEPAR), para solicitar a alteração de titularidade das contas, pedidos de ligação, desligamento, religação, parcelamentos de débitos gerados no período da locação, segunda via de faturas e histórico de consumo, obrigando-se a fornecer a documentação necessária e a assinar os formulários exigidos, sob pena de responder por perdas e danos decorrentes do atraso na regularização das contas.[fim]', REPRESENTACAO],
  ['honorários advocatícios de 25% (vinte e cinco por cento)', 'honorários advocatícios de 20% (vinte por cento)'],
  ['honorários de advogado de 25% (vinte e cinco por cento) sobre o valor da ação', 'honorários de advogado de 20% (vinte por cento) sobre o valor da ação'],
  ['a multa proporcional de 10% (dez por cento) sobre o tempo restante do contrato', 'a multa de 3 (três) meses de aluguel, proporcional ao tempo restante do contrato'],
  [ENDERECO_PARAGRAFO, `${ENDERECO_PARAGRAFO}\n\n${LGPD}`, 'DOS DADOS PESSOAIS'],
  // tarifa do boleto de volta ao contrato (24/11/2026): antes do parágrafo das despesas cobradas a qualquer tempo
  [DESPESAS_A_QUALQUER_TEMPO, `${TARIFA_BOLETO}\n\n${DESPESAS_A_QUALQUER_TEMPO}`, 'O LOCATÁRIO reembolsará, junto com cada aluguel, a tarifa bancária'], // marca só da cláusula (o resumo também fala da tarifa)
  // advogado (24/11/2026, item 2.1): multa e juros não incidem sobre a tarifa (o ponto final antigo vira o do fim da frase nova)
  [`${TARIFA_BOLETO_SEM_MULTA}
`, `${TARIFA_BOLETO}
`, 'A multa e os juros por atraso não incidem sobre a tarifa.'],
  // revisão de 2026-11-13 (respostas do dono no artefato da revisão jurídica)
  [VISTORIA_ENTRADA_1211, VISTORIA_ENTRADA],
  [`${PRAZO_ANTIGO}[fim]`, `${PRAZO_PARAGRAFO}[fim]`, '[se retomada_livre]'],
  ["[se iptu_inquilino]**Parágrafo** – Fica estabelecido", `${EXTRAORDINARIAS}[se iptu_inquilino]**Parágrafo** – Fica estabelecido`, 'despesas extraordinárias de condomínio'],
  ["A multa contratual será sempre devida integralmente, seja qual for o tempo decorrido do presente contrato e tantas vezes quantas forem as violações, além de a parte infratora arcar com todas", "Além da multa, a parte infratora arcará com todas"],
  ["Para fins de acerto final, considera-se realizada a entrega do imóvel no momento em que ele esteja tal como na vistoria inicial.", "O aluguel e os encargos são devidos até a data da devolução das chaves. Os reparos necessários para o imóvel voltar ao estado da vistoria de entrada, ressalvado o desgaste natural do uso, serão descontados da garantia em dinheiro, quando houver, ou cobrados do LOCATÁRIO, com base em orçamento ou nota do serviço."],
  ["bem como de falecimento ou insolvência do fiador, ou de sua transferência para outra localidade, se não for substituído em até 30 (trinta) dias por outro idôneo", "bem como de falecimento, insolvência, recuperação judicial ou falência do fiador, de sua exoneração da fiança, da venda ou oneração dos imóveis que garantiam a fiança, ou de sua mudança para outra localidade, se não for substituído em até 30 (trinta) dias, contados da notificação ao LOCATÁRIO, por outro idôneo"],
  ["a tomar posse do imóvel independentemente de procedimento judicial prévio, se ficar comprovado o abandono do imóvel pelo LOCATÁRIO.", "a retomar a posse do imóvel se ficar comprovado o abandono pelo LOCATÁRIO, por ata notarial ou declaração de 2 (duas) testemunhas, depois de notificar o LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES}[fim] por escrito, com prazo de 5 (cinco) dias úteis para se manifestar. Os bens deixados no imóvel serão relacionados em inventário, com fotos, e ficarão à disposição do LOCATÁRIO por 30 (trinta) dias."],
  ["\n**CLÁUSULA #** – O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES}[fim] ficam cientes de que a administradora do imóvel é associada ao SERASA e ao SCPC e incluirá no cadastro de inadimplentes todo atraso de pagamento de aluguéis e encargos vencidos.\n", '', 'depois do aviso prévio feito pelo próprio órgão'],
  ["**CLÁUSULA #** – O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES}[fim] aceitam como válidas todas as comunicações", `${NEGATIVACAO}\n\n**CLÁUSULA #** – O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES}[fim] aceitam como válidas todas as comunicações`, 'depois do aviso prévio feito pelo próprio órgão'],
  ["assinam em duas vias de igual teor e forma, obrigando-se", "assinam este contrato por assinatura eletrônica, que reconhecem como válida (Lei nº 14.063/2020 e Medida Provisória nº 2.200-2/2001), ou, no papel, em duas vias de igual teor e forma, na presença de 2 (duas) testemunhas, obrigando-se"],
  // aditivo da troca de titular (2026-11-13): contas de consumo trocadas pela empresa, com a autorização de quem sai e de quem entra
  [CONTAS_TROCA_ANTIGA, CONTAS_TROCA, 'DAS CONTAS DE CONSUMO'],
  // aditivo da troca de titular (2026-11-13): valor da garantia com os rendimentos da poupança (acerto entre os inquilinos ou devolução)
  [ACERTO_CAUCAO_ANTIGO, `${ACERTO_CAUCAO_ANTIGO}${ACERTO_POUPANCA}`],
  [ACERTO_DEPOSITO_ANTIGO, `${ACERTO_DEPOSITO_ANTIGO}${ACERTO_POUPANCA}`],
  [DEVOLUCAO_ANTIGA, `será devolvida {a:ao LOCATÁRIO SAINTE|aos LOCATÁRIOS SAINTES}, com a correção prevista no contrato${DEVOLUCAO_POUPANCA}, descontados`],
  // mutirão de 19/11 (lote F1): seguro incluso, concordância com um ou vários fiadores, caução de 1 aluguel, abertura dos aditivos
  [SEGURO_ANTIGO, SEGURO_INCENDIO, '[se seguro_incluso]'],
  ['recuperação judicial ou falência do fiador, de sua exoneração', 'recuperação judicial ou falência {f:do fiador|de qualquer dos fiadores}, de sua exoneração'],
  ['constitui {f:o FIADOR|os FIADORES} seu procurador,', 'constitui {f:o FIADOR seu procurador|os FIADORES seus procuradores},'],
  ['equivalente a {caucao_meses} meses de aluguel', 'equivalente a {caucao_meses_aluguel} de aluguel'],
  ['O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES}[fim] aceitam como válidas', 'O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES} aceitam[senão] aceita[fim] como válidas'],
  // a negativação (revisão de 13/11) entra antes das comunicações também quando elas já estão no texto novo
  ["**CLÁUSULA #** – O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES} aceitam[senão] aceita[fim] como válidas todas as comunicações", `${NEGATIVACAO}\n\n**CLÁUSULA #** – O LOCATÁRIO[se fiador] e {f:o FIADOR|os FIADORES} aceitam[senão] aceita[fim] como válidas todas as comunicações`, 'depois do aviso prévio feito pelo próprio órgão'],
  ['Contrato de Locação {finalidade} do imóvel {objeto},', 'Contrato de Locação {finalidade} que tem por objeto {objeto},'],
  [" úteis para providenciar a vistoria do imóvel. O aluguel e os encargos", ` úteis para providenciar a vistoria do imóvel. ${CONVITE_SAIDA} O aluguel e os encargos`, 'convidado por escrito, por e-mail, a acompanhar a vistoria'],
  // cláusulas aprovadas pelo advogado em 24/11/2026 (itens 3.1 a 3.5 e 4.1 a 4.5): a cláusula dos honorários "em qualquer caso"
  // sai antes da troca dos parágrafos do atraso (o sinal de feito é o texto novo dos honorários)
  [HONORARIOS_EM_QUALQUER_CASO, '', MARCA_HONORARIOS],
  [ATRASO_ANTIGO('honorários advocatícios de 20% (vinte por cento)'), ATRASO_E_COBRANCA, MARCA_HONORARIOS],
  [ATRASO_ANTIGO('honorários de advogado'), ATRASO_E_COBRANCA, MARCA_HONORARIOS],
  [MULTA_ENCARGOS_ANTIGO('honorários de advogado de 20% (vinte por cento) sobre o valor da ação'), MULTA_ENCARGOS],
  [MULTA_ENCARGOS_ANTIGO('honorários de advogado'), MULTA_ENCARGOS],
  [EXTRAORDINARIAS, `${SERVICOS_EXTRAS}\n\n${EXTRAORDINARIAS}`, 'Serviços pedidos pelo LOCATÁRIO que não sejam obrigação'],
  [VISTORIA_AGENDADA, `${VISTORIA_AGENDADA}\n\n${VISITA_PERDIDA}`, 'pagará o custo comprovado da nova visita ou vistoria'],
  [ENTREGA, `${ENTREGA}\n\n${PINTURA_SAIDA}`, 'Quanto à pintura, na entrega do imóvel'],
  // resumo em perguntas e respostas na última página (24/11/2026): só nos contratos, onde o fecho continua igual
  [FECHO_CONTRATO, `${FECHO_CONTRATO}\n\n${RESUMO_CONTRATO}`, 'RESUMO DO CONTRATO EM PERGUNTAS E RESPOSTAS'],
  // resumo gravado antes da tarifa ir sempre ao contrato (24/11): a frase da tarifa passa a sair sempre
  [TARIFA_RESUMO_ANTIGA, TARIFA_RESUMO],
  // resumo sem a pergunta dos animais e com o dia não útil como regra dos bancos (decisões do dono, 24/11)
  [`${DIA_NAO_UTIL_ANTIGO}\n\n**2. O que acontece se eu pagar atrasado?**`, `${DIA_NAO_UTIL}\n\n**2. O que acontece se eu pagar atrasado?**`],
  [RESUMO_FIM_COM_ANIMAIS, RESUMO_FIM],
  // resumo: a transferência pelo empregador só para pessoa física (item 5.2 do advogado, 24/11/2026)
  [`${TRANSFERIDO}[fim]`, `${TRANSFERIDO_PF}[fim]`, '[se não pj] A lei dispensa essa multa'],
  // pacote de 06/12/2026, sem mudar o texto aprovado pelo advogado: a perda da bonificação só no contrato que tem bonificação;
  // a concordância dos encargos incluídos ("seguro incêndio, que fica"); no resumo, o seguro incluso só na frase própria dele
  ['O aluguel não pago no vencimento, além de não fazer jus à bonificação de pontualidade, ficará sujeito',
    'O aluguel não pago no vencimento[se bonificacao], além de não fazer jus à bonificação de pontualidade,[fim] ficará sujeito', '[se bonificacao], além de não fazer jus'],
  [' O valor do aluguel contempla {encargos_inclusos}, que ficam a cargo', ' O valor do aluguel contempla {encargos_inclusos}, que {i:fica|ficam} a cargo'],
  ['[se tem_incluso] Já estão incluídos no aluguel, por conta {l:da LOCADORA|das LOCADORAS}: {encargos_inclusos}.[fim]',
    '[se outros_inclusos] Já estão incluídos no aluguel, por conta {l:da LOCADORA|das LOCADORAS}: {outros_inclusos}.[fim]'],
];

/** Aplica ATUALIZACOES_MODELO num texto de contrato (o 3º item, quando há, é o sinal de que a troca já foi feita). */
export function atualizarTextoModelo(texto) {
  let t = String(texto || '').replace(/\r\n/g, '\n');
  for (const [antigo, novo, feito] of ATUALIZACOES_MODELO) if (t.includes(antigo) && !t.includes(feito || novo)) t = t.split(antigo).join(novo);
  return t;
}

/**
 * Texto de um modelo gravado depois de todas as atualizações automáticas (os mesmos passos e na mesma ordem que normalizar()
 * fazia, um a um, até 24/11; nenhum foi tirado). `m` = { tipo, texto }. O texto editado à mão fica como está.
 * Também na nuvem (nuvem/cofre.mjs): dois aparelhos com versões diferentes do site atualizam o mesmo modelo sozinhos e,
 * sem ninguém ter editado, isso não é conflito (24/11).
 */
export function textoAtualizadoDoModelo(m) {
  let texto = m?.texto;
  if (!texto || typeof texto !== 'string') return texto;
  const tipo = m.tipo;
  const trocar = (t) => { const novo = atualizarTextoModelo(t); return novo !== t.replace(/\r\n/g, '\n') ? novo : t; };
  // cláusulas do FCI (só saem com o FCI ativado) entram nos modelos de contrato já gravados, antes da renovação
  if (!tipo && !texto.includes('[se fci]') && texto.includes('## RENOVAÇÃO DO CONTRATO')) {
    texto = texto.replace('## RENOVAÇÃO DO CONTRATO', `${CLAUSULAS_FCI}\n\n## RENOVAÇÃO DO CONTRATO`);
  }
  // revisão jurídica de 2026-11-12 e seguintes: troca só o texto antigo que continua igual
  if (!tipo) texto = trocar(texto);
  // termo de troca de inquilino: a garantia nova (a de quem sai é devolvida); o texto da garantia que continua fica no [senão]
  if (tipo === 'aditivo_troca' && !texto.includes('[se garantia_nova]')) {
    const t = texto.replace(/\r\n/g, '\n');
    const ini = t.indexOf('## DA GARANTIA\n');
    const fim = t.indexOf('\n\n## ', ini + 1);
    if (ini >= 0 && fim >= 0) {
      const corpo = ini + '## DA GARANTIA\n'.length;
      texto = `${t.slice(0, corpo)}\n[se garantia_nova]${GARANTIA_NOVA_TROCA}[senão]${t.slice(corpo, fim).trim()}[fim]${t.slice(fim)}`;
    }
  }
  // termo de troca de inquilino (2026-11-13): contas de consumo trocadas pela empresa
  if (tipo === 'aditivo_troca') texto = trocar(texto);
  // outros documentos da locação (revisão do advogado de 24/11/2026): as trocas ficam em modelos-documentos.js
  texto = atualizarTextoDocumento(tipo, texto);
  return texto;
}
