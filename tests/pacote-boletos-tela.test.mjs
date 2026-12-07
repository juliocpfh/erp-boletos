// Pacote 100mil (07/12/2026), melhorias 1 e 3 de Boletos e pagamentos: a confirmação do pagamento mostra o valor das datas digitadas
// e o boleto vencido pergunta uma coisa só, do jeito da baixa em lote (decisão do dono de 07/12/2026): o dia em que pagou ou
// "Pago em dia". Dados fictícios (CPF de teste). Boleto 11/2026: R$ 2.008,50 cheio, R$ 1.808,50 em dia, vence em 10/12/2026.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bancoComUsuarios, carregarSite, entrarComo } from './tela-falsa.mjs';

const T = await carregarSite();
const { E, R } = T;
const CB = await import('../docs/js/telas/cobrancas.js');
const { confirmarPagamentoBoleto } = await import('../docs/js/telas/envios.js');

function boleto() {
  const d = bancoComUsuarios(R, E);
  entrarComo(E, 'admin');
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 'j');
  const im = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 1', endereco: 'Rua Exemplo, 1', cidade: 'Curitiba' }, 'j');
  R.inserir(d, 'participacoes', { imovel_id: im.id, emitente_id: ank.id, percentual: 100 }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: im.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25',
    data_entrada: '2026-01-10', vigencia_inicio: '2026-01-10', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 200000,
    dia_vencimento: 10, cobranca_mes_seguinte: true, desconto_pontualidade_percentual: 10, taxa_boleto: 850,
    multa_percentual: 2, juros_mensal_percentual: 1, cobrar_iptu: false, conta_seguro: 'Não tem', cobrar_seguro: false, garantia_tipo: 'Fiador' }, 'j');
  R.gerarCobrancas(d, '2026-11', 'j');
  return R.boletoDoMes(d, c.id, '2026-11');
}
const sem = (t) => t.replace(/ /g, ' ').replace(/<[^>]+>/g, '');

test('melhoria 3: só o boleto vencido pergunta quando pagou (o complemento da caução nunca)', () => {
  const cb = boleto();
  assert.equal(CB.perguntaQuandoPagou(cb, '2026-12-10'), false);
  assert.equal(CB.perguntaQuandoPagou(cb, '2026-12-11'), true);
  assert.equal(CB.perguntaQuandoPagou({ ...cb, caucao_complemento: 1000 }, '2026-12-25'), false);
  const html = CB.camposQuandoPagou(cb, '2026-12-25');
  assert.match(html, /name="pagou"[^>]*required/);
  assert.match(html, /name="em_dia"/);
  assert.match(html, /Pago em dia/);
});

test('melhoria 1: o valor previsto acompanha o dia em que pagou e o "Pago em dia"', () => {
  const cb = boleto();
  const hoje = '2026-12-25';
  // sem resposta: o de hoje (15 dias) e o em dia, para comparar
  assert.match(sem(CB.textoPrevisto(cb, { data: hoje, pergunta: true }, hoje)), /Informe quando pagou\. Se pagou hoje: R\$ 2\.058,40 \(15 dias de atraso\); se pagou até o vencimento: R\$ 1\.808,50\./);
  // pagou em 12/12 (2 dias): multa R$ 40,00 + juros R$ 1,32
  assert.match(sem(CB.textoPrevisto(cb, { data: hoje, pagou: '2026-12-12', pergunta: true }, hoje)), /Valor para pagamento em 12\/12\/2026: R\$ 2\.049,82 \(2 dias de atraso: multa R\$ 40,00 e juros R\$ 1,32\)\./);
  // "Pago em dia": o valor em dia, mesmo com o dinheiro entrando depois
  assert.match(sem(CB.textoPrevisto(cb, { data: hoje, emDia: true, pergunta: true }, hoje)), /até o vencimento \(10\/12\/2026\): R\$ 1\.808,50 \(em dia\)/);
  // a mesma conta da confirmação
  assert.equal(R.previstoNoPagamento(cb, hoje, { dataPagou: '2026-12-12' }).valor_devido, 204982);
});

test('melhoria 3: vencido sem resposta, ou com as duas, não salva nada; pagou depois de entrar na conta também não', async () => {
  const cb = boleto();
  const f = (x) => { const fd = new FormData(); for (const [k, v] of Object.entries(x)) fd.set(k, v); return fd; };
  await assert.rejects(confirmarPagamentoBoleto(cb.id, f({ data: '2026-12-01', pergunta_quando: '1' })), /informe o dia em que o inquilino pagou, ou marque "Pago em dia"/);
  await assert.rejects(confirmarPagamentoBoleto(cb.id, f({ data: '2026-12-01', pergunta_quando: '1', pagou: '2026-11-30', em_dia: '1' })), /Escolha um só/);
  await assert.rejects(confirmarPagamentoBoleto(cb.id, f({ data: '2026-11-20', pagou: '2026-11-25' })), /não pode ser depois do dia em que o dinheiro entrou/);
  assert.equal(R.buscar(E.d, 'cobrancas', cb.id).data_pagamento, null);
});
