import assert from 'node:assert/strict';
import test from 'node:test';
import * as K from '../docs/js/contratos.js';
import { atualizarTextoModelo, MODELOS_PADRAO, RESUMO_CONTRATO } from '../docs/js/modelos-contrato.js';
import * as R from '../docs/js/regras.js';

// Resumo do contrato em perguntas e respostas (pedido do dono em 24/11/2026): última página dos contratos, com os valores
// do próprio contrato. Dados fictícios (CPF de teste 529.982.247-25).
const SOBRA = /\{[^}]*\}|\[[a-z_]+\?\]|\[se |\[senão\]|\[fim\]|CL[ÁA]USULA #|\[nova página\]/;
const texto = (blocos) => blocos.map((b) => (b.runs ? b.runs.map((r) => r.t).join('') : `[${b.tipo}]`)).join('\n');

function banco() {
  const d = { emitentes: [{ id: 1, razao_social: 'EMPRESA LOCADORA EXEMPLO LTDA', cnpj: '11.222.333/0001-81', assina_documentos: true, uf_sede: 'PR', ativo: true }],
    participacoes: [], fiadores: [{ id: 1, contrato_id: 1, nome: 'José de Teste Lima', cpf: '111.444.777-35' }], titularidades: [], listas: {},
    imoveis: [{ id: 1, nome: 'Casa', endereco: 'Rua das Flores, 120', cidade: 'Curitiba', uf: 'PR' }] };
  const c = { id: 1, imovel_id: 1, inquilino_nome: 'Maria de Teste Souza', inquilino_cpf: '529.982.247-25', aluguel_inicial: 190000, desconto_pontualidade_percentual: 10,
    dia_vencimento: 10, data_entrada: '2026-12-01', vigencia_inicio: '2026-12-01', vigencia_fim: '2029-05-31', prazo_meses: 30, prazo_tipo: 'Determinado',
    indice_correcao: 'IPCA', garantia_tipo: 'Caução', caucao_meses: 2, finalidade: 'Residencial', multa_percentual: 2, juros_mensal_percentual: 1,
    conta_agua: 'Por conta do inquilino', conta_energia: 'Por conta do inquilino', conta_iptu: 'Por conta do inquilino', conta_seguro: 'Por conta do inquilino', conta_condominio: 'Não tem' };
  return { d, c };
}
const resumoDe = (blocos) => texto(blocos.slice(blocos.findIndex((b) => b.tipo === 'nova_pagina')));

test('os dois contratos terminam com uma folha nova, depois das assinaturas, com as 15 perguntas', () => {
  const { d, c } = banco();
  for (const m of MODELOS_PADRAO.filter((x) => !x.tipo)) {
    const blocos = K.montarContrato(m.texto, K.dadosDoContrato(d, c, { data: '2026-11-24' }));
    const q = blocos.findIndex((b) => b.tipo === 'nova_pagina');
    assert.equal(blocos[q - 1].tipo, 'assinaturas', `${m.nome}: o resumo vem logo depois das assinaturas`);
    assert.equal(texto([blocos[q + 1]]), 'RESUMO DO CONTRATO EM PERGUNTAS E RESPOSTAS');
    const r = resumoDe(blocos);
    assert.equal((r.match(/^\d+\. .*\?$/gm) || []).length, 15, m.nome);
    assert.doesNotMatch(r, /animais/, 'a pergunta dos animais saiu (decisão do dono, 24/11)');
    assert.match(r, /Pela regra dos bancos \(não é uma cláusula deste contrato\), o boleto que vence em sábado, domingo ou feriado pode ser pago no dia útil seguinte, sem multa\./);
    assert.doesNotMatch(texto(blocos), SOBRA, m.nome);
    assert.match(K.contratoHtml(blocos, { logo: '', rodape: [] }), /<div class="ct-nova-pagina"><\/div><h2 class="ct-secao">RESUMO DO CONTRATO/);
  }
});

test('os valores vêm do contrato: aluguel, vencimento, multa e juros com exemplo, reajuste, prazo e multa da saída', () => {
  const { d, c } = banco();
  const r = resumoDe(K.montarContrato(MODELOS_PADRAO[0].texto, K.dadosDoContrato(d, c, { data: '2026-11-24' })));
  assert.match(r, /O aluguel é de R\$ 1\.900,00 \(mil e novecentos reais\)\. Pagando até o vencimento, há bonificação de 10% \(dez por cento\) e o valor fica em R\$ 1\.710,00/);
  assert.match(r, /vence todo dia 10 \(dez\) de cada mês/);
  assert.match(r, /O IPTU vem no mesmo boleto, assim como o seguro contra incêndio\./);
  assert.match(r, /multa de 2% \(dois por cento\) e juros de 1% \(um por cento\) ao mês/);
  assert.match(r, /R\$ 1\.900,00 \+ R\$ 38,00 de multa \+ R\$ 6,30 de juros = R\$ 1\.944,30/);
  assert.match(r, /pela variação acumulada no período do IPCA/);
  assert.match(r, /caução continuar equivalente a 2 \(dois\) meses de aluguel/);
  assert.match(r, /de 01 de dezembro de 2026 a 31 de maio de 2029/);
  assert.match(r, /faltam 15 dos 30 meses, a multa é de 3 × R\$ 1\.900,00 × 15\/30 = R\$ 2\.850,00/);
  assert.match(r, /caução de R\$ 3\.420,00/);
  assert.match(r, /em até 72 \(setenta e duas\) horas úteis/);
  assert.match(r, /valem as cláusulas do contrato e a Lei nº 8\.245\/91/);
});

test('variações: fiador, depósito, seguro fiança, sem garantia, prazo indeterminado, não residencial, sem bonificação, incluso, condomínio, FCI', () => {
  const variacoes = [
    [{ garantia_tipo: 'Fiador' }, [/A garantia é a fiança: o FIADOR responde/, /o nome do LOCATÁRIO e do FIADOR pode ir/], [/caução/]],
    [{ garantia_tipo: 'Depósito garantia', deposito_valor: 380000 }, [/depósito de R\$ 3\.800,00/, /descontados do depósito/], [/caução/]],
    [{ garantia_tipo: 'Seguro fiança' }, [/seguro fiança locatícia/], []],
    // fiador + depósito: as duas garantias, sem frase colada ("LOCATÁRIO.A garantia") nem "A garantia é" repetido
    [{ garantia_tipo: 'Fiador + depósito', deposito_valor: 380000 }, [/depósito de R\$ 3\.800,00/, /devolvido ao LOCATÁRIO\. Além do depósito, há a fiança: o FIADOR responde/], [/LOCATÁRIO\.A /, /A garantia é a fiança/]],
    // juros do exemplo pela conta do boleto (juros de um dia sem os décimos de centavo × 10): R$ 1,11 × 10 = R$ 11,10, não R$ 11,11
    [{ aluguel_inicial: 333333, multa_percentual: 10 }, [/R\$ 3\.333,33 \+ R\$ 333,33 de multa \+ R\$ 11,10 de juros = R\$ 3\.677,76/], []],
    [{ garantia_tipo: 'Sem garantia' }, [/não tem garantia/], []],
    [{ prazo_tipo: 'Indeterminado' }, [/prazo indeterminado, a partir de 01 de dezembro de 2026/], [/multa de 3 \(três\) meses de aluguel, proporcional/]],
    [{ finalidade: 'Não residencial', atividade: 'escritório' }, [/48 \(quarenta e oito\) horas úteis/], [/72 \(setenta/]],
    [{ desconto_pontualidade_percentual: 0 }, [/O aluguel é de R\$ 1\.900,00 \(mil e novecentos reais\)\. Ele vence/, /Paga-se o valor com multa/], [/bonificação/]],
    [{ conta_agua: 'Incluso no aluguel', conta_seguro: 'Incluso no aluguel' }, [/Já estão incluídos no aluguel, por conta da LOCADORA: água e esgoto\. O seguro contra incêndio é contratado pela LOCADORA/], [/seguro incêndio\./]],
    // pacote de 06/12/2026: só o seguro incluso sai uma vez, na frase dele (antes também na lista dos inclusos)
    [{ conta_seguro: 'Incluso no aluguel' }, [/O seguro contra incêndio é contratado pela LOCADORA/], [/Já estão incluídos no aluguel/]],
    [{ conta_condominio: 'Por conta do inquilino' }, [/despesas extraordinárias do condomínio/], []],
    [{ fci_percentual: 5, fci_indice: 'Poupança' }, [/Fundo de Conservação do Imóvel \(FCI\) paga primeiro os reparos/], []],
  ];
  for (const [v, tem, naoTem] of variacoes) {
    const { d, c } = banco();
    for (const m of MODELOS_PADRAO.filter((x) => !x.tipo)) {
      const blocos = K.montarContrato(m.texto, K.dadosDoContrato(d, { ...c, ...v }, { data: '2026-11-24' }));
      const r = resumoDe(blocos);
      assert.doesNotMatch(texto(blocos), SOBRA, `${m.nome} ${JSON.stringify(v)}`);
      for (const x of tem) assert.match(r, x, `${m.nome} ${JSON.stringify(v)}`);
      for (const x of naoTem) assert.doesNotMatch(r, x, `${m.nome} ${JSON.stringify(v)}`);
    }
  }
  // duas locadoras: plural
  const { d, c } = banco();
  d.emitentes = [{ ...d.emitentes[0], assina_documentos: false }, { ...d.emitentes[0], id: 2, razao_social: 'SEGUNDA LOCADORA LTDA', assina_documentos: false }];
  d.participacoes = [{ imovel_id: 1, emitente_id: 1 }, { imovel_id: 1, emitente_id: 2 }];
  const r = resumoDe(K.montarContrato(MODELOS_PADRAO[0].texto, K.dadosDoContrato(d, c)));
  assert.match(r, /autorização por escrito das LOCADORAS/);
  assert.doesNotMatch(r, /da LOCADORA\b/);
});

test('modelos já gravados recebem o resumo uma vez; termo aditivo e contrato com o fim editado ficam como estão', () => {
  const antigo = MODELOS_PADRAO[0].texto.replace(`\n\n${RESUMO_CONTRATO}`, '');
  assert.ok(!antigo.includes('RESUMO DO CONTRATO'));
  const novo = atualizarTextoModelo(antigo);
  assert.equal(novo, MODELOS_PADRAO[0].texto, 'o texto antigo vira o padrão de hoje');
  assert.equal(atualizarTextoModelo(novo), novo, 'não entra duas vezes');
  assert.equal(atualizarTextoModelo(antigo.replace(/\n/g, '\r\n')), MODELOS_PADRAO[0].texto, 'arquivo com quebra de linha do Windows');
  const editado = antigo.replace('a qualquer título.', 'a qualquer título, combinado à parte.');
  assert.equal(atualizarTextoModelo(editado), editado, 'fim editado à mão: não mexe');
  const troca = MODELOS_PADRAO.find((m) => m.tipo === 'aditivo_troca').texto;
  assert.equal(atualizarTextoModelo(troca), troca, 'termo aditivo não ganha o resumo');
  // pela migração do banco (normalizar)
  const d = R.bancoVazio();
  d.modelos_contrato = [{ id: 1, nome: 'Residencial', texto: antigo, padrao: 'Residencial' }, { id: 2, nome: 'Troca', tipo: 'aditivo_troca', texto: troca }];
  R.normalizar(d);
  assert.match(d.modelos_contrato[0].texto, /RESUMO DO CONTRATO EM PERGUNTAS E RESPOSTAS/);
  assert.doesNotMatch(d.modelos_contrato[1].texto, /RESUMO DO CONTRATO/);
});

test('o resumo pode ser usado sozinho com os dados de qualquer contrato (ex.: no termo da reserva)', () => {
  const { d, c } = banco();
  const blocos = K.montarContrato(RESUMO_CONTRATO, K.dadosDoContrato(d, c));
  assert.equal(blocos[0].tipo, 'nova_pagina');
  assert.doesNotMatch(texto(blocos), SOBRA);
  for (const campo of ['exemplo_atraso', 'exemplo_saida']) assert.deepEqual(K.camposDesconhecidosDoModelo(`{${campo}}`), []);
  assert.equal(K.dadosDoContrato(d, { ...c, aluguel_inicial: 0 }).campos.exemplo_atraso, '', 'sem aluguel, sem exemplo');
  // multa e juros do exemplo são os do contrato (em branco = regras multa_padrao/juros_padrao, como a cláusula)
  const ex = (x) => K.dadosDoContrato(d, { ...c, aluguel_inicial: 100000, ...x }).campos.exemplo_atraso;
  assert.match(ex({ multa_percentual: '', juros_mensal_percentual: '' }), /R\$ 20,00 de multa/, 'em branco: 2%');
  assert.match(ex({ multa_percentual: 10, juros_mensal_percentual: 1 }), /R\$ 100,00 de multa/, 'contrato com 10%');
  assert.match(ex({ multa_percentual: 0, juros_mensal_percentual: 0 }), /R\$ 0,00 de multa \+ R\$ 0,00 de juros/, '0 continua 0');
});

test('tarifa do boleto: o resumo fala sempre dela (como a cláusula), com o valor do cadastro do contrato', () => {
  const { d, c } = banco();
  for (const m of MODELOS_PADRAO.filter((x) => !x.tipo)) {
    const com = resumoDe(K.montarContrato(m.texto, K.dadosDoContrato(d, { ...c, taxa_boleto: 350 })));
    assert.match(com, /também paga, junto com cada aluguel, a tarifa bancária de emissão do boleto, hoje de R\$ 3,50 \(três reais e cinquenta centavos\), pelo valor cobrado pelo banco\./, m.nome);
    const sem = resumoDe(K.montarContrato(m.texto, K.dadosDoContrato(d, { ...c, taxa_boleto: 0 })));
    assert.match(sem, /também paga, junto com cada aluguel, a tarifa bancária de emissão do boleto, pelo valor cobrado pelo banco\./, `${m.nome}: sem valor no cadastro`);
  }
  // resumo gravado antes (frase só com valor) passa à frase de hoje, uma vez
  const antiga = '[se tarifa_boleto] O LOCATÁRIO também paga, junto com cada aluguel, a tarifa bancária de emissão do boleto, hoje de {tarifa_boleto}.[fim]';
  const atual = MODELOS_PADRAO[0].texto;
  const gravado = atual.replace(/ O LOCATÁRIO também paga, junto com cada aluguel, a tarifa bancária de emissão do boleto\[se tarifa_boleto\], hoje de \{tarifa_boleto\}\[fim\], pelo valor cobrado pelo banco\./, antiga);
  assert.notEqual(gravado, atual);
  assert.equal(atualizarTextoModelo(gravado), atual);
  assert.equal(atualizarTextoModelo(atual), atual);
});

test('resumo gravado com a 1ª versão (pergunta dos animais, dia não útil sem "regra dos bancos") passa ao texto de hoje, uma vez', () => {
  const ANIMAIS = '**10. Posso ter animais de estimação?**\n\nO contrato não proíbe. O LOCATÁRIO responde pelos danos que os animais causarem ao imóvel e deve respeitar as regras do condomínio, quando houver.\n\n';
  for (const m of MODELOS_PADRAO.filter((x) => !x.tipo)) {
    const atual = m.texto;
    const i = atual.indexOf('**10. Qual é a garantia');
    // como estava na 1ª versão do resumo (main de 24/11, PR #374)
    const gravado = (atual.slice(0, i) + ANIMAIS + atual.slice(i).replace(/^\*\*(1[0-5])\./gm, (_, n) => `**${Number(n) + 1}.`))
      .replace(' Pela regra dos bancos (não é uma cláusula deste contrato), o boleto que vence em sábado, domingo ou feriado pode ser pago no dia útil seguinte, sem multa.',
        ' Se o vencimento cair em sábado, domingo ou feriado, o pagamento pode ser feito no dia útil seguinte, sem multa.');
    assert.match(gravado, /\*\*16\. Este resumo substitui o contrato\?\*\*/);
    const novo = atualizarTextoModelo(gravado);
    assert.equal(novo, atual, m.nome);
    assert.equal(atualizarTextoModelo(novo), novo, 'não troca duas vezes');
    assert.equal(atualizarTextoModelo(gravado.replace(/\n/g, '\r\n')), atual, 'quebra de linha do Windows');
    // pergunta dos animais editada à mão: a numeração fica como está (não fica pela metade)
    const editado = gravado.replace('quando houver.\n\n**11.', 'quando houver (editado).\n\n**11.');
    assert.equal((atualizarTextoModelo(editado).match(/^\*\*\d+\./gm) || []).length, 16);
  }
});
