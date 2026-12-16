import assert from 'node:assert/strict';
import test from 'node:test';
import * as R from '../docs/js/regras.js';


// Pedido do dono, 16/12/2026: a lista de contas pagas por nós se edita como as outras listas (incluir, trocar o nome, tirar) e o
// "Pago em" copia o vencimento. Dados fictícios.
function base() {
  const d = R.normalizar(R.bancoVazio());
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 9', endereco: 'Rua Exemplo, 9', cidade: 'Curitiba' }, 'j');
  return { d, casa };
}

test('lista de contas: começa com as do sistema; incluir, trocar o nome (muda as lançadas) e tirar (não mexe nas lançadas)', () => {
  const { d, casa } = base();
  assert.deepEqual(R.tiposDespesa(d), ['Água', 'Luz', 'Gás', 'Condomínio', 'Internet', 'Outra']);
  R.lancarDespesas(d, casa.id, '2026-11', [{ tipo: 'Internet', valor: 9990, data_pagamento: '2026-12-10' }], 'j');
  R.incluirNaLista(d, 'contas', 'Taxa de lixo', 'j');
  assert.ok(R.tiposDespesa(d).includes('Taxa de lixo'));
  R.lancarDespesas(d, casa.id, '2026-11', [{ tipo: 'Taxa de lixo', valor: 4000, data_pagamento: '2026-12-10' }], 'j');
  R.renomearNaLista(d, 'contas', 'Internet', 'Internet e TV', 'j');
  assert.ok(R.tiposDespesa(d).includes('Internet e TV') && !R.tiposDespesa(d).includes('Internet'));
  assert.equal(d.despesas.find((x) => x.valor === 9990).tipo, 'Internet e TV');
  assert.throws(() => R.renomearNaLista(d, 'contas', 'Água', 'luz', 'j'), /já está na lista/);
  R.removerDaLista(d, 'contas', 'Gás', 'j'); // em uso ou não, sai: o lançado fica como está
  R.removerDaLista(d, 'contas', 'Taxa de lixo', 'j');
  assert.equal(d.despesas.find((x) => x.valor === 4000).tipo, 'Taxa de lixo');
  // fora da lista também lança (a lista só orienta a tela; 16/12/2026, "Diarista" recusada); nome em branco, não
  assert.equal(R.lancarDespesas(d, casa.id, '2026-12', [{ tipo: 'Gás', valor: 100, data_pagamento: '2026-12-10' }], 'j')[0].tipo, 'Gás');
  assert.throws(() => R.lancarDespesas(d, casa.id, '2026-12', [{ tipo: ' ', valor: 100, data_pagamento: '2026-12-10' }], 'j'), /Escolha a conta/);
  for (const t of R.tiposDespesa(d).slice(1)) R.removerDaLista(d, 'contas', t, 'j');
  assert.throws(() => R.removerDaLista(d, 'contas', 'Água', 'j'), /pelo menos um/);
  assert.throws(() => R.renomearNaLista(d, 'indices', 'IPCA', 'IPCA-15', 'j'), /não pode ser renomeada/);
});

test('conta do sistema renomeada continua ligada ao "incluso no aluguel" do contrato', () => {
  const { d, casa } = base();
  R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Inquilino Teste', inquilino_cpf: '529.982.247-25', data_entrada: '2025-01-01', vigencia_inicio: '2025-01-01',
    prazo_meses: 30, aluguel_inicial: 100000, dia_vencimento: 10, garantia_tipo: 'Fiador', conta_internet: 'Incluso no aluguel' }, 'j');
  assert.deepEqual(R.contasPermitidas(d, casa.id, '2026-11').tipos, ['Internet']);
  R.renomearNaLista(d, 'contas', 'Internet', 'Internet e TV', 'j');
  assert.deepEqual(R.contasPermitidas(d, casa.id, '2026-11').tipos, ['Internet e TV']);
  R.removerDaLista(d, 'contas', 'Internet e TV', 'j');
  assert.deepEqual(R.contasPermitidas(d, casa.id, '2026-11').tipos, []);
});

test('"Pago em" em branco: o vencimento; vencimento depois de hoje ou sem vencimento: hoje; digitado: o digitado', () => {
  assert.equal(R.pagoEmDaConta('', '2020-01-10'), '2020-01-10');
  assert.equal(R.pagoEmDaConta('2020-01-08', '2020-01-10'), '2020-01-08');
  const hoje = R.pagoEmDaConta('', '');
  assert.match(hoje, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(R.pagoEmDaConta('', '2999-01-10'), hoje);
});

test('"Reforma / investimento" no + custo: vai para as reformas do imóvel; sem o que foi feito, não passa', () => {
  const { d, casa } = base();
  assert.throws(() => R.lancarReformaPeloCusto(d, casa.id, { valor: 180000, data: '2026-12-10', descricao: '' }, 'j'), /o que foi feito/);
  const r = R.lancarReformaPeloCusto(d, casa.id, { valor: 180000, data: '2026-12-10', descricao: 'pintura da sala' }, 'j');
  assert.deepEqual([r.imovel_id, r.valor, r.data, r.descricao], [casa.id, 180000, '2026-12-10', 'pintura da sala']);
  assert.equal(d.despesas.length, 0);
  assert.ok(!R.tiposDespesa(d).includes(R.REFORMA_NO_CUSTO));
});
