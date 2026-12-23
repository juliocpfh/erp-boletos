// Aviso do reajuste no boleto anterior ao corrigido e lista de boletos do ressarcimento (decisões do dono de 22/12/2026).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as R from '../docs/js/regras.js';
import { dadosDoEmail } from '../docs/js/email-dados.js';
import { atualizarTextoEmail, modeloEmail, montarEmail } from '../docs/js/modelos-email.js';

const HOJE = '2026-12-22';
function banco(campos = {}) {
  const d = R.normalizar({});
  const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 1', endereco: 'Rua A, 1', cidade: 'Curitiba', uf: 'PR' }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria Exemplo', inquilino_email: 'maria@exemplo.com.br', aluguel_inicial: 180000, bonificacao: false, dia_vencimento: 10, cobranca_mes_seguinte: true,
    data_entrada: '2026-01-05', vigencia_inicio: '2026-01-05', vigencia_fim: '2028-07-05', prazo_meses: 30, prazo_tipo: 'Determinado', indice_correcao: 'IGP-M', multa_percentual: 2, juros_mensal_percentual: 1, ...campos }, 'j');
  const boleto = (comp) => R.inserir(d, 'cobrancas', R.montarCobranca(d, c, comp), 'j');
  return { d, c, boleto };
}

test('reajuste de 01/2027: avisa só o boleto de 12/2026 (vence em 10/01/2027), sem valor', () => {
  const { d, c, boleto } = banco();
  const [nov, dez, jan] = ['2026-11', '2026-12', '2027-01'].map(boleto);
  const t = R.avisoDeReajuste(d, c, dez, HOJE);
  assert.match(t, /boleto que vence em 10\/02\/2027 terá o reajuste anual pelo IGP-M/);
  assert.match(t, /publicado em 01\/2027/);
  assert.doesNotMatch(t, /R\$|%/);
  assert.equal(R.avisoDeReajuste(d, c, nov, HOJE), '');
  assert.equal(R.avisoDeReajuste(d, c, jan, HOJE), '');
  assert.equal(R.avisoDeReajuste(d, c, dez, '2027-02-01'), '', 'mês do reajuste já passou');
  R.aplicarReajuste(d, c.id, '2027-01', 'j', { percentual: 5 });
  assert.equal(R.avisoDeReajuste(d, c, dez, HOJE), '', 'já corrigido');
});

test('sem aviso para quem sai antes do boleto corrigido ou não tem reajuste', () => {
  for (const campos of [{ data_saida: '2026-12-31' }, { prazo_tipo: 'Sem reajuste' }]) {
    const { d, c, boleto } = banco(campos);
    assert.equal(R.avisoDeReajuste(d, c, boleto('2026-12'), HOJE), '');
  }
});

test('o e-mail do boleto leva o aviso, também no modelo já editado e gravado', () => {
  const { d, c, boleto } = banco();
  const email = (cb) => montarEmail(modeloEmail(d, 'boleto_envio'), dadosDoEmail(d, { contrato: c, cobranca: cb }, {}, HOJE)).texto;
  const [nov, dez] = ['2026-11', '2026-12'].map(boleto);
  assert.match(email(dez), /REAJUSTE DO ALUGUEL\nO aluguel do boleto que vence em 10\/02\/2027/);
  assert.doesNotMatch(email(nov), /REAJUSTE DO ALUGUEL/);
  const novo = atualizarTextoEmail('boleto_envio', 'Oi!\n\nDESCRITIVO\n{descricao_boleto}');
  assert.match(novo, /\{aviso_reajuste\}/);
  assert.equal(atualizarTextoEmail('boleto_envio', novo), novo, 'não troca duas vezes');
});

test('lista do ressarcimento: sem os pagos; o boleto excluído volta como ainda não gerado', () => {
  const { d, c, boleto } = banco();
  const nov = boleto('2026-11');
  R.registrarPagamento(d, nov.id, nov.vencimento, R.totais(nov).a_pagar_pontual, 'j', { pagouEmDia: true });
  const dez = boleto('2026-12');
  const texto = (atual) => Object.fromEntries(R.boletosParaAbater(d, c, atual, HOJE));
  assert.equal(texto()['2026-12'], undefined, 'o de 11/2026, pago, vence em 12/2026');
  assert.equal(texto()['2027-01'], 'Boleto de 12/2026, vence em 10/01/2027 (em aberto)');
  R.excluir(d, 'cobrancas', dez.id, 'j');
  assert.equal(texto()['2027-01'], 'Boleto de 12/2026, vence em 10/01/2027 (ainda não gerado)');
  assert.match(texto('2026-11')['2026-12'], /já pago/, 'o já gravado continua na lista');
});
