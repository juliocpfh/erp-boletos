// Melhoria 83 (pacote de 06/12/2026; frente 1, item 13): as regras configuráveis de dinheiro nas duas opções, no banco do kit, com
// um contrato na regra do sistema (padrão) e outro numa regra especial com a outra opção, ao mesmo tempo (a maior parte dos
// testes usa só o padrão). base_multa, proporcional, caucao_base, falta_aviso_saida e reajuste_inicio.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as CR from '../docs/js/config-regras.js';
import * as R from '../docs/js/regras.js';
import { montarBanco } from './kit/banco.mjs';

const kit = await montarBanco();

/** Cópia do banco do kit com a regra especial ``valores`` no contrato ``outro`` (os demais ficam no padrão do sistema). */
function comRegraEspecial(valores, outro) {
  const d = structuredClone(kit.banco);
  const p = R.inserir(d, 'perfis_regras', { nome: 'Outra opção (teste)', valores }, 'kit');
  R.atualizar(d, 'contratos', outro, { perfil_regras_id: p.id }, 'kit');
  CR.usarRegras(d);
  return d;
}
test.afterEach(() => CR.usarRegras(null));

test('base_multa: boleto inteiro (padrão) e só o aluguel, com IPTU, seguro e tarifa no boleto', () => {
  const { ana, bruno } = kit.ids;
  const d = comRegraEspecial({ base_multa: 'aluguel' }, bruno);
  // aluguel R$ 1.800,00 + IPTU R$ 200,00 + seguro R$ 100,00 + tarifa R$ 8,50 (fora da multa nos dois casos)
  const doContrato = (id) => ({ ...R.boletoDoMes(d, id, '2026-11'), iptu: 20000, seguro: 10000, taxa_boleto: 850, aluguel: 180000, aluguel_mensal: 180000, desconto: 0, ressarcimento: 0, reserva_utilizada: 0, outros: 0, fci: 0 });
  assert.equal(CR.regra('base_multa', R.buscar(d, 'contratos', ana)), 'boleto');
  assert.equal(R.totais(doContrato(ana)).base_multa, 210000, 'padrão: aluguel + IPTU + seguro, sem a tarifa');
  assert.equal(CR.regra('base_multa', R.buscar(d, 'contratos', bruno)), 'aluguel');
  assert.equal(R.totais(doContrato(bruno)).base_multa, 180000, 'regra especial: só o aluguel cheio');
});

test('proporcional: saída em 20/12/2026 = 20/30 no mês de 30 dias (padrão) e 20/31 pelos dias reais', () => {
  const { diego, olga } = kit.ids;
  const d = comRegraEspecial({ proporcional: 'dias_reais' }, olga);
  // os dois saem em 20/12/2026, aluguel de R$ 1.800,00
  for (const id of [diego, olga]) Object.assign(R.buscar(d, 'contratos', id), { data_saida: '2026-12-20' });
  const boleto = (id) => R.montarCobranca(d, R.buscar(d, 'contratos', id), '2026-12');
  assert.equal(boleto(diego).aluguel, 120000, 'R$ 1.800,00 × 20/30 = R$ 1.200,00');
  assert.equal(boleto(olga).aluguel, 116129, 'R$ 1.800,00 × 20/31 = R$ 1.161,29');
});

test('caucao_base: 3 × aluguel com bonificação (padrão) e 3 × aluguel cheio', () => {
  const { ana, gabriel } = kit.ids;
  const d = comRegraEspecial({ caucao_base: 'cheio' }, gabriel);
  const bonificado = (id) => Object.assign(R.buscar(d, 'contratos', id), { bonificacao: true, desconto_pontualidade_percentual: 10 });
  // aluguel R$ 2.000,00 com 10% de bonificação: R$ 1.800,00 em dia
  assert.equal(R.aluguelDaCaucao(200000, bonificado(ana)) * 3, 540000, 'padrão: 3 × R$ 1.800,00 = R$ 5.400,00');
  assert.equal(R.aluguelDaCaucao(200000, bonificado(gabriel)) * 3, 600000, 'regra especial: 3 × R$ 2.000,00 = R$ 6.000,00');
});

test('falta_aviso_saida: avisou 15 dias antes → R$ 900,00 (proporcional, padrão), R$ 1.800,00 (mês inteiro) ou nada', () => {
  const { mario, helena } = kit.ids;
  for (const [opcao, esperado] of [['mes_inteiro', 180000], ['nao_sugerir', null]]) {
    const d = comRegraEspecial({ falta_aviso_saida: opcao }, helena);
    // Helena sai hoje (25/11) e avisou em 10/11, como Mário: o mesmo caso nas duas regras
    const h = Object.assign(R.buscar(d, 'contratos', helena), { aviso_saida_data: '2026-11-10', prazo_tipo: 'Indeterminado' });
    assert.equal(R.multaFaltaAviso(d, R.buscar(d, 'contratos', mario)).valor, 90000, 'padrão: R$ 1.800,00 × 15/30');
    const m = R.multaFaltaAviso(d, h);
    assert.equal(m ? m.valor : null, esperado, opcao);
  }
});

test('reajuste_inicio: entrada em 16/11/2026 corrige em 11/2027 (padrão) ou 12/2027; entrada no dia 1º, igual nas duas', () => {
  const { ana, diego, julia } = kit.ids;
  const d = comRegraEspecial({ reajuste_inicio: 'mes_seguinte' }, diego);
  assert.equal(R.mesDeAniversario(R.buscar(d, 'contratos', diego)), '2026-12', 'regra especial: entrada depois do dia 1º → o mês seguinte');
  const outro = comRegraEspecial({ reajuste_inicio: 'mes_seguinte' }, julia);
  assert.equal(R.mesDeAniversario(R.buscar(outro, 'contratos', diego)), '2026-11', 'padrão: o mês de entrada');
  assert.equal(R.mesDeAniversario(R.buscar(outro, 'contratos', julia)), '2026-11', 'entrada em 01/11: a regra não muda nada');
  assert.equal(R.mesDeAniversario(R.buscar(outro, 'contratos', ana)), '2026-11');
});
