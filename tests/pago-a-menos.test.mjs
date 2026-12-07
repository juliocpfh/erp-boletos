import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../docs/js/calculos.js';
import * as R from '../docs/js/regras.js';
const { tituloFechamento } = C;

// Pedido do dono, 07/12/2026: valor menor que o devido aceito na confirmação feita pela pessoa, com justificativa, e a diferença
// não é cobrada depois. Ex.: aluguel R$ 1.900,00 + tarifa R$ 8,50 = boleto de R$ 1.908,50; o inquilino paga por Pix R$ 1.900,00
// (sem a tarifa) → aceito, R$ 8,50 a menos, NF de R$ 1.900,00 como sempre. Dados fictícios (CPF e CNPJ de teste).
function base() {
  const d = R.normalizar(R.bancoVazio());
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 'j');
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 9', endereco: 'Rua Exemplo, 10', cidade: 'Curitiba' }, 'j');
  R.inserir(d, 'participacoes', { imovel_id: casa.id, emitente_id: ank.id, percentual: 100 }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Inquilino Teste', inquilino_cpf: '529.982.247-25', inquilino_email: 'teste@exemplo.com',
    data_entrada: '2026-03-01', vigencia_inicio: '2026-03-01', prazo_meses: 30, aluguel_inicial: 190000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    multa_percentual: 2, juros_mensal_percentual: 1, taxa_boleto: 850, cobrar_iptu: false, conta_seguro: 'Não tem', cobrar_seguro: false, garantia_tipo: 'Fiador' }, 'j');
  R.gerarCobrancas(d, '2026-11', 'j');
  return { d, c, cb: R.boletoDoMes(d, c.id, '2026-11') };
}

test('Pix sem a tarifa: sem aceitar continua recusado; aceito com justificativa, R$ 8,50 a menos e NF normal', () => {
  const { d, c, cb } = base();
  assert.equal(C.liquidar(cb, '2026-12-08').valor_devido, 190850);
  assert.throws(() => R.registrarPagamento(d, cb.id, '2026-12-08', 190000, 'j'), /menor que o devido/);
  assert.throws(() => R.registrarPagamento(d, cb.id, '2026-12-08', 190000, 'j', { aceitarMenor: true }), /justificativa/);
  R.registrarPagamento(d, cb.id, '2026-12-08', 190000, 'j', { aceitarMenor: true, justificativa: 'Pagou por Pix, sem a tarifa do boleto' });
  assert.deepEqual([cb.situacao, cb.valor_pago, cb.valor_nf, cb.valor_a_menos, cb.nf_manual, cb.divergencia],
    ['Paga em dia', 190000, 190000, 850, false, 'Pagou por Pix, sem a tarifa do boleto']);
  assert.equal(R.pagoAMenosDo(cb), 850);
  assert.equal(R.pagoAMaisDo(cb), 0);
  // a diferença não é cobrada depois: nada nos débitos da saída nem no boleto seguinte
  assert.equal(R.debitosDaSaida(d, c, '2026-12-20').itens.filter((x) => x.cobranca && x.cobranca.id === cb.id).length, 0);
  R.gerarCobrancas(d, '2026-12', 'j');
  assert.equal(R.boletoDoMes(d, c.id, '2026-12').outros || 0, 0);
  // desfazer limpa a anotação
  R.estornarPagamento(d, cb.id, 'j');
  assert.equal(cb.valor_a_menos, null);
});

test('valor menor com a NF digitada diferente: cálculo manual; zero continua recusado', () => {
  const { d, cb } = base();
  assert.throws(() => R.registrarPagamento(d, cb.id, '2026-12-08', 0, 'j', { aceitarMenor: true, justificativa: 'x' }), /maior que zero/);
  R.registrarPagamento(d, cb.id, '2026-12-08', 150000, 'j', { aceitarMenor: true, justificativa: 'Desconto combinado', valorNf: 150000 });
  assert.deepEqual([cb.valor_a_menos, cb.valor_nf, cb.nf_manual], [40850, 150000, true]);
});

test('título do fechamento: o mês em que se fecha e o mês de referência', () => {
  assert.equal(tituloFechamento('2026-11'), 'Fechamento de dezembro de 2026 (referente a novembro de 2026)');
  assert.equal(tituloFechamento('2026-12'), 'Fechamento de janeiro de 2027 (referente a dezembro de 2026)');
});
