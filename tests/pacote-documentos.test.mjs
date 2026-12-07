// Pacote de melhorias de 06/12/2026, lote 5 (documentos e comunicações): um teste por erro corrigido. Dados fictícios do
// cenário do teste de mercado (tests/mercado-fixo.mjs: CPF de teste 529.982.247-25, CNPJ 11.222.333/0001-81).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as CR from '../docs/js/config-regras.js';
import * as K from '../docs/js/contratos.js';
import * as DL from '../docs/js/documentos-locacao.js';
import { dadosDoEmail } from '../docs/js/email-dados.js';
import { atualizarTextoModelo, MODELOS_PADRAO } from '../docs/js/modelos-contrato.js';
import { atualizarTextoEmail, MODELOS_EMAIL, modeloEmail, montarEmail } from '../docs/js/modelos-email.js';
import * as REC from '../docs/js/recibos.js';
import * as R from '../docs/js/regras.js';
import { cenario } from './mercado-fixo.mjs';

const texto = (blocos) => blocos.map((b) => (b.tipo === 'assinaturas' ? `[ASSINATURAS ${b.pessoas.map((p) => `${p.nome} / ${p.papel}`).join(' | ')}]` : (b.runs || []).map((r) => r.t).join(''))).join('\n');
const email = (d, chave, alvo, respostas = {}, hoje = '2026-11-20') => montarEmail(modeloEmail(d, chave), dadosDoEmail(d, alvo, respostas, hoje)).texto;
const contrato = (d, c, i = 0) => texto(K.montarContrato(K.modelosDe(d)[i].texto, K.dadosDoContrato(d, c, { data: '2026-11-20' })));
const documento = (d, c, tipo, valores, data = '2027-03-10') => texto(K.montarContrato(K.modelosDe(d, tipo)[0].texto, K.dadosDoDocumento(d, c, tipo, valores, { data })));

test('A1: o primeiro boleto do e-mail respeita o fim do mês (vencimento dia 31 → 28/02/2027, não 31/02/2027)', () => {
  const { d, c } = cenario();
  Object.assign(c, { dia_vencimento: 31, data_entrada: '2027-01-05', vigencia_inicio: '2027-01-05' });
  d.cobrancas = [];
  for (const chave of ['contrato_assinado', 'vistoria_assinada']) {
    const t = email(d, chave, { contrato: c });
    assert.match(t, /aluguel de 01\/2027, vence em 28\/02\/2027/, chave);
    assert.doesNotMatch(t, /31\/02/, chave);
  }
});

test('A2: termo de troca de garantia sai com a garantia nova registrada (cláusula e assinatura do fiador e do cônjuge)', () => {
  const { d, c } = cenario();
  const valores = { numero_aditivo: '1', data_troca: '2027-03-15', garantia_anterior: 'a caução de R$ 6.900,00', garantia_nova: 'a fiança prestada por JOSÉ FIADOR' };
  // sem a troca registrada: a tela não gera (o aviso diz o que fazer)
  assert.match(DL.faltaTrocaDeGarantia(d, c, valores.data_troca), /Registre antes a troca/);
  R.trocarGarantia(d, c.id, { data: '2027-03-15', garantia_tipo: 'Fiador' }, 'j', { novos: [{ nome: 'José Fiador', cpf: '529.982.247-25', genero: 'Masculino',
    estado_civil: 'Casado(a)', regime_bens: 'Comunhão parcial de bens', nome_conjuge: 'Ana Fiadora', cpf_conjuge: '529.982.247-25' }] });
  assert.equal(DL.faltaTrocaDeGarantia(d, c, valores.data_troca), '');
  assert.match(DL.faltaTrocaDeGarantia(d, c, '2027-03-20'), /última troca registrada é de 15\/03\/2027/);
  const t = documento(d, c, 'aditivo_garantia', valores);
  assert.doesNotMatch(t, /caução nova/);
  assert.match(t, /O FIADOR qualificado acima declara conhecer o contrato/);
  assert.match(t, /JOSÉ FIADOR \/ FIADOR/);
  assert.match(t, /ANA FIADORA \/ CÔNJUGE DO FIADOR/);
  // campos sugeridos pela troca registrada
  assert.deepEqual(DL.camposDaTrocaDeGarantia(d, c, R.trocasGarantiaDo(d, c.id)[0]),
    { data_troca: '2027-03-15', garantia_anterior: 'a caução de R$ 6.900,00', garantia_nova: 'a fiança prestada por JOSÉ FIADOR' });
  // troca de fiador: o termo, gerado antes da data da troca, tem o fiador novo como FIADOR (qualificado e na cláusula) e o que
  // sai assina como "FIADOR QUE SAI", com o cônjuge (dono, 07/12/2026)
  const jose = d.fiadores.find((f) => f.nome === 'José Fiador');
  R.trocarGarantia(d, c.id, { data: '2027-06-01', garantia_tipo: 'Fiador' }, 'j', { saem: [jose.id], novos: [{ nome: 'Rita Fiadora', cpf: '529.982.247-25', genero: 'Feminino', estado_civil: 'Solteiro(a)' }] });
  const t2 = documento(d, c, 'aditivo_garantia', { ...valores, data_troca: '2027-06-01' }, '2027-05-20');
  assert.match(t2, /RITA FIADORA \/ FIADOR \|/);
  assert.match(t2, /JOSÉ FIADOR \/ FIADOR QUE SAI \| ANA FIADORA \/ CÔNJUGE DO FIADOR QUE SAI \(ANUÊNCIA\)/);
  assert.doesNotMatch(t2, /JOSÉ FIADOR \/ FIADOR \|/);
  assert.doesNotMatch(t2, /FIADOR: JOSÉ/, 'o que sai não é qualificado como fiador');
});

test('A2: fiador → caução: o fiador que sai assina o termo, com o cônjuge (dono, 07/12/2026)', () => {
  const { d, c } = cenario();
  Object.assign(c, { garantia_tipo: 'Fiador', caucao_valor: null, caucao_meses: null });
  R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'José Fiador', cpf: '529.982.247-25', genero: 'Masculino', estado_civil: 'Casado(a)',
    regime_bens: 'Comunhão parcial de bens', nome_conjuge: 'Ana Fiadora', cpf_conjuge: '529.982.247-25' }, 'j');
  R.trocarGarantia(d, c.id, { data: '2027-03-15', garantia_tipo: 'Caução', caucao_valor: 690000, caucao_meses: 3 }, 'j');
  const t = documento(d, c, 'aditivo_garantia', { numero_aditivo: '1', data_troca: '2027-03-15', garantia_anterior: 'a fiança prestada por JOSÉ FIADOR', garantia_nova: 'a caução de R$ 6.900,00' });
  assert.match(t, /A caução nova será depositada pelo LOCATÁRIO/);
  assert.match(t, /O fiador que deixa de garantir a locação continua responsável/);
  assert.match(t, /\| JOSÉ FIADOR \/ FIADOR QUE SAI \| ANA FIADORA \/ CÔNJUGE DO FIADOR QUE SAI \(ANUÊNCIA\)\]/);
  assert.doesNotMatch(t, /O FIADOR qualificado acima declara/);
});

test('A3: documentos do novo titular citam a data do contrato original, como o termo da troca', () => {
  const { d, c } = cenario();
  const n = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, contrato_anterior_id: c.id, inquilino_nome: 'Lúcia Teste', inquilino_cpf: '529.982.247-25', inquilino_tipo: 'Pessoa física',
    data_entrada: '2027-03-01', vigencia_inicio: '2027-03-01', vigencia_fim: '2029-05-31', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 250000, dia_vencimento: 10,
    indice_correcao: 'IPCA', garantia_tipo: 'Caução', caucao_valor: 690000, caucao_meses: 3, garantia_na_troca: 'nova', finalidade: 'Residencial' }, 'j');
  assert.equal(K.contratoOriginal(d, n).id, c.id);
  const original = /firmado em 01 de dezembro de 2026/;
  const a = { tipo: 'Novo valor', numero: 3, data: '2027-09-01', data_vigencia: '2027-10-01', valor_anterior: 250000, valor_novo: 270000, percentual: 8 };
  assert.match(texto(K.montarContrato(K.modelosDe(d, 'aditivo_valor')[0].texto, K.dadosDoAditivo(d, n, a))), original);
  const dec = documento(d, n, 'declaracao_pagamentos', { periodo_inicio: '2027-03-01', periodo_fim: '2027-08-31' }, '2027-09-01');
  assert.match(dec, original);
  assert.match(dec, /com início em 01 de março de 2027/, 'o início é o do novo titular');
  assert.match(documento(d, n, 'aviso_desocupacao', { data_saida_prevista: '2027-10-01' }, '2027-09-01'), original);
  assert.doesNotMatch(documento(d, n, 'aviso_desocupacao', { data_saida_prevista: '2027-10-01' }, '2027-09-01'), /firmado em 01 de março de 2027/);
});

test('A4: o primeiro boleto do e-mail pula os meses de carência (com e sem boleto gerado)', () => {
  const { d, c } = cenario();
  d.cobrancas = [];
  Object.assign(c, { carencia_meses: 2, reserva_valor: 0 });
  // sem boleto gerado: pela carência do cadastro (12/2026 e 01/2027 em carência)
  assert.match(email(d, 'contrato_assinado', { contrato: c }), /O primeiro boleto \(aluguel de 02\/2027, vence em 10\/03\/2027\)/);
  for (const comp of ['2026-12', '2027-01', '2027-02']) R.gerarCobrancas(d, comp, 'j');
  assert.equal(R.boletoDoMes(d, c.id, '2026-12').situacao, 'Carência');
  assert.match(email(d, 'contrato_assinado', { contrato: c }), /O primeiro boleto \(aluguel de 02\/2027, vence em 10\/03\/2027\)/);
});

test('A5: "depósito de garantia" com o artigo certo nos e-mails (e nos modelos já gravados)', () => {
  const { d, c } = cenario();
  Object.assign(c, { garantia_tipo: 'Depósito garantia', deposito_valor: 500000, caucao_valor: null, caucao_meses: null });
  const todos = ['contrato_assinar', 'contrato_assinado', 'saida_aviso', 'saida_vistoria', 'saida_chaves'].map((k) => email(d, k, { contrato: c })).join('\n');
  assert.doesNotMatch(todos, /\b(a|da) depósito de garantia|depósito do depósito|depósito de garantia corrigida/);
  assert.match(todos, /Faça o depósito de garantia de R\$ 5\.000,00/);
  assert.match(todos, /Falta o depósito de garantia de R\$ 5\.000,00/);
  assert.match(todos, /Acerto final: depósito de garantia corrigido menos/);
  assert.match(todos, /descontado do depósito de garantia/);
  // caução continua como era
  const caucao = cenario();
  assert.match(email(caucao.d, 'contrato_assinar', { contrato: caucao.c }), /2\. Deposite a caução de R\$ 6\.900,00/);
  // modelo gravado (texto padrão de antes) recebe a troca; só uma vez
  for (const m of MODELOS_EMAIL) {
    const antigo = m.texto.replace(/\{deposito_garantia\}\[se valor_deposito\] de \{valor_deposito\}\[fim\]\[fim\]/, 'depósito[se valor_deposito] de {valor_deposito}[fim] da {tipo_deposito}[fim]')
      .replace('{deposito_garantia}[fim] e entrega', 'depósito da {tipo_deposito}[fim] e entrega')
      .replace('[se caucao]Deposite a caução[senão]Faça o depósito de garantia[fim] de', 'Deposite a {tipo_deposito} de')
      .replace('Recebemos também {a_garantia}', 'Recebemos também a {tipo_deposito}').replace('Falta o {deposito_garantia}', 'Falta o depósito da {tipo_deposito}')
      .replace('{garantia_acerto} menos', '{tipo_deposito} corrigida menos').replace('descontado {da_garantia}', 'descontado da {tipo_deposito}');
    const novo = atualizarTextoEmail(m.chave, antigo);
    assert.doesNotMatch(novo, /(a|da) \{tipo_deposito\}|\{tipo_deposito\} corrigida/, m.chave);
    assert.equal(atualizarTextoEmail(m.chave, novo), novo, `${m.chave}: não troca duas vezes`);
  }
});

test('modelo de e-mail gravado com o texto de hoje não muda ao abrir (o prazo dos documentos da ficha se repetia)', () => {
  for (const m of MODELOS_EMAIL) assert.equal(atualizarTextoEmail(m.chave, m.texto), m.texto, m.chave);
  const { d } = cenario();
  const padrao = MODELOS_EMAIL.find((m) => m.chave === 'ficha_envio').texto;
  R.inserir(d, 'modelos_email', { chave: 'ficha_envio', assunto: 'x', texto: padrao }, 'j');
  assert.equal((modeloEmail(d, 'ficha_envio').texto.match(/Prazo para mandar a ficha/g) || []).length, 1);
});

test('A7: o e-mail do aviso de saída só promete a dispensa da multa por transferência do empregador a pessoa física', () => {
  const { d, c2 } = cenario();
  const pf = email(d, 'saida_aviso', { contrato: c2 }, { data_aviso: '2027-05-10' }, '2027-05-10');
  assert.match(pf, /transferência pelo seu empregador/);
  Object.assign(c2, { inquilino_tipo: 'Pessoa jurídica (empresa)', inquilino_nome: 'Loja Teste Ltda', inquilino_cpf: '11.222.333/0001-81', representante_nome: 'João Teste' });
  const pj = email(d, 'saida_aviso', { contrato: c2 }, { data_aviso: '2027-05-10' }, '2027-05-10');
  assert.match(pj, /multa de 3 aluguéis, proporcional ao tempo que falta, no acerto final\./);
  assert.doesNotMatch(pj, /empregador/);
  // modelo gravado com o texto de antes
  const antigo = 'final. Se for transferência pelo seu empregador, avise: a lei dispensa a multa (Lei 8.245/91, art. 4º).';
  const novo = atualizarTextoEmail('saida_aviso', `no acerto ${antigo}`);
  assert.match(novo, /\[se não pj\] Se for transferência/);
  assert.equal(atualizarTextoEmail('saida_aviso', novo), novo);
});

test('A8: o termo de devolução das chaves diz "horas úteis", como o contrato', () => {
  const { d, c2 } = cenario();
  const r = REC.montarRecibo(d, 'devolucao_chaves', { contrato: c2 }, '2027-06-15');
  assert.match(r.depois[0], /em até 48 \(quarenta e oito\) horas úteis desta devolução/);
});

test('A9: encargos incluídos com a concordância certa e o seguro incluso uma vez só no resumo', () => {
  const { d, c } = cenario();
  Object.assign(c, { conta_seguro: 'Incluso no aluguel' });
  const t = contrato(d, c);
  assert.match(t, /O valor do aluguel contempla seguro incêndio, que fica a cargo da LOCADORA\./);
  assert.doesNotMatch(t, /Já estão incluídos no aluguel, por conta da LOCADORA: seguro incêndio/);
  assert.equal((t.match(/O seguro contra incêndio é contratado pela LOCADORA e já está no aluguel/g) || []).length, 1);
  Object.assign(c, { conta_agua: 'Incluso no aluguel' });
  assert.match(contrato(d, c), /contempla água e esgoto e seguro incêndio, que ficam a cargo/);
  // modelo gravado com o texto de antes recebe as trocas
  const antigo = ' O valor do aluguel contempla {encargos_inclusos}, que ficam a cargo {l:da LOCADORA|das LOCADORAS}.\n\n[se tem_incluso] Já estão incluídos no aluguel, por conta {l:da LOCADORA|das LOCADORAS}: {encargos_inclusos}.[fim]';
  const novo = atualizarTextoModelo(antigo);
  assert.match(novo, /que \{i:fica\|ficam\} a cargo/);
  assert.match(novo, /\[se outros_inclusos\] Já estão incluídos.*\{outros_inclusos\}/);
  assert.equal(atualizarTextoModelo(novo), novo);
});

test('A10: o exemplo de atraso do resumo segue a regra base_multa do contrato', () => {
  const { d, c } = cenario();
  try {
    CR.usarRegras(d);
    assert.match(contrato(d, c), /\(o exemplo usa só o aluguel; o que mais estiver no boleto entra na mesma conta\)/);
    d.perfis_regras = [{ id: 1, nome: 'Só aluguel', valores: { base_multa: 'aluguel' } }];
    c.perfil_regras_id = 1;
    CR.usarRegras(d);
    const t = contrato(d, c);
    assert.match(t, /\(multa e juros só sobre o aluguel; IPTU e seguro não entram nessa conta\)/);
    assert.doesNotMatch(t, /entra na mesma conta/);
  } finally { CR.usarRegras(null); }
});

test('A11: os WhatsApp do link da ficha e do termo da reserva mostram o aviso fora do horário', () => {
  for (const arq of ['fichas.js', 'termo-reserva.js']) {
    const fonte = fs.readFileSync(new URL(`../docs/js/telas/${arq}`, import.meta.url), 'utf8');
    assert.match(fonte, /import \{ avisoForaDoHorario[^}]*\} from '\.\/horario\.js'/, arq);
    assert.match(fonte, /html: `\$\{avisoForaDoHorario\(\)\}<p>Vale até/, arq);
  }
});

test('A12: sem bonificação, nem o e-mail nem o contrato falam da bonificação; com ela, o texto aprovado continua igual', () => {
  const { d, c } = cenario();
  const com = contrato(d, c);
  assert.match(com, /O aluguel não pago no vencimento, além de não fazer jus à bonificação de pontualidade, ficará sujeito/);
  assert.match(dadosDoEmail(d, { contrato: c }, {}, '2026-11-20').campos.garantia, /\(3 aluguéis com bonificação\)/);
  Object.assign(c, { bonificacao: false, desconto_pontualidade_percentual: 0, caucao_valor: 750000, caucao_meses: 3 });
  const sem = contrato(d, c);
  assert.match(sem, /O aluguel não pago no vencimento ficará sujeito a multa/);
  assert.doesNotMatch(sem, /bonificação de pontualidade/);
  assert.match(dadosDoEmail(d, { contrato: c }, {}, '2026-11-20').campos.garantia, /^caução de R\$ 7\.500,00 \(3 aluguéis\), aplicada/);
  // modelo de contrato gravado: só ganha o [se bonificacao] em volta do trecho, uma vez
  const padrao = MODELOS_PADRAO.find((m) => !m.tipo).texto;
  const antigo = padrao.replace('[se bonificacao], além de não fazer jus à bonificação de pontualidade,[fim] ficará', ', além de não fazer jus à bonificação de pontualidade, ficará');
  assert.notEqual(antigo, padrao);
  assert.equal(atualizarTextoModelo(antigo), atualizarTextoModelo(padrao));
});
