import assert from 'node:assert/strict';
import test from 'node:test';
import * as R from '../docs/js/regras.js';

// Pedido do dono, 07/12/2026: chave "Aparece no Airbnb do mês" no imóvel vago, tela que lança vários de uma vez e os passos
// novos do fechamento (extratos e comprovantes, NF avulsa, entradas do Airbnb). Dados fictícios (CNPJ de teste).
function base() {
  const d = R.normalizar(R.bancoVazio());
  d.criado_em = '2026-01-01T00:00:00.000Z';
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 'j');
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 9', endereco: 'Rua Exemplo, 9', cidade: 'Curitiba' }, 'j');
  const apto = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 12', endereco: 'Rua Exemplo, 12', cidade: 'Curitiba' }, 'j');
  for (const i of [casa, apto]) R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: ank.id, percentual: 100 }, 'j');
  return { d, casa, apto };
}

test('chave do Airbnb: liga só em imóvel vago e põe o imóvel na tela do mês', () => {
  const { d, casa, apto } = base();
  R.inserir(d, 'contratos', { imovel_id: apto.id, inquilino_nome: 'Inquilino Teste', inquilino_cpf: '529.982.247-25', data_entrada: '2026-01-01', vigencia_inicio: '2026-01-01',
    prazo_meses: 30, aluguel_inicial: 100000, dia_vencimento: 10, garantia_tipo: 'Fiador' }, 'j');
  assert.throws(() => R.ligarAirbnbDoImovel(d, apto.id, true, 'j', '2026-12-07'), /não está vago/);
  R.ligarAirbnbDoImovel(d, casa.id, true, 'j', '2026-12-07');
  assert.deepEqual(R.imoveisAirbnb(d).map((i) => i.nome), ['Casa 9']);
  const [l] = R.linhasAirbnbDoMes(d, '2026-11');
  assert.deepEqual([l.imovel.nome, l.vago, l.lancado], ['Casa 9', true, 0]);
  R.ligarAirbnbDoImovel(d, casa.id, false, 'j', '2026-12-07');
  assert.equal(R.imoveisAirbnb(d).length, 0);
});

test('Airbnb do mês: lança vários de uma vez; linha em branco fica de fora; erro num não lança nenhum', () => {
  const { d, casa, apto } = base();
  for (const i of [casa, apto]) R.ligarAirbnbDoImovel(d, i.id, true, 'j', '2026-12-07');
  assert.throws(() => R.lancarGanhosAirbnb(d, '2026-11', '2026-12-05', [{ imovel_id: casa.id, valor: 0 }], 'j'), /pelo menos um/);
  const g = R.lancarGanhosAirbnb(d, '2026-11', '2026-12-05', [{ imovel_id: casa.id, valor: 320000, observacoes: '3 reservas' }, { imovel_id: apto.id, valor: 215000 }, { imovel_id: apto.id, valor: null }], 'j');
  assert.equal(g.length, 2);
  const m = R.airbnbDoMes(d, '2026-11');
  assert.equal(m.total, 535000);
  assert.deepEqual(R.linhasAirbnbDoMes(d, '2026-11').map((x) => [x.imovel.nome, x.lancado]), [['Apto 12', 215000], ['Casa 9', 320000]]);
});

test('Airbnb do mês: várias linhas do mesmo imóvel, cada uma com o dia em que entrou e as datas da reserva', () => {
  const { d, casa } = base();
  R.ligarAirbnbDoImovel(d, casa.id, true, 'j', '2026-12-07');
  const g = R.lancarGanhosAirbnb(d, '2026-11', null, [
    { imovel_id: casa.id, valor: 80000, data_recebimento: '2026-11-06', reserva_inicio: '2026-11-03', reserva_fim: '2026-11-05' },
    { imovel_id: casa.id, valor: 120000, data_recebimento: '2026-11-20', reserva_inicio: '2026-11-15', reserva_fim: '2026-11-19', observacoes: 'Ana' },
    { imovel_id: casa.id, valor: 30000, data_recebimento: '2026-11-28' },
  ], 'j');
  assert.equal(g.length, 3);
  const lanc = R.airbnbDoMes(d, '2026-11').ganhos;
  assert.deepEqual(lanc.map((x) => [x.data_recebimento, R.textoReservaAirbnb(x)]).sort(), [['2026-11-06', '03/11/2026 a 05/11/2026'], ['2026-11-20', '15/11/2026 a 19/11/2026'], ['2026-11-28', '']]);
  assert.equal(R.airbnbDoMes(d, '2026-11').total, 230000);
  // saída antes da entrada: nada é lançado
  assert.throws(() => R.lancarGanhosAirbnb(d, '2026-11', null, [{ imovel_id: casa.id, valor: 1000, data_recebimento: '2026-11-28', reserva_inicio: '2026-11-10', reserva_fim: '2026-11-08' }], 'j'), /antes da entrada/);
  assert.equal(R.airbnbDoMes(d, '2026-11').ganhos.length, 3);
});

test('fechamento: extratos e comprovantes, NF avulsa e Airbnb, nesta ordem, antes de numerar as NFs', () => {
  const { d, casa } = base();
  const chaves = (hoje) => R.etapasFechamento(d, '2026-11', hoje).map((e) => e.chave);
  const ordem = chaves('2026-12-02');
  assert.ok(ordem.indexOf('pagamentos') < ordem.indexOf('avulsas') && ordem.indexOf('avulsas') < ordem.indexOf('airbnb') && ordem.indexOf('airbnb') < ordem.indexOf('nfs'), ordem.join(', '));
  const etapa = (k, hoje = '2026-12-02') => R.etapasFechamento(d, '2026-11', hoje).find((e) => e.chave === k);
  // NF avulsa: pede no fechamento que acabou de virar; marcar "feito" (não houve) resolve
  assert.equal(etapa('avulsas').feito, false);
  assert.equal(etapa('avulsas', '2027-03-01').feito, true, 'meses antigos não voltam a cobrar');
  R.marcarEtapaFechamento(d, '2026-11', 'avulsas', true, 'j');
  assert.equal(etapa('avulsas').feito, true);
  // Airbnb: sem imóvel com a chave, feito sozinho; com a chave e nada lançado, pede; lançado, feito
  assert.equal(etapa('airbnb').feito, true);
  R.ligarAirbnbDoImovel(d, casa.id, true, 'j', '2026-12-02');
  assert.equal(etapa('airbnb').feito, false);
  assert.match(etapa('airbnb').detalhe, /nada lançado em Casa 9/);
  assert.equal(etapa('airbnb').link, '#/airbnb?mes=2026-11');
  R.lancarGanhosAirbnb(d, '2026-11', '2026-12-01', [{ imovel_id: casa.id, valor: 100000 }], 'j');
  assert.equal(etapa('airbnb').feito, true);
});

test('etapas do fechamento personalizadas: nome, explicação, atalho, dia, ordem, esconder e etapa nova da empresa', () => {
  const { d } = base();
  const etapas = (hoje = '2026-12-02') => R.etapasFechamento(d, '2026-11', hoje);
  assert.throws(() => R.salvarEtapasFechamento(d, [{ chave: 'contas', link: 'javascript:alert(1)' }], 'j'), /não é um endereço do sistema/);
  assert.throws(() => R.salvarEtapasFechamento(d, [{ chave: 'contas', dia: 40 }], 'j'), /1 a 31/);
  R.salvarEtapasFechamento(d, [
    { chave: 'contas', titulo: 'Lançar água e luz de {mes}', explicacao: 'Olhar as contas no app do banco', link: '#/financeiro?mes={mes}', dia: '3', referente: 'seguinte', ordem: '5' },
    { chave: 'cartas', oculta: true },
    { chave: 'boletos' }, // sem mudança: não fica gravado
    { personalizada: true, titulo: 'Conferir o caixa de {mes}', ordem: '1000' },
    { personalizada: true, titulo: '' }, // sem título: não entra
  ], 'j');
  assert.equal(d.etapas_fechamento.length, 3);
  const l = etapas();
  assert.equal(l[0].chave, 'contas', 'ordem 5 vem antes das outras (10, 20…)');
  assert.deepEqual([l[0].titulo, l[0].explicacao, l[0].link, l[0].aPartirDe], ['Lançar água e luz de 11/2026', 'Olhar as contas no app do banco', '#/financeiro?mes=2026-11', '2026-12-03']);
  assert.equal(l.find((e) => e.chave === 'cartas'), undefined, 'escondida');
  const nova = l.at(-1);
  assert.deepEqual([nova.titulo, nova.feito, nova.personalizada], ['Conferir o caixa de 11/2026', false, true]);
  R.marcarEtapaFechamento(d, '2026-11', nova.chave, true, 'j');
  assert.equal(etapas().at(-1).feito, true);
  assert.equal(R.etapasFechamento(d, '2026-11', '2027-04-01').find((e) => e.chave === nova.chave).feito, true, 'meses antigos não voltam a cobrar');
  // voltar ao padrão
  R.salvarEtapasFechamento(d, [], 'j');
  assert.equal(d.etapas_fechamento.length, 0);
  assert.ok(etapas().find((e) => e.chave === 'cartas'));
});
