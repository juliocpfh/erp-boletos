// Pacote 100mil (07/12/2026), melhorias de Boletos e pagamentos: boleto em R$ 0,00 por ressarcimento ou ajuste (6), resumo do que
// mudou ao gerar os boletos do mês (5), conta da multa no lembrete e na 2ª via (7) e onde o boleto descontado da garantia entrou (8).
// Dados fictícios (CPF e CNPJ de teste). Contrato: aluguel R$ 2.000,00 (R$ 1.800,00 em dia, bonificação de 10%), tarifa R$ 8,50,
// multa 2% e juros 1% ao mês, vencimento dia 10 do mês seguinte: boleto do mês inteiro R$ 1.808,50 em dia.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../docs/js/calculos.js';
import * as R from '../docs/js/regras.js';

function base(extra = {}) {
  const d = R.normalizar(R.bancoVazio());
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 'j');
  const im = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 1', endereco: 'Rua Exemplo, 1', cidade: 'Curitiba' }, 'j');
  R.inserir(d, 'participacoes', { imovel_id: im.id, emitente_id: ank.id, percentual: 100 }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: im.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25',
    data_entrada: '2026-01-10', vigencia_inicio: '2026-01-10', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 200000,
    dia_vencimento: 10, cobranca_mes_seguinte: true, desconto_pontualidade_percentual: 10, taxa_boleto: 850,
    multa_percentual: 2, juros_mensal_percentual: 1, cobrar_iptu: false, conta_seguro: 'Não tem', cobrar_seguro: false, garantia_tipo: 'Fiador', ...extra }, 'j');
  return { d, im, c };
}

test('melhoria 6: boleto em R$ 0,00 pelo ressarcimento avisa; com valor, pago ou zerado só pela reserva, não', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-11', 'j');
  const nov = R.boletoDoMes(d, c.id, '2026-11');
  assert.equal(R.totais(nov).a_pagar_pontual, 180850);
  assert.equal(R.motivoBoletoZerado(d, nov), '');
  // fundo de obras de R$ 2.500,00 pago em 05/11: vai para o boleto 11/2026 (vence 10/12) e passa do boleto
  const r = R.inserir(d, 'ressarcimentos', { contrato_id: c.id, descricao: 'Fundo de obras', valor: 250000, competencia_condominio: '2026-10',
    data_pagamento: '2026-11-05', competencia_abatimento: R.competenciaDoAbatimento(c, '2026-11-05') }, 'j');
  R.aplicarRessarcimentos(d, c, r.competencia_abatimento, 'j');
  assert.equal(R.totais(nov).a_pagar_pontual, 0);
  assert.match(R.motivoBoletoZerado(d, nov), /^O boleto de 11\/2026 de Maria Exemplo ficou em R\$ 0,00 por causa do ressarcimento de R\$\s[\d.,]+: confira\.$/);
  // pago: não avisa mais
  assert.equal(R.motivoBoletoZerado(d, { ...nov, data_pagamento: '2026-12-10' }), '');
  // zerado só pela reserva (o aviso da reserva já existe): sem aviso
  assert.equal(R.motivoBoletoZerado(d, { ...nov, ressarcimento: 0, ressarcimento_sobra: 0, reserva_utilizada: 180850 }), '');
  // ajuste do mês do tamanho do boleto
  const ajuste = { ...nov, ressarcimento: 0, ressarcimento_sobra: 0, outros: -180850 };
  assert.match(R.motivoBoletoZerado(d, ajuste), /por causa do ajuste de −R\$\s1\.808,50: confira\./);
});

test('melhoria 5: resumo dos boletos gerados mostra só o que mudou do mês anterior, com o porquê', () => {
  const { d, c, im } = base();
  R.gerarCobrancas(d, '2026-10', 'j');
  // Diego entra em 16/11: primeiro boleto, proporcional
  const diego = R.inserir(d, 'contratos', { imovel_id: im.id, inquilino_nome: 'Diego Exemplo', inquilino_cpf: '529.982.247-25',
    data_entrada: '2026-11-16', vigencia_inicio: '2026-11-16', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 180000,
    dia_vencimento: 10, cobranca_mes_seguinte: true, multa_percentual: 2, juros_mensal_percentual: 1, cobrar_iptu: false,
    conta_seguro: 'Não tem', cobrar_seguro: false, garantia_tipo: 'Fiador' }, 'j');
  const antes = new Set(d.cobrancas.map((x) => x.id));
  R.gerarCobrancas(d, '2026-11', 'j');
  const novos = d.cobrancas.filter((x) => !antes.has(x.id)).map((x) => x.id);
  const resumo = R.resumoDosBoletosGerados(d, novos);
  // Maria: mesmo valor de 10/2026 → fica fora; Diego: primeiro boleto, proporcional
  assert.deepEqual(resumo.map((x) => x.nome), ['Diego Exemplo']);
  assert.equal(resumo[0].antes, null);
  assert.match(resumo[0].motivos[0], /^primeiro boleto, proporcional: 15\/30 dias$/);
  // Maria com IPTU novo em 12/2026: aparece com o antes e o depois e o motivo
  const dez = R.boletoDoMes(d, c.id, '2026-11');
  const mudado = { ...dez, id: 99999, competencia: '2026-12', iptu: 12000 };
  d.cobrancas.push(mudado);
  const r2 = R.resumoDosBoletosGerados(d, [99999]);
  assert.equal(r2.length, 1);
  assert.deepEqual([r2[0].antes, r2[0].depois], [180850, 192850]);
  assert.equal(r2[0].motivos.length, 1);
  assert.match(r2[0].motivos[0], /^IPTU de R\$\s0,00 para R\$\s120,00$/);
});

test('melhoria 7: lembrete e 2ª via com a conta da multa sobre o boleto sem a tarifa', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-11', 'j');
  const cb = R.boletoDoMes(d, c.id, '2026-11');
  const b = R.baseDaMulta(cb);
  // R$ 2.008,50 sem a bonificação; a multa é sobre R$ 2.000,00 (sem a tarifa de R$ 8,50)
  assert.deepEqual([b.base, b.multa, b.jurosDia, b.fora], [200000, 4000, 66, 'o boleto sem a tarifa']);
  const antes = R.textoLembrete(d, cb, '2026-12-01').texto.replace(/ /g, ' ');
  assert.match(antes, /Após o vencimento: R\$ 2\.008,50 mais multa de 2% sobre R\$ 2\.000,00 \(o boleto sem a tarifa\) = R\$ 40,00 e juros de 1% ao mês sobre o mesmo valor \(R\$ 0,66 por dia\)\./);
  // atrasado: 15 dias depois de 10/12 → multa R$ 40,00 + juros R$ 9,90
  const atrasado = R.textoLembrete(d, cb, '2026-12-25').texto.replace(/ /g, ' ');
  assert.match(atrasado, /R\$ 2\.008,50 \+ multa R\$ 40,00 \+ juros R\$ 9,90; multa de 2% e juros de 1% ao mês sobre R\$ 2\.000,00, o boleto sem a tarifa\)/);
  const via = R.segundaVia(d, cb, '2026-12-25');
  assert.equal(via.multa + via.juros, C.liquidar(cb, '2026-12-25').multa + C.liquidar(cb, '2026-12-25').juros);
  assert.match(via.texto.replace(/ /g, ' '), /Multa \(2% sobre R\$ 2\.000,00, o boleto sem a tarifa\): R\$ 40,00/);
  // sem tarifa: só "sobre R$ 2.000,00", sem explicação
  const sem = { ...cb, taxa_boleto: 0 };
  assert.equal(R.baseDaMulta(sem).fora, '');
});

test('melhoria 8: boleto descontado da garantia diz em qual cálculo final entrou, a data e por quanto', () => {
  const { d, c } = base({ garantia_tipo: 'Caução', caucao_meses: 3 });
  for (const m of ['2026-09', '2026-10', '2026-11']) R.gerarCobrancas(d, m, 'j');
  for (const m of ['2026-09', '2026-10']) { const cb = R.boletoDoMes(d, c.id, m); R.registrarPagamento(d, cb.id, cb.vencimento, R.totais(cb).a_pagar_pontual, 'j'); }
  R.informarSaida(d, c.id, '2026-11-30', 'j', '2026-12-01');
  const nov = R.boletoDoMes(d, c.id, '2026-11');
  assert.equal(R.descontoDaGarantia(d, nov), null);
  const deb = R.debitosDaSaida(d, c, '2026-12-01');
  R.encerrarContrato(d, c.id, { data_saida: '2026-11-30', garantia_valor: 540000, indice_percentual: 0, debitos: deb.total,
    debitos_descricao: deb.itens.map((x) => x.texto).join('\n'), creditos: 0, creditos_descricao: '', leitura_agua: '100', leitura_energia: '200' }, 'j', '2026-12-01');
  const g = R.descontoDaGarantia(d, nov);
  assert.deepEqual([g.tipo, g.data, g.valor, g.contrato_id], ['saida', '2026-11-30', 180850, c.id]);
  assert.match(g.linha, /^Aluguel 11\/2026 em aberto: R\$\s1\.808,50/);
  // linha mudada à mão na descrição: o valor fica sem número (não inventa)
  const e = R.encerramentoDo(d, c.id);
  e.debitos_descricao = 'Aluguel de novembro e reparos';
  assert.equal(R.descontoDaGarantia(d, nov).valor, null);
});
