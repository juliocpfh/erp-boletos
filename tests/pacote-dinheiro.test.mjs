import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../docs/js/calculos.js';
import * as K from '../docs/js/contratos.js';
import * as NT from '../docs/js/notificacoes.js';
import * as R from '../docs/js/regras.js';

// Pacote melhorias de 06/12/2026, lote 2 (dinheiro): erros A1 a A6 e A9. Dados fictícios (CPF e CNPJ de teste).
// Contrato: aluguel R$ 2.000,00 (R$ 1.800,00 em dia), tarifa R$ 8,50, vencimento dia 10 do mês seguinte → boleto de R$ 1.808,50.
function base(extra = {}) {
  const d = R.bancoVazio();
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 'j');
  const im = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 1', endereco: 'Rua Exemplo, 1', complemento: '', cidade: 'Curitiba' }, 'j');
  R.inserir(d, 'participacoes', { imovel_id: im.id, emitente_id: ank.id, percentual: 100 }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: im.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25',
    data_entrada: '2026-01-10', vigencia_inicio: '2026-01-10', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 200000,
    dia_vencimento: 10, cobranca_mes_seguinte: true, desconto_pontualidade_percentual: 10, taxa_boleto: 850,
    multa_percentual: 2, juros_mensal_percentual: 1, cobrar_iptu: false, ...extra }, 'j');
  return { d, c };
}
const pagar = (d, c, meses) => { for (const m of meses) { const cb = R.boletoDoMes(d, c.id, m); R.registrarPagamento(d, cb.id, cb.vencimento, R.totais(cb).a_pagar_pontual, 'j'); } };
const leitura = { leitura_agua: '100', leitura_energia: '200' };
function encerrar(d, c, extra = {}) {
  const deb = R.debitosDaSaida(d, c, '2026-12-06');
  return R.encerrarContrato(d, c.id, { data_saida: c.data_saida, garantia_valor: 540000, indice_percentual: 0, debitos: deb.total,
    debitos_descricao: deb.itens.map((x) => x.texto).join('\n'), creditos: 0, creditos_descricao: '', ...leitura, ...extra }, 'j', '2026-12-06');
}

test('A1: ressarcimento lançado depois no boleto descontado da garantia vira crédito; ajuste é recusado', () => {
  const { d, c } = base({ garantia_tipo: 'Caução', caucao_meses: 3 });
  for (const m of ['2026-09', '2026-10', '2026-11']) R.gerarCobrancas(d, m, 'j');
  pagar(d, c, ['2026-09', '2026-10']);
  R.informarSaida(d, c.id, '2026-11-30', 'j', '2026-12-01');
  const nov = R.boletoDoMes(d, c.id, '2026-11');
  const e = encerrar(d, c);
  assert.equal(e.saldo, 359150); // R$ 5.400,00 − R$ 1.808,50
  assert.equal(nov.situacao, 'Descontado da garantia');
  // fundo de obras de R$ 50,00 pago em 05/11 (boleto de referência 11/2026), lançado depois do cálculo final
  const r = R.inserir(d, 'ressarcimentos', { contrato_id: c.id, descricao: 'Fundo de obras', valor: 5000, competencia_condominio: '2026-10',
    data_pagamento: '2026-11-05', competencia_abatimento: '2026-11' }, 'j');
  R.aplicarRessarcimentos(d, c, '2026-11', 'j');
  assert.equal(R.totais(nov).a_pagar_pontual, 180850, 'o boleto descontado não muda');
  assert.deepEqual(R.ressarcimentosEmCredito(d, c).map((x) => x.id), [r.id]);
  assert.equal(R.creditosDaSaida(d, c).total, 5000);
  assert.match(R.alertaCreditoRessarcimento(d, c).texto, /R\$ 50,00 .*cálculo final da saída foi feito sem ele/);
  assert.throws(() => R.adicionarAjuste(d, nov.id, -15000, 'Reforma do banheiro', 'j'), /descontado da garantia no cálculo final/);
  // cálculo final desfeito: o boleto volta a ser cobrado e o fundo de obras entra nele (R$ 1.758,50)
  R.liberarBoletosDaSaida(d, e.id, 'j');
  assert.equal(nov.ressarcimento, 5000);
  assert.equal(R.totais(nov).a_pagar_pontual, 175850);
});

test('A2: saída com reserva que sobrou: R$ 1.023,00 entram como crédito no cálculo final', () => {
  const { d, c } = base({ data_entrada: '2026-11-20', vigencia_inicio: '2026-11-20', reserva_valor: 200000, reserva_data: '2026-11-10', garantia_tipo: 'Caução' });
  for (const m of ['2026-11', '2026-12']) R.gerarCobrancas(d, m, 'j');
  R.informarSaida(d, c.id, '2026-12-05', 'j', '2026-12-06');
  R.recalcularCobrancas(d, (cb) => cb.contrato_id === c.id, 'j');
  assert.deepEqual(['2026-11', '2026-12'].map((m) => R.boletoDoMes(d, c.id, m).reserva_utilizada), [66850, 30850]);
  const cred = R.creditosDaSaida(d, c);
  assert.equal(cred.total, 102300);
  assert.deepEqual(cred.itens.map((x) => x.texto), ['Reserva não usada (dada em 10/11/2026): R$ 1.023,00']);
  const alerta = R.alertasContrato(d, c, '2026-12-06').find((a) => a && /Reserva não usada/.test(a.texto));
  assert.match(alerta.texto, /R\$ 1\.023,00.*crédito de Maria Exemplo/);
  assert.ok(!R.alertasContrato(d, c, '2026-12-06').some((a) => a && /será usada/.test(a.texto)), 'não diz mais que a reserva "será usada"');
  const e = R.encerrarContrato(d, c.id, { data_saida: '2026-12-05', garantia_valor: 0, indice_percentual: 0, debitos: 0, debitos_descricao: '',
    creditos: cred.total, creditos_descricao: cred.itens.map((x) => x.texto).join('\n'), ...leitura }, 'j', '2026-12-06');
  assert.equal(e.saldo, 102300);
  assert.equal(e.reserva_creditada, 102300);
  assert.equal(R.saldoReserva(d, c), 0, 'a reserva creditada não fica mais parada');
  assert.equal(R.creditosDaSaida(d, c).total, 0);
});

test('A9: reserva maior que o 1º boleto: o aviso aponta o boleto que vai receber a sobra', () => {
  const { d, c } = base({ data_entrada: '2026-11-20', vigencia_inicio: '2026-11-20', reserva_valor: 200000, reserva_data: '2026-11-10' });
  R.gerarCobrancas(d, '2026-11', 'j');
  assert.equal(R.boletoDoMes(d, c.id, '2026-11').reserva_utilizada, 66850);
  assert.match(R.alertaReservaAUsar(d, c, '2026-11-25').texto, /R\$ 1\.331,50 será usada para abater o boleto de referência 12\/2026 \(vence 10\/01\/2027\)/);
});

test('A3: ressarcimento maior que o boleto: abate até R$ 1.808,50 e a sobra de R$ 691,50 vai ao próximo boleto', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-11', 'j');
  const nov = R.boletoDoMes(d, c.id, '2026-11');
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, descricao: 'Chamada extra (obra)', valor: 250000, competencia_condominio: '2026-10',
    data_pagamento: '2026-11-05', competencia_abatimento: '2026-11' }, 'j');
  R.aplicarRessarcimentos(d, c, '2026-11', 'j');
  assert.equal(nov.ressarcimento, 180850);
  assert.equal(R.totais(nov).a_pagar_pontual, 0);
  assert.equal(R.totais(nov).a_pagar_sem_desconto, 0, 'quitado pelo ressarcimento: depois do vencimento também R$ 0,00');
  assert.match(R.alertaRessarcimentoEmAcordo(d, c).texto, /sobra de R\$ 691,50 vai para o próximo boleto/);
  R.gerarCobrancas(d, '2026-12', 'j');
  const dez = R.boletoDoMes(d, c.id, '2026-12');
  assert.equal(dez.ressarcimento, 69150);
  assert.equal(R.totais(dez).a_pagar_pontual, 111700); // R$ 1.808,50 − R$ 691,50
  assert.match(dez.ressarcimento_descricao, /sobra do ressarcimento do boleto 11\/2026/);
  assert.equal(R.alertaRessarcimentoEmAcordo(d, c), null);
  assert.equal(R.recalcularCobrancas(d, (cb) => cb.contrato_id === c.id, 'j'), 0, 'o recálculo não muda nada');
  // o de 11/2026 pago (R$ 0,00) não muda a sobra que já passou
  R.registrarPagamento(d, nov.id, nov.vencimento, 0, 'j');
  R.aplicarRessarcimentos(d, c, '2026-12', 'j');
  assert.equal(dez.ressarcimento, 69150);
});

test('A3: sobra do ressarcimento sem boleto depois da saída vira crédito no cálculo final', () => {
  const { d, c } = base({ garantia_tipo: 'Caução' });
  R.gerarCobrancas(d, '2026-11', 'j');
  R.informarSaida(d, c.id, '2026-11-30', 'j', '2026-12-01');
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, descricao: 'Chamada extra (obra)', valor: 250000, competencia_condominio: '2026-10',
    data_pagamento: '2026-11-05', competencia_abatimento: '2026-11' }, 'j');
  R.aplicarRessarcimentos(d, c, '2026-11', 'j');
  const cred = R.creditosDaSaida(d, c);
  assert.equal(cred.total, 69150);
  assert.match(cred.itens[0].texto, /passou do boleto de 11\/2026.*R\$ 691,50/);
  const e = R.encerrarContrato(d, c.id, { data_saida: '2026-11-30', garantia_valor: 540000, indice_percentual: 0, debitos: 0, debitos_descricao: '',
    creditos: cred.total, creditos_descricao: cred.itens[0].texto, ...leitura }, 'j', '2026-12-06');
  assert.equal(e.saldo, 540000 + 69150);
  assert.equal(e.sobra_ressarcimento_creditada, 69150);
  assert.equal(R.creditosDaSaida(d, c).total, 0);
  assert.equal(R.alertaCreditoRessarcimento(d, c), null);
});

test('A4: FCI do boleto descontado da garantia volta com o fundo (R$ 270,00, e não R$ 180,00)', () => {
  const { d, c } = base({ fci_percentual: 5, garantia_tipo: 'Caução' });
  for (const m of ['2026-09', '2026-10', '2026-11']) R.gerarCobrancas(d, m, 'j');
  pagar(d, c, ['2026-09', '2026-10']);
  R.informarSaida(d, c.id, '2026-11-30', 'j', '2026-12-01');
  const nov = R.boletoDoMes(d, c.id, '2026-11');
  assert.equal(nov.fci, 9000);
  assert.equal(R.saldoFci(d, c).total, 18000);
  encerrar(d, c);
  assert.equal(nov.situacao, 'Descontado da garantia');
  assert.equal(R.saldoFci(d, c).total, 27000);
  assert.equal(R.depositosFci(d, c).at(-1).data, '2026-11-30');
});

test('A5: boleto de mês sem nenhum dia ocupado (PDF do banco) fica fora dos débitos: R$ 908,50, e não R$ 2.717,00', () => {
  const { d, c } = base({ garantia_tipo: 'Caução' });
  for (const m of ['2026-10', '2026-11', '2026-12']) R.gerarCobrancas(d, m, 'j');
  pagar(d, c, ['2026-10']);
  R.boletoDoMes(d, c.id, '2026-12').boleto_pdf = 'boleto-2026-12.pdf';
  R.informarSaida(d, c.id, '2026-11-15', 'j', '2026-11-16');
  R.recalcularCobrancas(d, (cb) => cb.contrato_id === c.id, 'j');
  assert.ok(R.boletoDoMes(d, c.id, '2026-12'), 'o boleto com PDF do banco fica (para cancelar no banco)');
  const deb = R.debitosDaSaida(d, c, '2026-11-16');
  assert.equal(deb.total, 90850);
  assert.deepEqual(deb.itens.map((x) => x.texto), ['Aluguel 11/2026 em aberto: R$ 908,50 (ainda não venceu: valor em dia)']);
  assert.deepEqual(R.boletosSemOcupacaoDo(d, c).map((cb) => cb.competencia), ['2026-12']);
});

test('A6: multa da notificação não sai do boleto em acordo nem do descontado da garantia', () => {
  const { d, c } = base({ garantia_tipo: 'Caução' });
  R.gerarCobrancas(d, '2026-10', 'j');
  const out = R.boletoDoMes(d, c.id, '2026-10');
  const n = R.inserir(d, 'notificacoes', { contrato_id: c.id, data: '2026-10-20', assunto: 'Barulho', tema: 'barulho', situacao: 'Multa gerada',
    multa_valor: 200000, multa_data: '2026-11-03', multa_cobranca_id: null }, 'j');
  R.sincronizarMultas(d, c.id, 'j');
  assert.equal(R.totais(out).a_pagar_sem_desconto, 400850);
  const a = R.fazerAcordo(d, { contrato_id: c.id, ids: [out.id], total: 420000, parcelas: 2, primeiro_vencimento: '2026-12-10' }, 'j', '2026-12-01');
  assert.throws(() => R.retirarMultaNotificacao(d, n.id, 'j'), /está em acordo.*desfaça o acordo/);
  assert.equal(out.outros, 200000);
  assert.deepEqual(a.parcelas.map((p) => R.totais(p).a_pagar_sem_desconto), [210000, 210000]);
  // descontado da garantia no cálculo final
  const b = base({ garantia_tipo: 'Caução' });
  R.gerarCobrancas(b.d, '2026-10', 'j');
  const outB = R.boletoDoMes(b.d, b.c.id, '2026-10');
  const nB = R.inserir(b.d, 'notificacoes', { contrato_id: b.c.id, data: '2026-10-20', assunto: 'Barulho', tema: 'barulho', situacao: 'Multa gerada',
    multa_valor: 200000, multa_data: '2026-11-03', multa_cobranca_id: null }, 'j');
  R.sincronizarMultas(b.d, b.c.id, 'j');
  R.informarSaida(b.d, b.c.id, '2026-10-31', 'j', '2026-11-01');
  encerrar(b.d, b.c);
  assert.equal(outB.situacao, 'Descontado da garantia');
  assert.throws(() => R.retirarMultaNotificacao(b.d, nB.id, 'j'), /descontado da garantia no cálculo final.*Desfaça o cálculo final/);
  assert.equal(outB.outros, 200000);
});

test('multa e juros em branco no contrato valem 2% e 1% ao mês em todo lugar; 0 digitado continua 0 (dono, 07/12/2026)', () => {
  const semTaxas = { aluguel_inicial: 180000, desconto_pontualidade_percentual: 0, taxa_boleto: 0, nao_cobrar_tarifa: true };
  const { d, c } = base({ ...semTaxas, multa_percentual: null });
  delete c.juros_mensal_percentual;
  assert.deepEqual([C.multaDoContrato(c), C.jurosDoContrato(c)], [2, 1]);
  R.gerarCobrancas(d, '2026-11', 'j');
  const cb = R.boletoDoMes(d, c.id, '2026-11');
  assert.deepEqual([cb.multa_percentual, cb.juros_mensal_percentual], [2, 1]);
  // R$ 1.800,00 que vence em 10/12/2026 pago em 20/12 (10 dias): R$ 36,00 + R$ 6,00 = R$ 42,00
  const l = C.liquidar(cb, '2026-12-20');
  assert.deepEqual([l.multa, l.juros, l.valor_devido], [3600, 600, 184200]);
  // a notificação de atraso e o contrato dizem o mesmo
  assert.match(NT.textoDoModelo(d, c, { data: '2026-12-15', prazo_dias: 10 }, 'atraso').texto, /multa de 2% e aos juros de 1% ao mês/);
  assert.match(K.dadosDoContrato(d, c).campos.multa, /^2%/);
  // 0 digitado de propósito: sem multa nem juros
  const z = base({ ...semTaxas, multa_percentual: 0, juros_mensal_percentual: 0 });
  R.gerarCobrancas(z.d, '2026-11', 'j');
  const cbz = R.boletoDoMes(z.d, z.c.id, '2026-11');
  assert.deepEqual([cbz.multa_percentual, cbz.juros_mensal_percentual, C.liquidar(cbz, '2026-12-20').valor_devido], [0, 0, 180000]);
});

test('contrato com multa ou juros gravados em 0% vai às Pendências para conferir; Justificar tira (dono, 07/12/2026)', () => {
  assert.equal(R.multaJurosEmZero({ multa_percentual: 0, juros_mensal_percentual: 0 }), 'multa e juros em 0%');
  assert.equal(R.multaJurosEmZero({ multa_percentual: 0, juros_mensal_percentual: 1 }), 'multa em 0%');
  assert.equal(R.multaJurosEmZero({ multa_percentual: 2, juros_mensal_percentual: '0' }), 'juros em 0%');
  // em branco vale o padrão (2% e 1% ao mês): não é pendência
  assert.equal(R.multaJurosEmZero({ multa_percentual: null, juros_mensal_percentual: '' }), '');
  assert.equal(R.multaJurosEmZero({ multa_percentual: 2, juros_mensal_percentual: 1 }), '');
  assert.match(R.AVISO_MULTA_JUROS_ZERO, /Até 07\/12\/2026 o campo em branco era gravado como 0/);
  // os gravados não mudam sozinhos: continuam 0 depois do normalizar
  const { d, c } = base({ multa_percentual: 0, juros_mensal_percentual: 0 });
  R.normalizar(d);
  assert.deepEqual([c.multa_percentual, c.juros_mensal_percentual], [0, 0]);
  R.justificarPendencias(d, c.id, { itens: ['multa e juros em 0%'], texto: 'Combinado sem multa com o proprietário', responsavel: 'Diretoria Teste' }, 'j', '2026-12-07');
  assert.ok(R.pendenciaJustificada(c, R.multaJurosEmZero(c)));
});
