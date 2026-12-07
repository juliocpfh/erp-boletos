// Pacote 100mil (07/12/2026), melhorias 22 a 29 (contratos e documentos): um teste por melhoria. Dados fictícios do cenário
// do teste de mercado (tests/mercado-fixo.mjs: CPF de teste 529.982.247-25, CNPJ 11.222.333/0001-81).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as K from '../docs/js/contratos.js';
import * as DL from '../docs/js/documentos-locacao.js';
import { dadosDoEmail, fiadorCasado } from '../docs/js/email-dados.js';
import * as F from '../docs/js/formularios.js';
import { textoAtualizadoDoModelo } from '../docs/js/modelos-contrato.js';
import { ATUALIZACOES_DOCUMENTOS, atualizarTextoDocumento } from '../docs/js/modelos-documentos.js';
import { anexoDoTipo, atualizarTextoEmail, MODELOS_EMAIL, modeloEmail, montarEmail } from '../docs/js/modelos-email.js';
import * as NT from '../docs/js/notificacoes.js';
import * as R from '../docs/js/regras.js';
import { cenario } from './mercado-fixo.mjs';

const texto = (blocos) => blocos.map((b) => (b.runs || []).map((r) => r.t).join('')).join('\n');
const email = (d, chave, alvo, respostas = {}, hoje = '2026-11-20') => montarEmail(modeloEmail(d, chave), dadosDoEmail(d, alvo, respostas, hoje)).texto;
const modeloDoc = (d, tipo) => K.modelosDe(d, tipo)[0].texto;

test('22: lista do que sai em branco (só o que aparece no texto, com o rótulo da tela)', () => {
  const { d, c } = cenario();
  const dados = (valores) => K.dadosDoDocumento(d, c, 'distrato', valores, { data: '2027-03-10' });
  assert.deepEqual(K.camposEmBranco(modeloDoc(d, 'distrato'), dados({}), 'distrato'), ['Data da entrega das chaves']);
  assert.deepEqual(K.camposEmBranco(modeloDoc(d, 'distrato'), dados({ data_saida: '2027-03-31' }), 'distrato'), []);
  // o campo que só existe num [se] que não vale não conta: autorização de obra sem nada → os dois campos
  const obra = K.dadosDoDocumento(d, c, 'autorizacao_obra', {}, { data: '2027-03-10' });
  assert.deepEqual(K.camposEmBranco(modeloDoc(d, 'autorizacao_obra'), obra, 'autorizacao_obra'), ['Obra autorizada', 'Prazo para terminar a obra']);
});

test('23: multa e juros obrigatórios no cadastro do contrato, já com 2 e 1; 0 digitado vale 0', () => {
  for (const nome of ['multa_percentual', 'juros_mensal_percentual']) {
    const campo = F.CONTRATO.find((x) => x.nome === nome);
    assert.equal(campo.obrig, true, nome);
  }
  assert.equal(F.CONTRATO.find((x) => x.nome === 'multa_percentual').padrao, 2);
  assert.equal(F.CONTRATO.find((x) => x.nome === 'juros_mensal_percentual').padrao, 1);
  const campos = F.CONTRATO.filter((x) => ['multa_percentual', 'juros_mensal_percentual'].includes(x.nome));
  const ler = (multa, juros) => { const fd = new FormData(); fd.set('multa_percentual', multa); fd.set('juros_mensal_percentual', juros); return F.ler(campos, fd); };
  assert.ok(ler('', '').erros.multa_percentual, 'em branco não passa');
  const zero = ler('0', '0');
  assert.deepEqual(zero.erros, {});
  assert.equal(zero.dados.multa_percentual, 0);
  assert.equal(zero.dados.juros_mensal_percentual, 0);
  // o novo contrato vem com as regras (2% e 1%); os antigos em branco continuam valendo o padrão (não se migra)
  assert.equal(R.padroesNovoContrato().multa_percentual, 2);
  assert.equal(R.padroesNovoContrato().juros_mensal_percentual, 1);
});

test('24: "o cônjuge do fiador também assina" só com fiador casado ou em união estável', () => {
  const { d, c } = cenario();
  c.garantia_tipo = 'Fiador';
  const jose = R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'José Teste', cpf: '529.982.247-25', estado_civil: 'Solteiro(a)' }, 'j');
  assert.equal(fiadorCasado(d, c, null), false);
  let t = email(d, 'contrato_assinar', { contrato: c }, { prazo_assinatura: '2026-11-25' });
  assert.match(t, /\(o fiador também assina\)/);
  assert.doesNotMatch(t, /cônjuge/);
  R.atualizar(d, 'fiadores', jose.id, { estado_civil: 'Casado(a)', nome_conjuge: 'Ana Teste' }, 'j');
  assert.equal(fiadorCasado(d, c, null), true);
  t = email(d, 'contrato_assinar', { contrato: c }, { prazo_assinatura: '2026-11-25' });
  assert.match(t, /\(o fiador e o cônjuge dele também assinam\)/);
  // modelos já gravados com o texto antigo recebem o novo
  for (const chave of ['ficha_aprovada', 'contrato_assinar', 'novo_valor']) {
    const padrao = MODELOS_EMAIL.find((m) => m.chave === chave).texto;
    assert.match(padrao, /fiador_casado/, chave);
    const antigo = padrao.replace('(o fiador[se fiador_casado] e o cônjuge dele também assinam[senão] também assina[fim])', '(o fiador e o cônjuge dele também assinam)')
      .replace('do fiador[se fiador_casado] e do cônjuge dele[fim] (sem ela', 'do fiador e do cônjuge dele (sem ela');
    assert.notEqual(antigo, padrao, chave);
    assert.equal(atualizarTextoEmail(chave, antigo), padrao, chave);
    assert.equal(atualizarTextoEmail(chave, padrao), padrao, `${chave}: não troca de novo`);
  }
});

test('25: o e-mail "Contrato para assinar" só aceita o PDF do contrato como anexo obrigatório', () => {
  const m = MODELOS_EMAIL.find((x) => x.chave === 'contrato_assinar');
  assert.equal(anexoDoTipo(m, ['Contrato locação Flores 3 - Maria Souza - 2026.pdf']), true);
  assert.equal(anexoDoTipo(m, ['ficha-cadastral.pdf']), false);
  assert.equal(anexoDoTipo(m, ['CONTRATO assinado.PDF', 'foto.jpg']), true);
  assert.equal(anexoDoTipo(m, ['contrato.docx']), false, 'só o PDF');
  // sem o tipo no modelo, qualquer arquivo serve (como antes)
  assert.equal(anexoDoTipo(MODELOS_EMAIL.find((x) => x.chave === 'novo_valor'), ['qualquer.pdf']), true);
});

test('26: a notificação cita a cláusula do contrato gerado, não a do modelo de hoje', () => {
  const { d, c } = cenario();
  const blocos = K.montarContrato(K.modelosDe(d)[0].texto, K.dadosDoContrato(d, c, { data: '2026-12-01' }));
  const numeros = NT.numerosDasClausulas(blocos);
  assert.ok(numeros.multa > 0 && numeros.aluguel > 0, JSON.stringify(numeros));
  const hoje = NT.clausulaCitada(d, c, 'multa');
  assert.equal(hoje, `cláusula ${numeros.multa}ª do contrato`);
  assert.equal(NT.guardarClausulas(d, c.id, { blocos, modelo: -1, data: '2026-12-01' }, 'j'), true);
  assert.equal(NT.guardarClausulas(d, c.id, { blocos, modelo: -1, data: '2026-12-01' }, 'j'), false, 'igual: não grava de novo');
  // o modelo muda depois (a cláusula da multa passa a ter outro número): a notificação continua com o número guardado
  c.clausulas_contrato.numeros.multa = 99;
  assert.equal(NT.clausulaCitada(d, c, 'multa'), 'cláusula 99ª do contrato de 01/12/2026');
  // assinado (contrato anexado): não muda mais
  R.atualizar(d, 'contratos', c.id, { doc_contrato_em: '2026-12-02' }, 'j');
  assert.equal(NT.guardarClausulas(d, c.id, { blocos, modelo: -1, data: '2026-12-01' }, 'j'), false);
  assert.equal(c.clausulas_contrato.numeros.multa, 99);
  // troca de titular: o novo titular continua o mesmo contrato (as cláusulas do anterior)
  const novo = R.inserir(d, 'contratos', { ...c, id: undefined, inquilino_nome: 'Pedro Teste', contrato_anterior_id: c.id, clausulas_contrato: null, doc_contrato_em: null }, 'j');
  assert.equal(NT.clausulaCitada(d, novo, 'multa'), 'cláusula 99ª do contrato de 01/12/2026');
});

test('27: documentos com o aluguel de hoje (reajustado) e desde quando; a declaração diz o valor em vigor', () => {
  const { d, c } = cenario();
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2027-12-01', valor_anterior: 250000, valor_novo: 258750, percentual: 3.5 }, 'j');
  const antes = K.dadosDoDocumento(d, c, 'declaracao_pagamentos', {}, { data: '2027-11-30' }).campos;
  assert.match(antes.aluguel_atual, /^R\$ 2\.500,00/);
  assert.equal(antes.aluguel_atual_desde, '01 de dezembro de 2026');
  const depois = K.dadosDoDocumento(d, c, 'declaracao_pagamentos', { periodo_inicio: '2026-12-01', periodo_fim: '2027-12-10' }, { data: '2027-12-10' });
  assert.match(depois.campos.aluguel_atual, /^R\$ 2\.587,50/);
  assert.equal(depois.campos.aluguel_atual_desde, '01 de dezembro de 2027');
  const t = texto(K.montarContrato(modeloDoc(d, 'declaracao_pagamentos'), depois));
  assert.match(t, /com o aluguel mensal em vigor de R\$ 2\.587,50 \([^)]*\) \(R\$ 2\.380,50 \([^)]*\) com a bonificação por pagamento em dia\) desde 01 de dezembro de 2027\./);
  // modelo gravado com o texto antigo recebe o novo uma vez só
  const novo = modeloDoc(d, 'declaracao_pagamentos');
  const [[velho, atual]] = ATUALIZACOES_DOCUMENTOS.declaracao_pagamentos;
  const antigo = novo.split(atual).join(velho);
  assert.notEqual(antigo, novo);
  assert.equal(atualizarTextoDocumento('declaracao_pagamentos', antigo), novo);
  assert.equal(textoAtualizadoDoModelo({ tipo: 'declaracao_pagamentos', texto: novo }), novo);
});

test('28: selo "aguardando a assinatura há X dias" e aviso no Painel dos termos e documentos esquecidos', () => {
  const { d, c } = cenario();
  const modelo = { id: -3, texto: modeloDoc(d, 'distrato') };
  const { registro } = DL.registrarDocumento(d, c.id, { tipo: 'distrato', modelo, valores: { data_saida: '2027-01-31' }, data: '2026-11-25' }, 'j');
  registro.gerado_em = '2026-11-25';
  assert.equal(R.diasAguardandoAssinatura(registro, '2026-12-07'), 12);
  assert.equal(R.seloAguardando(registro, '2026-12-07'), 'aguardando a assinatura há 12 dias');
  assert.equal(R.seloAguardando(registro, '2026-11-25'), '', 'no mesmo dia, sem selo');
  const al = R.alertasContrato(d, c, '2026-12-07').find((x) => x.tipo === 'Aditivo aguardando assinatura');
  assert.match(al.texto, /Termo de rescisão amigável de 25\/11\/2026, há 12 dias/);
  // a declaração (só a empresa assina) não entra no aviso
  DL.registrarDocumento(d, c.id, { tipo: 'declaracao_pagamentos', modelo: { id: -7, texto: modeloDoc(d, 'declaracao_pagamentos') }, valores: {}, data: '2026-11-25' }, 'j');
  assert.equal(R.documentosAguardando(d, c.id).length, 1);
  // via assinada anexada: some
  DL.anexarDocumento(d, registro.id, { data: '2026-12-07', arquivo: 'distrato.pdf' }, 'j');
  assert.equal(R.alertasContrato(d, c, '2026-12-07').find((x) => x.tipo === 'Aditivo aguardando assinatura'), undefined);
});

test('29: todo link do WhatsApp sai da peça única (com o aviso fora do horário)', () => {
  const pasta = new URL('../docs/js/', import.meta.url);
  const arquivos = fs.readdirSync(pasta, { recursive: true }).map(String).filter((x) => x.endsWith('.js') && !/^(offline|vendor)[\\/]/.test(x));
  // a etiqueta "WhatsApp" do telefone na página do inquilino (telas/contrato.js) fica como está até a junção com a branch do
  // celular (as duas mexem na mesma linha); o aviso no clique vale também para ela (a[href^="https://wa.me/"]). Só uma.
  const usos = (x) => (fs.readFileSync(new URL(x.replace(/\\/g, '/'), pasta), 'utf8').match(/wa\.me/g) || []).length;
  const fora = arquivos.filter((x) => !/horario\.js$/.test(x) && usos(x) > (/^telas[\\/]contrato\.js$/.test(x) ? 1 : 0));
  assert.deepEqual(fora, [], 'use linkWhatsapp/enderecoWhatsapp de telas/horario.js');
  const fonte = fs.readFileSync(new URL('telas/horario.js', pasta), 'utf8');
  assert.match(fonte, /data-whatsapp/);
  assert.match(fonte, /a\[href\^="https:\/\/wa\.me\/"\]/);
  assert.match(fonte, /textoForaDoHorario\(\)/);
});
