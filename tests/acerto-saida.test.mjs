// Pacote 100mil, melhorias 9, 10, 11 e 14 (07/12/2026): dinheiro do inquilino parado na empresa, simulação da saída, detalhe dos
// boletos descontados no termo de quitação e os dias sem atendimento nos bancos (regra `feriados_bancarios`, começa vazia).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as AS from '../docs/js/acerto-saida.js';
import * as C from '../docs/js/calculos.js';
import * as CR from '../docs/js/config-regras.js';
import * as REC from '../docs/js/recibos.js';
import * as R from '../docs/js/regras.js';

/** Aluguel R$ 2.000,00 (R$ 1.800,00 em dia), sem tarifa, caução de R$ 5.400,00 depositada, contrato de 30 meses desde 01/01/2025. */
function base(extra = {}) {
  const d = R.normalizar(R.bancoVazio());
  const i = R.inserir(d, 'imoveis', { nome: 'Flores 3', endereco: 'Rua das Flores, 120' }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria de Teste', inquilino_cpf: '529.982.247-25', aluguel_inicial: 200000,
    desconto_pontualidade_percentual: 10, nao_cobrar_tarifa: true, dia_vencimento: 10, data_entrada: '2025-01-01', vigencia_inicio: '2025-01-01',
    prazo_meses: 30, prazo_tipo: 'Determinado', garantia_tipo: 'Caução', caucao_valor: 540000, comprovante_caucao: 'caucao.pdf', multa_percentual: 2, juros_mensal_percentual: 1, ...extra }, 'j');
  return { d, c };
}

test('feriados_bancarios: regra nova, vazia por padrão (31/12 continua dia útil, como sempre)', () => {
  const r = CR.DEFINICOES_REGRAS.find((x) => x.chave === 'feriados_bancarios');
  assert.ok(r && r.tipo === 'feriados' && Array.isArray(r.padrao) && r.padrao.length === 0);
  assert.ok(r.explica && r.consequencia && r.lei);
  assert.deepEqual(R.regra('feriados_bancarios'), []);
  assert.equal(C.limitePagamento('2026-12-31'), '2026-12-31');
  assert.equal(C.vencido('2026-12-31', '2027-01-04'), true);
});

test('feriados_bancarios com 31/12: o boleto que vence nesse dia fica em dia até o 1º dia útil de janeiro; os outros prazos não mudam', () => {
  const d = R.normalizar(R.bancoVazio());
  R.salvarRegrasSistema(d, { feriados_bancarios: ['12-31', '2027-02-10'] }, 'admin');
  try {
    assert.equal(C.limitePagamento('2026-12-31'), '2027-01-04'); // qui 31/12 → 01/01 feriado, sáb, dom → seg 04/01
    assert.equal(C.vencido('2026-12-31', '2027-01-04'), false);
    assert.equal(C.vencido('2026-12-31', '2027-01-05'), true);
    assert.equal(C.limitePagamento('2027-02-10'), '2027-02-11'); // data só daquele ano
    assert.equal(C.limitePagamento('2028-02-10'), '2028-02-10');
    // dia útil e prazos em dias úteis continuam contando o 31/12
    assert.equal(C.diaUtil('2026-12-31'), true);
    assert.equal(C.somarDiasUteis('2026-12-30', 1), '2026-12-31');
    // multa e juros de quem paga depois: desde o vencimento original (regra de sempre)
    const cb = { aluguel: 200000, desconto: 20000, vencimento: '2026-12-31', multa_percentual: 2, juros_mensal_percentual: 1 };
    assert.equal(C.liquidar(cb, '2027-01-04').pontual, true);
    assert.equal(C.liquidar(cb, '2027-01-05').dias_atraso, 5);
  } finally { CR.usarRegras(null); }
});

test('simulação da saída: nada é gravado; último mês proporcional, multa antecipada e caução', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-11', 'j'); // vence 10/12/2026
  const antes = JSON.stringify(d);
  const s = AS.simularSaida(d, c, '2027-01-15', { aviso: '2026-12-15', hoje: '2026-12-07' });
  assert.equal(JSON.stringify(d), antes, 'a simulação não grava nada');
  assert.equal(R.buscar(d, 'contratos', c.id).data_saida, undefined);
  // 11/2026 (vence 10/12) e 12/2026 (vence 10/01/2027) vencem antes da saída: ele paga normalmente
  assert.deepEqual(s.aPagar.map((x) => x.valor), [180000, 180000]);
  // 01/2027: 15/30 dias, em dia R$ 900,00, vence 10/02/2027 (depois da saída) → sai da caução
  const jan = s.debitos.find((x) => /Aluguel 01\/2027 \(15\/30 dias\)/.test(x.texto));
  assert.equal(jan.valor, 90000);
  // aviso 31 dias antes: só a multa da saída antecipada (a mesma conta do cálculo final)
  const m = R.multasDaSaida(d, { ...c, data_saida: '2027-01-15', aviso_saida_data: '2026-12-15' });
  assert.equal(m.vale, 'antecipada');
  assert.equal(s.multa.valor, m.antecipada.valor);
  assert.ok(s.multa.valor > 0);
  assert.equal(s.garantia, 540000);
  assert.equal(s.saldo, 540000 - 90000 - m.antecipada.valor);
});

test('simulação: boleto vencido entra com multa e juros; sem aviso, vale a maior multa; reserva volta como crédito', () => {
  const { d, c } = base({ prazo_tipo: 'Indeterminado', reserva_valor: 30000, reserva_data: '2024-12-20', reserva_competencia: '2027-05' });
  R.gerarCobrancas(d, '2026-10', 'j'); // vence 10/11/2026: vencido em 07/12
  R.gerarCobrancas(d, '2026-11', 'j');
  const s = AS.simularSaida(d, c, '2026-12-20', { semAviso: true, hoje: '2026-12-07' });
  const out = s.debitos.find((x) => /Aluguel 10\/2026/.test(x.texto));
  const l = C.liquidar(R.boletoDoMes(d, c.id, '2026-10'), '2026-12-20');
  assert.equal(out.valor, l.valor_devido);
  assert.match(out.texto, /multa de R\$ 40,00/);
  // sem prazo determinado não há multa antecipada; saiu sem avisar: 1 mês (proporcional aos 30 dias que faltaram)
  assert.equal(s.multas.antecipada, null);
  assert.equal(s.multas.vale, 'aviso');
  assert.equal(s.multa.valor, 200000);
  assert.equal(s.creditos[0].valor, 30000);
  assert.throws(() => AS.simularSaida(d, c, '2026-12-20', { aviso: '2026-12-21', hoje: '2026-12-07' }), /aviso/);
  assert.throws(() => AS.simularSaida(d, c, '', { hoje: '2026-12-07' }), /data de saída/);
});

test('dinheiro parado: reserva não usada, pago a mais e saldo do cálculo final a devolver', () => {
  const { d, c } = base({ reserva_valor: 50000, reserva_data: '2024-12-20', reserva_competencia: '2027-05' });
  assert.deepEqual(AS.dinheiroDoInquilino(d, c, '2026-12-07').itens.map((x) => [x.tipo, x.valor]), [['reserva', 50000]]);
  R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia: '2026-09', vencimento: '2026-10-10', aluguel: 200000, desconto: 20000, dias_cobrados: 30, dias_mes: 30,
    situacao: 'Pago', data_pagamento: '2026-10-08', valor_pago: 190000, multa_percentual: 2, juros_mensal_percentual: 1 }, 'j');
  const x = AS.dinheiroDoInquilino(d, c, '2026-12-07');
  assert.deepEqual(x.itens.map((i) => [i.tipo, i.valor]), [['reserva', 50000], ['a_mais', 10000]]);
  assert.equal(x.total, 60000);
  // garantia de quem continua no imóvel não entra; a lista de todos traz a Maria
  assert.equal(AS.dinheiroDosInquilinos(d, '2026-12-07')[0].total, 60000);
  // cálculo final feito, saldo ainda não devolvido
  d.encerramentos.push({ id: 1, contrato_id: c.id, data_saida: '2026-11-30', saldo: 300000, garantia_devolvida_em: null });
  assert.ok(AS.dinheiroDoInquilino(d, c, '2026-12-07').itens.some((i) => i.tipo === 'garantia' && i.valor === 300000));
  d.encerramentos[0].garantia_devolvida_em = '2026-12-05';
  assert.ok(!AS.dinheiroDoInquilino(d, c, '2026-12-07').itens.some((i) => i.tipo === 'garantia'));
});

test('termo de quitação: cada boleto descontado da garantia com as partes dele (aluguel, bonificação, multa, juros)', () => {
  const { d, c } = base({ prazo_tipo: 'Indeterminado' });
  R.gerarCobrancas(d, '2026-10', 'j'); // vence 10/11/2026
  R.informarSaida(d, c.id, '2026-11-15', 'j', '2026-12-07');
  R.gerarCobrancas(d, '2026-11', 'j'); // 15/30, vence 10/12/2026
  const deb = R.debitosDaSaida(d, R.buscar(d, 'contratos', c.id), '2026-12-07');
  assert.equal(deb.itens.length, 2);
  const e = R.encerrarContrato(d, c.id, { data_saida: '2026-11-15', garantia_valor: 540000, indice_percentual: 0, debitos: deb.total,
    debitos_descricao: deb.itens.map((x) => x.texto).join('\n'), leitura_agua: '100', leitura_energia: '200' }, 'j', '2026-12-07');
  const det = AS.detalheDosDescontados(d, e);
  const [l10, l11] = deb.itens.map((x) => x.texto);
  // 10/2026 vencido: aluguel cheio + multa + juros, sem a bonificação
  const p10 = Object.fromEntries(det[l10]);
  assert.equal(p10.Aluguel, 200000);
  assert.equal(p10.Multa, 4000);
  assert.ok(p10.Juros > 0);
  assert.equal(det[l10].reduce((t, [, v]) => t + v, 0), deb.itens[0].valor);
  // 11/2026 ainda não vencido: aluguel proporcional menos a bonificação
  assert.deepEqual(det[l11], [['Aluguel (15/30 dias)', 100000], ['(-) Bonificação (pago em dia)', -10000]]);
  const tabela = REC.linhasDoAcerto(e, { quitacao: true, detalhe: det });
  const i = tabela.findIndex(([r]) => r.trim() === l11);
  assert.deepEqual(tabela[i + 1], ['      Aluguel (15/30 dias)', 'R$ 1.000,00']);
  assert.deepEqual(tabela[i + 2], ['      (-) Bonificação (pago em dia)', '-R$ 100,00']);
  // a soma que não bate (linha reescrita à mão) fica só com o total, como antes
  assert.equal(AS.partesDoDescontado(R.boletoDoMes(d, c.id, '2026-11'), 'Aluguel 11/2026 em aberto: R$ 999,00 (ainda não venceu: valor em dia)'), null);
  // o termo de quitação usa o detalhe
  R.marcarGarantiaDevolvida(d, e.id, '2026-12-07', 'j');
  const doc = REC.montarRecibo(d, 'quitacao', { contrato: R.buscar(d, 'contratos', c.id) }, '2026-12-07');
  assert.ok(doc.tabela.some(([r]) => r.trim() === 'Aluguel (15/30 dias)'));
});
