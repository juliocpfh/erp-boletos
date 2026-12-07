// Pacote melhorias 100mil (06/12/2026), lote 6 "dados, desempenho e banco": um teste por erro corrigido.
// A1 Painel lento com banco grande (índice dos boletos por contrato); A2 número qualquer na descrição de um Pix casando com o nosso
// número de outro boleto; A3 "Apagar pessoa (LGPD)" deixando nome e CPF no extrato e no pagamento pelo banco; A4 quem recebeu Pix
// pelo C6 nunca podia ser apagado; A5 importar ZIP aceitando qualquer JSON (até {}) e trocando por um banco vazio. Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../docs/js/calculos.js';
import * as P from '../docs/js/pessoa.js';
import * as R from '../docs/js/regras.js';
import * as Z from '../docs/js/conciliacao.js';

const CPF = '529.982.247-25';

// ------------------------------------------------------------------------------------------------------------------------------
// A1: banco grande gerado aqui (300 contratos, 36 meses de boletos: 10.800), Painel com limite folgado e resultado igual ao da busca
// boleto a boleto
// ------------------------------------------------------------------------------------------------------------------------------
function bancoGrande({ contratos: NC = 300, meses = 36, fim = '2026-11' } = {}) {
  const d = R.bancoVazio(); R.normalizar(d);
  const emp = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', razao_social: 'EMPRESA TESTE LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 't', { historico: false });
  const inicio = C.somarMeses(fim, -(meses - 1));
  for (let n = 0; n < NC; n += 1) {
    const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: `Imovel ${n + 1}`, endereco: `Rua Teste, ${n + 1}`, cidade: 'Curitiba', uf: 'PR' }, 't', { historico: false });
    R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: emp.id, percentual: 100 }, 't', { historico: false });
    R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: `Inquilino Teste ${n + 1}`, inquilino_cpf: CPF, prazo_meses: 60, aluguel_inicial: 150000 + n * 100,
      data_entrada: `${inicio}-01`, vigencia_inicio: `${inicio}-01`, vigencia_fim: C.fimDoPrazo(`${inicio}-01`, 60), dia_vencimento: 10, cobranca_mes_seguinte: true,
      multa_percentual: 2, juros_mensal_percentual: 1, finalidade: 'Residencial', garantia_tipo: 'Fiador', nao_cobrar_tarifa: true, indice_correcao: 'IGP-M',
      reserva_valor: n % 5 === 0 ? 50000 : 0 }, 't', { historico: false });
  }
  // um mês gerado pelas regras; os outros copiados dele (gerar 36 meses pelas regras leva mais de um minuto)
  R.gerarCobrancas(d, fim, 't');
  const modelo = d.cobrancas.slice();
  for (let k = 1; k < meses; k += 1) {
    const comp = C.somarMeses(fim, -k);
    for (const cb of modelo) {
      const venc = `${C.somarMeses(comp, 1)}-10`;
      d.seq.cobrancas += 1;
      d.cobrancas.push({ ...structuredClone(cb), id: d.seq.cobrancas, competencia: comp, vencimento: venc, data_pagamento: venc, valor_pago: R.totais(cb).a_pagar_pontual, situacao: 'Paga', reserva_utilizada: 0 });
    }
  }
  return d;
}

test('A1: boletoDoMes, saldoReserva e boletosParaReemitir pelo índice dão o mesmo que a busca em todos os boletos', () => {
  const d = bancoGrande({ contratos: 40, meses: 6 });
  const um = d.cobrancas.find((x) => x.competencia === '2026-10');
  um.reemitir_banco = { vencimento_banco: '2026-11-20' };
  um.data_pagamento = null;
  um.banco = { situacao: 'emitido', vencimento: '2026-11-20' };
  for (const c of d.contratos) {
    for (const comp of ['2026-06', '2026-08', '2026-11', '2026-12']) {
      assert.equal(R.boletoDoMes(d, c.id, comp), d.cobrancas.find((x) => x.contrato_id === c.id && x.competencia === comp && !R.ehBoletoAvulso(x)) || null);
    }
    const usado = d.cobrancas.filter((x) => x.contrato_id === c.id).reduce((s, x) => s + (x.reserva_utilizada || 0), 0);
    assert.equal(R.saldoReserva(d, c), Math.max((c.reserva_valor || 0) - usado - (c.reserva_abatida_valor || 0) - (c.reserva_usada_anterior || 0) - R.reservaAcertadaNaTroca(d, c), 0));
  }
  assert.deepEqual(R.boletosParaReemitir(d, R.buscar(d, 'contratos', um.contrato_id)).map((x) => x.id), [um.id]);
});

test('A1: o índice acompanha inclusão, exclusão e troca de contrato do boleto na mesma rodada', () => {
  const d = bancoGrande({ contratos: 3, meses: 2 });
  const [a, b] = d.contratos;
  assert.ok(R.boletoDoMes(d, a.id, '2026-11'));
  // excluído: some na hora
  const cbA = R.boletoDoMes(d, a.id, '2026-11');
  R.excluir(d, 'cobrancas', cbA.id, 't');
  assert.equal(R.boletoDoMes(d, a.id, '2026-11'), null);
  // incluído (mesmo número de boletos que antes da exclusão): aparece na hora
  const novo = R.inserir(d, 'cobrancas', R.montarCobranca(d, a, '2026-11'), 't');
  assert.equal(R.boletoDoMes(d, a.id, '2026-11'), novo);
  // boleto que passa a outro contrato (troca de titular) pelo atualizar
  const cbB = R.boletoDoMes(d, b.id, '2026-10');
  R.atualizar(d, 'cobrancas', cbB.id, { contrato_id: a.id }, 't');
  assert.equal(R.boletoDoMes(d, b.id, '2026-10'), null);
  assert.ok(R.boletosDoContrato(d, a.id).includes(cbB));
  // lista trocada inteira (ex.: cópia de uma gravação): índice novo
  d.cobrancas = d.cobrancas.filter((x) => x.contrato_id !== a.id);
  assert.equal(R.boletoDoMes(d, a.id, '2026-10'), null);
});

test('A1: o índice vale só nesta rodada: mudança feita fora das regras (ex.: vinda da nuvem) aparece no próximo desenho', async () => {
  const d = bancoGrande({ contratos: 2, meses: 1 });
  const [a, b] = d.contratos;
  const cb = R.boletoDoMes(d, a.id, '2026-11');
  const i = d.cobrancas.indexOf(cb);
  // a sincronia troca o registro por um novo (aplicarMudanca, nuvem.js), com o mesmo número de boletos
  d.cobrancas[i] = { ...cb, contrato_id: b.id, competencia: '2026-09' };
  await null; // próximo desenho
  assert.equal(R.boletoDoMes(d, a.id, '2026-11'), null);
  assert.equal(R.boletoDoMes(d, b.id, '2026-09'), d.cobrancas[i]);
});

test('A1: procurar o boleto de 300 contratos não varre os boletos de novo para cada um (conta as leituras)', () => {
  const d = bancoGrande({ contratos: 300, meses: 3 });
  let leituras = 0;
  const lista = d.cobrancas;
  d.cobrancas = new Proxy(lista, { get(t, k, r) { if (typeof k === 'string' && /^\d+$/.test(k)) leituras += 1; return Reflect.get(t, k, r); } });
  for (const c of d.contratos) for (const comp of ['2026-09', '2026-10', '2026-11']) assert.ok(R.boletoDoMes(d, c.id, comp));
  // pelo índice: uma passada só (900 boletos); boleto a boleto seriam ~400 mil leituras
  assert.ok(leituras <= lista.length * 2, `${leituras} leituras para ${lista.length} boletos`);
});

test('A1: Painel (alertas, fechamento, atrasadas e calendário) com 300 contratos e 10.800 boletos em poucos segundos', () => {
  const d = bancoGrande();
  assert.equal(d.cobrancas.length, 10800);
  const hoje = '2026-11-25'; const mes = '2026-11';
  const painel = () => { const pend = R.pendentesDeFatura(d); return [R.alertasComAdiamento(d, hoje), R.etapasFechamento(d, mes, hoje, { pendentes: pend }), R.etapasAtrasadas(d, mes, hoje, { pendentes: pend }), R.eventosDoMes(d, mes, hoje)]; };
  painel(); // aquece
  const a = performance.now();
  painel();
  const ms = performance.now() - a;
  // antes do índice: 0,7 s a 1,6 s neste computador (e crescia ao quadrado); depois, 0,1 a 0,2 s. Limite folgado para máquina lenta
  assert.ok(ms < 4000, `Painel levou ${ms.toFixed(0)} ms`);
});

// ------------------------------------------------------------------------------------------------------------------------------
// A2: o número citado na descrição de um Pix não é o nosso número de outro boleto
// ------------------------------------------------------------------------------------------------------------------------------
function comBoletoNoBanco() {
  const d = R.bancoVazio(); R.normalizar(d);
  const i = R.inserir(d, 'imoveis', { nome: 'Casa', endereco: 'Rua A, 1' }, 't');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Ana Teste', data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', aluguel_inicial: 150000, dia_vencimento: 10, cobranca_mes_seguinte: true, nao_cobrar_tarifa: true }, 't');
  const cb = R.inserir(d, 'cobrancas', R.montarCobranca(d, c, '2026-11'), 't');
  R.atualizar(d, 'cobrancas', cb.id, { banco: { situacao: 'emitido', id_externo: 'ANKBOL000001XYZABCDEFGHIJK', nosso_numero: '0000204518' } }, 't');
  return { d, cb: R.buscar(d, 'cobrancas', cb.id) };
}

test('A2: Pix de outra pessoa que cita a conta "20451-8" não vira o boleto da Ana (nosso número 204518), com outro valor nem com o mesmo', () => {
  const { d, cb } = comBoletoNoBanco();
  const pont = R.totais(cb).a_pagar_pontual;
  for (const valor of [230000, pont]) {
    const mov = R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', tipo: 'entrada', data: '2026-12-08', valor, descricao: 'PIX RECEBIDO DE CARLOS OUTRO AG 0001 CC 20451-8', classificacao: null }, 't');
    assert.deepEqual(Z.idsFracosDaMov(mov), ['204518'], 'número curto citado no texto: fraco (no Pix não é identificador)');
    const s = Z.sugerirDestino(d, mov);
    assert.ok(!s || !s.peloId, `não é "pelo código do banco": ${s && s.motivo}`);
    assert.ok(!s || s.cobranca_id !== cb.id || s.confianca !== 'alta');
  }
});

test('A2: fora do Pix, o nosso número citado só vale com o valor exato do boleto', () => {
  const { d, cb } = comBoletoNoBanco();
  const pont = R.totais(cb).a_pagar_pontual;
  // TED de outra pessoa com outro valor citando o mesmo número: não é o boleto pelo identificador
  const ted = R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', tipo: 'entrada', data: '2026-12-08', valor: 230000, descricao: 'TED RECEBIDA CARLOS OUTRO CC 204518', classificacao: null }, 't');
  assert.deepEqual(Z.idsFracosDaMov(ted), ['204518']);
  const s1 = Z.sugerirDestino(d, ted);
  assert.ok(!s1 || !s1.peloId, s1 && s1.motivo);
  // liquidação do boleto com o nosso número e o valor do boleto: é ele
  const liq = R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', tipo: 'entrada', data: '2026-12-10', valor: pont, descricao: 'LIQUIDACAO BOLETO NN 0000204518', titulo: 'Liquidacao de boleto', classificacao: null }, 't');
  const s2 = Z.sugerirDestino(d, liq);
  assert.equal(s2.cobranca_id, cb.id);
  assert.equal(s2.peloId, true);
  // a referência longa (id do boleto no banco) citada continua valendo, mesmo num Pix
  const ref = R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', tipo: 'entrada', data: '2026-12-10', valor: pont, descricao: 'PIX QR CODE REF ANKBOL000001XYZABCDEFGHIJK', classificacao: null }, 't');
  assert.deepEqual(Z.identificadoresDaMov(ref), ['ANKBOL000001XYZABCDEFGHIJK']);
  assert.equal(Z.sugerirDestino(d, ref).cobranca_id, cb.id);
});

// ------------------------------------------------------------------------------------------------------------------------------
// A3 e A4: LGPD com o extrato e os pagamentos pelo banco
// ------------------------------------------------------------------------------------------------------------------------------
function pessoaAntiga() {
  const d = R.bancoVazio(); R.normalizar(d);
  const i = R.inserir(d, 'imoveis', { nome: 'Casa', endereco: 'Rua A, 1' }, 't');
  R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria Antiga Teste', inquilino_cpf: CPF, data_entrada: '2012-01-01', vigencia_inicio: '2012-01-01', data_saida: '2014-12-31', ativo: false, aluguel_inicial: 100000, dia_vencimento: 10 }, 't');
  return d;
}

test('A3: apagar a pessoa limpa o nome e o CPF da contrapartida do extrato e do beneficiário do pagamento pelo banco', () => {
  const d = pessoaAntiga();
  const mov = R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', tipo: 'entrada', data: '2014-11-10', valor: 100000, descricao: 'PIX RECEBIDO MARIA ANTIGA  TESTE', contrapartida: { nome: 'MARIA ANTIGA TESTE', documento: CPF, banco: '336' }, classificacao: null }, 't');
  const pag = R.inserir(d, 'pagamentos_banco', { conta_id: 'ank', situacao: 'pago', valor: 50000, vencimento: '2014-12-20', data_pagamento: '2014-12-20', beneficiario: { nome: 'Maria Antiga Teste', documento: CPF }, origem: { tipo: 'avulso', id: null } }, 't');
  assert.equal(P.ondeAparece(d, CPF).length, 3);
  const r = P.apagarPessoa(d, CPF, 'admin', '2026-12-06');
  assert.deepEqual(r.limpos.map((x) => x.tabela).sort(), ['movimentacoes_banco', 'pagamentos_banco']);
  assert.deepEqual(P.ondeAparece(d, CPF), [], 'o CPF não aparece em mais nenhum lugar');
  const m = R.buscar(d, 'movimentacoes_banco', mov.id); const p = R.buscar(d, 'pagamentos_banco', pag.id);
  assert.deepEqual(m.contrapartida, { nome: null, documento: null, banco: null });
  assert.deepEqual(p.beneficiario, { nome: null, documento: null });
  assert.equal(m.descricao, 'PIX RECEBIDO (nome apagado)');
  assert.equal(m.valor, 100000, 'o lançamento continua (é da empresa)');
  // nem no histórico desses registros
  const texto = JSON.stringify(d.historico);
  assert.ok(!texto.includes('529.982.247-25') && !/MARIA ANTIGA/i.test(texto), 'nome e CPF fora do histórico');
});

test('A4: quem recebeu um Pix pelo C6 (só com a data do pagamento) pode ser apagado 10 anos depois', () => {
  const d = pessoaAntiga();
  assert.equal(P.situacaoParaApagar(d, CPF, '2026-12-06').pode, true);
  // devolução da caução por Pix pelo C6 em 10/01/2015 (como o pagamento por Pix é gravado: sem vencimento)
  R.inserir(d, 'pagamentos_banco', { conta_id: 'ank', situacao: 'pago', forma: 'pix', valor: 50000, vencimento: null, data_pagamento: '2015-01-10', beneficiario: { nome: 'Maria Antiga Teste', documento: CPF }, origem: { tipo: 'avulso', id: null } }, 't');
  const antes = P.situacaoParaApagar(d, CPF, '2024-12-06');
  assert.equal(antes.pode, false);
  assert.equal(antes.libera_em, '2025-01-10', 'conta do Pix (10/01/2015), o vínculo mais novo');
  assert.equal(P.situacaoParaApagar(d, CPF, '2026-12-06').pode, true);
  // pagamento ainda sem data nenhuma (agendado sem data): continua barrando
  R.inserir(d, 'pagamentos_banco', { conta_id: 'ank', situacao: 'pendente', forma: 'pix', valor: 1000, vencimento: null, data_pagamento: null, beneficiario: { nome: 'Maria Antiga Teste', documento: CPF }, origem: { tipo: 'avulso', id: null } }, 't');
  assert.equal(P.situacaoParaApagar(d, CPF, '2026-12-06').pode, false);
});

// ------------------------------------------------------------------------------------------------------------------------------
// A5: importar ZIP confere o formato antes de normalizar e pergunta antes de trocar por um banco vazio
// ------------------------------------------------------------------------------------------------------------------------------
test('A5: ZIP com {} ou dados de outro programa é recusado sem gravar nada; ZIP vazio de verdade pergunta antes', async () => {
  const S = await import('../docs/js/armazenamento.js');
  for (const ruim of ['{}', '{"clientes":[{"nome":"x"}],"versao":3}', '[]', 'null', '{"formato":"imoveis-v1"}', 'não é json']) {
    assert.throws(() => S.dadosDoZip(ruim), (e) => e instanceof C.ErroUsuario && /Nada foi importado/.test(e.message), ruim);
  }
  const vazio = R.bancoVazio();
  assert.equal(S.dadosDoZip(JSON.stringify(vazio)).formato, 'imoveis-v1');
  // a importação: com {} nada é gravado (a pasta nem é aberta)
  const pasta = { getDirectoryHandle: async () => { throw new Error('não devia gravar'); }, getFileHandle: async () => { throw new Error('não devia gravar'); } };
  const ent = (t) => ({ dir: false, async: async (k) => (k === 'string' ? t : new Blob([t])) });
  const JSZip = { loadAsync: async (m) => ({ files: m, file: (n) => m[n] }) };
  const atuais = pessoaAntiga();
  await assert.rejects(S.importarZip(JSZip, pasta, { 'imoveis-dados.json': ent('{}') }, atuais, {}), /não é uma exportação deste sistema/);
  // exportação de verdade, mas sem nenhum contrato nem imóvel, sobre uma pasta que tem: pergunta; "não" = nada gravado
  const perguntas = [];
  const r = await S.importarZip(JSZip, pasta, { 'imoveis-dados.json': ent(JSON.stringify(vazio)) }, atuais, { perguntar: async (x) => { perguntas.push(x); return false; } });
  assert.equal(r, null);
  assert.deepEqual(perguntas, [{ contratos: 0, imoveis: 0 }]);
});
