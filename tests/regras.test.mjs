import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../docs/js/calculos.js';
import * as R from '../docs/js/regras.js';
import * as K from '../docs/js/contratos.js';

function base() {
  const d = R.bancoVazio();
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK ADMINISTRADORA', razao_social: 'ANK ADMINISTRADORA DE BENS LTDA', cnpj: '58.492.818/0001-59', municipio: 'CURITIBA', ativo: true }, 'julio');
  const jck = R.inserir(d, 'emitentes', { nome: 'JCK ADMINISTRADORA', razao_social: 'JCK ADMINISTRADORA DE BENS LTDA', cnpj: '58.522.768/0001-05', municipio: 'CURITIBA', ativo: true }, 'julio');
  const loja = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Loja 1', endereco: 'Rua Prof. Nilo Brandão, 117', complemento: 'Loja 1', cidade: 'Curitiba' }, 'julio');
  for (const e of [ank, jck]) R.inserir(d, 'participacoes', { imovel_id: loja.id, emitente_id: e.id, percentual: 50 }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: loja.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '000.000.000-00',
    inquilino_telefone: '41 90000-0000', data_entrada: '2026-06-07', vigencia_inicio: '2026-06-07', aluguel_inicial: 135000,
    dia_vencimento: 10, cobranca_mes_seguinte: true, desconto_pontualidade_percentual: 10, taxa_boleto: 350,
    multa_percentual: 10, juros_mensal_percentual: 1, cobrar_iptu: true, reserva_valor: 50000 }, 'julio');
  R.inserir(d, 'iptus', { imovel_id: loja.id, ano: 2026, valor_total: 100000, num_parcelas: 10, primeira_competencia: '2026-02' }, 'julio');
  return { d, loja, c };
}

test('gera cobranças com proporcional, IPTU e reserva', () => {
  const { d } = base();
  assert.deepEqual(R.gerarCobrancas(d, '2026-06', 'julio'), { geradas: 1, existentes: 0 });
  const cb = d.cobrancas[0];
  assert.equal(cb.dias_cobrados, 24);
  assert.equal(cb.aluguel, 108000);
  assert.equal(cb.desconto, 10800);
  assert.equal(cb.iptu, 8000); // IPTU também proporcional: 24 de 30 dias de R$ 100,00
  assert.match(cb.iptu_parcela, /proporcional 24\/30 dias/);
  assert.equal(cb.reserva_utilizada, 50000);
  assert.equal(cb.vencimento, '2026-07-10');
  R.gerarCobrancas(d, '2026-07', 'julio');
  assert.equal(d.cobrancas[1].reserva_utilizada, 0);
  assert.deepEqual(R.gerarCobrancas(d, '2026-07', 'julio'), { geradas: 0, existentes: 1 });
});

test('pagamento em atraso guarda multa e juros separados e valor da nota', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-06', 'julio'); // junho usa a reserva
  R.gerarCobrancas(d, '2026-07', 'julio');
  const r = R.registrarPagamento(d, 2, '2026-08-20', null, 'julio');
  const cb = d.cobrancas[1];
  // aberto sem desconto: 1350 + 100 + 3,50 = 1453,50; multa e juros sem a tarifa (24/11/2026), sobre 1450,00: multa 145,00; juros 0,48 ao dia × 10
  assert.equal(cb.situacao, 'Paga com atraso');
  assert.equal(cb.multa, 14500);
  assert.equal(cb.juros, 480);
  assert.equal(cb.valor_nf, 135000 + 14500 + 480);
  assert.equal(r.dias_atraso, 10);
});

test('numeração contínua das faturas na ordem dos pagamentos', () => {
  const { d, c } = base();
  d.proxima_fatura = 142;
  R.gerarCobrancas(d, '2026-06', 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio');
  // julho pago antes de junho (fora da ordem das competências)
  R.registrarPagamento(d, 2, '2026-08-05', null, 'julio');
  R.registrarPagamento(d, 1, '2026-08-07', null, 'julio');
  const r = R.numerarFaturas(d, 'julio');
  assert.deepEqual(r.numeradas.map((n) => [n.numero, n.registro.competencia]), [[142, '2026-07'], [143, '2026-06']]);
  assert.equal(d.faturas.length, 4);
  const f142 = d.faturas.filter((f) => f.numero === 142);
  assert.deepEqual(f142.map((f) => f.valor), [60750, 60750]);
  assert.equal(f142[0].emissao, '2026-08-05');
  assert.equal(f142[0].tomador_nome, c.inquilino_nome);
  assert.equal(f142[0].tomador_endereco, 'Rua Prof. Nilo Brandão, 117, Loja 1');
  assert.equal(d.proxima_fatura, 144);
  assert.equal(R.numerarFaturas(d, 'julio').numeradas.length, 0);
});

test('pagamento anterior à última fatura emitida exige confirmação', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-06', 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 2, '2026-08-10', null, 'julio');
  R.numerarFaturas(d, 'julio');
  R.registrarPagamento(d, 1, '2026-08-01', null, 'julio');
  const r = R.numerarFaturas(d, 'julio');
  assert.equal(r.numeradas.length, 0);
  assert.equal(r.foraDeOrdem.length, 1);
  assert.equal(R.numerarFaturas(d, 'julio', { forcar: true }).numeradas[0].numero, 2);
});

test('desfazer pagamento cancela a fatura e o número não é reaproveitado', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 1, '2026-08-10', null, 'julio');
  R.numerarFaturas(d, 'julio');
  assert.throws(() => R.registrarPagamento(d, 1, '2026-08-11', null, 'julio'));
  R.estornarPagamento(d, 1, 'julio');
  assert.ok(d.faturas.every((f) => f.situacao === 'Cancelada'));
  R.registrarPagamento(d, 1, '2026-08-11', null, 'julio');
  assert.equal(R.numerarFaturas(d, 'julio').numeradas[0].numero, 2);
});

test('grupos Airbnb antigos viram NF avulsa e as NFs emitidas continuam ligadas', () => {
  const { d } = base();
  const grupo = R.inserir(d, 'imoveis', { tipo: 'airbnb', nome: 'Airbnb', endereco: 'Rua X, 10', cliente_nome: 'AIRBNB PLATAFORMA DIGITAL LTDA' }, 'julio');
  const apto = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 2', endereco: 'Rua X, 10', complemento: 'Apto 2', grupo_id: grupo.id }, 'julio');
  R.inserir(d, 'participacoes', { imovel_id: grupo.id, emitente_id: 1, percentual: 100 }, 'julio');
  R.inserir(d, 'recebimentos', { imovel_id: grupo.id, unidade_id: apto.id, data_pagamento: '2026-08-08', valor: 80000,
    tomador_nome: 'AIRBNB PLATAFORMA DIGITAL LTDA' }, 'julio');
  d.faturas.push({ id: 99, numero: 7, origem_tipo: 'recebimento', origem_id: 1, emitente_id: 1, situacao: 'Emitida', valor: 80000, emissao: '2026-08-08' });
  R.normalizar(d);
  assert.equal(d.imoveis.some((i) => i.tipo === 'airbnb'), false);
  assert.equal(R.buscar(d, 'imoveis', apto.id).grupo_id, undefined);
  assert.equal(d.recebimentos.length, 0);
  const a = d.avulsas[0];
  assert.deepEqual([a.valor, a.imovel_id, a.tomador_endereco, a.partes], [80000, apto.id, 'Rua X, 10, Apto 2', [{ emitente_id: 1, percentual: 100 }]]);
  assert.deepEqual([d.faturas[0].origem_tipo, d.faturas[0].origem_id], ['avulsa', a.id]);
  R.normalizar(d); // de novo: não duplica
  assert.equal(d.avulsas.length, 1);
});

test('sem empresas no imóvel a numeração para e explica', () => {
  const { d, loja } = base();
  d.participacoes = d.participacoes.filter((p) => p.imovel_id !== loja.id);
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 1, '2026-08-10', null, 'julio');
  const r = R.numerarFaturas(d, 'julio');
  assert.match(r.problema, /empresas/);
  assert.equal(d.faturas.length, 0);
});

test('histórico registra quem alterou o quê', () => {
  const { d, c } = base();
  R.atualizar(d, 'contratos', c.id, { data_saida: '2026-12-15' }, 'maria', 'Saída');
  const h = d.historico.at(-1);
  assert.equal(h.usuario, 'maria');
  assert.deepEqual(h.detalhes.data_saida, { de: null, para: '2026-12-15' });
  assert.equal(d.atualizado_por, 'maria');
});

test('texto do boleto no formato do banco', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 01', endereco: 'Rua Prof. Nilo Brandão, 117' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'INQUILINO EXEMPLO', data_entrada: '2026-06-15',
    vigencia_inicio: '2026-06-15', aluguel_inicial: 364445, dia_vencimento: 5, cobranca_mes_seguinte: true, bonificacao: true,
    desconto_pontualidade_percentual: 10, taxa_boleto: 850, multa_percentual: 2, juros_mensal_percentual: 1, cobrar_iptu: false }, 'julio');
  R.inserir(d, 'seguros', { contrato_id: c.id, imovel_id: casa.id, seguradora: 'Bradesco', vigencia_inicio: '2026-06-15', vigencia_fim: '2027-06-15',
    valor_total: 22500, num_parcelas: 4, primeira_competencia: '2026-06' }, 'julio');
  R.gerarCobrancas(d, '2026-08', 'julio');
  const cb = d.cobrancas[0];
  cb.iptu = 9100;
  const b = R.dadosBoleto(d, cb);
  assert.equal(b.descricao, 'ALUGUEL 3.644,45\nCOM BONF. 3.280,00\nIPTU 91,00 SEGURO3/4 56,25 TARIFA COBRANÇA 8,50');
  // descrição longa (limite de 100 do C6): a tarifa encurta só o necessário para caber
  cb.iptu = 0; cb.outros = 5000;
  const tarifa = (motivo) => { cb.outros_descricao = motivo; const t = R.dadosBoleto(d, cb).descricao; assert.ok(t.length <= 100 || motivo.length > 30); return / (TAR[A-ZÇ. ]*?) 8,50 /.exec(t)[1]; };
  // sem o "RS" (decisão de 24/11/2026) cabem 10 letras a mais: os motivos são mais compridos que antes
  assert.equal(tarifa('REPARO DA PIA COZINHA'), 'TARIFA COBRANÇA');
  assert.equal(tarifa('REPARO DA PIA DO BANHO'), 'TAR. COBRANÇA');
  assert.equal(tarifa('TROCA DO PORTAO DA GARAGEM'), 'TAR. COBR.');
  assert.equal(tarifa('TROCA DO PORTAO E DA GARAGEM'), 'TARIFA');
  assert.equal(tarifa('TROCA DO PORTAO E DA GARAGEM DO FUNDO'), 'TARIFA'); // nem assim cabe: fica a mais curta
  cb.iptu = 9100; cb.outros = 0; cb.outros_descricao = '';
  assert.equal(b.valor, 380020);
  assert.equal(b.desconto, 36445);
  assert.equal(b.juros_ao_dia, 126);
  assert.equal(b.numero_documento, 'CASA01');
});

test('bonificação desligada, renovação com novo valor, caução e saída', () => {
  const d = R.bancoVazio();
  for (const n of ['ANK', 'JCK']) R.inserir(d, 'emitentes', { nome: `${n} ADMINISTRADORA`, razao_social: n, ativo: true }, 'julio');
  const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Venezuela', endereco: 'Rua Venezuela, 526' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Ruy', data_entrada: '2024-09-01', vigencia_inicio: '2024-09-01',
    data_base_correcao: '2024-10-01', prazo_tipo: 'Determinado', vigencia_fim: '2027-09-01', aluguel_inicial: 492800,
    bonificacao: false, desconto_pontualidade_percentual: 10, garantia_tipo: 'Caução', caucao_valor: 1344000, comprovante_caucao: 'c.pdf',
    caucao_data: '2024-09-01', caucao_meses: 3, dia_vencimento: 1 }, 'julio');
  R.gerarCobrancas(d, '2026-08', 'julio');
  assert.equal(d.cobrancas[0].desconto, 0);
  // aluguel corrigido: a caução precisa ser corrigida também
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2025-10-01', indice: 'IPCA', percentual: 5.13, valor_anterior: 492800, valor_novo: 518083 }, 'julio');
  assert.ok(R.alertasContrato(d, c, '2026-08-01').some((a) => a.tipo === 'Correção da caução'));
  R.inserir(d, 'correcoes_garantia', { contrato_id: c.id, data: '2025-10-01', valor_novo: 1413255 }, 'julio');
  assert.ok(!R.alertasContrato(d, c, '2026-08-01').some((a) => a.tipo === 'Correção da caução'));
  assert.equal(R.valorGarantia(d, c), 1413255);
  // aplicação: pode ser toda numa empresa; alerta enquanto não aplicar o valor integral
  assert.ok(R.alertasContrato(d, c, '2026-08-01').some((a) => a.tipo === 'Aplicação da garantia'));
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, data: '2025-10-02', emitente_id: 1, valor: 1000000 }, 'julio');
  assert.equal(R.situacaoAplicacao(d, c).falta, 413255);
  assert.match(R.alertasContrato(d, c, '2026-08-01').find((a) => a.tipo === 'Aplicação da garantia').texto, /falta aplicar/);
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, data: '2025-10-02', emitente_id: 1, valor: 413255 }, 'julio');
  assert.ok(R.situacaoAplicacao(d, c).ok);
  assert.ok(!R.alertasContrato(d, c, '2026-08-01').some((a) => a.tipo === 'Aplicação da garantia'));
  // renovação para prazo indeterminado com novo valor negociado
  R.registrarRenovacao(d, c.id, { data: '2027-09-01', tipo: 'Passou a prazo indeterminado', novo_valor: 600000 }, 'julio');
  assert.equal(c.prazo_tipo, 'Indeterminado');
  assert.equal(R.aluguelAtual(d, c, '2027-09-15'), 600000);
  assert.ok(d.historico.some((h) => h.tabela === 'renovacoes' && h.contrato_id === c.id));
  // saída com garantia corrigida pela poupança
  R.encerrarContrato(d, c.id, { data_saida: '2027-12-31', garantia_valor: 1413255, indice_percentual: 10, debitos: 100000, leitura_agua: '0100', leitura_energia: '0200' }, 'julio');
  const e = R.encerramentoDo(d, c.id);
  assert.equal(e.garantia_corrigida, 1554581);
  assert.equal(e.saldo, 1454581);
  assert.equal(c.data_saida, '2027-12-31');
});

test('fatura avulsa entra na mesma sequência, dividida entre as empresas ativas', () => {
  const d = R.bancoVazio();
  for (const n of ['ANK', 'JCK']) R.inserir(d, 'emitentes', { nome: `${n} ADMINISTRADORA`, razao_social: n, ativo: true }, 'julio');
  d.proxima_fatura = 200;
  R.inserir(d, 'avulsas', { data_pagamento: '2026-10-05', valor: 100001, tomador_nome: 'AIRBNB', descricao: 'Airbnb setembro' }, 'julio');
  const r = R.numerarFaturas(d, 'julio');
  assert.equal(r.problema, null);
  assert.deepEqual(d.faturas.map((f) => [f.numero, f.valor]), [[200, 50001], [200, 50000]]);
});

test('contratos ligados por alteração de titular', () => {
  const d = R.bancoVazio();
  const v = R.inserir(d, 'contratos', { imovel_id: 1, inquilino_nome: 'Vinicius', data_entrada: '2026-01-27' }, 'julio');
  const l = R.inserir(d, 'contratos', { imovel_id: 1, inquilino_nome: 'Licia', data_entrada: '2026-04-27', contrato_anterior_id: v.id }, 'julio');
  assert.deepEqual(R.cadeiaDeContratos(d, l).antes.map((x) => x.inquilino_nome), ['Vinicius']);
  assert.deepEqual(R.cadeiaDeContratos(d, v).depois.map((x) => x.inquilino_nome), ['Licia']);
});

test('inquilino sem imóvel ou inativo não gera cobrança', () => {
  const { d, c } = base();
  R.inserir(d, 'contratos', { inquilino_nome: 'Sem imóvel', data_entrada: '2026-01-01', aluguel_inicial: 100000, dia_vencimento: 5 }, 'julio');
  R.atualizar(d, 'contratos', c.id, { ativo: false }, 'julio');
  assert.deepEqual(R.gerarCobrancas(d, '2026-07', 'julio'), { geradas: 0, existentes: 0 });
  assert.equal(R.contratoAtivo(R.buscar(d, 'contratos', c.id), '2026-07-01'), false);
});

test('seguro é do inquilino: o anterior leva a apólice, quem entra precisa de outra; migra seguros do imóvel', () => {
  const d = R.bancoVazio();
  const loja = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Loja 2' }, 'julio');
  const base = { imovel_id: loja.id, aluguel_inicial: 139000, dia_vencimento: 1, cobranca_mes_seguinte: true, cobrar_iptu: false };
  const v = R.inserir(d, 'contratos', { ...base, inquilino_nome: 'Antigo', data_entrada: '2026-01-27', data_saida: '2026-04-26' }, 'julio');
  const l = R.inserir(d, 'contratos', { ...base, inquilino_nome: 'Novo', data_entrada: '2026-04-27' }, 'julio');
  // seguro gravado no formato de quando era do imóvel: vai para quem estava no imóvel no início da vigência
  d.seguros.push({ id: 1, imovel_id: loja.id, seguradora: 'Allianz', vigencia_inicio: '2026-01-27', vigencia_fim: '2027-01-27',
    valor_total: 60000, num_parcelas: 6, primeira_competencia: '2026-02' });
  // apólice começada com o imóvel vago: fica com quem mais ocupou o imóvel na vigência (Antigo 90 dias, Novo 219)
  d.seguros.push({ id: 2, imovel_id: loja.id, seguradora: 'Porto', vigencia_inicio: '2025-12-01', vigencia_fim: '2026-12-01',
    valor_total: 30000, num_parcelas: 3, primeira_competencia: '2026-05' });
  // formato mais antigo (só no contrato): continua no contrato e ganha o imóvel
  d.seguros.push({ id: 3, contrato_id: v.id, seguradora: 'Tokio', vigencia_inicio: '2025-01-27', vigencia_fim: '2026-01-27',
    valor_total: 1000, num_parcelas: 1, primeira_competencia: '2025-02' });
  R.normalizar(d);
  assert.deepEqual(d.seguros.map((s) => [s.contrato_id, s.imovel_id]), [[v.id, loja.id], [l.id, loja.id], [v.id, loja.id]]);
  for (const comp of ['2026-03', '2026-04', '2026-05']) R.gerarCobrancas(d, comp, 'julio');
  const seg = (c, comp) => d.cobrancas.find((x) => x.contrato_id === c.id && x.competencia === comp)?.seguro;
  assert.equal(seg(v, '2026-03'), 10000);
  // no mês da saída, o anterior paga a parcela da apólice dele, proporcional aos dias (decisão do dono de 24/11/2026): 26/30 de R$ 100,00
  assert.equal(seg(v, '2026-04'), 8667, 'no mês da saída, o anterior paga a parcela da apólice dele (proporcional)');
  assert.equal(seg(l, '2026-04'), 0, 'quem entra não paga a apólice do anterior');
  assert.equal(seg(l, '2026-05'), 10000, 'só a apólice dele (1ª de 3 parcelas)');
});

test('troca de garantia e de fiador ficam no histórico', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { imovel_id: 1, inquilino_nome: 'X', data_entrada: '2024-01-01', aluguel_inicial: 200000,
    garantia_tipo: 'Caução', caucao_valor: 600000, caucao_data: '2024-01-01', caucao_meses: 3 }, 'julio');
  R.inserir(d, 'correcoes_garantia', { contrato_id: c.id, data: '2025-01-01', valor_novo: 630000 }, 'julio');
  R.trocarGarantia(d, c.id, { data: '2026-01-10', garantia_tipo: 'Fiador', observacoes: 'caução devolvida' }, 'julio');
  const ct = R.buscar(d, 'contratos', c.id);
  assert.equal(ct.garantia_tipo, 'Fiador');
  assert.equal(R.valorGarantia(d, ct), 0);
  assert.deepEqual(R.trocasGarantiaDo(d, c.id).map((t) => [t.tipo_anterior, t.tipo_novo, t.valor_anterior]), [['Caução', 'Fiador', 630000]]);
  // (a troca de um fiador por outro avulsa saiu em 2026-11-20: é feita em "Trocar garantia ou fiador", trocarGarantia)
  // volta para caução: correções da caução antiga não contam
  R.trocarGarantia(d, c.id, { data: '2026-07-01', garantia_tipo: 'Caução', caucao_valor: 700000, caucao_data: '2026-07-01' }, 'julio');
  assert.equal(R.valorGarantia(d, R.buscar(d, 'contratos', c.id)), 700000);
});

test('leitura dos relógios na entrada (vistoria de entrada) e na saída (cálculo final)', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa', endereco: 'Rua A' }, 'julio');
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'X', imovel_id: casa.id, data_entrada: '2026-02-01', aluguel_inicial: 100000 }, 'julio');
  R.gravarLeitura(d, c, 'Entrada do inquilino', '2026-02-01', { agua: '0123', energia: '45678', gas: '' }, 'julio');
  R.encerrarContrato(d, c.id, { data_saida: '2026-09-30', leitura_agua: '0456', leitura_energia: '0789', leitura_gas: '' }, 'julio');
  assert.equal(d.encerramentos[0].leitura_agua, undefined);
  assert.deepEqual(R.leiturasDoImovel(d, casa.id).map((l) => [l.momento, l.data, l.agua, l.energia]),
    [['Saída do inquilino', '2026-09-30', '0456', '0789'], ['Entrada do inquilino', '2026-02-01', '0123', '45678']]);
  assert.equal(R.textoLeitura(d.leituras[0]), 'água 0123 · energia 45678');
  assert.equal(d.leituras.length, 2);
});

test('ajuste do mês no boleto: adicional ou ressarcimento, com histórico e na descrição', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-07', 'julio');
  const cb = d.cobrancas[0];
  const antes = R.totais(cb).a_pagar_pontual;
  R.ajustarBoleto(d, cb.id, -15000, 'Reforma do banheiro', 'julio');
  assert.equal(R.totais(cb).a_pagar_pontual, antes - 15000);
  assert.match(R.dadosBoleto(d, cb).descricao, /REFORMA DO BANHEIRO -150,00/);
  assert.match(d.historico.at(-1).descricao, /Ressarcimento de R\$\s?150,00 no boleto 07\/2026: Reforma do banheiro/);
  R.ajustarBoleto(d, cb.id, 5000, 'Conserto', 'julio');
  assert.match(R.dadosBoleto(d, cb).descricao, /CONSERTO 50,00/);
  R.registrarPagamento(d, cb.id, '2026-08-05', null, 'julio');
  assert.throws(() => R.ajustarBoleto(d, cb.id, 0, '', 'julio'));
});

test('atraso de verdade: banco cobra multa e juros no boleto e a NF sai com o valor a mais', () => {
  const { d, c } = base();
  c.reserva_competencia = '2026-07'; // o boleto de junho (1º aluguel) não está no teste: a reserva fica marcada para julho
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.gerarCobrancas(d, '2026-08', 'julio');
  // venceu 10/08, pagou 15/08, entrou na conta 18/08: juros até o dia em que pagou, NF com a data contábil
  const r = R.registrarPagamento(d, 1, '2026-08-18', null, 'julio', { dataPagou: '2026-08-15' });
  const cb = d.cobrancas[0];
  // julho abate a reserva de R$ 500,00: valor cheio 1.453,50 - 500,00 = 953,50; multa 10% e juros 1% a.m. × 5 dias sobre
  // R$ 950,00 (sem a tarifa de R$ 3,50, 24/11/2026)
  assert.deepEqual([cb.dias_atraso, cb.multa, cb.juros, cb.data_pagou], [5, 9500, 155, '2026-08-15']);
  assert.equal(cb.valor_pago, 95350 + 9500 + 155);
  assert.equal(cb.valor_nf, 135000 + 9500 + 155);
  assert.equal(r.pontual, false);
  assert.equal(d.cobrancas[1].iptu, 10000); // nada vai para o boleto seguinte
  assert.equal(R.totais(d.cobrancas[1]).a_pagar_pontual, 135000 - 13500 + 10000 + 350);
  R.numerarFaturas(d, 'julio');
  assert.equal(d.faturas[0].emissao, '2026-08-18');
  assert.throws(() => R.registrarPagamento(d, 2, '2026-09-10', null, 'julio', { dataPagou: '2026-09-12' }));
});

test('pagou em dia com compensação depois: sem multa, NF na data contábil', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 1, '2026-08-12', null, 'julio', { pagouEmDia: true });
  const cb = d.cobrancas[0];
  assert.deepEqual([cb.situacao, cb.multa, cb.pagou_em_dia], ['Paga em dia', 0, true]);
  R.numerarFaturas(d, 'julio');
  assert.equal(d.faturas[0].emissao, '2026-08-12');
});

test('boletos em aberto acompanham mudança de IPTU e de bonificação; alterado à mão fica', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.gerarCobrancas(d, '2026-08', 'julio');
  d.iptus[0].valor_total = 200000;
  R.atualizar(d, 'contratos', c.id, { desconto_pontualidade_percentual: 20 }, 'julio');
  R.atualizar(d, 'cobrancas', 2, { iptu: 1, editado_manual: true }, 'julio');
  assert.equal(R.recalcularCobrancas(d, (cb) => cb.contrato_id === c.id, 'julio'), 1);
  assert.deepEqual([d.cobrancas[0].iptu, d.cobrancas[0].desconto], [20000, 27000]);
  assert.equal(d.cobrancas[1].iptu, 1);
});

test('carência: sem aluguel nos meses combinados, cobrando só o escolhido', () => {
  const { d, c } = base();
  Object.assign(c, { carencia_meses: 2, carencia_inicio: '2026-07', carencia_cobrar_iptu: true, reserva_valor: 0 });
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.gerarCobrancas(d, '2026-09', 'julio');
  const [jul, set] = d.cobrancas;
  assert.deepEqual([jul.carencia, jul.aluguel, jul.desconto, jul.iptu, jul.taxa_boleto], [true, 0, 0, 10000, 0]);
  assert.deepEqual([set.carencia, set.aluguel], [false, 135000]);
  c.carencia_cobrar_iptu = false;
  R.recalcularCobrancas(d, () => true, 'julio');
  assert.equal(jul.situacao, 'Carência');
  // pago com valor de NF zero não entra na numeração
  R.registrarPagamento(d, jul.id, '2026-08-01', 0, 'julio');
  assert.equal(R.pendentesDeFatura(d).length, 0);
});

test('inquilino sem NF: controla o pagamento mas não entra na numeração', () => {
  const { d, c } = base();
  c.gerar_nf = false;
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 1, '2026-08-20', null, 'julio');
  assert.equal(d.cobrancas[0].situacao, 'Paga com atraso');
  assert.equal(R.numerarFaturas(d, 'julio').numeradas.length, 0);
});

test('voltar a última numeração, incluir pagamento esquecido de data intermediária e numerar de novo', () => {
  const { d } = base();
  d.proxima_fatura = 50;
  for (const comp of ['2026-06', '2026-07', '2026-08', '2026-09']) R.gerarCobrancas(d, comp, 'julio');
  R.registrarPagamento(d, 1, '2026-07-05', null, 'julio');
  R.numerarFaturas(d, 'julio'); // ciclo 1: nº 50
  R.registrarPagamento(d, 2, '2026-08-05', null, 'julio');
  R.registrarPagamento(d, 4, '2026-10-05', null, 'julio');
  d.cobrancas[1].observacoes_nf = 'Obs. de julho';
  R.numerarFaturas(d, 'julio'); // ciclo 2: nº 51 e 52
  assert.deepEqual(R.ultimoCicloDeNumeracao(d), { lote: 2, de: 51, ate: 52, qtd: 2, emissoes: ['2026-08-05', '2026-10-05'] });
  R.desfazerUltimaNumeracao(d, 'julio');
  assert.equal(d.proxima_fatura, 51);
  assert.deepEqual([...new Set(d.faturas.map((f) => f.numero))], [50]);
  assert.equal(d.historico.at(-1).descricao, 'Numeração desfeita: nº 0051 a 0052', 'voltar o ciclo passa por "a partir do nº" e guarda a descrição do ciclo');
  // o pagamento de setembro tinha passado despercebido
  R.registrarPagamento(d, 3, '2026-09-05', null, 'julio');
  R.numerarFaturas(d, 'julio');
  const porNumero = (n) => d.faturas.find((f) => f.numero === n);
  assert.deepEqual([51, 52, 53].map((n) => porNumero(n).emissao), ['2026-08-05', '2026-09-05', '2026-10-05']);
  assert.equal(porNumero(51).observacoes, 'Obs. de julho');
  // voltar de novo e depois o ciclo anterior
  R.desfazerUltimaNumeracao(d, 'julio');
  R.desfazerUltimaNumeracao(d, 'julio');
  assert.deepEqual([d.faturas.length, d.proxima_fatura], [0, 50]);
  assert.throws(() => R.desfazerUltimaNumeracao(d, 'julio'));
});

test('cancelar, apagar e desfazer numeração para reemitir com os mesmos números', () => {
  const { d } = base();
  d.proxima_fatura = 10;
  for (const comp of ['2026-06', '2026-07', '2026-08']) R.gerarCobrancas(d, comp, 'julio');
  R.registrarPagamento(d, 1, '2026-07-05', null, 'julio');
  R.registrarPagamento(d, 2, '2026-08-05', null, 'julio');
  R.registrarPagamento(d, 3, '2026-09-05', null, 'julio');
  R.numerarFaturas(d, 'julio');
  R.cancelarNumero(d, 11, 'julio');
  assert.equal(R.pendentesDeFatura(d).length, 1);
  assert.throws(() => R.apagarCanceladas(d, 10, 'julio'));
  R.apagarCanceladas(d, 11, 'julio');
  assert.equal(d.faturas.some((f) => f.numero === 11), false);
  d.cobrancas[0].observacoes_nf = 'Referente ao aluguel de junho';
  R.desfazerNumeracao(d, 10, 'julio');
  assert.deepEqual([d.faturas.length, d.proxima_fatura, R.pendentesDeFatura(d).length], [0, 10, 3]);
  R.numerarFaturas(d, 'julio', { forcar: true });
  assert.deepEqual([...new Set(d.faturas.map((f) => f.numero))], [10, 11, 12]);
  assert.equal(d.faturas[0].observacoes, 'Referente ao aluguel de junho');
});

test('listas editáveis: inclui, não remove o que está em uso e avisa onde', () => {
  const { d, loja, c } = base();
  R.normalizar(d);
  R.incluirNaLista(d, 'concessionarias', 'Compagas', 'julio');
  assert.throws(() => R.incluirNaLista(d, 'concessionarias', 'compagas', 'julio'));
  R.inserir(d, 'titularidades', { imovel_id: loja.id, concessionaria: 'Compagas' }, 'julio');
  assert.throws(() => R.removerDaLista(d, 'concessionarias', 'Compagas', 'julio'), /Loja 1/);
  R.removerDaLista(d, 'concessionarias', 'Supergasbras', 'julio');
  assert.equal(R.lista(d, 'concessionarias').includes('Supergasbras'), false);
  assert.ok(R.lista(d, 'indices').includes('IGP-M/IPCA (o maior)'));
  c.indice_correcao = 'IGP-M/IPCA (o maior)';
  assert.throws(() => R.removerDaLista(d, 'indices', 'IGP-M/IPCA (o maior)', 'julio'), /Maria Exemplo/);
});

test('mesmo inquilino em dois imóveis: contrato novo só com os dados da pessoa; continuação traz as condições', () => {
  const { d, c } = base();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 2', endereco: 'Rua B' }, 'julio');
  Object.assign(c, { prazo_tipo: 'Determinado', prazo_meses: 30 });
  const pessoa = R.dadosDaPessoa(c);
  assert.equal(pessoa.inquilino_cpf, c.inquilino_cpf);
  for (const k of ['aluguel_inicial', 'prazo_meses', 'dia_vencimento', 'indice_correcao', 'garantia_tipo']) assert.equal(pessoa[k], undefined, `${k} não vem`);
  const novo = R.inserir(d, 'contratos', { ...pessoa, imovel_id: casa.id, data_entrada: '2026-09-01', aluguel_inicial: 200000, dia_vencimento: 5 }, 'julio');
  assert.deepEqual(R.outrosContratosDaPessoa(d, novo, '2026-09-10').map((x) => x.id), [c.id]);
  c.conta_agua = 'Incluso no aluguel';
  const cond = R.condicoesDoContrato(d, c);
  assert.deepEqual([cond.conta_agua, cond.prazo_meses, cond.aluguel_inicial, cond.inquilino_nome], ['Incluso no aluguel', 30, R.aluguelAtual(d, c), undefined]);
});

test('saída lembra a titularidade até registrar a volta para o proprietário', () => {
  const { d, c, loja } = base();
  R.encerrarContrato(d, c.id, { data_saida: '2026-09-30', leitura_agua: '0100', leitura_energia: '0200' }, 'julio');
  assert.ok(R.todosAlertas(d, '2026-10-05').some((a) => a.tipo === 'Titularidade'));
  R.inserir(d, 'titularidades', { imovel_id: loja.id, contrato_id: c.id, concessionaria: 'Copel', tipo: 'Volta para o proprietário', data: '2026-10-02' }, 'julio');
  assert.ok(!R.todosAlertas(d, '2026-10-05').some((a) => a.tipo === 'Titularidade'));
});

test('IPTU: parcelas de imóvel vazio ficam com o proprietário, com alerta até marcar paga', () => {
  const { d, c } = base();
  const p = d.iptus[0];
  p.vencimento_primeira = '2026-02-15';
  const ps = R.parcelasIptu(d, p);
  // Maria entra em 07/06: fevereiro a maio é do proprietário; junho dividido (24/30 dias dela); julho em diante no boleto
  assert.deepEqual(ps.map((x) => x.proprietario), [true, true, true, true, true, false, false, false, false, false]);
  assert.equal(ps[4].inquilino.id, c.id);
  assert.deepEqual([ps[4].valorInquilino, ps[4].valorProprietario], [8000, 2000]);
  assert.deepEqual(R.totaisIptu(d, p), { custo: 100000, inquilino: 58000, proprietario: 42000, emAberto: 42000 });
  const alertas = R.alertasIptu(d, '2026-05-05');
  assert.equal(alertas.filter((a) => a.nivel === 'perigo').length, 3);
  assert.equal(alertas.filter((a) => a.nivel === 'aviso').length, 1);
  R.marcarIptuPago(d, p.id, 4, '2026-05-10', 'julio');
  assert.equal(R.alertasIptu(d, '2026-05-05').filter((a) => a.nivel === 'aviso').length, 0);
  // quitado à vista com desconto: o inquilino paga 1/12 do valor PARCELADO por mês ocupado (a diferença fica com o proprietário)
  Object.assign(p, { pago_avista: true, valor_avista: 90000, cobranca_inquilino: R.COBRANCA_IPTU_QUITADO[1] });
  assert.deepEqual(R.iptuNaCompetencia(p, '2026-11'), [11, 8333]);
  assert.equal(R.parcelasIptu(d, p)[0].valor, 90000); // custo do proprietário: o valor à vista
  assert.deepEqual(R.iptuNaCompetencia(p, '2027-01'), [null, 0]);
  assert.equal(R.alertasIptu(d, '2026-02-10').length, 1);
  R.marcarIptuPago(d, p.id, 0, '2026-02-10', 'julio');
  assert.equal(R.alertasIptu(d, '2026-02-10').length, 0);
});

test('IPTU pago à vista pelo proprietário: o mapa mostra os meses em que o inquilino paga nos boletos', () => {
  const { d, c } = base();
  // IPTU 2026 de R$ 1.200 em 10x de R$ 120 (boletos de março a dezembro); o proprietário pagou à vista R$ 1.080 em 10/02
  const p = d.iptus[0];
  Object.assign(p, { valor_total: 120000, num_parcelas: 10, primeira_competencia: null, primeiro_vencimento_boleto: '2026-03',
    pago_avista: true, valor_avista: 108000, data_quitacao: '2026-02-10', cobranca_inquilino: R.COBRANCA_IPTU_QUITADO[0] });
  c.data_entrada = '2026-01-01'; c.vigencia_inicio = '2026-01-01';
  const meses = R.mesesIptuAvista(d, p);
  assert.deepEqual(meses.map((m) => m.mesBoleto), ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual(meses.map((m) => m.valor), Array(10).fill(12000));
  assert.deepEqual([meses[0].n, meses[0].rotulo, meses[0].comp, meses[0].inquilinos[0].contrato.id], [1, '1ª parcela (você pagou à vista)', '2026-02', c.id]);
  // totais: inquilino paga os R$ 1.200 parcelados; a cota única (R$ 1.080) é o custo do proprietário, já paga
  assert.deepEqual(R.totaisIptu(d, p), { custo: 108000, inquilino: 120000, proprietario: -12000, emAberto: 0 });
  // 1/12 por mês ocupado: entrada em 07/06 paga proporcional em junho e cheio até dezembro (boletos de julho a janeiro)
  Object.assign(c, { data_entrada: '2026-06-07', vigencia_inicio: '2026-06-07' });
  p.cobranca_inquilino = R.COBRANCA_IPTU_QUITADO[1];
  const doze = R.mesesIptuAvista(d, p);
  assert.deepEqual(doze.map((m) => m.mesBoleto), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual([doze[0].valor, doze[1].valor, doze[0].rotulo], [8000, 10000, '1/12 (você pagou à vista)']);
  // "Não cobrar do inquilino" e IPTU parcelado: nada
  p.cobranca_inquilino = R.COBRANCA_IPTU_QUITADO[2];
  assert.deepEqual(R.mesesIptuAvista(d, p), []);
  p.pago_avista = false;
  assert.deepEqual(R.mesesIptuAvista(d, p), []);
});

test('troca de titular com boletos depois da troca no anterior: IPTU à vista não conta em dobro e os boletos passam ao titular', () => {
  const { d, c } = base();
  // Ana até 30/06/2025; Bruno continua desde 01/07/2025; boletos de 2026 importados na Ana (com NF em nome dele)
  Object.assign(c, { inquilino_nome: 'Ana', data_entrada: '2024-09-01', vigencia_inicio: '2024-09-01', data_saida: '2025-06-30', ativo: false, reserva_valor: 0 });
  const { id, ...resto } = c;
  const bruno = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Bruno', contrato_anterior_id: c.id, data_entrada: '2025-07-01', vigencia_inicio: '2025-07-01',
    data_saida: null, ativo: true, heranca_transferida: '2025-07-01' }, 'julio');
  // IPTU 2026: 10 × R$ 337,00 nos boletos de 04/2026 a 01/2027; pago à vista R$ 3.033,33
  const p = d.iptus[0];
  Object.assign(p, { valor_total: 337037, num_parcelas: 10, valor_parcela: 33700, primeira_competencia: '2026-04', primeiro_vencimento_boleto: '2026-04',
    pago_avista: true, valor_avista: 303333, data_quitacao: '2026-03-20', cobranca_inquilino: R.COBRANCA_IPTU_QUITADO[0] });
  const boleto = (contrato, comp, iptu) => R.inserir(d, 'cobrancas', { contrato_id: contrato.id, competencia: comp, vencimento: `${comp}-28`,
    aluguel: 100000, iptu, valor_total: 100000 + iptu, data_pagamento: `${comp}-28`, situacao: 'Paga em dia' }, 'julio');
  for (const comp of ['2026-01', '2026-02']) boleto(c, comp, 0);
  for (const comp of ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08']) boleto(c, comp, 33700);
  for (const comp of ['2026-09', '2026-10']) boleto(bruno, comp, 33700);
  // antes: Bruno (sem boleto de 03 a 08/2026) contava de novo a parcela do mês → R$ 5.392,00 contra R$ 3.033,33
  assert.deepEqual(R.totaisIptu(d, p), { custo: 303333, inquilino: 337000, proprietario: -33667, emAberto: 0 });
  // a herança já feita confere: os 8 boletos de depois da troca passam a Bruno
  assert.equal(R.herancaIncompleta(d, bruno).boletos, 8);
  const r = R.completarHeranca(d, bruno.id, 'julio');
  assert.equal(r.boletos, 8);
  assert.equal(d.cobrancas.filter((x) => x.contrato_id === c.id).length, 0);
  assert.equal(d.cobrancas.filter((x) => x.contrato_id === bruno.id).length, 10);
  assert.equal(R.herancaIncompleta(d, bruno), null);
  assert.deepEqual(R.totaisIptu(d, p), { custo: 303333, inquilino: 337000, proprietario: -33667, emAberto: 0 });
  // boleto do mês que o Bruno já tem fica no anterior (repetido: conferir à mão)
  boleto(c, '2026-09', 33700);
  assert.equal(R.herancaIncompleta(d, bruno), null);
});

test('fiador com fim de vínculo vai para anteriores e gera alerta antes de terminar', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { imovel_id: 1, inquilino_nome: 'X', data_entrada: '2026-01-01', garantia_tipo: 'Fiador', aluguel_inicial: 100000 }, 'julio');
  R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'F', data_entrada: '2026-01-01', data_saida: '2026-12-31' }, 'julio');
  assert.equal(R.fiadoresDo(d, c.id, '2026-11-15').length, 1);
  assert.ok(R.alertasContrato(d, c, '2026-11-15').some((a) => a.tipo === 'Fiador'));
  assert.equal(R.fiadoresDo(d, c.id, '2027-01-02').length, 0);
  assert.equal(R.fiadoresAnterioresDo(d, c.id, '2027-01-02').length, 1);
});

test('excluir renovação apaga o novo valor negociado', () => {
  const { d, c } = base();
  const r = R.registrarRenovacao(d, c.id, { data: '2027-06-07', tipo: 'Novo valor negociado', novo_valor: 150000 }, 'julio');
  assert.equal(R.aluguelAtual(d, c, '2027-07-01'), 150000);
  R.excluirRenovacao(d, r.id, 'julio');
  assert.equal(R.aluguelAtual(d, c, '2027-07-01'), 135000);
  assert.equal(d.renovacoes.length, 0);
});

test('resultados: retorno sobre valor do imóvel + reformas', () => {
  const { d, loja } = base();
  loja.valor_imovel = 30000000;
  R.inserir(d, 'reformas', { imovel_id: loja.id, data: '2026-01-10', descricao: 'Telhado', valor: 6000000 }, 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 1, '2026-08-05', null, 'julio');
  const [r] = R.resultadosFinanceiros(d, '2026-08-01', '2026-08-31');
  assert.deepEqual([r.aluguel, r.base, r.meses], [121500, 36000000, 1]);
  assert.equal(Math.round(r.retornoAnual * 100), 405); // 1215 × 12 ÷ 360.000 = 4,05% ao ano
});

test('reserva marcada para mês passado sai dos alertas', async () => {
  const A = await import('../docs/js/alertas.js');
  assert.equal(A.alertaReserva(50000, 50000, '2026-03', '2026-10-13'), null);
  assert.ok(A.alertaReserva(50000, 50000, '2026-09', '2026-10-13'));
});

test('IPTU pelo mês de vencimento do boleto: cada contrato acha o seu mês de uso', () => {
  const { d, c } = base();
  const p = d.iptus[0];
  Object.assign(p, { primeira_competencia: null, primeiro_vencimento_boleto: '2026-07', vencimento_primeira: '2026-07-20' });
  // Maria paga no mês seguinte ao de uso: a 1ª parcela entra no aluguel de junho (boleto vence em julho)
  assert.equal(R.competenciaDaParcela(p, 1, c), '2026-06');
  assert.equal(R.competenciaDaParcela(p, 3, { cobranca_mes_seguinte: false }), '2026-09');
  R.gerarCobrancas(d, '2026-06', 'julio');
  const cb = d.cobrancas[0];
  assert.equal(cb.vencimento.slice(0, 7), '2026-07');
  assert.equal(cb.iptu, 8000); // 1ª parcela, proporcional aos 24 dias de junho
  assert.equal(R.parcelasIptu(d, p)[0].mesBoleto, '2026-07');
});

test('documentos de entrada: alerta para todo inquilino ativo, até marcar os três com o arquivo assinado', () => {
  const { d, c } = base();
  assert.match(R.alertaDocumentosEntrada(c).texto, /contrato de locação, vistoria de entrada, recibo de entrega das chaves/, 'inquilino antigo também gera alerta');
  // fonte única do que falta (alerta, cadastros incompletos e faixa da página do inquilino)
  assert.deepEqual(R.documentosPendentes(d, c).map((x) => [x.campo, x.situacao]), [['doc_contrato_em', 'falta'], ['doc_vistoria_em', 'falta'], ['doc_chaves_em', 'falta']]);
  assert.equal(R.documentosPendentes(d, c)[1].feito, 'assinada');
  assert.throws(() => R.marcarDocumento(d, c.id, 'doc_contrato_em', '2026-09-04', 'julio'), /Anexe o arquivo do contrato de locação assinado/);
  assert.throws(() => R.marcarDocumento(d, c.id, 'doc_vistoria_em', '2026-09-04', 'julio'), /Anexe o arquivo da vistoria de entrada assinada/);
  R.marcarDocumento(d, c.id, 'doc_contrato_em', '2026-09-04', 'julio', 'contrato-assinado.pdf');
  R.marcarDocumento(d, c.id, 'doc_vistoria_em', '2026-09-04', 'julio', 'vistoria-assinada.pdf');
  assert.equal(c.doc_contrato_arquivo, 'contrato-assinado.pdf');
  assert.match(R.alertaDocumentosEntrada(c).texto, /^falta recibo de entrega das chaves/);
  R.marcarDocumento(d, c.id, 'doc_chaves_em', '2026-09-05', 'julio', 'chaves.jpg');
  assert.equal(R.alertaDocumentosEntrada(c), null);
  R.marcarDocumento(d, c.id, 'doc_chaves_em', null, 'julio');
  assert.equal(c.doc_chaves_arquivo, null, 'desfazer limpa o arquivo');
  c.data_saida = '2026-09-30';
  assert.equal(R.alertaDocumentosEntrada(c), null, 'quem saiu não gera alerta');
  assert.throws(() => R.marcarDocumento(d, c.id, 'outro', '2026-09-05', 'julio'), /desconhecido/);
  c.data_saida = null;
  R.marcarDocumentoPerdido(d, c.id, 'doc_chaves_em', '2026-10-15', 'julio');
  assert.equal(R.documentoPerdido(d, c, 'doc_chaves_em'), '2026-10-15');
  assert.equal(R.alertaDocumentosEntrada(c), null, 'documento perdido não gera alerta');
  assert.deepEqual(R.documentosPendentes(d, c), [], 'perdido não fica pendente');
  R.marcarDocumento(d, c.id, 'doc_chaves_em', '2026-10-16', 'julio', 'chaves.jpg');
  assert.equal(R.documentoPerdido(d, c, 'doc_chaves_em'), null, 'assinar limpa o "perdido"');
  R.marcarDocumento(d, c.id, 'doc_chaves_em', null, 'julio');
});

test('IPTU: guias suas a pagar (vencidas e dos próximos 60 dias), por vencimento', () => {
  const { d, loja } = base(); // inquilino entra em 07/06/2026; antes disso o imóvel está vazio
  const p = d.iptus.find((x) => x.imovel_id === loja.id);
  const guias = R.guiasIptuAPagar(d, '2026-04-20', 60);
  assert.ok(guias.length >= 2);
  assert.ok(guias.every((g) => g.parcela.proprietario && !g.parcela.paga && g.faltam <= 60));
  assert.deepEqual(guias.map((g) => g.venc), [...guias.map((g) => g.venc)].sort());
  assert.ok(guias.some((g) => g.faltam < 0), 'as vencidas aparecem');
  const primeira = guias[0];
  R.marcarIptuPago(d, p.id, primeira.parcela.n, '2026-04-20', 'julio');
  assert.equal(R.guiasIptuAPagar(d, '2026-04-20', 60).length, guias.length - 1, 'paga sai da lista');
  assert.ok(R.alertasIptu(d, '2026-04-20').length <= R.guiasIptuAPagar(d, '2026-04-20', 60).length, 'alerta: só até 15 dias');
});

test('contas pagas por nós abatem do resultado do imóvel', () => {
  const { d, loja } = base();
  const c = d.contratos[0];
  c.conta_agua = 'Incluso no aluguel';
  assert.throws(() => R.lancarDespesas(d, loja.id, '2026-07', [{ tipo: 'Água', valor: 0 }], 'julio'), /pelo menos uma/);
  // R$ 0,00 sem observação junto de contas válidas não some calado: pede a observação (lote J1, mensal-038)
  assert.throws(() => R.lancarDespesas(d, loja.id, '2026-07', [{ tipo: 'Água', valor: 8540, data_pagamento: '2026-07-10' }, { tipo: 'Luz', valor: 0 }], 'julio'), /Luz: R\$ 0,00 precisa de observação/);
  assert.throws(() => R.lancarDespesas(d, loja.id, '2026-07', [{ tipo: 'Água', valor: 8540, data_pagamento: '2026-07-10' }, { tipo: 'Luz', valor: -5000 }], 'julio'), /Luz: o valor .* não pode ser negativo/);
  R.lancarDespesas(d, loja.id, '2026-07', [{ tipo: 'Água', valor: 8540, data_pagamento: '2026-07-10' }, { tipo: 'Condomínio', valor: 45000, data_pagamento: '2026-07-10' }, { tipo: 'Luz', valor: null }], 'julio');
  assert.equal(d.despesas.length, 2);
  assert.equal(R.ultimosValores(d, loja.id)['Condomínio'].valor, 45000);
  const r = R.resultadosFinanceiros(d, '2026-07-01', '2026-07-31').find((x) => x.imovel.id === loja.id);
  assert.equal(r.contas, 53540);
  assert.equal(r.resultado, r.receita - r.iptu - 53540);
  const fora = R.resultadosFinanceiros(d, '2026-08-01', '2026-08-31').find((x) => x.imovel.id === loja.id);
  assert.equal(fora.contas, 0, 'conta entra pela data do pagamento');
});

test('contas nossas: imóvel vago, até 2 meses depois de alugar, depois só as incluídas no contrato', () => {
  const { d, loja } = base(); // inquilino entrou em 07/06/2026
  const c = d.contratos[0];
  assert.equal(R.contasPermitidas(d, loja.id, '2026-05').motivo, 'vago');
  assert.equal(R.contasPermitidas(d, loja.id, '2026-06').motivo, 'vago', 'vago até o dia 6');
  assert.equal(R.contasPermitidas(d, loja.id, '2026-07').motivo, 'alugou');
  assert.equal(R.contasPermitidas(d, loja.id, '2026-08').motivo, 'alugou');
  const set = R.contasPermitidas(d, loja.id, '2026-09');
  assert.deepEqual([set.motivo, set.tipos], ['inquilino', []]);
  c.conta_condominio = 'Incluso no aluguel';
  assert.deepEqual(R.contasPermitidas(d, loja.id, '2026-09').tipos, ['Condomínio']);
  // qualquer imóvel aceita conta nossa (ex.: débito antigo, troca de titular): o contrato só orienta a tela
  const [agua] = R.lancarDespesas(d, loja.id, '2026-09', [{ tipo: 'Água', valor: 5000, vencimento: '2026-09-15' }], 'julio');
  assert.equal(agua.vencimento, '2026-09-15');
  assert.throws(() => R.lancarDespesas(d, loja.id, '2026-09', [{ tipo: 'Água', valor: 5000, vencimento: '15/09/2026' }], 'julio'), /vencimento inválido/);
  R.lancarDespesas(d, loja.id, '2026-09', [{ tipo: 'Condomínio', valor: 45000 }], 'julio');
  c.data_saida = '2026-11-15';
  assert.equal(R.contasPermitidas(d, loja.id, '2026-11').motivo, 'vago', 'mês da saída');
});

test('fechamento: uma conta lançada (do mês ou paga no mês) já tira o imóvel das contas pendentes', () => {
  const { d, loja } = base();
  const sala = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Sala vaga', endereco: 'Rua Teste, 1' }, 'julio');
  const contas = () => R.etapasFechamento(d, '2026-10', '2026-10-20').find((e) => e.chave === 'contas');
  assert.deepEqual(contas().imoveis, [sala.id], 'só o imóvel vago; a loja não tem conta nossa');
  R.lancarDespesas(d, sala.id, '2026-09', [{ tipo: 'Água', valor: 8540, data_pagamento: '2026-10-05' }], 'julio');
  assert.equal(contas().feito, true, 'conta de setembro paga em outubro conta para outubro');
  assert.match(contas().detalhe, /1 imóvel\(is\) com conta lançada/);
  d.despesas.length = 0;
  assert.throws(() => R.lancarDespesas(d, sala.id, '2026-10', [{ tipo: 'Água', valor: 0 }], 'julio'), /pelo menos uma/, '0,00 sem observação não registra');
  assert.throws(() => R.lancarDespesas(d, sala.id, '2026-10', [{ tipo: 'Água', valor: null, observacoes: 'verificado' }], 'julio'), /informe o valor/);
  R.lancarDespesas(d, sala.id, '2026-10', [{ tipo: 'Água', valor: 0, observacoes: 'verificado, sem conta em aberto', data_pagamento: '2026-10-20' }], 'julio');
  assert.equal(d.despesas[0].valor, 0);
  assert.equal(contas().feito, true, 'R$ 0,00 com observação conta como lançado');
  d.despesas.length = 0;
  R.lancarDespesas(d, sala.id, '2026-10', [{ tipo: 'Luz', valor: 12000, data_pagamento: '2026-11-03' }], 'julio');
  assert.equal(contas().feito, true, 'só a luz, sem as outras contas');
  assert.equal(loja.id > 0, true);
});

test('fechamento do mês, baixa em lote e condições do inquilino anterior', () => {
  const { d, loja, c } = base(); // entrada 07/06/2026, vencimento no mês seguinte
  R.gerarCobrancas(d, '2026-07', 'julio');
  let et = R.etapasFechamento(d, '2026-08', '2026-08-19');
  const por = (k) => et.find((e) => e.chave === k);
  // fechamento de 08/2026: boletos do aluguel de 08/2026 (vencem em 09/2026) a partir de 20/08; antes, só previsto
  assert.equal(por('boletos').feito, false);
  assert.equal(por('boletos').prevista, true);
  assert.equal(por('boletos').aPartirDe, '2026-08-20');
  et = R.etapasFechamento(d, '2026-08', '2026-08-20');
  assert.equal(por('boletos').prevista, false, 'no dia 20 passa a pendente');
  R.gerarCobrancas(d, '2026-08', 'julio');
  et = R.etapasFechamento(d, '2026-08', '2026-08-20');
  assert.equal(por('boletos').feito, true);
  // NFs de 08/2026: depois da virada do mês (a partir de 01/09)
  assert.equal(por('nfs').aPartirDe, '2026-09-01');
  assert.equal(por('pagamentos').pendentes, 1);
  const cb = d.cobrancas.find((x) => x.competencia === '2026-07');
  const r = R.baixarEmLote(d, [cb.id, cb.id], '2026-08-10', 'julio');
  assert.equal(r.feitos.length, 1);
  assert.equal(r.pulados.length, 1, 'o segundo já estava pago');
  assert.equal(R.buscar(d, 'cobrancas', cb.id).multa, 0);
  et = R.etapasFechamento(d, '2026-08', '2026-08-20');
  assert.equal(et.find((e) => e.chave === 'pagamentos').feito, true);
  R.marcarEtapaFechamento(d, '2026-08', 'contas', true, 'julio');
  assert.equal(R.etapasFechamento(d, '2026-08', '2026-08-20').find((e) => e.chave === 'contas').feito, true);
  const ev = R.eventosDoMes(d, '2026-08', '2026-08-20').filter((e) => e.tipo === 'Fechamento').map((e) => e.data);
  assert.deepEqual(ev, ['2026-08-01', '2026-08-20', '2026-08-31'], 'NFs de 07/2026 no dia 1º, boletos no dia 20, o que falta no último dia');
});

test('fechamento: o boleto do complemento da caução não conta como aluguel (gerados nem pagamentos) — rotina C8', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-07', 'julio'); // aluguel de 07/2026, vence 10/08/2026
  const por = (k, hoje = '2026-08-20') => R.etapasFechamento(d, '2026-08', hoje).find((e) => e.chave === k);
  // complemento da caução em aberto nas competências 07/2026 e 08/2026 (vence 05/09/2026)
  R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia: '2026-07', vencimento: '2026-08-05', aluguel: 0, desconto: 0, outros: 20000, caucao_complemento: 20000, situacao: 'Em aberto' }, 'julio');
  R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia: '2026-08', vencimento: '2026-09-05', aluguel: 0, desconto: 0, outros: 20000, caucao_complemento: 20000, situacao: 'Em aberto' }, 'julio');
  assert.equal(por('boletos').pendentes, 1, 'o complemento de 08/2026 não vale como boleto do aluguel de 08/2026');
  assert.equal(por('pagamentos').pendentes, 1, 'só o aluguel de 07/2026 em aberto; o complemento não entra');
  R.baixarEmLote(d, [d.cobrancas.find((x) => x.competencia === '2026-07' && !R.ehComplementoCaucao(x)).id], '2026-08-10', 'julio');
  assert.deepEqual([por('pagamentos').feito, por('pagamentos').detalhe], [true, 'todos pagos'], 'complemento em aberto não segura a etapa');
  R.gerarCobrancas(d, '2026-08', 'julio');
  assert.deepEqual([por('boletos').feito, por('boletos').detalhe], [true, '1 boleto(s) gerado(s)'], 'o complemento não entra na contagem');
});

test('fechamento: etapas atrasadas dos meses anteriores no Painel, desde a criação do banco — rotina C6', () => {
  const { d, c } = base();
  d.criado_em = '2026-07-15T12:00:00.000Z';
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.gerarCobrancas(d, '2026-08', 'julio');
  R.gerarCobrancas(d, '2026-09', 'julio');
  // em 07/11/2026: aluguéis de 07, 08 e 09/2026 em aberto (pagamentos de 08, 09 e 10/2026), boletos de 10/2026 não gerados, contas de 07 e 08/2026 não marcadas
  const at = R.etapasAtrasadas(d, '2026-11', '2026-11-07');
  assert.deepEqual(at.map((e) => `${e.mes} ${e.chave}`), ['2026-07 contas', '2026-08 pagamentos', '2026-08 contas', '2026-09 pagamentos', '2026-10 boletos', '2026-10 pagamentos', '2026-10 avulsas'],
    'do mais antigo ao mais novo; 06/2026 (antes da criação do banco) não entra');
  assert.ok(at.every((e) => e.titulo && e.link && !e.prevista));
  for (const m of ['2026-07', '2026-08']) R.marcarEtapaFechamento(d, m, 'contas', true, 'julio');
  R.baixarEmLote(d, d.cobrancas.map((x) => x.id), '2026-10-10', 'julio');
  R.gerarCobrancas(d, '2026-10', 'julio');
  assert.deepEqual(R.etapasAtrasadas(d, '2026-11', '2026-11-07').map((e) => `${e.mes} ${e.chave}`), ['2026-10 avulsas', '2026-10 nfs', '2026-10 imprimir'], 'pagos em 10/10/2026: só falta a NF avulsa (se houver), numerar e imprimir as NFs de 10/2026 (depois da virada)');
  R.marcarEtapaFechamento(d, '2026-10', 'avulsas', true, 'julio');
  R.marcarEtapaFechamento(d, '2026-10', 'nfs', true, 'julio');
  R.marcarEtapaFechamento(d, '2026-10', 'imprimir', true, 'julio');
  assert.deepEqual(R.etapasAtrasadas(d, '2026-11', '2026-11-07'), [], 'tudo resolvido: nada atrasado');
  // limite de 12 meses para trás, mesmo com o banco criado antes
  d.criado_em = '2024-01-01T00:00:00.000Z';
  c.data_entrada = '2024-06-07'; c.vigencia_inicio = '2024-06-07';
  const meses = [...new Set(R.etapasAtrasadas(d, '2026-11', '2026-11-07').map((e) => e.mes))];
  assert.equal(meses[0], '2025-11', 'começa 12 meses antes de 11/2026');
  assert.equal(meses.at(-1), '2026-06');
});

test('fechamento: no mês corrente a etapa "Banco" aceita o extrato buscado nos últimos dias — rotina C5', () => {
  const { d } = base();
  const ank = d.emitentes[0];
  d.config_banco = { ...R.CONFIG_BANCO_PADRAO, ativo: true, provedor: 'c6', conta_padrao_id: 'ank', contas: [{ id: 'ank', apelido: 'ANK', emitente_id: ank.id, ambiente: 'sandbox' }] };
  R.normalizar(d);
  const banco = (hoje, mes = '2026-11') => R.etapasFechamento(d, mes, hoje).find((e) => e.chave === 'banco');
  assert.equal(R.regra('dias_extrato_recente'), 7);
  assert.deepEqual([banco('2026-11-07').pendentes, banco('2026-11-07').feito], [1, false]);
  assert.match(banco('2026-11-07').detalhe, /^ANK: extrato ainda não buscado \(no mês corrente, a etapa fica feita com o extrato buscado nos últimos 7 dias/);
  d.config_banco.ultima_importacao.ank = '2026-10-30';
  assert.equal(banco('2026-11-07').feito, false, 'buscado há 8 dias: ainda pendente');
  assert.match(banco('2026-11-07').detalhe, /ANK: extrato buscado em 30\/10\/2026, há mais de 7 dias: busque de novo/);
  d.config_banco.ultima_importacao.ank = '2026-11-01';
  assert.deepEqual([banco('2026-11-07').feito, banco('2026-11-08').feito, banco('2026-11-09').feito], [true, true, false], 'buscado em 01/11: vale até 08/11');
  assert.match(banco('2026-11-07').detalhe, /ANK: tudo com destino/);
  // mês já fechado: o extrato precisa chegar ao fim do mês
  assert.equal(banco('2026-12-02').feito, false);
  assert.match(banco('2026-12-02').detalhe, /ANK: extrato buscado só até 01\/11\/2026, falta até o fim do mês$/);
  d.config_banco.ultima_importacao.ank = '2026-11-30';
  assert.equal(banco('2026-12-02').feito, true);
  assert.equal(R.pendenciasBancoDoMes(d, '2026-11', '2026-12-02').mesFechado, true);
});

test('reserva: começa no aluguel marcado, nunca pula para um mês depois, e muda de mês ao recalcular', () => {
  const novo = (comp) => {
    const d = R.bancoVazio();
    const i = R.inserir(d, 'imoveis', { nome: 'Casa' }, 'j');
    const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'X', data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01', aluguel_inicial: 200000,
      dia_vencimento: 10, reserva_valor: 50000, reserva_competencia: comp }, 'j');
    return { d, c };
  };
  // agosto (mês marcado) fora do sistema: outubro não pega a reserva, e aparece o aviso
  let { d, c } = novo('2026-08');
  R.gerarCobrancas(d, '2026-10', 'j');
  assert.equal(d.cobrancas[0].reserva_utilizada, 0);
  assert.match(R.alertaReservaParada(d, c).texto, /08\/2026 não foi usada: o boleto de 08\/2026 não está no sistema/);
  // muda o mês marcado para outubro: o recálculo aplica
  c.reserva_competencia = '2026-10';
  R.recalcularCobrancas(d, (cb) => cb.contrato_id === c.id, 'j');
  assert.equal(d.cobrancas[0].reserva_utilizada, 50000);
  assert.equal(R.alertaReservaParada(d, c), null);
  // setembro e outubro em aberto: trocar de outubro para setembro move a reserva, mesmo recalculando só um mês
  ({ d, c } = novo('2026-10'));
  R.gerarCobrancas(d, '2026-09', 'j');
  R.gerarCobrancas(d, '2026-10', 'j');
  c.reserva_competencia = '2026-09';
  R.recalcularCobrancas(d, (cb) => cb.competencia === '2026-10', 'j');
  assert.deepEqual(d.cobrancas.map((x) => [x.competencia, x.reserva_utilizada]), [['2026-09', 50000], ['2026-10', 0]]);
  // reserva maior que o boleto: o que sobra segue para o mês seguinte
  ({ d, c } = novo('2026-09'));
  c.reserva_valor = 300000;
  R.gerarCobrancas(d, '2026-09', 'j');
  R.gerarCobrancas(d, '2026-10', 'j');
  const [set, out] = d.cobrancas;
  assert.equal(set.reserva_utilizada + out.reserva_utilizada, 300000);
  assert.ok(out.reserva_utilizada > 0);
  // boleto do mês marcado já pago sem a reserva: ela fica parada, com aviso
  ({ d, c } = novo('2026-09'));
  R.gerarCobrancas(d, '2026-09', 'j');
  d.cobrancas[0].reserva_utilizada = 0;
  R.registrarPagamento(d, d.cobrancas[0].id, '2026-10-10', null, 'j', { pagouEmDia: true });
  R.gerarCobrancas(d, '2026-10', 'j');
  assert.equal(d.cobrancas[1].reserva_utilizada, 0);
  assert.match(R.alertaReservaParada(d, c).texto, /já foi pago sem ela/);
});

test('reserva presa num boleto mais novo: sai ao gerar o mês certo, também de boleto alterado à mão; boleto pago só avisa', () => {
  const novo = () => {
    const d = R.bancoVazio();
    const i = R.inserir(d, 'imoveis', { nome: 'Casa' }, 'j');
    const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'X', data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01', aluguel_inicial: 200000,
      dia_vencimento: 10, reserva_valor: 50000, reserva_competencia: '2026-08' }, 'j');
    R.gerarCobrancas(d, '2026-10', 'j');
    d.cobrancas[0].reserva_utilizada = 50000; // ficou em outubro (versão antiga)
    return { d, c };
  };
  let { d, c } = novo();
  d.cobrancas[0].editado_manual = true;
  R.gerarCobrancas(d, '2026-08', 'j');
  assert.deepEqual(d.cobrancas.map((x) => [x.competencia, x.reserva_utilizada]), [['2026-10', 0], ['2026-08', 50000]]);
  assert.equal(d.cobrancas[0].editado_manual, true, 'os outros valores digitados à mão ficam');
  ({ d, c } = novo());
  R.gerarCobrancas(d, '2026-08', 'j');
  d.cobrancas[0].reserva_utilizada = 50000; d.cobrancas[1].reserva_utilizada = 0;
  assert.equal(R.realocarReserva(d, c, 'j'), 2);
  assert.deepEqual(d.cobrancas.map((x) => x.reserva_utilizada), [0, 50000]);
  ({ d, c } = novo());
  R.registrarPagamento(d, d.cobrancas[0].id, '2026-11-10', null, 'j', { pagouEmDia: true });
  R.gerarCobrancas(d, '2026-08', 'j');
  assert.equal(d.cobrancas[0].reserva_utilizada, 50000, 'boleto pago não muda');
  assert.match(R.alertaReservaParada(d, c).texto, /está no boleto de 10\/2026, que já foi pago, mas deveria abater o de 08\/2026/);
});

test('ressarcimento de taxa do condomínio: abate no boleto do mês seguinte ao pagamento, gasto nos resultados ou fora da NF', () => {
  const { d, loja, c } = base(); // vencimento dia 10 do mês seguinte à competência
  c.conta_condominio = 'Por conta do inquilino';
  c.reserva_valor = 0;
  // inquilino pagou o condomínio de julho (com fundo de obras) em 05/08: abate no boleto que vence em setembro = competência 08
  assert.equal(R.competenciaDoAbatimento(c, '2026-08-05'), '2026-08');
  R.gerarCobrancas(d, '2026-08', 'julio');
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, competencia_condominio: '2026-07', descricao: 'Fundo de obras', valor: 15000, data_pagamento: '2026-08-05', competencia_abatimento: '2026-08' }, 'julio');
  const cb = R.aplicarRessarcimentos(d, c, '2026-08', 'julio');
  const t = R.totais(cb);
  assert.equal(cb.ressarcimento, 15000);
  assert.equal(t.a_pagar_pontual, 135000 - 13500 + 10000 + 350 - 15000);
  // 101 letras por extenso (sem o "RS"): só a tarifa encurta e o ressarcimento fica inteiro (conferência de 24/11/2026)
  assert.match(R.dadosBoleto(d, cb).descricao, /TAR\. COBRANÇA 3,50 RESSARCIMENTO CONDOMÍNIO -150,00$/);
  // NF com o aluguel cheio; o ressarcimento conta como gasto
  R.registrarPagamento(d, cb.id, '2026-09-10', null, 'julio', { pagouEmDia: true });
  assert.equal(cb.valor_nf, 135000 - 13500);
  const res = R.resultadosFinanceiros(d, '2026-09-01', '2026-09-30').find((x) => x.imovel.id === loja.id);
  assert.equal(res.contas, 15000);
  // opção: sai da NF (e não conta de novo como gasto)
  R.mudarRegraSistema(d, 'ressarcimento_na_nf', true, 'julio');
  R.gerarCobrancas(d, '2026-09', 'julio');
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, competencia_condominio: '2026-08', descricao: 'Fundo de obras', valor: 15000, data_pagamento: '2026-09-05', competencia_abatimento: '2026-09' }, 'julio');
  const cb2 = R.aplicarRessarcimentos(d, c, '2026-09', 'julio');
  R.registrarPagamento(d, cb2.id, '2026-10-10', null, 'julio', { pagouEmDia: true });
  assert.equal(cb2.valor_nf, 135000 - 13500 - 15000);
  assert.equal(R.resultadosFinanceiros(d, '2026-10-01', '2026-10-31').find((x) => x.imovel.id === loja.id).contas, 0);
  // alerta mensal para conferir o condomínio
  assert.match(R.alertaCondominio(c, '2026-11-03').texto, /condomínio de 10\/2026/);
  R.marcarCondominioConferido(d, c.id, '2026-10', 'julio');
  assert.equal(R.alertaCondominio(c, '2026-11-03'), null);
  assert.equal(R.alertaCondominio({ ...c, conta_condominio: 'Não tem' }, '2026-11-03'), null);
});

test('reajuste: o mês de entrada conta como 1º mês, qualquer que seja o dia; o aluguel do 13º mês vem corrigido', () => {
  for (const entrada of ['2025-01-01', '2025-01-15', '2025-01-30']) {
    const d = R.bancoVazio();
    const c = R.inserir(d, 'contratos', { inquilino_nome: 'X', data_entrada: entrada, vigencia_inicio: entrada, aluguel_inicial: 100000, dia_vencimento: 10 }, 'j');
    assert.equal(R.mesDeAniversario(c), '2025-01', entrada);
    assert.equal(R.competenciaDoReajuste(c, 1), '2026-01', entrada);
    assert.equal(R.competenciaDoReajuste(c, 2), '2027-01');
    assert.ok(R.reajusteNaCompetencia(d, c, '2026-01'));
    assert.equal(R.reajusteNaCompetencia(d, c, '2026-02'), null);
    // aviso já em dezembro; o índice até 12/2025 sai no começo de janeiro e a carta vai com o boleto do aluguel de 01/2026 (vence em 10/02/2026), já corrigido
    assert.equal(R.reajustePendente(d, c, '2025-12-05').competencia, '2026-01');
    assert.equal(R.reajustePendente(d, c, '2025-11-05'), null);
  }
});

test('reajuste: correção feita pela regra antiga (mês seguinte) não vira reajuste atrasado', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'X', data_entrada: '2025-01-15', vigencia_inicio: '2025-01-15', aluguel_inicial: 100000, dia_vencimento: 10 }, 'j');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-02-01', valor_novo: 105000, indice: 'IPCA' }, 'j');
  assert.ok(R.reajusteNaCompetencia(d, c, '2026-01').corrigido);
  assert.equal(R.reajustePendente(d, c, '2026-03-05'), null);
});

test('carta de reajuste vai com o boleto do aluguel já corrigido (o índice sai no começo do mês do reajuste)', () => {
  const d = R.bancoVazio();
  const i = R.inserir(d, 'imoveis', { nome: 'Casa', endereco: 'Rua A, 1' }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Bia', data_entrada: '2025-11-15', vigencia_inicio: '2025-11-15', aluguel_inicial: 100000,
    dia_vencimento: 10, cobranca_mes_seguinte: true, indice_correcao: 'IPCA' }, 'j');
  const alerta = (hoje) => R.alertasContrato(d, c, hoje).find((a) => a.tipo === 'Reajuste do aluguel');
  // outubro (boleto de 10/2026 emitido por volta de 25/10): só o aviso, a carta não vai com ele
  let a = alerta('2026-10-25');
  assert.equal(a.nivel, 'aviso');
  assert.match(a.texto, /índice acumulado até 10\/2026 sai no começo de 11\/2026/);
  assert.match(a.texto, /boleto do aluguel de 11\/2026 \(vence em 10\/12\/2026\)/);
  // novembro: corrigir antes de gerar o boleto de 11/2026
  assert.match(alerta('2026-11-06').texto, /^Corrija o aluguel de 11\/2026/);
  // fechamento de 10/2026 (boletos de 10/2026) não pede a carta; o de 11/2026 (boletos de 11/2026, gerados a partir de 20/11) pede
  const cartas = (mes) => R.etapasFechamento(d, mes, '2026-11-06').find((e) => e.chave === 'cartas');
  assert.equal(cartas('2026-10').pendentes, 0);
  assert.equal(cartas('2026-11').pendentes, 1);
  assert.match(cartas('2026-11').detalhe, /1 ainda sem correção/);
  // calendário: no vencimento do boleto corrigido (10/12/2026), não no de 10/11/2026
  const ev = (mes) => R.eventosDoMes(d, mes, '2026-11-06').filter((e) => e.tipo === 'Reajuste').map((e) => e.data);
  assert.deepEqual(ev('2026-11'), []);
  assert.deepEqual(ev('2026-12'), ['2026-12-10']);
  // corrigido: o alerta continua até mandar a carta
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-11-01', valor_novo: 104500, indice: 'IPCA' }, 'j');
  a = alerta('2026-11-20');
  assert.match(a.texto, /já foi corrigido pelo IPCA\. Envie a carta/);
  assert.equal(alerta('2026-12-11').nivel, 'perigo', 'boleto já venceu sem a carta');
  R.marcarCartaEnviada(d, c.id, '2026-11', true, 'j');
  assert.equal(alerta('2026-11-20'), undefined);
  assert.equal(cartas('2026-11').feito, true);
});

test('imóveis do mesmo endereço ficam juntos, mesmo fora da ordem alfabética', () => {
  const lista = [
    { id: 1, nome: 'Casa Azul', endereco: 'Rua B, 20' },
    { id: 2, nome: 'Apto 101', endereco: 'Rua C, 30', complemento: 'Apto 101' },
    { id: 3, nome: 'Zeta 202', endereco: 'Rua C,  30', complemento: 'Apto 202' },
    { id: 4, nome: 'Bloco', endereco: 'Rua D, 40' },
  ];
  assert.deepEqual(R.imoveisPorEndereco(lista).map((i) => i.nome), ['Apto 101', 'Zeta 202', 'Bloco', 'Casa Azul']);
});

test('resumo das solicitações por situação (sem situação conta como aberta)', () => {
  const d = R.bancoVazio();
  for (const situacao of ['Aberta', undefined, 'Em andamento', 'Concluída', 'Concluída', 'Não atendida']) d.solicitacoes.push({ situacao });
  assert.deepEqual(R.resumoSolicitacoes(d), { Aberta: 2, 'Em andamento': 1, Concluída: 2, 'Não atendida': 1 });
});

test('inquilinos da solicitação: mesma pessoa (CPF) junta os imóveis; inativo só se for o da edição', () => {
  const d = R.bancoVazio();
  d.imoveis.push({ id: 1, nome: 'Casa Azul' }, { id: 2, nome: 'Apto 101' }, { id: 3, nome: 'Loja' });
  d.contratos.push(
    { id: 10, imovel_id: 1, inquilino_nome: 'Maria Teste', inquilino_cpf: '529.982.247-25', data_entrada: '2026-01-01' },
    { id: 11, imovel_id: 2, inquilino_nome: 'Maria Teste', inquilino_cpf: '52998224725', data_entrada: '2026-03-01' },
    { id: 12, imovel_id: 3, inquilino_nome: 'Ana Exemplo', data_entrada: '2025-01-01', data_saida: '2026-06-30' },
  );
  const lista = R.inquilinosParaSolicitacao(d, '2026-11-09');
  assert.deepEqual(lista.map((p) => [p.nome, p.contratos.map((c) => c.imovel)]), [['Maria Teste', ['Apto 101', 'Casa Azul']]]);
  const comAntigo = R.inquilinosParaSolicitacao(d, '2026-11-09', 12);
  assert.deepEqual(comAntigo.map((p) => p.nome), ['Ana Exemplo', 'Maria Teste']);
});

test('termo aditivo: exige data, assunto e arquivo; marca o contrato com "possui termo aditivo"', () => {
  const { d, c } = base();
  assert.throws(() => R.registrarAditivo(d, c.id, { data: '2026-10-15', assunto: 'Troca do vencimento' }, 'julio'), /Anexe o arquivo/);
  assert.throws(() => R.registrarAditivo(d, c.id, { data: '2026-10-15', assunto: ' ', arquivo: 'a.pdf' }, 'julio'), /assunto/);
  R.registrarAditivo(d, c.id, { data: '2026-09-01', assunto: 'Troca da garantia', arquivo: 'a.pdf' }, 'julio');
  R.registrarAditivo(d, c.id, { data: '2026-10-15', assunto: 'Troca do vencimento', arquivo: 'b.pdf' }, 'julio');
  assert.equal(c.possui_aditivos, true);
  assert.deepEqual(R.aditivosDo(d, c.id).map((a) => a.arquivo), ['b.pdf', 'a.pdf']);
  // excluídos os termos, a marca sai junto
  for (const a of R.aditivosDo(d, c.id)) { R.excluir(d, 'aditivos', a.id, 'julio'); R.marcarAditivos(d, c.id, 'julio'); }
  assert.equal(c.possui_aditivos, false);
});

test('"possui termo aditivo" só com termo registrado: troca de garantia não marca e dados antigos se ajustam', () => {
  const { d, c } = base();
  R.trocarGarantia(d, c.id, { data: '2026-09-01', garantia_tipo: 'Sem garantia' }, 'julio');
  assert.notEqual(c.possui_aditivos, true);
  c.possui_aditivos = true; // marcado sem termo (versão anterior)
  R.normalizar(d);
  assert.equal(c.possui_aditivos, true, 'normalizar não mexe mais (C9): é a rotina de abertura, com histórico');
  assert.equal(R.rotinaDeAbertura(d, 'julio'), 1);
  assert.equal(c.possui_aditivos, false);
  assert.match(d.historico.at(-1).descricao, /não possui mais termo aditivo/);
});

test('fiadores do contrato (para editar o contrato): sem os que entraram na troca de garantia', () => {
  const { d, c } = base();
  R.atualizar(d, 'contratos', c.id, { garantia_tipo: 'Fiador' }, 'julio');
  const f1 = R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'Fiador Original' }, 'julio');
  R.trocarGarantia(d, c.id, { data: '2026-09-01', garantia_tipo: 'Fiador' }, 'julio', { novos: [{ nome: 'Fiador Novo' }], saem: [f1.id] });
  assert.deepEqual(R.fiadoresDoContrato(d, c.id).map((f) => f.nome), ['Fiador Original']);
});

test('documentos de entrada: quem continua o contrato de outro herda os documentos assinados e vê os aditivos anteriores', () => {
  const { d, c } = base();
  R.marcarDocumento(d, c.id, 'doc_contrato_em', '2025-01-10', 'julio', 'contrato.pdf');
  R.marcarDocumento(d, c.id, 'doc_vistoria_em', '2025-01-10', 'julio', 'vistoria.pdf');
  R.registrarAditivo(d, c.id, { data: '2025-06-01', assunto: 'Troca do vencimento', arquivo: 'ad1.pdf' }, 'julio');
  R.registrarAditivo(d, c.id, { data: '2025-09-01', assunto: 'Troca da garantia', arquivo: 'ad2.pdf' }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Novo Titular', contrato_anterior_id: c.id,
    doc_contrato_em: null, doc_contrato_arquivo: null, doc_vistoria_em: null, doc_vistoria_arquivo: null, doc_chaves_em: null }, 'julio');
  const h = R.documentoEntrada(d, novo, 'doc_contrato_em');
  assert.equal(h.contrato.id, c.id);
  assert.equal(h.arquivo, 'contrato.pdf');
  assert.equal(R.alertaDocumentosEntrada(novo, d), null, 'herdeiro nunca fica com documento pendente (marca-se no contrato original)');
  R.marcarDocumento(d, c.id, 'doc_chaves_em', '2025-01-11', 'julio', 'chaves.pdf');
  assert.equal(R.documentoEntrada(d, novo, 'doc_chaves_em').arquivo, 'chaves.pdf', 'o recibo das chaves também é herdado');
  assert.equal(R.alertaDocumentosEntrada(novo, d), null);
  R.marcarDocumento(d, novo.id, 'doc_vistoria_em', '2026-10-15', 'julio', 'vistoria-nova.pdf');
  assert.equal(R.documentoEntrada(d, novo, 'doc_vistoria_em').contrato.id, novo.id, 'o documento próprio vale mais que o herdado');
  assert.equal(R.aditivosDo(d, R.cadeiaDeContratos(d, novo).antes[0].id).length, 2, 'mais de um aditivo no histórico');
});

test('antecedência dos alertas: editada na tela dos alertas, guardada nas regras do sistema', () => {
  const d = R.bancoVazio();
  try {
    assert.deepEqual(R.antecedenciaAlerta('IPTU do proprietário'), { chave: 'antecedencia_iptu', valor: 15, padrao: 15, unidade: 'dias', min: 0, max: 365 });
    assert.equal(R.antecedenciaAlerta('Reajuste do aluguel').unidade, 'meses');
    assert.equal(R.antecedenciaAlerta('Inadimplência'), null, 'alerta sem prazo');
    const c = R.inserir(d, 'contratos', { inquilino_nome: 'X', data_entrada: '2025-03-15', vigencia_inicio: '2025-03-15', aluguel_inicial: 100000, dia_vencimento: 10 }, 'j');
    const reajuste = (hoje) => R.alertasContrato(d, c, hoje).some((x) => x.tipo === 'Reajuste do aluguel');
    assert.ok(!reajuste('2026-01-20'), 'padrão: 1 mês antes (só em 02/2026)');
    assert.ok(reajuste('2026-02-05'));
    R.salvarEstilosAlertas(d, {}, 'julio', { 'Reajuste do aluguel': '2', 'IPTU do proprietário': 30 });
    assert.ok(reajuste('2026-01-20'), '2 meses antes: já em 01/2026');
    assert.equal(R.regra('antecedencia_iptu'), 30);
    assert.deepEqual(d.config_regras.map((x) => x.chave).sort(), ['antecedencia_iptu', 'antecedencia_reajuste']);
    assert.throws(() => R.salvarEstilosAlertas(d, {}, 'julio', { 'Reajuste do aluguel': 9 }), /máximo é 3/);
    R.salvarEstilosAlertas(d, {}, 'julio', { 'Reajuste do aluguel': 0 });
    assert.ok(!reajuste('2026-02-05') && reajuste('2026-03-05'), '0: só no mês do reajuste');
    R.salvarEstilosAlertas(d, {}, 'julio', 'padrao');
    assert.equal(d.config_regras.length, 0, 'voltar ao padrão apaga os prazos escolhidos');
  } finally { R.salvarEstilosAlertas(d, {}, 'julio', 'padrao'); }
});

test('aparência dos alertas: padrão do sistema, escolha do usuário e ordem pela prioridade', () => {
  const { d } = base();
  assert.deepEqual(R.estiloAlerta(d, 'Vigência do contrato'), { cor: 'Vermelho', enfase: 'Forte', prioridade: 1 });
  assert.deepEqual(R.estiloAlerta(d, 'Fiador'), { cor: 'Padrão', enfase: 'Normal', prioridade: 3 });
  R.salvarEstilosAlertas(d, { Fiador: { cor: 'Roxo', enfase: 'Forte', prioridade: '1' }, 'Vigência do contrato': { cor: 'Vermelho', enfase: 'Forte', prioridade: 1 } }, 'julio');
  assert.deepEqual(d.estilos_alertas, { Fiador: { cor: 'Roxo', enfase: 'Forte', prioridade: 1 } }, 'só guarda o que mudou');
  assert.deepEqual(R.estiloAlerta(d, 'Fiador'), { cor: 'Roxo', enfase: 'Forte', prioridade: 1 });
  assert.throws(() => R.salvarEstilosAlertas(d, { Fiador: { cor: 'Rosa', enfase: 'Forte', prioridade: 1 } }, 'julio'), /Confira/);
  R.salvarEstilosAlertas(d, {}, 'julio');
  assert.deepEqual(d.estilos_alertas, {});
  // só tipos que algum alerta gera: "Devolver garantia" entrou; "Correção do aluguel" (nunca gerou alerta) saiu
  assert.ok(R.TIPOS_ALERTA.includes('Devolver garantia'));
  assert.ok(!R.TIPOS_ALERTA.includes('Correção do aluguel'));
  assert.deepEqual(R.estiloAlerta(d, 'Devolver garantia'), { cor: 'Padrão', enfase: 'Normal', prioridade: 3 });
  // dados antigos: a aparência escolhida para "Correção do aluguel" passa a "Reajuste do aluguel" (se este ficou no padrão)
  d.estilos_alertas = { 'Correção do aluguel': { cor: 'Roxo', enfase: 'Forte', prioridade: 1 } };
  R.normalizar(d);
  assert.deepEqual(d.estilos_alertas, { 'Reajuste do aluguel': { cor: 'Roxo', enfase: 'Forte', prioridade: 1 } });
  d.estilos_alertas = { 'Correção do aluguel': { cor: 'Roxo', enfase: 'Forte', prioridade: 1 }, 'Reajuste do aluguel': { cor: 'Verde', enfase: 'Discreta', prioridade: 5 } };
  R.normalizar(d);
  assert.deepEqual(d.estilos_alertas, { 'Reajuste do aluguel': { cor: 'Verde', enfase: 'Discreta', prioridade: 5 } }, 'a escolha do reajuste prevalece');
});

test('reajuste com caução: boleto separado do complemento, sem tarifa e sem NF, corrige a caução ao pagar', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 2', endereco: 'Rua Teste, 10', cidade: 'Curitiba' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Joana Teste', inquilino_cpf: '529.982.247-25',
    data_entrada: '2025-03-01', vigencia_inicio: '2025-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 10, taxa_boleto: 850, multa_percentual: 10, juros_mensal_percentual: 1,
    garantia_tipo: 'Caução', caucao_valor: 540000, caucao_data: '2025-03-01', caucao_meses: 3, comprovante_caucao: 'c.pdf' }, 'julio');
  // aluguel R$ 2.000,00 → R$ 2.100,00 (5%); bonificado R$ 1.890,00; caução 3 × 1.890 = R$ 5.670,00
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-03-01', indice: 'IGP-M', percentual: 5, valor_anterior: 200000, valor_novo: 210000 }, 'julio');
  const x = R.complementoCaucao(d, c);
  assert.equal(x.necessaria, 567000);
  assert.equal(x.complemento, 27000);
  assert.match(R.alertasContrato(d, c, '2026-03-05').find((a) => a.tipo === 'Correção da caução').texto, /boleto do complemento de R\$ 270,00/);
  const [cb] = R.gerarBoletosCaucao(d, c.id, 'julio');
  assert.equal(cb.vencimento, '2026-04-10');
  assert.equal(cb.taxa_boleto, 0);
  assert.equal(R.totais(cb).a_pagar_pontual, 27000);
  assert.match(R.dadosBoleto(d, cb).descricao, /COMPLEMENTO DA CAUÇÃO 270,00/);
  assert.throws(() => R.gerarBoletosCaucao(d, c.id, 'julio'), /já foi gerado/);
  // o boleto do aluguel do mês continua sendo gerado normalmente
  assert.deepEqual(R.gerarCobrancas(d, '2026-03', 'julio'), { geradas: 1, existentes: 0 });
  assert.equal(R.boletoDoMes(d, c.id, '2026-03').aluguel, 210000);
  // pago: sem NF e a caução passa a R$ 5.670,00
  R.registrarPagamento(d, cb.id, '2026-04-08', null, 'julio');
  assert.equal(cb.valor_nf, 0);
  assert.ok(!R.pendentesDeFatura(d).some((p) => p.registro.id === cb.id));
  assert.equal(R.valorGarantia(d, c), 567000);
  assert.equal(R.complementoCaucao(d, c), null);
  // desfazer o pagamento desfaz a correção da caução
  R.estornarPagamento(d, cb.id, 'julio');
  assert.equal(R.valorGarantia(d, c), 540000);
});

test('complemento da caução não sai sozinho com os boletos do mês: fica em "Caução a completar"', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 3', endereco: 'Rua Teste, 20', cidade: 'Curitiba' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Joana Teste', inquilino_cpf: '529.982.247-25',
    data_entrada: '2025-03-01', vigencia_inicio: '2025-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 10, taxa_boleto: 850, garantia_tipo: 'Caução', caucao_valor: 540000, caucao_data: '2025-03-01', caucao_meses: 3, comprovante_caucao: 'c.pdf' }, 'julio');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-03-01', indice: 'IGP-M', percentual: 5, valor_anterior: 200000, valor_novo: 210000 }, 'julio');
  // fevereiro ainda não tem o aluguel corrigido: só o boleto do aluguel
  assert.deepEqual(R.gerarCobrancas(d, '2026-02', 'julio'), { geradas: 1, existentes: 0 });
  assert.equal(R.complementosCaucaoPendentes(d, '2026-02').length, 0);
  assert.equal(R.complementosCaucaoPendentes(d, '2026-03').length, 1);
  // março: só o aluguel corrigido; o complemento é gerado na tela Reajustes
  assert.deepEqual(R.gerarCobrancas(d, '2026-03', 'julio'), { geradas: 1, existentes: 0 });
  assert.equal(d.cobrancas.filter(R.ehComplementoCaucao).length, 0);
  assert.deepEqual(R.caucoesACompletar(d).map((y) => [y.contrato.id, y.x.complemento]), [[c.id, 27000]]);
  // depósito feito pelo inquilino (sem boleto): a caução passa ao necessário e sai da lista
  R.registrarComplementoDepositado(d, c.id, { data: '2026-03-20' }, 'julio');
  assert.equal(R.valorGarantia(d, c), 567000);
  assert.deepEqual(R.caucoesACompletar(d), []);
  assert.equal(R.complementoCaucao(d, c), null);
});

test('impostos: PIS/COFINS mensal e IRPJ/CSLL do trimestre acumulando mês a mês; valor do contador ao lado', () => {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  const nf = (numero, emissao, valor, situacao = 'Emitida') => R.inserir(d, 'faturas', { numero, emissao, emitente_id: e.id, valor, situacao }, 'j');
  nf(1, '2026-04-10', 1000000); // abril R$ 10.000,00
  nf(2, '2026-05-10', 2000000); // maio R$ 20.000,00
  nf(3, '2026-05-20', 500000, 'Cancelada'); // cancelada não entra
  nf(4, '2026-06-10', 1000000); // junho R$ 10.000,00
  nf(5, '2026-07-10', 1000000); // julho: 3º trimestre
  const g = (comp) => Object.fromEntries(R.impostosDoMes(d, comp)[0].guias.map((x) => [x.imposto, [x.periodo, x.base, x.esperado]]));
  assert.deepEqual(g('2026-04'), { 'PIS/COFINS': ['2026-04', 1000000, 36500], IRPJ: ['2026-T2', 1000000, 48000], CSLL: ['2026-T2', 1000000, 28800] });
  assert.deepEqual(g('2026-05'), { 'PIS/COFINS': ['2026-05', 2000000, 73000], IRPJ: ['2026-T2', 3000000, 144000], CSLL: ['2026-T2', 3000000, 86400] });
  assert.deepEqual(g('2026-06'), { 'PIS/COFINS': ['2026-06', 1000000, 36500], IRPJ: ['2026-T2', 4000000, 192000], CSLL: ['2026-T2', 4000000, 115200] });
  assert.deepEqual(g('2026-07').IRPJ, ['2026-T3', 1000000, 48000]);
  R.salvarGuiaImposto(d, e.id, 'IRPJ', '2026-T2', 191950, 'j');
  assert.equal(R.impostosDoMes(d, '2026-06')[0].guias[1].contador.valor, 191950);
  R.salvarGuiaImposto(d, e.id, 'IRPJ', '2026-T2', null, 'j');
  assert.equal(R.impostosDoMes(d, '2026-06')[0].guias[1].contador, null);
});

test('impostos: desde 03/2027 a CBS/IBS (3,15%) entra no lugar do PIS/COFINS, com o redutor social do residencial', () => {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  const im = (nome) => R.inserir(d, 'imoveis', { nome }, 'j');
  const [casa, apto, loja] = [im('Casa'), im('Apto'), im('Loja')];
  const contrato = (i, finalidade) => R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Teste', finalidade }, 'j');
  const boleto = (c, competencia) => R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia, vencimento: `${competencia}-05` }, 'j');
  const nf = (numero, emissao, valor, cb, percentual = 100) => R.inserir(d, 'faturas', { numero, emissao, emitente_id: e.id, valor, situacao: 'Emitida', origem_tipo: cb ? 'cobranca' : 'avulsa', origem_id: cb ? cb.id : 1, percentual }, 'j');
  const cCasa = contrato(casa, 'Residencial');
  const cApto = contrato(apto, 'Residencial');
  const cLoja = contrato(loja, 'Não residencial');
  nf(1, '2027-02-10', 300000, boleto(cCasa, '2027-02')); // fevereiro: ainda PIS/COFINS
  nf(2, '2027-03-10', 300000, boleto(cCasa, '2027-03')); // R$ 3.000,00 residencial → base R$ 2.400,00
  nf(3, '2027-03-12', 50000, boleto(cCasa, '2026-11')); // 2ª NF da casa no mês: o redutor não conta de novo
  nf(4, '2027-03-15', 100000, boleto(cApto, '2027-03'), 50); // metade de R$ 2.000,00 → redutor R$ 300,00
  nf(5, '2027-03-20', 2500000, boleto(cLoja, '2027-03')); // comercial: sem redutor
  nf(6, '2027-03-25', 40000, null); // NF avulsa: sem redutor
  const g = (comp) => Object.fromEntries(R.impostosDoMes(d, comp)[0].guias.map((x) => [x.imposto, x]));
  assert.deepEqual(Object.keys(g('2027-02')), ['PIS/COFINS', 'IRPJ', 'CSLL']);
  assert.equal(g('2027-02')['PIS/COFINS'].vencimento, '2027-03-25');
  const mar = g('2027-03');
  assert.deepEqual(Object.keys(mar), ['CBS/IBS', 'IRPJ', 'CSLL']);
  assert.equal(mar['CBS/IBS'].aliquota, 3.15);
  assert.equal(mar['CBS/IBS'].redutor, 90000, 'casa R$ 600,00 (uma vez) + metade do apto R$ 300,00');
  assert.equal(mar['CBS/IBS'].base, 2990000 - 90000);
  assert.equal(mar['CBS/IBS'].esperado, Math.round(2900000 * 0.0315), 'R$ 29.000,00 × 3,15% = R$ 913,50');
  assert.equal(mar['CBS/IBS'].vencimento, '2027-04-30', 'último dia útil do mês seguinte');
  assert.equal(mar.IRPJ.base, 3290000, 'IRPJ e CSLL continuam sobre o faturamento inteiro do trimestre (fevereiro + março)');
  R.salvarGuiaImposto(d, e.id, 'CBS/IBS', '2027-03', 91000, 'j');
  assert.equal(g('2027-03')['CBS/IBS'].contador.valor, 91000);
});

test('impostos: adicional do IRPJ acima de R$ 60.000,00 de lucro presumido no trimestre', () => {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  R.inserir(d, 'faturas', { numero: 1, emissao: '2025-08-10', emitente_id: e.id, valor: 25000000, situacao: 'Emitida' }, 'j'); // R$ 250.000,00
  const [, irpj, csll] = R.impostosDoMes(d, '2025-09')[0].guias;
  assert.equal(irpj.presumido, 8000000); // 32% = R$ 80.000,00
  assert.equal(irpj.adicional, 200000); // 10% de R$ 20.000,00
  assert.equal(irpj.esperado, 1400000); // R$ 12.000,00 + R$ 2.000,00
  assert.equal(csll.esperado, 720000); // 9% de R$ 80.000,00 (CSLL não tem adicional)
  assert.equal(irpj.vencimento, '2025-10-31');
});

test('impostos: LC 224/2025 (35,2% acima de R$ 1,25 milhão no trimestre; sobra passa adiante; CSLL só desde abril de 2026)', () => {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  const nf = (numero, emissao, valor) => R.inserir(d, 'faturas', { numero, emissao, emitente_id: e.id, valor, situacao: 'Emitida' }, 'j');
  nf(1, '2026-02-10', 150000000); // 1º trimestre: R$ 1.500.000,00
  let [, irpj, csll] = R.impostosDoMes(d, '2026-03')[0].guias;
  assert.equal(irpj.presumido, 48800000); // R$ 1.250.000 × 32% + R$ 250.000 × 35,2% = R$ 488.000,00
  assert.equal(csll.presumido, 48000000); // CSLL ainda sem o acréscimo no 1º trimestre de 2026
  nf(2, '2026-05-10', 100000000); // 2º trimestre: R$ 1.000.000,00 (sobram R$ 250.000 do limite; o acréscimo do 1º não volta antes do 4º)
  nf(3, '2026-08-10', 150000000); // 3º trimestre: R$ 1.500.000,00
  [, irpj, csll] = R.impostosDoMes(d, '2026-06')[0].guias;
  assert.equal(irpj.lc224, 0);
  [, irpj, csll] = R.impostosDoMes(d, '2026-09')[0].guias;
  assert.equal(irpj.lc224, 0); // limite do 3º trimestre: R$ 1.250.000 + sobra de R$ 250.000 do 2º = R$ 1.500.000
  assert.equal(csll.lc224, 0);
  nf(4, '2026-11-10', 50000000); // 4º trimestre: ano fecha em R$ 4.500.000, abaixo de R$ 5 milhões: devolve o acréscimo do 1º trimestre
  [, irpj] = R.impostosDoMes(d, '2026-12')[0].guias;
  assert.equal(irpj.lc224, -25000000);
});

test('impostos: vencimento em fim de semana ou feriado vem para o dia útil anterior', () => {
  assert.equal(R.vencimentoGuia(true, '2026-10'), '2026-11-25');
  assert.equal(R.vencimentoGuia(true, '2026-11'), '2026-12-24'); // 25/12 é Natal
  assert.equal(R.vencimentoGuia(true, '2016-02'), '2016-03-24'); // 25/03/2016 foi Sexta-feira Santa
  assert.equal(R.vencimentoGuia(false, '2026-T3'), '2026-10-30'); // 31/10/2026 é sábado
  assert.equal(R.vencimentoGuia(false, '2026-T4'), '2027-01-29');
});

test('impostos: LC 224 na CSLL de 2026 conta só de abril em diante (acerto do 4º trimestre sem o 1º)', () => {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  for (const [n, em] of [[1, '2026-02-10'], [2, '2026-05-10'], [3, '2026-08-10'], [4, '2026-11-10']]) R.inserir(d, 'faturas', { numero: n, emissao: em, emitente_id: e.id, valor: 150000000, situacao: 'Emitida' }, 'j');
  const [, irpj, csll] = R.impostosDoMes(d, '2026-12')[0].guias;
  assert.equal(irpj.lc224, 25000000); // ano R$ 6 milhões: R$ 1 milhão acima, R$ 250.000 em cada trimestre
  assert.equal(csll.lc224, 25000000); // abril a dezembro: R$ 4,5 milhões no limite de R$ 3,75 milhões = R$ 750.000, R$ 250.000 por trimestre
});

test('impostos: guia abaixo de R$ 10,00 não se paga e passa para a seguinte do mesmo imposto até somar R$ 10,00', () => {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  const nf = (numero, emissao, valor) => R.inserir(d, 'faturas', { numero, emissao, emitente_id: e.id, valor, situacao: 'Emitida' }, 'j');
  nf(1, '2026-01-10', 20000); // R$ 200,00 → PIS/COFINS R$ 7,30
  nf(2, '2026-02-10', 10000); // R$ 100,00 → R$ 3,65 + R$ 7,30 = R$ 10,95
  nf(3, '2026-03-10', 10000); // R$ 3,65, sem nada de antes
  const pis = (comp) => R.impostosDoMes(d, comp)[0].guias[0];
  assert.deepEqual([pis('2026-01').aPagar, pis('2026-01').abaixoDoMinimo], [730, true]);
  assert.deepEqual([pis('2026-02').transportado, pis('2026-02').aPagar, pis('2026-02').abaixoDoMinimo], [730, 1095, false]);
  assert.deepEqual([pis('2026-03').transportado, pis('2026-03').aPagar, pis('2026-03').abaixoDoMinimo], [0, 365, true]);
  assert.equal(pis('2026-04').transportado, 365); // abril sem NF: o saldo de março continua esperando
  // CSLL do 1º trimestre: R$ 400 × 2,88% = R$ 11,52 (paga); IRPJ R$ 19,20 (paga)
  const csll = R.impostosDoMes(d, '2026-03')[0].guias[2];
  assert.deepEqual([csll.esperado, csll.abaixoDoMinimo], [1152, false]);
});

test('contrato sem imóvel é apagado depois de 7 dias (sem boleto); normalizar dá o Estado pelo CEP', () => {
  const d = R.bancoVazio();
  const i = R.inserir(d, 'imoveis', { nome: 'Casa', cep: '82210-050' }, 'teste');
  const sem = R.inserir(d, 'contratos', { inquilino_nome: 'Pessoa Teste', imovel_id: null, sem_imovel_desde: '2026-10-01' }, 'teste');
  R.inserir(d, 'fiadores', { nome: 'Fiador Teste', contrato_id: sem.id }, 'teste');
  const com = R.inserir(d, 'contratos', { inquilino_nome: 'Com Imóvel', imovel_id: i.id }, 'teste');
  assert.equal(R.dataApagarSemImovel(sem), '2026-10-08');
  assert.equal(R.dataApagarSemImovel(com), null);
  assert.deepEqual(R.contratosSemImovelVencidos(d, '2026-10-07').map((c) => c.id), []);
  assert.deepEqual(R.contratosSemImovelVencidos(d, '2026-10-08').map((c) => c.id), [sem.id]);
  R.excluirContrato(d, sem.id, 'teste');
  assert.equal(d.contratos.length, 1);
  assert.equal(d.fiadores.length, 0);
  R.normalizar(d);
  assert.equal(d.imoveis[0].uf, 'PR');
});

test('assinatura faltante: só nomes do contrato, alerta até anexar o arquivo completo; operador aguarda o administrador', () => {
  const { d, c } = base();
  const partes = R.partesDoContrato(d, c).map(R.textoParte);
  assert.deepEqual(partes, ['ANK ADMINISTRADORA DE BENS LTDA (locadora)', 'Maria Exemplo (inquilino)'], 'só a ANK assina como locadora');
  assert.throws(() => R.anexarDocumentoParcial(d, c.id, 'doc_contrato_em', { data: '2026-10-20', arquivo: 'x.pdf', falta: ['Fulano (fiador)'] }, 'ana', false), /não está ligado/);
  assert.throws(() => R.anexarDocumentoParcial(d, c.id, 'doc_contrato_em', { data: '2026-10-20', arquivo: 'x.pdf', falta: [] }, 'ana', false), /Escolha de quem/);
  R.anexarDocumentoParcial(d, c.id, 'doc_contrato_em', { data: '2026-10-20', arquivo: 'contrato-falta.pdf', falta: ['ANK ADMINISTRADORA DE BENS LTDA (locadora)'] }, 'ana', false);
  assert.doesNotMatch(R.alertaDocumentosEntrada(c, d).texto, /contrato de locação/, 'sai da lista de faltantes');
  const a = R.alertasContrato(d, c, '2026-10-20').find((x) => x.tipo === 'Assinatura faltante');
  assert.match(a.texto, /contrato de locação anexado sem a assinatura de ANK ADMINISTRADORA DE BENS LTDA \(locadora\) \(aguardando análise do administrador\)/);
  R.analisarDocumento(d, c.id, 'doc_contrato_em', 'parcial', true, 'julio');
  assert.equal(c.doc_contrato_parcial.pendente, false);
  R.marcarDocumento(d, c.id, 'doc_contrato_em', '2026-10-21', 'ana', 'contrato-assinado.pdf');
  assert.equal(c.doc_contrato_parcial, null, 'o arquivo completo tira o registro');
  assert.equal(R.alertasContrato(d, c, '2026-10-21').find((x) => x.tipo === 'Assinatura faltante'), undefined);
});

test('documento perdido por operador aguarda o administrador; do administrador vale direto', () => {
  const { d, c } = base();
  R.marcarDocumentoPerdido(d, c.id, 'doc_vistoria_em', '2026-10-20', 'ana', false);
  assert.equal(c.doc_vistoria_perdido_pendente, 'ana');
  assert.match(R.alertasContrato(d, c, '2026-10-20').find((x) => x.tipo === 'Documento perdido a confirmar').texto, /vistoria de entrada registrado como perdido por ana em 20\/10\/2026/);
  R.analisarDocumento(d, c.id, 'doc_vistoria_em', 'perdido', false, 'julio');
  assert.equal(R.documentoPerdido(d, c, 'doc_vistoria_em'), null, 'recusar volta a pendente');
  R.marcarDocumentoPerdido(d, c.id, 'doc_vistoria_em', '2026-10-20', 'julio', true);
  assert.equal(c.doc_vistoria_perdido_pendente, null);
  assert.equal(R.alertasContrato(d, c, '2026-10-20').find((x) => x.tipo === 'Documento perdido a confirmar'), undefined);
});

test('comprovante de depósito ausente: alerta até anexar', () => {
  const { d, c } = base();
  const a = R.alertasContrato(d, c, '2026-10-20').find((x) => x.tipo === 'Comprovante a buscar no banco');
  assert.match(a.texto, /reserva de R\$ 500,00/);
  R.anexarComprovante(d, 'contratos', c.id, 'comprovante_reserva', 'comprovante-reserva.pdf', 'julio');
  assert.equal(R.comprovantesPendentes(d, c).filter((x) => x.tabela === 'depositos_garantia').length, 0);
  assert.throws(() => R.anexarComprovante(d, 'contratos', c.id, 'inquilino_nome', 'x.pdf', 'julio'), /desconhecido/);
});

test('desfazer pelo histórico: sempre a alteração mais recente de cada campo, até o valor original', () => {
  const { d, c } = base();
  R.atualizar(d, 'contratos', c.id, { inquilino_nome: 'Maria Exemplo Silva', inquilino_profissao: 'Engenheira' }, 'ana', 'manhã');
  const manha = d.historico.length - 1;
  R.atualizar(d, 'contratos', c.id, { inquilino_profissao: 'Arquiteta' }, 'ana', 'tarde');
  const tarde = d.historico.length - 1;
  let pode = R.alteracoesDesfaziveis(d);
  assert.ok(pode.has(`${tarde}:inquilino_profissao`));
  assert.ok(!pode.has(`${manha}:inquilino_profissao`), 'a da manhã só depois de desfazer a da tarde');
  assert.ok(pode.has(`${manha}:inquilino_nome`), 'o nome tem a própria fila');
  assert.throws(() => R.desfazerAlteracoes(d, [`${manha}:inquilino_profissao`], 'julio'), /só volta inteira/);
  // a gravação da manhã só volta inteira (nome e profissão juntos, item 39): o nome sozinho também é barrado
  assert.equal(R.gravacaoDesfazivel(d, manha), null);
  assert.throws(() => R.desfazerAlteracoes(d, [`${manha}:inquilino_nome`], 'julio'), /só volta inteira, e "inquilino_profissao" mudou/);
  R.desfazerAlteracoes(d, [`${tarde}:inquilino_profissao`], 'julio');
  assert.deepEqual(R.gravacaoDesfazivel(d, manha), [`${manha}:inquilino_nome`, `${manha}:inquilino_profissao`]);
  assert.equal(c.inquilino_profissao, 'Engenheira');
  pode = R.alteracoesDesfaziveis(d);
  assert.ok(pode.has(`${manha}:inquilino_profissao`));
  assert.ok(!pode.has(`${tarde}:inquilino_profissao`));
  R.desfazerAlteracoes(d, [`${manha}:inquilino_profissao`], 'julio'); // pedir um campo leva a gravação inteira
  assert.equal(c.inquilino_profissao, null, 'voltou ao original (vazio)');
  assert.equal(c.inquilino_nome, 'Maria Exemplo');
  assert.match(d.historico.at(-1).descricao, /^Desfeito pelo administrador \(alteração de ana/);
  assert.equal(R.alteracoesDesfaziveis(d).size, 0);
  // boletos ficam de fora
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.atualizar(d, 'cobrancas', d.cobrancas[0].id, { observacoes: 'x' }, 'ana', 'obs');
  assert.equal(R.alteracoesDesfaziveis(d).size, 0);
});

test('troca de titular: documentos de entrada herdados (nunca pendentes) e aditivo obrigatório', () => {
  const { d, c } = base();
  R.marcarDocumento(d, c.id, 'doc_contrato_em', '2026-06-07', 'julio', 'contrato.pdf');
  const h = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, inquilino_nome: 'Ana Herdeira', contrato_anterior_id: c.id, data_entrada: '2026-11-01', ativo: true }, 'julio');
  assert.equal(R.alertaDocumentosEntrada(h, d), null, 'nada fica pendente no herdeiro');
  assert.equal(R.documentoEntrada(d, h, 'doc_contrato_em').contrato.id, c.id);
  const a = R.alertasContrato(d, h, '2026-11-01').find((x) => x.tipo === 'Aditivo da troca de titular');
  assert.match(a.texto, /continua o de Maria Exemplo: registre o termo aditivo assinado que coloca Ana Herdeira como titular/);
  R.registrarAditivo(d, h.id, { data: '2026-11-01', assunto: 'Troca de titular', arquivo: 'aditivo.pdf' }, 'julio');
  assert.equal(R.alertasContrato(d, h, '2026-11-01').find((x) => x.tipo === 'Aditivo da troca de titular'), undefined);
});

test('cancelar a troca de garantia: o contrato volta à garantia anterior e só a última troca pode ser cancelada', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'Teste', aluguel_inicial: 200000, garantia_tipo: 'Caução', caucao_valor: 540000, caucao_meses: 3, caucao_data: '2025-09-01' }, 'j');
  const t1 = R.trocarGarantia(d, c.id, { data: '2026-01-10', garantia_tipo: 'Fiador' }, 'j');
  const t2 = R.trocarGarantia(d, c.id, { data: '2026-02-10', garantia_tipo: 'Depósito garantia', deposito_valor: 100000 }, 'j');
  assert.throws(() => R.cancelarTrocaGarantia(d, t1.id, 'j'), /mais recente/);
  R.cancelarTrocaGarantia(d, t2.id, 'j');
  assert.equal(c.garantia_tipo, 'Fiador');
  R.cancelarTrocaGarantia(d, t1.id, 'j');
  assert.equal(c.garantia_tipo, 'Caução');
  assert.equal(c.caucao_valor, 540000);
  assert.equal(c.caucao_data, '2025-09-01');
  assert.equal(d.trocas_garantia.length, 0);
});

test('aluguel inicial corrigido no cadastro: reajustes refeitos em cadeia, negociado mantido, caução sugerida acompanha', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'Teste', aluguel_inicial: 100000, desconto_pontualidade_percentual: 10, garantia_tipo: 'Caução', caucao_meses: 3,
    caucao_valor: 270000, caucao_data: '2024-01-01', vigencia_inicio: '2024-01-01', data_entrada: '2024-01-01' }, 'j');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2025-01-01', indice: 'IPCA', percentual: 10, valor_anterior: 100000, valor_novo: 110000 }, 'j');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-01-01', indice: 'Negociado', percentual: 0, valor_anterior: 110000, valor_novo: 250000 }, 'j');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-06-01', indice: 'IPCA', percentual: 4, valor_anterior: 250000, valor_novo: 260000 }, 'j');
  R.atualizar(d, 'contratos', c.id, { aluguel_inicial: 200000 }, 'j');
  assert.equal(R.recalcularCorrecoes(d, c.id, 'j'), 2);
  const [a, b, x] = R.correcoesDo(d, c.id);
  assert.deepEqual([a.valor_anterior, a.valor_novo], [200000, 220000]);
  assert.deepEqual([b.valor_anterior, b.valor_novo], [220000, 250000]); // negociado: valor combinado mantido
  assert.deepEqual([x.valor_anterior, x.valor_novo], [250000, 260000]);
  assert.equal(R.caucaoSugerida(d, c, '2025-06-01'), 3 * (220000 - 22000));
  assert.equal(R.recalcularCorrecoes(d, c.id, 'j'), 0);
});

test('troca de fiador pela troca de garantia: um sai, outro entra, um é corrigido; cancelar desfaz tudo', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'Teste', garantia_tipo: 'Fiador' }, 'j');
  const a = R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'Fiador A' }, 'j');
  const b = R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'Fiador B', telefone: '1' }, 'j');
  const t = R.trocarGarantia(d, c.id, { data: '2026-10-10', garantia_tipo: 'Fiador' }, 'j',
    { saem: [a.id], alterados: [{ id: b.id, nome: 'Fiador B', telefone: '2' }], novos: [{ nome: 'Fiador C' }] });
  assert.equal(a.data_saida, '2026-10-09');
  assert.equal(b.telefone, '2');
  const novo = d.fiadores.find((f) => f.nome === 'Fiador C');
  assert.equal(novo.data_entrada, '2026-10-10');
  assert.deepEqual(R.fiadoresDo(d, c.id, '2026-10-10').map((f) => f.nome).sort(), ['Fiador B', 'Fiador C']);
  R.cancelarTrocaGarantia(d, t.id, 'j');
  assert.equal(a.data_saida, null);
  assert.equal(b.telefone, '1');
  assert.ok(!d.fiadores.some((f) => f.nome === 'Fiador C'));
});

test('troca para garantia sem fiador: os fiadores atuais saem', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'Teste', garantia_tipo: 'Fiador' }, 'j');
  const a = R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'Fiador A' }, 'j');
  R.trocarGarantia(d, c.id, { data: '2026-10-10', garantia_tipo: 'Caução', caucao_valor: 100000 }, 'j', { novos: [{ nome: 'Ignorado' }] });
  assert.equal(a.data_saida, '2026-10-09');
  assert.equal(d.fiadores.length, 1);
});

test('garantia só conta depois de depositada com comprovante (caução atual, aplicação, complemento)', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'Teste', aluguel_inicial: 200000, garantia_tipo: 'Depósito garantia', deposito_valor: 400000, deposito_data: '2026-01-01' }, 'j');
  assert.equal(R.garantiaDepositada(c), false);
  assert.equal(R.situacaoAplicacao(d, c).total, 0, 'sem comprovante: nada a aplicar');
  R.atualizar(d, 'contratos', c.id, { deposito_pago_em: '2026-01-03', comprovante_deposito: 'comprovante-deposito-garantia-2026-01-03.pdf' }, 'j');
  assert.equal(c.deposito_pago_em, '2026-01-03');
  assert.equal(R.garantiaDepositada(c), true);
  assert.equal(R.situacaoAplicacao(d, c).total, 400000);
});

test('pagamento com valor diferente do previsto: NF digitada (diferente da calculada) e justificativa no histórico', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-08', 'julio');
  const cb = d.cobrancas[0];
  const previsto = R.previstoNoPagamento(cb, cb.vencimento);
  // a menos não existe (decisão do dono, 2026-11-20): recusado mesmo com NF e justificativa; a mais segue a divergência
  assert.throws(() => R.registrarPagamento(d, cb.id, cb.vencimento, previsto.valor_devido - 5000, 'julio', { valorNf: 100000, justificativa: 'Pagou sem o IPTU' }),
    (e) => e instanceof C.ErroUsuario && /menor que o devido.*Não existe pagamento em parte: o boleto continua em aberto\. Para quitar, faça um acordo/.test(e.message));
  const recebido = previsto.valor_devido + 5000;
  assert.throws(() => R.registrarPagamento(d, cb.id, cb.vencimento, recebido, 'julio', { valorNf: 100000, justificativa: ' ' }), /justificativa/);
  assert.equal(cb.data_pagamento, null, 'nada salvo enquanto não confere');
  R.registrarPagamento(d, cb.id, cb.vencimento, recebido, 'julio', { valorNf: 100000, justificativa: 'Pagou o IPTU duas vezes' });
  assert.equal(cb.valor_nf, 100000);
  assert.equal(cb.valor_pago, recebido);
  assert.equal(cb.nf_manual, true);
  assert.match(d.historico.at(-1).descricao, /Justificativa: Pagou o IPTU duas vezes/);
  R.estornarPagamento(d, cb.id, 'julio');
  assert.equal(cb.nf_manual, false);
  assert.equal(cb.divergencia, null);
});

test('mensal-009: pago a mais com a NF calculada fica anotado a devolver; devolução fora do extrato', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-08', 'julio');
  const cb = d.cobrancas[0];
  const previsto = R.previstoNoPagamento(cb, cb.vencimento);
  R.registrarPagamento(d, cb.id, cb.vencimento, previsto.valor_devido + 10000, 'julio', { valorNf: previsto.valor_nf, justificativa: '' });
  assert.equal(cb.valor_nf, previsto.valor_nf, 'a NF não muda');
  assert.equal(cb.nf_manual, false);
  assert.equal(R.pagoAMaisDo(cb), 10000, 'R$ 100,00 a devolver');
  assert.match(d.historico.at(-1).descricao, /R\$ 100,00 a devolver ao inquilino/);
  assert.throws(() => R.marcarDevolvidoAMao(d, cb.id, '2026-01-01', 'julio'), /antes do pagamento/);
  assert.equal(R.marcarDevolvidoAMao(d, cb.id, cb.vencimento, 'julio'), 10000);
  assert.equal(R.pagoAMaisDo(cb), 0);
  assert.equal(cb.valor_devolvido, 10000);
  assert.throws(() => R.marcarDevolvidoAMao(d, cb.id, cb.vencimento, 'julio'), /não tem valor a devolver/);
  // sem informar a NF (ex.: confirmação que não passa pela tela): também anota
  R.gerarCobrancas(d, '2026-09', 'julio');
  const cb2 = d.cobrancas.find((x) => x.competencia === '2026-09');
  const p2 = R.previstoNoPagamento(cb2, cb2.vencimento);
  R.registrarPagamento(d, cb2.id, cb2.vencimento, p2.valor_devido + 5000, 'julio');
  assert.equal(R.pagoAMaisDo(cb2), 5000);
  assert.equal(cb2.valor_a_mais, 5000);
});

test('termo aditivo gerado: aguarda assinatura sem marcar "possui termo aditivo"; altera e assina', () => {
  const { d, c } = base();
  const dia = c.dia_vencimento;
  assert.throws(() => R.salvarAditivoVencimento(d, c.id, { data: '2026-11-05', dia_novo: String(dia || 10), mes: '2026-12', texto: 'x' }, 'julio'), /já é no dia/);
  assert.throws(() => R.salvarAditivoVencimento(d, c.id, { data: '2026-11-05', dia_novo: '40', mes: '2026-12', texto: 'x' }, 'julio'), /de 1 a 31/);
  const a = R.salvarAditivoVencimento(d, c.id, { data: '2026-11-05', dia_novo: '31', mes: '2027-02', texto: 'texto' }, 'julio');
  assert.equal(a.primeiro_vencimento, '2027-02-28', 'dia que não existe no mês vira o último dia');
  assert.equal(R.aditivosDo(d, c.id).length, 0);
  assert.equal(R.aditivosAguardando(d, c.id).length, 1);
  assert.equal(c.possui_aditivos, undefined);
  R.salvarAditivoVencimento(d, c.id, { data: '2026-11-06', dia_novo: '15', mes: '2026-12', texto: 'texto novo' }, 'julio', a.id);
  assert.equal(a.texto, 'texto novo');
  assert.match(a.assunto, /dia 15, a partir de 15\/12\/2026/);
  assert.throws(() => R.assinarAditivo(d, a.id, { data: '2026-11-10' }, 'julio'), /Anexe/);
  R.assinarAditivo(d, a.id, { data: '2026-11-10', arquivo: 'termo.pdf' }, 'julio');
  assert.equal(c.possui_aditivos, true);
  assert.equal(R.aditivosDo(d, c.id).length, 1);
  assert.equal(c.dia_vencimento, 15, 'assinado: o cadastro passa ao dia novo');
  assert.throws(() => R.salvarAditivoVencimento(d, c.id, { data: '2026-11-06', dia_novo: '16', mes: '2026-12', texto: 't' }, 'julio', a.id), /já foi assinado/);
  R.normalizar(d);
  assert.equal(c.possui_aditivos, true);
});

test('termo aditivo de vencimento assinado: boletos em aberto a partir do 1º vencimento mudam de dia; pagos e anteriores ficam', () => {
  const { d, c } = base();
  c.dia_vencimento = 10;
  c.cobranca_mes_seguinte = true;
  for (const m of ['2026-09', '2026-10', '2026-11', '2026-12']) R.gerarCobrancas(d, m, 'julio');
  const doMes = (m) => R.boletoDoMes(d, c.id, m);
  R.registrarPagamento(d, doMes('2026-09').id, '2026-10-10', R.previstoNoPagamento(doMes('2026-09'), '2026-10-10').valor_devido, 'julio');
  const a = R.salvarAditivoVencimento(d, c.id, { data: '2026-11-05', dia_novo: '15', mes: '2026-12', texto: 'texto' }, 'julio');
  assert.equal(doMes('2026-11').vencimento, '2026-12-10', 'antes de assinar nada muda');
  R.assinarAditivo(d, a.id, { data: '2026-11-10', arquivo: 'termo.pdf' }, 'julio');
  assert.equal(c.dia_vencimento, 15);
  assert.equal(doMes('2026-09').vencimento, '2026-10-10', 'pago fica');
  assert.equal(doMes('2026-10').vencimento, '2026-11-10', 'vence antes do 1º vencimento: fica');
  assert.equal(doMes('2026-11').vencimento, '2026-12-15');
  assert.equal(doMes('2026-12').vencimento, '2027-01-15');
  R.gerarCobrancas(d, '2027-01', 'julio');
  assert.equal(doMes('2027-01').vencimento, '2027-02-15', 'boleto novo já no dia novo');
  assert.equal(R.vencimentoDoContrato(d, c, '2026-10'), '2026-11-10', 'mês antes do termo continua no dia antigo');
});

test('termo aditivo perdido: vale como assinado (sem alerta, "possui termo aditivo", dia novo) e dá para desfazer', () => {
  const { d, c } = base();
  c.dia_vencimento = 10;
  c.cobranca_mes_seguinte = true;
  for (const m of ['2026-11', '2026-12']) R.gerarCobrancas(d, m, 'julio');
  const doMes = (m) => R.boletoDoMes(d, c.id, m);
  const a = R.salvarAditivoVencimento(d, c.id, { data: '2026-09-10', dia_novo: '15', mes: '2026-12', texto: 'texto' }, 'julio');
  const tipos = () => R.alertasContrato(d, c, '2026-11-06').map((x) => x.tipo);
  assert.ok(tipos().includes('Aditivo aguardando assinatura'));
  R.marcarAditivoPerdido(d, a.id, '2026-11-06', 'julio');
  assert.ok(!tipos().includes('Aditivo aguardando assinatura'), 'perdido: some o alerta');
  assert.equal(R.aditivosAguardando(d, c.id).length, 0);
  assert.equal(R.aditivosValidos(d, c.id).length, 1);
  assert.equal(R.aditivosDo(d, c.id).length, 0, 'sem arquivo');
  assert.equal(c.possui_aditivos, true);
  assert.equal(c.dia_vencimento, 15, 'a troca do dia passa a valer');
  assert.equal(doMes('2026-11').vencimento, '2026-12-15');
  R.normalizar(d);
  assert.equal(c.possui_aditivos, true, 'normalizar mantém a marca');
  R.marcarAditivoPerdido(d, a.id, null, 'julio');
  assert.equal(R.aditivosAguardando(d, c.id).length, 1, 'desfeito: volta a aguardar assinatura');
  assert.equal(c.possui_aditivos, false);
  // achou o papel: assinar tira o registro de perda
  R.marcarAditivoPerdido(d, a.id, '2026-11-06', 'julio');
  R.assinarAditivo(d, a.id, { data: '2026-11-07', arquivo: 'termo.pdf' }, 'julio');
  assert.equal(a.perdido_em, null);
  assert.throws(() => R.marcarAditivoPerdido(d, a.id, '2026-11-08', 'julio'), /já tem o arquivo/);
});

test('termo aditivo perdido: operador aguarda o administrador; termo antigo registrado sem arquivo', () => {
  const { d, c } = base();
  const a = R.salvarAditivoVencimento(d, c.id, { data: '2026-09-10', dia_novo: '20', mes: '2026-12', texto: 'texto' }, 'julio');
  R.marcarAditivoPerdido(d, a.id, '2026-11-06', 'ana', false);
  const alerta = () => R.alertasContrato(d, c, '2026-11-06').find((x) => x.tipo === 'Documento perdido a confirmar');
  assert.match(alerta().texto, /termo aditivo de 10\/09\/2026 .* registrado como perdido por ana em 06\/11\/2026/);
  R.analisarAditivoPerdido(d, a.id, false, 'julio');
  assert.equal(alerta(), undefined);
  assert.equal(R.aditivosAguardando(d, c.id).length, 1, 'recusado: volta a aguardar assinatura');
  R.marcarAditivoPerdido(d, a.id, '2026-11-06', 'ana', false);
  R.analisarAditivoPerdido(d, a.id, true, 'julio');
  assert.equal(alerta(), undefined);
  assert.equal(a.perdido_em, '2026-11-06', 'confirmado: continua perdido');
  // termo antigo: data e assunto, sem arquivo
  assert.throws(() => R.registrarAditivo(d, c.id, { data: '2024-03-01', assunto: 'Troca de garantia' }, 'julio'), /Anexe/);
  const v = R.registrarAditivo(d, c.id, { data: '2024-03-01', assunto: 'Troca de garantia', perdido: true }, 'julio', true, '2026-11-06');
  assert.equal(v.perdido_em, '2026-11-06');
  assert.equal(v.arquivo, null);
  assert.equal(R.aditivosValidos(d, c.id).length, 2);
});

test('termo aditivo perdido pelo operador: a troca do dia só vale depois da confirmação do administrador', () => {
  const { d, c } = base();
  c.dia_vencimento = 10;
  c.cobranca_mes_seguinte = true;
  for (const m of ['2026-11', '2026-12']) R.gerarCobrancas(d, m, 'julio');
  const a = R.salvarAditivoVencimento(d, c.id, { data: '2026-09-10', dia_novo: '15', mes: '2026-12', texto: 'texto' }, 'julio');
  R.marcarAditivoPerdido(d, a.id, '2026-11-06', 'ana', false);
  assert.equal(c.dia_vencimento, 10, 'pendente: o dia não muda');
  assert.equal(R.boletoDoMes(d, c.id, '2026-11').vencimento, '2026-12-10');
  R.analisarAditivoPerdido(d, a.id, false, 'julio');
  assert.equal(c.dia_vencimento, 10, 'recusado: nada mudou');
  R.marcarAditivoPerdido(d, a.id, '2026-11-06', 'ana', false);
  R.analisarAditivoPerdido(d, a.id, true, 'julio');
  assert.equal(c.dia_vencimento, 15, 'confirmado: o dia muda');
  assert.equal(R.boletoDoMes(d, c.id, '2026-11').vencimento, '2026-12-15');
});

test('termo aditivo perdido: o da troca de titular não pode, e o perdido não vale como termo da troca', () => {
  const { d, c } = base();
  const h = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, inquilino_nome: 'Ana Herdeira', contrato_anterior_id: c.id, data_entrada: '2026-12-01', ativo: true }, 'julio');
  const t = R.salvarAditivoTroca(d, h.id, { data: '2026-11-06', texto: 'texto' }, 'julio');
  assert.throws(() => R.marcarAditivoPerdido(d, t.id, '2026-11-06', 'julio'), /troca de titular não pode/);
  R.registrarAditivo(d, h.id, { data: '2026-11-06', assunto: 'Outro', perdido: true }, 'julio');
  assert.equal(R.trocaAguardaAditivo(d, h), true, 'continua exigindo o termo assinado');
  assert.ok(R.alertasContrato(d, h, '2026-11-06').some((x) => x.tipo === 'Aditivo da troca de titular'));
});

test('reserva já abatida em aluguel antigo (fora do sistema): sai dos boletos em aberto; excluir o registro devolve', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-06', 'julio');
  const cb = d.cobrancas[0];
  assert.equal(cb.reserva_utilizada, 50000);
  assert.throws(() => R.marcarReservaAbatida(d, c.id, { competencia: '2024-03', valor: 60000 }, 'julio'), /não pode passar de R\$ 500,00/);
  assert.throws(() => R.marcarReservaAbatida(d, c.id, { competencia: '', valor: 50000 }, 'julio'), /mês/);
  assert.equal(R.marcarReservaAbatida(d, c.id, { competencia: '2024-03', valor: 50000 }, 'julio'), 1);
  assert.equal(cb.reserva_utilizada, 0, 'saiu do boleto em aberto');
  assert.equal(R.saldoReserva(d, c), 0);
  assert.equal(R.alertaReservaParada(d, c), null);
  R.gerarCobrancas(d, '2026-07', 'julio');
  assert.equal(d.cobrancas[1].reserva_utilizada, 0, 'boleto novo também não usa');
  assert.equal(R.desmarcarReservaAbatida(d, c.id, 'julio'), 1);
  assert.equal(cb.reserva_utilizada, 50000, 'volta para o mês marcado');
  assert.equal(c.reserva_abatida_comp, null);
});

test('caução em depósitos de valores diferentes: o primeiro valor é o do contrato; os reajustes viram complemento depois', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_meses: 2, caucao_data: '2026-06-07' });
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-08-07', indice: 'Negociado', valor_anterior: 135000, valor_novo: 200000, percentual: 0 }, 'julio');
  let s = R.garantiaADepositar(d, c, 'caucao', '2026-10-01');
  assert.equal(s.necessaria, 300000, 'antes de registrada: só a caução do contrato');
  assert.equal(s.corrigida, 360000, 'informa o que vai faltar pelos reajustes (2 × R$ 1.800,00)');
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-01', valor: 200000, arquivo: 'a.pdf' }, 'julio');
  s = R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-15', valor: 50000 }, 'julio');
  assert.equal(s.falta, 50000);
  assert.equal(R.garantiaDepositada(c), false);
  assert.match(R.comprovantesPendentes(d, { ...c, doc_contrato_em: '2026-06-01' }).find((x) => x.campo === 'comprovante_caucao').texto, /falta depositar/);
  const ultimo = R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-10-01', valor: 50000, arquivo: 'c.pdf' }, 'julio');
  assert.equal(ultimo.completou, true);
  assert.equal(R.garantiaDepositada(c), true);
  assert.equal(c.caucao_pago_em, '2026-10-01');
  assert.equal(R.valorGarantia(d, c), 300000);
  assert.equal(R.garantiaADepositar(d, c, 'caucao', '2026-10-01').falta, 60000, 'agora o complemento dos reajustes');
  // complemento por depósito
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-10-05', valor: 60000 }, 'julio');
  assert.equal(R.valorGarantia(d, c), 360000);
  assert.throws(() => R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-10-06', valor: 1 }, 'julio'), /completa/);
  // excluir um depósito do valor inicial: volta a faltar
  R.excluir(d, 'depositos_garantia', ultimo.deposito.id, 'julio');
  R.acertarGarantiaDepositada(d, c.id, 'caucao', 'julio');
  assert.equal(R.garantiaDepositada(c), false);
  // nova troca de garantia: os depósitos anteriores são da garantia antiga
  R.trocarGarantia(d, c.id, { data: '2026-10-10', garantia_tipo: 'Caução', caucao_valor: 360000, caucao_meses: 2, caucao_data: '2026-10-10' }, 'julio');
  assert.equal(R.garantiaADepositar(d, c, 'caucao').depositado, 0);
});

test('"×" apaga só o anexo e "Editar" do depósito confere a soma de novo', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2026-06-07', comprovante_reserva: 'reserva.pdf', reserva_valor: 50000 });
  // reserva: sai só o arquivo (o valor continua)
  R.removerAnexo(d, 'contratos', c.id, 'comprovante_reserva', 'julio');
  assert.equal(c.comprovante_reserva, null);
  assert.equal(c.reserva_valor, 50000);
  assert.throws(() => R.removerAnexo(d, 'contratos', c.id, 'comprovante_caucao', 'julio'), /não pode/);
  // caução em dois depósitos: o contrato guarda a cópia do comprovante do último
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-01', valor: 200000, arquivo: 'a.pdf' }, 'julio');
  const { deposito } = R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-15', valor: 100000, arquivo: 'b.pdf' }, 'julio');
  assert.equal(c.comprovante_caucao, 'b.pdf');
  R.removerAnexo(d, 'depositos_garantia', deposito.id, 'comprovante', 'julio');
  assert.equal(R.buscar(d, 'depositos_garantia', deposito.id).valor, 100000, 'o depósito continua');
  assert.equal(c.comprovante_caucao, null, 'a cópia no contrato também sai');
  assert.equal(R.garantiaDepositada(c), true, 'a caução continua registrada');
  // editar: R$ 1.000,00 → R$ 500,00 deixa de cobrir R$ 3.000,00; volta para R$ 1.000,00 e completa de novo
  R.editarDepositoGarantia(d, deposito.id, { data: '2026-09-16', valor: 50000 }, 'julio');
  assert.equal(R.garantiaDepositada(c), false);
  R.editarDepositoGarantia(d, deposito.id, { data: '2026-09-16', valor: 100000 }, 'julio');
  assert.equal(R.garantiaDepositada(c), true);
  assert.equal(c.caucao_pago_em, '2026-09-16');
  // documento assinado: o arquivo sai, continua assinado; termo aditivo volta a aguardar assinatura
  Object.assign(c, { doc_contrato_em: '2026-06-01', doc_contrato_arquivo: 'contrato.pdf' });
  R.arquivoDocumento(d, c.id, 'doc_contrato_em', null, 'julio');
  assert.equal(c.doc_contrato_em, '2026-06-01');
  assert.equal(c.doc_contrato_arquivo, null);
  R.arquivoDocumento(d, c.id, 'doc_contrato_em', 'contrato-certo.pdf', 'julio');
  assert.equal(c.doc_contrato_arquivo, 'contrato-certo.pdf');
  const a = R.registrarAditivo(d, c.id, { data: '2026-10-01', assunto: 'Troca do vencimento', arquivo: 'aditivo.pdf' }, 'julio');
  R.removerArquivoAditivo(d, a.id, 'julio');
  assert.equal(R.aditivosDo(d, c.id).length, 0);
  assert.equal(R.aditivosAguardando(d, c.id).length, 1);
  assert.equal(c.possui_aditivos, false);
});

test('arquivos anexados que os lançamentos usam (para apagar o anexo junto com o lançamento)', () => {
  const { d, c, loja } = base();
  Object.assign(c, { comprovante_reserva: 'comprovante-reserva.pdf', doc_contrato_arquivo: 'contrato.pdf', doc_vistoria_parcial: { arquivo: 'vistoria-parcial.pdf' } });
  R.registrarAditivo(d, c.id, { data: '2026-10-01', assunto: 'Troca do vencimento', arquivo: 'aditivo.pdf' }, 'julio');
  R.inserir(d, 'vistorias', { contrato_id: c.id, tipo: 'Entrada', data: '2026-06-07', fotos: { fachada: 'vistoria-entrada-2026-06-07-fachada.jpg' } }, 'julio');
  R.inserir(d, 'seguros', { contrato_id: c.id, imovel_id: loja.id, arquivo_apolice: 'apolice-1.pdf', outros_arquivos: ['seguro-1-a.pdf'] }, 'julio');
  const lista = () => R.arquivosReferenciados(d).map((a) => `${a.escopo}:${a.nome}`).sort();
  assert.deepEqual(lista(), ['aditivos:aditivo.pdf', 'assinados:contrato.pdf', 'assinados:vistoria-parcial.pdf', 'contrato:comprovante-reserva.pdf',
    'contrato:vistoria-entrada-2026-06-07-fachada.jpg', 'seguro:apolice-1.pdf', 'seguro:seguro-1-a.pdf']);
  R.excluir(d, 'aditivos', d.aditivos[0].id, 'julio');
  assert.equal(lista().includes('aditivos:aditivo.pdf'), false, 'excluído o aditivo, o arquivo fica sem uso');
});

test('aplicação da garantia na conta de outra pessoa: soma no aplicado e a devolução sai de onde foi depositada, na proporção', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 540000, comprovante_caucao: 'c.pdf' });
  const ank = d.emitentes[0];
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: ank.id, data: '2023-05-10', valor: 300000 }, 'julio');
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: null, recebedor: 'Maria Silva (PF)', data: '2023-05-10', valor: 240000 }, 'julio');
  const s = R.situacaoAplicacao(d, c);
  assert.equal(s.ok, true);
  assert.deepEqual(s.linhas.map((l) => [l.emitente.nome, l.aplicado, !!l.emitente.pessoa]), [[ank.nome, 300000, false], ['Maria Silva (PF)', 240000, true]]);
  assert.deepEqual(R.recebedoresUsados(d), ['Maria Silva (PF)']);
  assert.deepEqual(R.devolucaoPorRecebedor(d, c, 594000).map((x) => [x.nome, x.valor]), [[ank.nome, 330000], ['Maria Silva (PF)', 264000]]);
});

test('garantias por empresa: quanto tem em cada empresa, de quem é, datas; devolvida sai da lista', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 540000, caucao_pago_em: '2025-01-10', comprovante_caucao: 'c.pdf' });
  const ank = d.emitentes[0];
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: ank.id, data: '2025-01-12', valor: 300000 }, 'julio');
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: null, recebedor: 'Maria Silva (PF)', data: '2025-01-12', valor: 200000 }, 'julio');
  let g = R.garantiasPorEmpresa(d);
  assert.deepEqual(g.lugares.map((l) => [l.nome, l.total, l.pessoa]), [[ank.nome, 300000, false], ['Maria Silva (PF)', 200000, true]]);
  assert.equal(g.lugares[0].itens[0].contrato.id, c.id);
  assert.deepEqual(g.lugares[0].itens[0].movimentos, [{ data: '2025-01-10', valor: 540000 }]);
  assert.deepEqual(g.semAplicar.map((x) => [x.contrato.id, x.falta]), [[c.id, 40000]]);
  assert.equal(g.aplicado, 500000);
  assert.equal(g.total, 540000);
  // devolvida na saída: não está mais com a empresa
  R.encerrarContrato(d, c.id, { data_saida: '2027-12-31', garantia_valor: 540000, indice_percentual: 0, debitos: 0, leitura_agua: '1', leitura_energia: '1' }, 'julio');
  R.marcarGarantiaDevolvida(d, R.encerramentoDo(d, c.id).id, '2028-01-05', 'julio');
  g = R.garantiasPorEmpresa(d);
  assert.equal(g.lugares.length, 0);
  assert.equal(g.semAplicar.length, 0);
});

test('remover o comprovante do depósito da caução: só sem correções; em depósitos, sai o último', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2026-06-07', caucao_pago_em: '2026-06-07', comprovante_caucao: 'a.pdf' });
  const cg = R.inserir(d, 'correcoes_garantia', { contrato_id: c.id, data: '2026-08-01', valor_novo: 320000, complemento: 20000 }, 'julio');
  assert.equal(R.podeRemoverComprovanteGarantia(d, c, 'caucao'), false);
  assert.throws(() => R.removerComprovanteGarantia(d, c.id, 'caucao', 'julio'), /correções/);
  R.excluir(d, 'correcoes_garantia', cg.id, 'julio');
  R.removerComprovanteGarantia(d, c.id, 'caucao', 'julio');
  assert.equal(R.garantiaDepositada(c), false);
  assert.equal(c.caucao_pago_em, null);
  // paga em depósitos
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-07', valor: 200000, arquivo: 'b.pdf' }, 'julio');
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-20', valor: 100000, arquivo: 'c.pdf' }, 'julio');
  assert.equal(R.garantiaDepositada(c), true);
  R.removerComprovanteGarantia(d, c.id, 'caucao', 'julio');
  assert.equal(R.garantiaDepositada(c), false);
  assert.deepEqual(R.depositosGarantiaDo(d, c, 'caucao').map((x) => x.comprovante), ['b.pdf']);
});

test('depósito da caução sem comprovante: registra com data e valor, conta na soma e fica o aviso até anexar', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2026-06-07', doc_contrato_em: '2026-06-01' });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-10', valor: 100000 }, 'julio');
  const ultimo = R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-20', valor: 200000, arquivo: 'b.pdf' }, 'julio');
  assert.equal(ultimo.falta, 0);
  assert.equal(R.garantiaDepositada(c), true, 'registrada mesmo com um comprovante faltando');
  const pend = R.comprovantesPendentes(d, c).filter((x) => x.tabela === 'depositos_garantia');
  assert.deepEqual(pend.map((x) => [x.texto, x.valor, x.tabela]), [['depósito da caução', 100000, 'depositos_garantia']]);
  R.anexarComprovante(d, 'depositos_garantia', pend[0].id, 'comprovante', 'a.pdf', 'julio');
  assert.equal(R.comprovantesPendentes(d, c).filter((x) => x.tabela === 'depositos_garantia').length, 0);
  // troca de garantia: a marca de "registrada em depósitos" não passa para a nova
  R.trocarGarantia(d, c.id, { data: '2026-10-10', garantia_tipo: 'Caução', caucao_valor: 360000, caucao_data: '2026-10-10' }, 'julio');
  assert.equal(R.garantiaDepositada(c), false);
});

test('caução ainda não depositada inteira: aplicação conta o já depositado; correção feita antes conta depois de registrada', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 400000, caucao_data: '2026-06-07' });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-10', valor: 150000 }, 'julio');
  assert.equal(R.situacaoAplicacao(d, c).total, 150000);
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: d.emitentes[0].id, data: '2026-06-11', valor: 150000 }, 'julio');
  assert.equal(R.situacaoAplicacao(d, c).ok, true);
  R.inserir(d, 'correcoes_garantia', { contrato_id: c.id, data: '2026-07-01', valor_anterior: 400000, valor_novo: 420000, complemento: 20000 }, 'julio');
  assert.equal(R.garantiaADepositar(d, c, 'caucao').falta, 250000, 'a correção não muda o valor inicial a depositar');
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-07-10', valor: 250000 }, 'julio');
  assert.equal(R.garantiaDepositada(c), true);
  assert.equal(R.valorGarantia(d, c), 420000, 'caução atual = valor corrigido (o complemento da correção conta)');
});

test('dados antigos: depósitos que já cobrem a caução do contrato ficam registrados na rotina de abertura (não mais em normalizar)', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2026-06-07' });
  R.inserir(d, 'depositos_garantia', { contrato_id: c.id, qual: 'caucao', troca_id: null, data: '2026-06-08', valor: 300000, comprovante: 'a.pdf' }, 'julio');
  assert.equal(R.garantiaDepositada(c), false);
  R.normalizar(d);
  assert.equal(R.garantiaDepositada(c), false, 'normalizar só migra (C9)');
  R.rotinaDeAbertura(d, 'julio');
  assert.equal(R.garantiaDepositada(c), true);
  assert.equal(c.caucao_pago_em, '2026-06-08');
});

test('caução inicial já depositada e aluguel reajustado: registra depósitos para completar (sem travar) e a caução atual soma', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_meses: 2, caucao_data: '2026-06-07', caucao_pago_em: '2026-06-07', comprovante_caucao: 'inicial.pdf' });
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-08-07', indice: 'Negociado', valor_anterior: 135000, valor_novo: 150000, percentual: 0 }, 'julio');
  let s = R.garantiaADepositar(d, c, 'caucao', '2026-10-01');
  assert.equal(s.necessaria, 270000, '2 × R$ 1.350,00');
  assert.equal(s.depositado, 243000);
  assert.equal(s.falta, 27000);
  const x = R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-01', valor: 15000 }, 'julio');
  assert.equal(x.deposito.complementar, true);
  assert.equal(R.valorGarantia(d, c), 258000);
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-10', valor: 12000, arquivo: 'b.pdf' }, 'julio');
  s = R.garantiaADepositar(d, c, 'caucao', '2026-10-01');
  assert.equal(s.falta, 0);
  assert.equal(R.valorGarantia(d, c), 270000);
  assert.equal(R.situacaoAplicacao(d, c).total, 270000);
  assert.throws(() => R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-09-11', valor: 1 }, 'julio'), /completa/);
  // excluir um depósito para completar não desfaz a caução registrada
  R.excluir(d, 'depositos_garantia', x.deposito.id, 'julio');
  assert.equal(R.garantiaDepositada(c), true);
  assert.equal(R.valorGarantia(d, c), 255000);
});

test('troca de titular: fim do vínculo do anterior na véspera (não é saída), sem lembrete de titularidade de volta', () => {
  const { d, c } = base();
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Novo Titular', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01' }, 'julio');
  R.encerrarVinculoPorContinuacao(d, c.id, '2026-10-01', novo.inquilino_nome, 'julio');
  assert.equal(c.data_saida, '2026-09-30');
  assert.equal(R.fimDeVinculo(d, c), true);
  assert.equal(R.continuadoPor(d, c).id, novo.id);
  assert.equal(R.alertaTitularidade(d, c, '2026-10-05'), null);
  assert.equal(R.contratoAtivo(c, '2026-10-01'), false);
  assert.equal(R.fimDeVinculo(d, novo), false);
});

test('herança do contrato: correções, data-base do reajuste, caução com depósitos e aplicações e boletos a partir da troca', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_meses: 2, caucao_data: '2026-06-07', vigencia_inicio: '2026-06-07' });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-08', valor: 243000, arquivo: 'cau.pdf' }, 'julio');
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: d.emitentes[0].id, data: '2026-06-09', valor: 243000, comprovante: 'apl.pdf' }, 'julio');
  for (const comp of ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']) R.gerarCobrancas(d, comp, 'julio');
  const pago = R.boletoDoMes(d, c.id, '2026-11');
  R.registrarPagamento(d, pago.id, '2026-12-05', null, 'julio'); // pago, ainda sem NF
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Novo Titular', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01',
    garantia_tipo: 'Caução', comprovante_caucao: null, caucao_por_depositos: null, aluguel_inicial: 135000 }, 'julio');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-10-07', indice: 'Negociado', valor_anterior: 135000, valor_novo: 140000, percentual: 0 }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  const r = R.transferirHeranca(d, novo.id, 'julio');
  assert.equal(c.data_saida, '2026-09-30', 'fim do vínculo');
  assert.equal(novo.data_base_correcao, '2026-06-07', 'reajuste no aniversário do contrato original');
  assert.equal(r.correcoes, 1);
  assert.equal(R.aluguelAtual(d, novo, '2026-12-01'), 140000);
  assert.equal(r.garantia, true);
  assert.equal(R.garantiaDepositada(novo), true);
  assert.equal(R.valorGarantia(d, novo), 243000);
  assert.equal(R.situacaoAplicacao(d, novo).ok, true);
  assert.deepEqual(r.arquivos.sort(), ['apl.pdf'], 'o comprovante da caução fica na pasta de quem pagou');
  assert.equal(c.garantia_transferida_para, novo.id);
  // o anterior continua com o comprovante, a data paga e o depósito; o novo mostra a caução herdada, apontando para lá
  assert.equal(c.comprovante_caucao, 'cau.pdf');
  assert.equal(c.caucao_pago_em, '2026-06-08');
  assert.equal(R.depositosGarantiaDo(d, c, 'caucao').length, 1);
  assert.equal(novo.comprovante_caucao, 'cau.pdf');
  assert.equal(novo.comprovante_caucao_contrato, c.id);
  assert.equal(novo.caucao_pago_em, '2026-06-08');
  assert.equal(R.pagadorDaGarantia(d, novo, 'caucao').id, c.id);
  assert.equal(R.boletoDoMes(d, novo.id, '2026-10').contrato_id, novo.id, 'boleto em aberto de outubro passa');
  assert.equal(R.boletoDoMes(d, novo.id, '2026-11').id, pago.id, 'pago sem NF também passa (NF sai no nome do novo)');
  assert.equal(R.boletoDoMes(d, c.id, '2026-09').contrato_id, c.id, 'setembro fica com o anterior');
  assert.equal(R.transferirHeranca(d, novo.id, 'julio'), null, 'só uma vez');
});

test('troca de titular com garantia nova: a caução fica com o anterior para devolver (corrigida, menos débitos) e o novo presta a sua', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_meses: 2, caucao_data: '2026-06-07' });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-08', valor: 243000, arquivo: 'cau.pdf' }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Novo Titular', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01',
    garantia_tipo: 'Fiador', caucao_valor: null, comprovante_caucao: null, caucao_por_depositos: null, garantia_na_troca: 'nova' }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  const r = R.transferirHeranca(d, novo.id, 'julio');
  assert.equal(r.garantia, false, 'a garantia não passa');
  assert.equal(c.garantia_transferida_para, undefined);
  assert.equal(R.garantiaHerdada(d, novo), false);
  assert.equal(R.valorGarantia(d, c), 243000, 'depósito e comprovante ficam com o anterior');
  assert.equal(R.herancaIncompleta(d, novo), null, 'não é herança incompleta');
  assert.equal(R.devolucaoGarantiaPendente(d, c).valor, 243000);
  assert.equal(R.alertaDevolucaoGarantia(d, c, '2026-09-20'), null, 'antes da troca, nada');
  assert.equal(R.alertaDevolucaoGarantia(d, c, '2026-10-05').tipo, 'Devolver garantia');
  assert.ok(R.todosAlertas(d, '2026-10-05').some((a) => a.tipo === 'Devolver garantia' && a.contrato_id === c.id), 'no Painel, mesmo sem vínculo');
  // R$ 2.430,00 + 1,5% = R$ 2.466,45; débito R$ 100,00 → devolve R$ 2.366,45
  const dev = R.salvarDevolucaoGarantia(d, c.id, { data: '2026-10-10', garantia_valor: 243000, indice_percentual: 1.5, debitos: 10000, comprovante: null }, 'julio');
  assert.equal(dev.garantia_corrigida, 246645);
  assert.equal(dev.saldo, 236645);
  assert.equal(R.devolucaoGarantiaPendente(d, c), null);
  assert.equal(R.alertaDevolucaoGarantia(d, c, '2026-10-12').tipo, 'Comprovante a buscar no banco');
  assert.ok(R.comprovantesPendentes(d, c).some((x) => x.tabela === 'devolucoes_garantia' && x.valor === 236645));
  assert.throws(() => R.salvarDevolucaoGarantia(d, c.id, { data: '2026-10-10', garantia_valor: 1 }, 'julio'), /já foi registrada/);
  R.anexarComprovante(d, 'devolucoes_garantia', dev.id, 'comprovante', 'comprovante-devolucao-garantia-2026-10-10.pdf', 'julio');
  assert.equal(R.alertaDevolucaoGarantia(d, c, '2026-10-12'), null);
  assert.ok(R.arquivosReferenciados(d).some((a) => a.nome === 'comprovante-devolucao-garantia-2026-10-10.pdf' && a.id === c.id));
  // edição recalcula
  assert.equal(R.salvarDevolucaoGarantia(d, c.id, { ...dev, debitos: 0 }, 'julio', dev.id).saldo, 246645);
  // garantia que continua (padrão, também nas trocas antigas): não há devolução
  const { d: d2, c: c2 } = base();
  const { id: id2, ...resto2 } = c2;
  R.inserir(d2, 'contratos', { ...resto2, contrato_anterior_id: c2.id, data_entrada: '2026-10-01' }, 'julio');
  assert.throws(() => R.salvarDevolucaoGarantia(d2, c2.id, { data: '2026-10-10', garantia_valor: 1 }, 'julio'), /continua com o novo titular/);
});

test('garantia herdada: aplicação lançada depois no contrato anterior passa ao novo titular, com o comprovante', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_meses: 2, caucao_data: '2026-06-07' });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-08', valor: 243000, arquivo: 'cau.pdf' }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Novo Titular', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01',
    comprovante_caucao: null, caucao_por_depositos: null }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  assert.equal(R.transferirHeranca(d, novo.id, 'julio').garantia, true);
  assert.equal(R.herancaIncompleta(d, novo), null, 'herança completa');
  // aplicação lançada pela página do titular anterior, depois da troca
  const apl = R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: d.emitentes[0].id, data: '2026-10-20', valor: 243000, comprovante: 'comprovante-aplicacao-garantia-2026-10-20.pdf' }, 'julio');
  assert.equal(R.situacaoAplicacao(d, novo).ok, false, 'o novo não vê a aplicação');
  assert.equal(R.herancaIncompleta(d, novo).lancamentos, 1);
  const r = R.completarHeranca(d, novo.id, 'julio');
  assert.equal(r.aplicacoes, 1);
  assert.deepEqual(r.arquivos, ['comprovante-aplicacao-garantia-2026-10-20.pdf'], 'o comprovante muda para a pasta do novo');
  assert.equal(R.buscar(d, 'aplicacoes', apl.id).contrato_id, novo.id);
  assert.equal(R.situacaoAplicacao(d, novo).ok, true, '100% aplicado no novo');
  assert.equal(R.herancaIncompleta(d, novo), null, 'só uma vez');
});

test('quem saiu fica inativo quando o boleto do último mês já existe; herdeiro não vê reajuste de antes da entrada', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-06', 'julio');
  c.data_saida = '2026-07-15';
  assert.equal(R.desativarSeSaiu(d, c, null, '2026-08-01'), false, 'falta o boleto de julho (proporcional)');
  R.gerarCobrancas(d, '2026-07', 'julio');
  assert.equal(R.desativarSeSaiu(d, c, 'julio', '2026-08-01'), true);
  assert.equal(c.ativo, false);
  const { d: d2, c: ant } = base();
  Object.assign(ant, { vigencia_inicio: '2025-02-01', data_entrada: '2025-02-01' });
  R.inserir(d2, 'correcoes', { contrato_id: ant.id, data_vigencia: '2026-02-01', indice: 'IPCA', valor_anterior: 135000, valor_novo: 140000, percentual: 3.7 }, 'julio');
  const { id, ...resto } = ant;
  const novo = R.inserir(d2, 'contratos', { ...resto, inquilino_nome: 'Novo', contrato_anterior_id: ant.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', data_base_correcao: '2025-02-01' }, 'julio');
  assert.equal(R.reajustePendente(d2, novo, '2026-11-01'), null, 'o de 02/2026 foi do anterior');
  assert.equal(R.reajustePendente(d2, novo, '2027-01-20').competencia, '2027-02', 'o próximo é no aniversário do contrato original');
});

test('herança: a reserva é de quem sai e não passa ao novo titular (24/11/2026); bonificado nas condições', () => {
  const { d, c } = base(); // reserva de R$ 500,00, aluguel R$ 1.350,00 com 10% de bonificação
  R.gerarCobrancas(d, '2026-06', 'julio'); // o 1º aluguel do anterior usa a reserva
  const cond = R.condicoesDoContrato(d, c);
  assert.equal(cond.aluguel_bonificado, 121500);
  assert.equal(cond.reserva_valor, undefined, 'a reserva não vem');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, reserva_valor: 0, inquilino_nome: 'Novo', contrato_anterior_id: c.id, data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01' }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  R.transferirHeranca(d, novo.id, 'julio');
  assert.equal(novo.reserva_usada_anterior, undefined);
  assert.equal(novo.reserva_valor, 0);
  assert.equal(R.saldoReserva(d, novo), 0);
  R.gerarCobrancas(d, '2026-08', 'julio');
  assert.equal(R.boletoDoMes(d, novo.id, '2026-08').reserva_utilizada, 0, 'não abate de novo');
});

test('herança: a janela de ciência diz que o saldo da reserva fica com quem sai (24/11/2026)', () => {
  const { d, c } = base(); // reserva de R$ 500,00 ainda sem boleto: saldo inteiro
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, reserva_valor: 0, inquilino_nome: 'Novo', contrato_anterior_id: c.id, data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01' }, 'julio');
  const resumo = R.resumoDaHeranca(d, novo).join(' | ');
  assert.match(resumo, /Reserva: o saldo de R\$ 500,00 não passa para Novo; fica no contrato de /);
  assert.doesNotMatch(resumo, /passa para Novo(?!;)/);
});

test('herança do seguro: a apólice em vigência na troca (com os arquivos) passa ao herdeiro; a vencida fica com o anterior', () => {
  const { d, c } = base();
  const velha = R.inserir(d, 'seguros', { imovel_id: c.imovel_id, contrato_id: c.id, vigencia_inicio: '2024-10-16', vigencia_fim: '2025-10-16', arquivo_apolice: 'apolice-velha.pdf' }, 'julio');
  const atual = R.inserir(d, 'seguros', { imovel_id: c.imovel_id, contrato_id: c.id, vigencia_inicio: '2025-10-16', vigencia_fim: '2026-10-16', arquivo_apolice: 'apolice-atual.pdf', outros_arquivos: ['seguro-boleto.pdf'] }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Herdeira', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01' }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  const r = R.transferirHeranca(d, novo.id, 'julio');
  assert.deepEqual(r.arquivosSeguro, ['apolice-atual.pdf', 'seguro-boleto.pdf']);
  assert.equal(R.buscar(d, 'seguros', atual.id).contrato_id, novo.id, 'troca em 01/10/2026: apólice até 16/10/2026 vai para a herdeira');
  assert.equal(R.buscar(d, 'seguros', velha.id).contrato_id, c.id, 'a que venceu em 2025 fica com o anterior');
  // herança antiga, feita antes desta regra: completa ao abrir o Painel
  R.atualizar(d, 'seguros', atual.id, { contrato_id: c.id }, 'julio');
  assert.equal(R.herancaIncompleta(d, R.buscar(d, 'contratos', novo.id)).seguro, true);
  assert.deepEqual(R.completarHeranca(d, novo.id, 'julio').arquivosSeguro, ['apolice-atual.pdf', 'seguro-boleto.pdf']);
  assert.equal(R.buscar(d, 'seguros', atual.id).contrato_id, novo.id);
});

test('herança do seguro: a apólice que passou ao herdeiro continua no histórico do anterior (também nas trocas antigas)', () => {
  const { d, c } = base();
  const atual = R.inserir(d, 'seguros', { imovel_id: c.imovel_id, contrato_id: c.id, vigencia_inicio: '2025-10-16', vigencia_fim: '2026-10-16', arquivo_apolice: 'apolice-atual.pdf' }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Herdeira', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01' }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  R.transferirHeranca(d, novo.id, 'julio');
  assert.equal(R.buscar(d, 'seguros', atual.id).contrato_id, novo.id, 'as parcelas seguem com a herdeira');
  assert.deepEqual(R.segurosPassadosAoHerdeiro(d, c.id).map((s) => s.id), [atual.id], 'aparece no anterior como histórico');
  assert.deepEqual(R.segurosPassadosAoHerdeiro(d, novo.id), []);
  // troca feita antes desta regra (sem herdado_de): normalizar marca pela vigência começando antes da troca
  delete R.buscar(d, 'seguros', atual.id).herdado_de;
  R.normalizar(d);
  assert.equal(R.buscar(d, 'seguros', atual.id).herdado_de, c.id);
  const resumo = R.resumoDaHeranca(d, R.buscar(d, 'contratos', novo.id)).join(' | ');
  assert.match(resumo, /Contas de consumo: a empresa troca a titularidade para o nome de Herdeira/);
});

test('novo valor negociado: dá baixa no reajuste em aberto (sem carta) e gera o termo para o aceite', () => {
  const { d, c } = base();
  const pend = R.reajustePendente(d, c, '2027-06-20');
  assert.ok(pend, 'reajuste do aniversário em aberto');
  R.registrarRenovacao(d, c.id, { data: '2027-07-01', tipo: 'Novo valor negociado', novo_valor: 150000, novo_percentual: 10 }, 'julio');
  assert.equal(R.reajustePendente(d, c, '2027-07-20'), null, 'o novo valor substitui o reajuste');
  const termo = d.aditivos.find((a) => a.tipo === 'Novo valor');
  assert.ok(termo && !termo.arquivo, 'termo aditivo aguardando o aceite assinado');
  assert.equal(termo.valor_novo, 150000);
  assert.equal(termo.percentual, 10);
  assert.ok(R.aditivosAguardando(d, c.id).some((a) => a.id === termo.id));
  const r = d.renovacoes[d.renovacoes.length - 1];
  assert.equal(R.aditivoDaRenovacao(d, r.id).id, termo.id);
  R.excluirRenovacao(d, r.id, 'julio');
  assert.ok(!d.aditivos.some((a) => a.id === termo.id), 'termo ainda sem assinatura sai com a renovação');
});

test('herança já feita sem a garantia e a reserva do anterior: completa (comprovante, aplicação e reserva vêm para o herdeiro)', () => {
  const { d, c } = base(); // reserva R$ 500,00
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-02-01', caucao_pago_em: '2025-02-01', comprovante_caucao: 'caucao.pdf' });
  R.inserir(d, 'aplicacoes', { contrato_id: c.id, emitente_id: d.emitentes[0].id, data: '2025-02-05', valor: 300000, comprovante: 'apl.pdf' }, 'julio');
  const { id, ...resto } = c;
  // herdeiro antigo: tinha um registro próprio de depósito, a transferência pulou a garantia; reserva ficou zerada
  const novo = R.inserir(d, 'contratos', { ...resto, comprovante_caucao: null, reserva_valor: 0, inquilino_nome: 'Herdeira', contrato_anterior_id: c.id,
    data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', heranca_transferida: '2026-10-01', reserva_usada_anterior: 0 }, 'julio');
  R.inserir(d, 'depositos_garantia', { contrato_id: novo.id, qual: 'caucao', troca_id: null, data: '2026-10-02', valor: 1000 }, 'julio');
  c.data_saida = '2026-09-30';
  assert.deepEqual(R.herancaIncompleta(d, novo), { garantia: true, reserva: false, seguro: false, lancamentos: 0, anterior: false, boletos: 0 });
  const r = R.completarHeranca(d, novo.id, 'julio');
  assert.deepEqual(r.arquivos.sort(), ['apl.pdf']);
  assert.equal(novo.comprovante_caucao, 'caucao.pdf');
  assert.equal(novo.comprovante_caucao_contrato, c.id, 'o arquivo fica na pasta de quem pagou');
  assert.equal(novo.caucao_pago_em, '2025-02-01');
  assert.equal(c.comprovante_caucao, 'caucao.pdf', 'o anterior continua com o comprovante');
  assert.equal(R.garantiaDepositada(novo), true, 'sem o alerta de anexar comprovante');
  assert.equal(R.aplicacoesDo(d, novo.id).length, 1);
  assert.equal(R.valorGarantia(d, novo), 300000, 'só a caução herdada: o depósito próprio que repetia a caução sai');
  assert.equal(d.depositos_garantia.some((x) => x.contrato_id === novo.id && x.valor === 1000), false);
  assert.equal(c.garantia_transferida_para, novo.id);
  assert.equal(novo.reserva_valor, 0, 'a reserva não passa (24/11/2026)');
  assert.equal(R.herancaIncompleta(d, novo), null);
});

/** Troca de titular feita antes de 2026-11-13: o depósito, o comprovante e a data iam para o herdeiro e saíam do anterior. */
function herancaAntiga(d, a, n) {
  for (const x of d.depositos_garantia.filter((y) => y.contrato_id === a.id)) R.atualizar(d, 'depositos_garantia', x.id, { contrato_id: n.id }, 'julio', 'Depósito passa (troca de titular)');
  R.atualizar(d, 'contratos', n.id, { garantia_tipo: a.garantia_tipo, caucao_valor: a.caucao_valor, caucao_pago_em: a.caucao_pago_em, comprovante_caucao: a.comprovante_caucao, caucao_por_depositos: a.caucao_por_depositos }, 'julio', `${n.inquilino_nome}: garantia trazida de ${a.inquilino_nome} (troca de titular)`);
  R.atualizar(d, 'contratos', a.id, { garantia_transferida_para: n.id, comprovante_caucao: null }, 'julio', `${a.inquilino_nome}: garantia passa para ${n.inquilino_nome} (troca de titular)`);
}

test('troca antiga: o comprovante da caução volta a aparecer no anterior (o arquivo fica onde está) e a data paga no herdeiro', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-02-01', reserva_valor: 0, data_saida: '2026-09-30' });
  R.atualizar(d, 'contratos', c.id, { caucao_pago_em: '2025-02-03', comprovante_caucao: 'caucao-ana.pdf' }, 'julio', 'caução paga');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, data_saida: null, comprovante_caucao: null, caucao_pago_em: null, inquilino_nome: 'Herdeira', contrato_anterior_id: c.id,
    data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', heranca_transferida: '2026-10-01' }, 'julio');
  herancaAntiga(d, c, novo);
  R.atualizar(d, 'contratos', novo.id, { caucao_pago_em: null }, 'julio', 'data perdida');
  assert.equal(c.comprovante_caucao, null, 'o problema: o anterior perdeu o comprovante');
  assert.equal(R.herancaIncompleta(d, novo).anterior, true);
  const r = R.completarHeranca(d, novo.id, 'julio');
  assert.deepEqual(r.comprovanteAnterior.sort(), ['caucao_pago_em', 'comprovante_caucao']);
  assert.equal(c.comprovante_caucao, 'caucao-ana.pdf');
  assert.equal(c.comprovante_caucao_contrato, novo.id, 'o arquivo continua na pasta da herdeira');
  assert.equal(novo.caucao_pago_em, '2025-02-03');
  assert.equal(novo.comprovante_caucao, 'caucao-ana.pdf', 'a herdeira continua com ele');
  assert.ok(R.arquivosReferenciados(d).some((x) => x.id === novo.id && x.nome === 'caucao-ana.pdf'));
  assert.equal(R.herancaIncompleta(d, novo), null, 'uma vez só');
});

test('corrigir a data paga da caução herdada: muda no contrato de quem pagou e aparece nos herdeiros (também na 2ª troca)', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_data: '2026-06-07', reserva_valor: 0 });
  R.anexarComprovante(d, 'contratos', c.id, 'comprovante_caucao', 'cau.pdf', 'julio');
  R.atualizar(d, 'contratos', c.id, { caucao_pago_em: '2026-10-20' }, 'julio', 'data errada');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Bruno Teste', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01',
    comprovante_caucao: null, caucao_pago_em: null }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  R.transferirHeranca(d, novo.id, 'julio', '2026-11-13');
  assert.equal(novo.caucao_pago_em, '2026-10-20');
  // 2ª troca: Bruno → Carla
  const { id: id2, ...resto2 } = novo;
  const carla = R.inserir(d, 'contratos', { ...resto2, inquilino_nome: 'Carla Teste', contrato_anterior_id: novo.id, data_entrada: '2026-11-01', vigencia_inicio: '2026-11-01',
    comprovante_caucao: null, comprovante_caucao_contrato: null, caucao_pago_em: null, heranca_transferida: null }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: carla.id, imovel_id: carla.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo2.pdf' }, 'j');
  R.transferirHeranca(d, carla.id, 'julio', '2026-11-13');
  assert.equal(carla.comprovante_caucao, 'cau.pdf');
  assert.equal(carla.comprovante_caucao_contrato, c.id, 'aponta para quem pagou (Maria), não para Bruno');
  assert.equal(R.pagadorDaGarantia(d, carla, 'caucao').id, c.id);
  // corrigir na página de Carla: muda em Maria (quem pagou), Bruno e Carla
  assert.throws(() => R.corrigirDataGarantiaPaga(d, carla.id, 'caucao', '2027-01-01', 'julio', '2026-11-13'), /depois de hoje/);
  assert.throws(() => R.corrigirDataGarantiaPaga(d, carla.id, 'caucao', '', 'julio', '2026-11-13'), /Informe a data/);
  R.corrigirDataGarantiaPaga(d, carla.id, 'caucao', '2026-06-08', 'julio', '2026-11-13');
  assert.equal(c.caucao_pago_em, '2026-06-08');
  assert.equal(novo.caucao_pago_em, '2026-06-08');
  assert.equal(carla.caucao_pago_em, '2026-06-08');
  // comprovante apagado em quem pagou: os herdeiros voltam a "sem comprovante" (não ficam apontando para um arquivo que saiu)
  R.removerComprovanteGarantia(d, c.id, 'caucao', 'julio');
  assert.equal(novo.comprovante_caucao, null);
  assert.equal(carla.comprovante_caucao, null);
  assert.equal(R.garantiaDepositada(carla), false);
});

test('caução herdada paga em depósito ainda sem comprovante: o novo mostra paga pelo anterior e cobra o comprovante de lá', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-03-01', reserva_valor: 0 });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2025-03-05', valor: 300000 }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Bruno Teste', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01',
    comprovante_caucao: null, caucao_por_depositos: null, caucao_pago_em: null, doc_contrato_em: '2026-10-01' }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-01-01', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  R.transferirHeranca(d, novo.id, 'julio', '2026-11-13');
  assert.equal(R.garantiaDepositada(novo), true, 'paga (pelo anterior)');
  assert.equal(novo.caucao_pago_em, '2025-03-05');
  assert.equal(R.pagadorDaGarantia(d, novo, 'caucao').id, c.id);
  assert.equal(R.valorGarantia(d, novo), 300000);
  const pend = R.comprovantesPendentes(d, novo).filter((x) => x.tabela === 'depositos_garantia');
  assert.equal(pend.length, 1);
  assert.match(pend[0].texto, /pago por Maria Exemplo/);
  // comprovante anexado no depósito do anterior: aparece no novo e some a pendência
  R.anexarComprovante(d, 'depositos_garantia', pend[0].id, 'comprovante', 'dep.pdf', 'julio');
  assert.equal(novo.comprovante_caucao, 'dep.pdf');
  assert.equal(novo.comprovante_caucao_contrato, c.id);
  assert.equal(R.comprovantesPendentes(d, novo).filter((x) => x.tabela === 'depositos_garantia').length, 0);
  // o depósito do anterior desfeito: o novo volta a "sem comprovante"
  R.removerComprovanteGarantia(d, c.id, 'caucao', 'julio');
  assert.equal(R.garantiaDepositada(novo), false);
});

test('confirmação do termo da troca: a garantia continua a mesma ou é nova (antes de a troca acontecer)', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_meses: 2, caucao_data: '2026-06-07', reserva_valor: 0 });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-08', valor: 243000, arquivo: 'cau.pdf' }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Bruno Teste', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01',
    comprovante_caucao: null, caucao_por_depositos: null, caucao_pago_em: null, garantia_na_troca: 'continua' }, 'julio');
  assert.match(R.resumoDaHeranca(d, novo).join(' | '), /paga por Maria Exemplo em 08\/06\/2026/);
  assert.equal(R.mudarGarantiaNaTroca(d, novo.id, 'continua', 'julio'), false, 'já é a mesma');
  assert.equal(R.mudarGarantiaNaTroca(d, novo.id, 'nova', 'julio'), true);
  assert.equal(R.garantiaNova(novo), true);
  assert.equal(novo.caucao_data, '2026-10-01', 'a nova é depositada a partir da troca');
  assert.match(R.resumoDaHeranca(d, novo).join(' | '), /Garantia: nova/);
  R.inserir(d, 'depositos_garantia', { contrato_id: novo.id, qual: 'caucao', troca_id: null, data: '2026-10-02', valor: 1000 }, 'julio');
  assert.throws(() => R.mudarGarantiaNaTroca(d, novo.id, 'continua', 'julio'), /garantia própria/);
  d.depositos_garantia = d.depositos_garantia.filter((x) => x.contrato_id !== novo.id);
  assert.equal(R.mudarGarantiaNaTroca(d, novo.id, 'continua', 'julio'), true);
  assert.equal(novo.caucao_valor, 243000);
  novo.heranca_transferida = '2026-10-01';
  assert.throws(() => R.mudarGarantiaNaTroca(d, novo.id, 'nova', 'julio'), /já foi feita/);
});

test('garantia herdada: não se pode remover/desfazer o depósito que veio do anterior', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-02-01', reserva_valor: 0 });
  R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2025-02-02', valor: 300000, arquivo: 'dep.pdf' }, 'julio');
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, comprovante_caucao: null, caucao_por_depositos: null, caucao_pago_em: null, inquilino_nome: 'Herdeira', contrato_anterior_id: c.id,
    data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', heranca_transferida: '2026-10-01' }, 'julio');
  c.data_saida = '2026-09-30';
  herancaAntiga(d, c, novo);
  assert.equal(R.garantiaDepositada(novo), true);
  assert.equal(R.podeRemoverComprovanteGarantia(d, novo, 'caucao'), false, 'herdada: sem "Desfazer último depósito"');
});

test('garantia herdada cuidada no contrato anterior: comprovante anexado lá aparece no novo titular (arquivo na pasta do anterior)', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-02-01', data_saida: '2026-09-30' });
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, data_saida: null, inquilino_nome: 'Herdeira', contrato_anterior_id: c.id, data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', heranca_transferida: '2026-10-01' }, 'julio');
  c.garantia_transferida_para = novo.id;
  assert.equal(R.garantiaDepositada(novo), false);
  R.anexarComprovante(d, 'contratos', c.id, 'comprovante_caucao', 'cau.pdf', 'julio');
  assert.equal(novo.comprovante_caucao, 'cau.pdf');
  assert.equal(novo.comprovante_caucao_contrato, c.id, 'o arquivo fica na pasta do anterior');
  assert.equal(R.garantiaDepositada(novo), true);
  assert.ok(R.arquivosReferenciados(d).some((x) => x.escopo === 'contrato' && x.id === c.id && x.nome === 'cau.pdf'));
  // ou registrando o depósito com o comprovante no anterior
  const { d: d2, c: a2 } = base();
  Object.assign(a2, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-02-01' });
  const n2 = R.inserir(d2, 'contratos', { inquilino_nome: 'H2', contrato_anterior_id: a2.id, garantia_tipo: 'Caução', caucao_valor: 300000, data_entrada: '2026-10-01' }, 'julio');
  a2.garantia_transferida_para = n2.id;
  R.registrarDepositoGarantia(d2, a2.id, 'caucao', { data: '2025-02-03', valor: 300000, arquivo: 'dep.pdf' }, 'julio');
  assert.equal(n2.comprovante_caucao, 'dep.pdf');
  assert.equal(n2.caucao_pago_em, '2025-02-03');
  assert.equal(R.garantiaDepositada(n2), true);
});

test('garantia herdada com o comprovante anexado no anterior: some o alerta de comprovante dos depósitos que vieram dele', () => {
  const { d, c } = base();
  Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2025-02-01', reserva_valor: 0 });
  const novo = R.inserir(d, 'contratos', { inquilino_nome: 'Herdeira', contrato_anterior_id: c.id, garantia_tipo: 'Caução', caucao_valor: 300000, caucao_por_depositos: true, doc_contrato_em: '2026-10-01', data_entrada: '2026-10-01' }, 'julio');
  R.inserir(d, 'depositos_garantia', { contrato_id: novo.id, qual: 'caucao', troca_id: null, data: '2025-02-02', valor: 300000 }, 'julio'); // veio do anterior, sem comprovante
  c.garantia_transferida_para = novo.id;
  assert.equal(R.comprovantesPendentes(d, novo).filter((x) => x.tabela === 'depositos_garantia').length, 1);
  R.anexarComprovante(d, 'contratos', c.id, 'comprovante_caucao', 'cau.pdf', 'julio');
  assert.equal(R.comprovantesPendentes(d, novo).filter((x) => x.tabela === 'depositos_garantia' || x.campo === 'comprovante_caucao').length, 0);
});

test('ordem das caixas: a guardada vale para as que estão na tela; ausentes e novas não se perdem', () => {
  // caixa nova (nunca arrumada) fica no lugar de sempre
  assert.deepEqual(R.ordenarCaixas(['A', 'B', 'N', 'C'], ['C', 'A', 'B']), ['C', 'A', 'N', 'B']);
  assert.deepEqual(R.ordenarCaixas(['A', 'B'], []), ['A', 'B']);
  // "R" (ex.: Reserva) não aparece neste inquilino: volta logo depois da que vinha antes dela
  assert.deepEqual(R.juntarOrdem(['A', 'B', 'R', 'C'], ['C', 'A', 'B']), ['C', 'A', 'B', 'R']);
  assert.deepEqual(R.juntarOrdem(['R', 'A', 'B'], ['B', 'A']), ['R', 'B', 'A']);
  const d = R.bancoVazio();
  R.salvarOrdemCaixas(d, 'contrato', '', ['Histórico', 'Identificação e contato'], 'julio');
  R.salvarOrdemCaixas(d, 'contrato', 'Contrato e valores', ['Observações', 'Reserva dada na visita'], 'julio');
  assert.deepEqual(R.ordemGuardada(d, 'contrato', ''), ['Histórico', 'Identificação e contato']);
  assert.deepEqual(R.ordemGuardada(d, 'contrato', 'Contrato e valores'), ['Observações', 'Reserva dada na visita']);
  assert.deepEqual(R.ordemGuardada(d, 'painel', ''), []);
  assert.match(d.historico.at(-1).descricao, /Ordem das caixas/);
});

test('tela Reajustes: abertos de qualquer ano, % digitado sem índice, carta só no ano corrente e desfazer', () => {
  const d = R.bancoVazio();
  const i = R.inserir(d, 'imoveis', { nome: 'Casa', endereco: 'Rua A, 1' }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Ana Teste', data_entrada: '2023-11-10', vigencia_inicio: '2023-11-10', aluguel_inicial: 200000,
    dia_vencimento: 10, indice_correcao: 'IPCA' }, 'j');
  const abertos = () => R.reajustesAbertos(d, '2026-10-24').map((r) => `${r.competencia}${r.comCarta ? ' carta' : ''}`);
  assert.deepEqual(abertos(), ['2024-11', '2025-11', '2026-11 carta']);
  // fora de ordem: a de 2025 só depois da de 2024
  assert.throws(() => R.aplicarReajuste(d, c.id, '2026-11', 'j', { percentual: 4 }), /Aplique antes o reajuste de 11.2024/);
  assert.throws(() => R.aplicarReajuste(d, c.id, '2024-11', 'j'), /digite o %/);
  R.aplicarReajuste(d, c.id, '2024-11', 'j', { percentual: 5 });
  assert.equal(R.aluguelAtual(d, c, '2024-12-01'), 210000);
  R.aplicarReajuste(d, c.id, '2025-11', 'j', { valor_novo: 220000 });
  assert.throws(() => R.aplicarReajuste(d, c.id, '2025-11', 'j', { percentual: 3 }), /já foi registrado/);
  assert.deepEqual(abertos(), ['2026-11 carta'], 'de ano anterior não pede carta');
  // desfazer: só a mais recente
  const [a2024, a2025] = R.correcoesDo(d, c.id);
  assert.throws(() => R.desfazerReajuste(d, a2024.id, 'j'), /mais recente/);
  R.desfazerReajuste(d, a2025.id, 'j');
  assert.equal(R.aluguelAtual(d, c, '2026-01-01'), 210000);
  assert.deepEqual(R.reajustesFeitos(d).map((x) => x.correcao.data_vigencia), ['2024-11-01']);
});

test('complemento da caução: vencimento escolhido, parcelas que somam na caução e desfazer o reajuste', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 4', endereco: 'Rua Teste, 30', cidade: 'Curitiba' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Joana Teste', inquilino_cpf: '529.982.247-25',
    data_entrada: '2025-11-01', vigencia_inicio: '2025-11-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 10, garantia_tipo: 'Caução', caucao_valor: 540000, caucao_data: '2025-11-01', caucao_meses: 3, comprovante_caucao: 'c.pdf' }, 'julio');
  R.inserir(d, 'indices_acumulados', { indice: 'IGP-M', mes_ref: '2026-10', percentual: 5 }, 'julio');
  R.atualizar(d, 'contratos', c.id, { indice_correcao: 'IGP-M' }, 'julio');
  const corr = R.aplicarReajuste(d, c.id, '2026-11', 'julio');
  assert.equal(R.complementoCaucao(d, c).complemento, 27000);
  // 2 × R$ 135,00, a 1ª com mais prazo (10/01/2027) e a 2ª um mês depois
  const cbs = R.gerarBoletosCaucao(d, c.id, 'julio', null, { vencimento: '2027-01-10', parcelas: 2 });
  assert.deepEqual(cbs.map((x) => [x.competencia, x.vencimento, x.caucao_complemento, x.caucao_parcela, x.valor_nf]), [['2026-12', '2027-01-10', 13500, '1/2', null], ['2027-01', '2027-02-10', 13500, '2/2', null]]);
  assert.throws(() => R.gerarBoletosCaucao(d, c.id, 'julio'), /já foi gerado/);
  // paga a 2ª antes da 1ª: cada uma soma
  R.registrarPagamento(d, cbs[1].id, '2027-01-05', null, 'julio');
  assert.equal(R.valorGarantia(d, c), 553500);
  assert.equal(cbs[1].valor_nf, 0);
  R.registrarPagamento(d, cbs[0].id, '2026-12-20', null, 'julio');
  assert.equal(R.valorGarantia(d, c), 567000);
  // desfazer: a parcela paga por último primeiro; com parcela paga, o reajuste não sai
  assert.throws(() => R.estornarPagamento(d, cbs[1].id, 'julio'), /parcela mais recente/);
  assert.throws(() => R.desfazerReajuste(d, corr.id, 'julio'), /desfaça o pagamento/);
  R.estornarPagamento(d, cbs[0].id, 'julio');
  R.estornarPagamento(d, cbs[1].id, 'julio');
  assert.equal(R.valorGarantia(d, c), 540000);
  R.desfazerReajuste(d, corr.id, 'julio');
  assert.equal(d.cobrancas.filter((x) => R.ehComplementoCaucao(x)).length, 0, 'boletos da caução em aberto saem junto');
  assert.equal(R.aluguelAtual(d, c, '2026-12-01'), 200000);
});

test('caução paga por boleto vale para o reajuste do boleto, mesmo paga depois de um reajuste mais novo', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 5', endereco: 'Rua Teste, 40', cidade: 'Curitiba' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Joana Teste', data_entrada: '2024-11-01', vigencia_inicio: '2024-11-01', aluguel_inicial: 200000,
    dia_vencimento: 10, garantia_tipo: 'Caução', caucao_valor: 600000, caucao_data: '2024-11-01', caucao_meses: 3, comprovante_caucao: 'c.pdf' }, 'julio');
  R.aplicarReajuste(d, c.id, '2025-11', 'julio', { valor_novo: 210000 });
  const [cb] = R.gerarBoletosCaucao(d, c.id, 'julio');
  assert.equal(cb.caucao_complemento, 30000);
  R.aplicarReajuste(d, c.id, '2026-11', 'julio', { valor_novo: 220000 });
  assert.ok(R.complementoCaucao(d, c).boleto, 'espera o boleto anterior ser pago');
  R.registrarPagamento(d, cb.id, '2026-11-20', null, 'julio');
  assert.equal(R.valorGarantia(d, c), 630000);
  assert.equal(R.complementoCaucao(d, c).complemento, 30000, 'o reajuste de 2026 ainda pede o seu complemento');
});

test('caução a completar: novo valor negociado também aparece; com boleto em aberto não registra depósito', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 6', endereco: 'Rua Teste, 50', cidade: 'Curitiba' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Joana Teste', data_entrada: '2024-11-01', vigencia_inicio: '2024-11-01', aluguel_inicial: 200000,
    dia_vencimento: 10, garantia_tipo: 'Caução', caucao_valor: 600000, caucao_data: '2024-11-01', caucao_meses: 3, comprovante_caucao: 'c.pdf' }, 'julio');
  R.inserir(d, 'correcoes', { contrato_id: c.id, data_vigencia: '2026-05-01', indice: 'Negociado', valor_anterior: 200000, valor_novo: 230000 }, 'julio');
  const [y] = R.caucoesACompletar(d);
  assert.equal(y.x.correcao.indice, 'Negociado');
  assert.equal(y.x.complemento, 90000);
  // parcelamento negociado: cada boleto com a sua data e o seu valor (a soma tem de dar o complemento)
  assert.throws(() => R.gerarBoletosCaucao(d, c.id, 'julio', null, { plano: [{ vencimento: '2026-06-10', valor: 50000 }, { vencimento: '2026-08-20', valor: 30000 }] }), /somam R\$ 800,00/);
  const plano = R.gerarBoletosCaucao(d, c.id, 'julio', null, { plano: [{ vencimento: '2026-06-10', valor: 50000 }, { vencimento: '2026-06-25', valor: 10000 }, { vencimento: '2026-08-20', valor: 30000 }] });
  assert.deepEqual(plano.map((x) => [x.vencimento, x.caucao_complemento, x.caucao_parcela]), [['2026-06-10', 50000, '1/3'], ['2026-06-25', 10000, '2/3'], ['2026-08-20', 30000, '3/3']]);
  assert.throws(() => R.registrarComplementoDepositado(d, c.id, { data: '2026-05-10' }, 'julio'), /boleto do complemento/);
  assert.equal(R.caucoesACompletar(d)[0].abertos.length, 3);
});

test('arquivos dos lançamentos: nome esperado pelo tipo e data, etiqueta do dono e renomear em todos os lançamentos', () => {
  const d = R.bancoVazio();
  const c = R.inserir(d, 'contratos', { inquilino_nome: 'Ana Teste', garantia_tipo: 'Caução', caucao_valor: 300000, caucao_data: '2026-03-01', caucao_pago_em: '2026-03-05', comprovante_caucao: 'caucao ana.pdf' }, 'j');
  const dep = R.inserir(d, 'depositos_garantia', { contrato_id: c.id, qual: 'caucao', data: '2026-04-10', valor: 10000, comprovante: 'comprovante-caucao-2026-04-10 (2).pdf' }, 'j');
  R.inserir(d, 'vistorias', { contrato_id: c.id, tipo: 'Entrada', data: '2026-03-01', fotos: { fachada: 'vistoria-entrada-2026-03-01-fachada.jpg' } }, 'j');
  const lista = R.comprovantesComNome(d);
  assert.deepEqual(lista.map((x) => [x.nome, x.esperado, R.nomeBate(x.nome, x.esperado)]), [
    ['caucao ana.pdf', 'comprovante-caucao-2026-03-05', false],
    ['comprovante-caucao-2026-04-10 (2).pdf', 'comprovante-caucao-2026-04-10', true],
  ]);
  const rot = R.rotulosDosArquivos(d);
  assert.equal(rot.get(`contrato:${c.id}|caucao ana.pdf`), 'comprovante da caução');
  assert.match(rot.get(`contrato:${c.id}|vistoria-entrada-2026-03-01-fachada.jpg`), /foto da vistoria de entrada/);
  assert.equal(rot.get(`contrato:${c.id}|ficha.pdf`), undefined, 'arquivo solto não tem dono');
  // herdeiro que aponta para o comprovante do anterior também é trocado
  const h = R.inserir(d, 'contratos', { inquilino_nome: 'Bia Teste', comprovante_caucao: 'caucao ana.pdf', comprovante_caucao_contrato: c.id }, 'j');
  R.renomearReferencias(d, c.id, 'caucao ana.pdf', 'comprovante-caucao-2026-03-05.pdf', 'j');
  assert.equal(c.comprovante_caucao, 'comprovante-caucao-2026-03-05.pdf');
  assert.equal(h.comprovante_caucao, 'comprovante-caucao-2026-03-05.pdf');
  assert.equal(dep.comprovante, 'comprovante-caucao-2026-04-10 (2).pdf');
});

test('saída em duas etapas, leitura obrigatória (a mesma da vistoria) e imóvel corrigido só sem boleto pago', () => {
  const d = R.bancoVazio();
  const a = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa A', endereco: 'Rua A, 1' }, 'j');
  const b = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa B', endereco: 'Rua B, 2' }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: a.id, inquilino_nome: 'Ana Teste', data_entrada: '2026-01-10', vigencia_inicio: '2026-01-10', aluguel_inicial: 100000, dia_vencimento: 10, conta_gas: 'Não tem' }, 'j');
  assert.deepEqual(R.relogiosDoContrato(c), ['agua', 'energia']);
  // imóvel lançado errado: corrige enquanto não há boleto pago (a leitura de entrada acompanha)
  R.gravarLeitura(d, c, 'Entrada do inquilino', '2026-01-10', { agua: '10', energia: '20' }, 'j');
  R.corrigirImovel(d, c.id, b.id, 'j');
  assert.equal(c.imovel_id, b.id);
  assert.equal(R.leituraDo(d, c.id, 'Entrada do inquilino').imovel_id, b.id);
  R.gerarCobrancas(d, '2026-01', 'j');
  R.registrarPagamento(d, d.cobrancas[0].id, '2026-02-10', null, 'j');
  assert.throws(() => R.corrigirImovel(d, c.id, a.id, 'j'), /boleto pago/);
  // 1ª etapa: a data; a vistoria de saída grava a leitura; 2ª etapa: o cálculo final usa a mesma leitura
  assert.throws(() => R.informarSaida(d, c.id, '2025-12-01', 'j'), /antes da entrada/);
  R.informarSaida(d, c.id, '2026-11-30', 'j');
  assert.equal(c.data_saida, '2026-11-30');
  assert.throws(() => R.gravarLeitura(d, c, 'Saída do inquilino', '2026-11-30', { agua: '50' }, 'j'), /energia/);
  R.gravarLeitura(d, c, 'Saída do inquilino', '2026-11-30', { agua: '50', energia: '60' }, 'j');
  R.encerrarContrato(d, c.id, { data_saida: '2026-11-30' }, 'j');
  assert.equal(d.leituras.filter((l) => l.momento === 'Saída do inquilino').length, 1, 'uma leitura de saída só');
  assert.throws(() => R.informarSaida(d, c.id, '2026-12-15', 'j'), /cálculo final/);
  assert.throws(() => R.desfazerSaida(d, c.id, 'j'), /cálculo final/);
});

test('aditivo gerado e ainda sem o arquivo assinado: alerta no Painel até anexar', () => {
  const { d, c } = base();
  const tipo = 'Aditivo aguardando assinatura';
  assert.equal(R.alertasContrato(d, c, '2026-10-27').find((x) => x.tipo === tipo), undefined);
  const a = R.inserir(d, 'aditivos', { contrato_id: c.id, imovel_id: c.imovel_id, data: '2026-10-20', assunto: 'troca do vencimento', texto: 'termo' }, 'julio');
  const al = R.alertasContrato(d, c, '2026-10-27').find((x) => x.tipo === tipo);
  assert.equal(al.ancora, 'aditivos');
  assert.match(al.texto, /20\/10\/2026 \(troca do vencimento, há 7 dias\)/); // há quantos dias (pacote 100mil, melhoria 28)
  assert.ok(R.todosAlertas(d, '2026-10-27').some((x) => x.tipo === tipo), 'aparece no Painel');
  R.atualizar(d, 'aditivos', a.id, { arquivo: 'aditivo-assinado.pdf' }, 'julio');
  assert.equal(R.alertasContrato(d, c, '2026-10-27').find((x) => x.tipo === tipo), undefined, 'assinado: some');
});

test('complemento da caução: nunca tem multa nem juros, também nos boletos já gerados', () => {
  const { d, c } = base();
  const cb = R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia: '2026-10', vencimento: '2026-11-05', aluguel: 0, desconto: 0, outros: 38262, caucao_complemento: 38262, multa_percentual: 2, juros_mensal_percentual: 1, situacao: 'Em aberto' }, 'j');
  const pago = R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia: '2026-09', vencimento: '2026-10-05', aluguel: 0, desconto: 0, outros: 10000, caucao_complemento: 10000, multa_percentual: 2, juros_mensal_percentual: 1, data_pagamento: '2026-10-15', valor_pago: 10232, dias_atraso: 10, multa: 200, juros: 32, situacao: 'Paga com atraso' }, 'j');
  const aluguel = R.inserir(d, 'cobrancas', { contrato_id: c.id, competencia: '2026-08', vencimento: '2026-09-05', aluguel: 100000, desconto: 0, multa_percentual: 2, juros_mensal_percentual: 1, situacao: 'Em aberto' }, 'j');
  R.normalizar(d);
  assert.equal(cb.multa_percentual, 0);
  assert.equal(cb.juros_mensal_percentual, 0);
  assert.equal(C.liquidar(cb, '2026-12-05').valor_devido, 38262, 'atrasado: o mesmo valor');
  assert.equal(pago.valor_pago, 10000);
  assert.equal(pago.multa, 0);
  assert.equal(aluguel.multa_percentual, 2, 'boleto do aluguel continua com multa');
});

test('troca de titular agendada: vigência só no contrato ativo e um aviso só do termo', () => {
  const { d, c } = base();
  R.atualizar(d, 'contratos', c.id, { vigencia_fim: '2026-12-01', prazo_tipo: 'Determinado' }, 'j');
  const n = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, contrato_anterior_id: c.id, inquilino_nome: 'Ana Herdeira', data_entrada: '2026-11-01', vigencia_fim: '2026-12-01', prazo_tipo: 'Determinado', ativo: true }, 'j');
  const tipos = (x, hoje) => R.alertasContrato(d, x, hoje).map((a) => a.tipo);
  assert.ok(tipos(c, '2026-10-30').includes('Vigência do contrato'), 'o anterior avisa');
  assert.ok(!tipos(n, '2026-10-30').includes('Vigência do contrato'), 'o novo não avisa até a troca');
  assert.ok(!tipos(n, '2026-11-01').includes('Vigência do contrato'), 'passada a data, sem assinatura, continua no anterior');
  assert.match(R.alertasContrato(d, n, '2026-10-30').find((a) => a.tipo === 'Aditivo da troca de titular').texto, /registre o termo/);
  const a = R.inserir(d, 'aditivos', { contrato_id: n.id, imovel_id: n.imovel_id, tipo: 'Troca de titular', data: '2026-10-28', assunto: 'Troca', texto: 'termo' }, 'j');
  assert.ok(!tipos(n, '2026-10-30').includes('Aditivo aguardando assinatura'), 'sem aviso duplicado');
  assert.match(R.alertasContrato(d, n, '2026-10-30').find((x) => x.tipo === 'Aditivo da troca de titular').texto, /aguardando assinatura/);
  R.atualizar(d, 'aditivos', a.id, { arquivo: 'termo.pdf' }, 'j');
  assert.ok(!tipos(n, '2026-10-30').some((x) => /Aditivo/.test(x)), 'assinado: some');
  assert.ok(tipos(n, '2026-11-01').includes('Vigência do contrato'), 'assinado e na data: passa ao novo');
});

test('ressarcimento de condomínio: o nome da taxa escrito antes aparece para escolher', () => {
  const { d, c } = base();
  assert.ok(R.taxasCondominioUsadas(d).includes('Fundo de obras'));
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, competencia_condominio: '2026-10', descricao: 'Taxa de elevador novo', valor: 15000, data_pagamento: '2026-10-05', competencia_abatimento: '2026-10' }, 'j');
  assert.equal(R.taxasCondominioUsadas(d)[0], 'Taxa de elevador novo');
});

test('troca de titular sem o termo assinado: o contrato continua no anterior, mesmo passada a data', () => {
  const { d, c } = base();
  const n = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, contrato_anterior_id: c.id, inquilino_nome: 'Ana Herdeira', data_entrada: '2026-11-01', aluguel_inicial: 150000, dia_vencimento: 10, ativo: true }, 'j');
  R.transferirHeranca(d, n.id, 'j', '2026-11-05');
  assert.equal(n.heranca_transferida, undefined, 'não passa sem assinatura');
  assert.equal(R.buscar(d, 'contratos', c.id).data_saida || null, null, 'o anterior continua ativo');
  assert.equal(R.herancaAgendada(d, n, '2026-11-05'), '2026-11-01');
  assert.equal(R.montarCobranca(d, n, '2026-11'), null, 'novo sem boleto');
  assert.ok(R.montarCobranca(d, R.buscar(d, 'contratos', c.id), '2026-11'), 'boleto no anterior');
  assert.throws(() => R.aplicarReajuste(d, n.id, '2026-11', 'j', { valor_novo: 160000 }), /ainda é de/);
  assert.throws(() => R.registrarRenovacao(d, n.id, { tipo: 'Novo valor', data: '2026-11-01', novo_valor: 160000 }, 'j'), /ainda é de/);
  assert.ok(!R.reajustesAbertos(d, '2026-11-05').some((x) => x.contrato.id === n.id));
  // saída do anterior lançada sem o termo: fica (decisão de 2026-11-17, item 36) e o alerta avisa para anexar o termo
  R.buscar(d, 'contratos', c.id).data_saida = '2026-10-31';
  R.normalizar(d);
  assert.equal(R.buscar(d, 'contratos', c.id).data_saida, '2026-10-31');
  assert.match(R.alertaAditivoHerdeiro(d, n).texto, /já tem saída em 31\/10\/2026; depois dessa data nenhum dos dois recebe boleto/);
  // assinou depois da data: passa na hora
  R.inserir(d, 'aditivos', { contrato_id: n.id, imovel_id: n.imovel_id, tipo: 'Troca de titular', data: '2026-11-10', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  assert.equal(R.herancaAgendada(d, n, '2026-11-10'), null);
  R.transferirHeranca(d, n.id, 'j', '2026-11-10');
  assert.equal(R.buscar(d, 'contratos', n.id).heranca_transferida, '2026-11-01');
  assert.equal(R.buscar(d, 'contratos', c.id).data_saida, '2026-10-31');
});

test('banco (C6): normalizar cria as tabelas e os campos novos; comprovantes do extrato entram em arquivosReferenciados e rotulosDosArquivos', () => {
  const { d, loja } = base();
  const ank = d.emitentes[0];
  delete d.movimentacoes_banco;
  delete d.pagamentos_banco;
  d.config_banco = { ativo: true, contas: [{ id: 'ank', apelido: 'ANK', emitente_id: ank.id }] };
  R.normalizar(d);
  assert.deepEqual([d.movimentacoes_banco, d.pagamentos_banco, d.config_banco.pasta_contador, d.config_banco.tolerancia_dias, d.config_banco.permitir_pagamentos, d.config_banco.ativo], [[], [], '_Contador', undefined, false, true]);
  assert.equal(R.regra('tolerancia_boleto_dias'), 3); // a tolerância virou regra do sistema (padrão 3 dias)
  const [de] = R.lancarDespesas(d, loja.id, '2026-05', [{ tipo: 'Água', valor: 12345, data_pagamento: '2026-05-20' }], 'julio');
  const m = R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', id_externo: 'r1', data: '2026-05-20', valor: 12345, tipo: 'saida', descricao: 'SANEPAR', classificacao: 'conta_imovel',
    imovel_id: loja.id, despesa_id: de.id, comprovante: '2026-05-20 ANK Loja 1 Agua 123,45.pdf', comprovante_contador: '2026-05-20 ANK Loja 1 Agua 123,45.pdf' }, 'julio');
  const refs = R.arquivosReferenciados(d).filter((a) => a.nome.includes('Agua'));
  assert.deepEqual(refs, [{ escopo: 'contasano', id: R.idPastaAno(loja.id, 2026), nome: m.comprovante }, { escopo: 'contador', id: R.idContador(ank.id, '2026-05'), nome: m.comprovante_contador }]);
  const rot = R.rotulosDosArquivos(d);
  assert.equal(rot.get(`contasano:${R.idPastaAno(loja.id, 2026)}|${m.comprovante}`), 'comprovante do banco ANK: Água 05/2026 (20/05/2026, R$ 123,45)');
  assert.match(rot.get(`contador:${R.idContador(ank.id, '2026-05')}|${m.comprovante}`), /^cópia para o contador \(ANK 05\/2026\)/);
  R.normalizar(d); // de novo: nada muda
  assert.equal(d.movimentacoes_banco[0].comprovante, m.comprovante);
  assert.equal(R.alteracoesDesfaziveis(d).size, 0, 'movimentações do banco não se desfazem pelo histórico');
});

test('situação dos custos: vago aceita Airbnb; alugado há pouco avisa até 2 meses depois da entrada; conta incluída no contrato', () => {
  const { d, loja, c } = base(); // entrada em 07/06/2026
  const sala = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Sala vaga', endereco: 'Rua Teste, 1' }, 'julio');
  assert.deepEqual([R.situacaoCustos(d, sala.id, '2026-10-15').motivo, R.situacaoCustos(d, sala.id, '2026-10-15').airbnb], ['vago', true]);
  const s = R.situacaoCustos(d, loja.id, '2026-07-15');
  assert.equal(s.motivo, 'alugou');
  assert.equal(s.ate, '2026-08-31');
  assert.match(s.rotulo, /alugado em 07\/06\/2026: veja se ficou conta nossa pendente \(aviso até 31\/08\/2026\)/);
  assert.equal(R.situacaoCustos(d, loja.id, '2026-07-15').airbnb, true, 'junho ainda teve dias vagos: dá para lançar o Airbnb atrasado');
  assert.deepEqual([R.situacaoCustos(d, loja.id, '2026-10-15').motivo, R.situacaoCustos(d, loja.id, '2026-10-15').airbnb], ['inquilino', false]);
  c.conta_condominio = 'Incluso no aluguel';
  assert.match(R.situacaoCustos(d, loja.id, '2026-10-15').rotulo, /Condomínio: incluso no contrato/);
});

test('Airbnb: ganho só em imóvel vago; uma NF por mês, sem imóvel, com a soma; NF numerada trava o mês', () => {
  const { d, loja } = base();
  const sala = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 204', endereco: 'Rua Teste, 1' }, 'julio');
  const studio = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Studio 12', endereco: 'Rua Teste, 2' }, 'julio');
  assert.throws(() => R.lancarGanhoAirbnb(d, loja.id, { data_recebimento: '2026-10-03', competencia: '2026-10', valor: 50000 }, 'julio'), /não estava vago/);
  assert.throws(() => R.lancarGanhoAirbnb(d, sala.id, { data_recebimento: '2026-10-03', competencia: '2026-10', valor: 0 }, 'julio'), /informe o valor/);
  R.lancarGanhoAirbnb(d, sala.id, { data_recebimento: '2026-10-03', competencia: '2026-10', valor: 121000, observacoes: 'reserva 3 noites' }, 'julio');
  R.lancarGanhoAirbnb(d, studio.id, { data_recebimento: '2026-10-12', competencia: '2026-10', valor: 64000 }, 'julio');
  const nfs = () => R.etapasFechamento(d, '2026-10', '2026-11-02').find((e) => e.chave === 'nfs');
  assert.match(nfs().detalhe, /gerar a NF do Airbnb \(R\$ 1\.850,00\)/);
  assert.throws(() => R.gerarNfAirbnb(d, '2026-10', 'julio', '2026-10-20'), /depois da virada/);
  const nf = R.gerarNfAirbnb(d, '2026-10', 'julio', '2026-11-02');
  assert.deepEqual([nf.valor, nf.imovel_id, nf.airbnb_competencia, nf.data_pagamento, nf.tomador_nome], [185000, null, '2026-10', '2026-10-31', 'CONSUMIDOR NÃO IDENTIFICADO']);
  assert.doesNotMatch(nfs().detalhe, /Airbnb/);
  // ganho a mais no mês: a NF fica divergente até ser acertada (a mesma NF, sem criar outra)
  R.lancarGanhoAirbnb(d, sala.id, { data_recebimento: '2026-10-27', competencia: '2026-10', valor: 15000 }, 'julio');
  assert.equal(R.airbnbDoMes(d, '2026-10').divergente, true);
  R.gerarNfAirbnb(d, '2026-10', 'julio', '2026-11-02');
  assert.deepEqual([d.avulsas.length, R.nfAirbnbDe(d, '2026-10').valor], [1, 200000]);
  // a NF sem imóvel não entra na receita de nenhum imóvel: cada um tem os seus ganhos
  const res = R.resultadosFinanceiros(d, '2026-10-01', '2026-10-31');
  const de = (i) => res.find((x) => x.imovel.id === i.id);
  assert.deepEqual([de(sala).airbnb, de(studio).airbnb, de(sala).avulsas, de(sala).receita], [136000, 64000, 0, 136000]);
  R.numerarFaturas(d, 'julio', { forcar: true });
  assert.ok(R.airbnbDoMes(d, '2026-10').numerada);
  assert.throws(() => R.lancarGanhoAirbnb(d, sala.id, { data_recebimento: '2026-11-01', competencia: '2026-10', valor: 1000 }, 'julio'), /já foi numerada/);
  assert.throws(() => R.gerarNfAirbnb(d, '2026-10', 'julio', '2026-11-02'), /já foi numerada/);
});

test('resultado líquido: impostos estimados (11,33%) até a guia do contador; reforma abate só no fim', () => {
  const { d, loja } = base();
  const [ank, jck] = d.emitentes;
  R.gerarCobrancas(d, '2026-07', 'julio');
  R.registrarPagamento(d, 1, '2026-08-05', null, 'julio'); // NF de R$ 1.215,00
  R.inserir(d, 'reformas', { imovel_id: loja.id, data: '2026-08-20', descricao: 'Piso', valor: 50000 }, 'julio');
  const r = () => R.resultadosFinanceiros(d, '2026-08-01', '2026-08-31').find((x) => x.imovel.id === loja.id);
  assert.equal(R.aliquotaImpostos('2026-08'), 11.33);
  assert.equal(R.aliquotaImpostos('2027-02'), 11.33, 'janeiro e fevereiro de 2027 ainda com o PIS/COFINS (STF, 21/12/2026)');
  assert.equal(R.aliquotaImpostos('2027-03'), 10.83, 'desde 03/2027: CBS/IBS 3,15% + IRPJ 4,80% + CSLL 2,88%');
  assert.deepEqual([r().impostos, r().impostosEstimados], [13766, 13766], 'sem NF ainda: 11,33% de R$ 1.215,00');
  R.numerarFaturas(d, 'julio');
  assert.ok(Math.abs(r().impostos - 13766) <= 2, 'com NF e sem guia do contador: a guia esperada (mesmos 11,33%)');
  assert.equal(r().impostosEstimados, r().impostos);
  for (const e of [ank, jck]) {
    R.salvarGuiaImposto(d, e.id, 'PIS/COFINS', '2026-08', 2000, 'julio');
    R.salvarGuiaImposto(d, e.id, 'IRPJ', '2026-T3', 3000, 'julio');
  }
  assert.ok(r().impostosEstimados > 0, 'falta a CSLL do contador: ainda estimado');
  for (const e of [ank, jck]) R.salvarGuiaImposto(d, e.id, 'CSLL', '2026-T3', 1500, 'julio');
  const x = r();
  assert.deepEqual([x.impostos, x.impostosEstimados], [13000, 0], 'cada empresa: R$ 20 + R$ 30 + R$ 15 do contador sobre a sua metade da NF');
  assert.equal(x.liquido, x.resultado - 13000);
  assert.equal(x.lucro, x.liquido - 50000, 'reforma depois do imposto');
  assert.equal(x.reformasPeriodo, 50000);
});

test('C9: rotina de abertura inativa quem saiu e completa a caução pelos depósitos com usuário e histórico; só confere com soConferir', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-06', 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio');
  c.data_saida = '2026-07-15';
  const antes = d.historico.length;
  assert.equal(R.rotinaDeAbertura(d, 'julio', { hoje: '2026-08-01', soConferir: true }), 1, 'só conta');
  assert.deepEqual([c.ativo, d.historico.length], [undefined, antes], 'soConferir não grava');
  R.normalizar(d);
  assert.equal(c.ativo, undefined, 'normalizar não inativa mais');
  assert.equal(R.rotinaDeAbertura(d, 'ana', { hoje: '2026-08-01' }), 1);
  assert.equal(c.ativo, false);
  const h = d.historico.at(-1);
  assert.deepEqual([h.usuario, h.tabela, h.registro_id], ['ana', 'contratos', c.id]);
  assert.match(h.descricao, /inativo \(saída em 15\/07\/2026\)/);
  assert.equal(R.rotinaDeAbertura(d, 'ana', { hoje: '2026-08-01' }), 0, 'nada mais a ajustar');
  // caução em depósitos: dois depósitos que somam o valor inicial deixam a caução registrada como depositada, com histórico
  const { d: d2, c: c2 } = base();
  R.atualizar(d2, 'contratos', c2.id, { garantia_tipo: 'Caução', caucao_valor: 270000, caucao_meses: 2, caucao_data: '2026-06-07' }, 'julio');
  R.inserir(d2, 'depositos_garantia', { contrato_id: c2.id, qual: 'caucao', data: '2026-06-07', valor: 135000, comprovante: null }, 'julio');
  R.inserir(d2, 'depositos_garantia', { contrato_id: c2.id, qual: 'caucao', data: '2026-07-07', valor: 135000, comprovante: 'c.pdf' }, 'julio');
  assert.equal(R.garantiaDepositada(c2), false);
  assert.equal(R.rotinaDeAbertura(d2, 'ana', { hoje: '2026-08-01', soConferir: true }), 1);
  assert.equal(R.garantiaDepositada(c2), false);
  assert.equal(R.rotinaDeAbertura(d2, 'ana', { hoje: '2026-08-01' }), 1);
  assert.deepEqual([R.garantiaDepositada(c2), c2.caucao_por_depositos, c2.caucao_pago_em, c2.comprovante_caucao], [true, true, '2026-07-07', 'c.pdf']);
  assert.match(d2.historico.at(-1).descricao, /caução completa \(R\$ 2\.700,00 em 2 depósito\(s\)\)/);
});

test('C13: contrato encerrado (inativo ou com a saída registrada) some da inadimplência e do alerta', () => {
  const { d, c } = base();
  R.gerarCobrancas(d, '2026-06', 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio'); // vence 10/08
  const hoje = '2026-09-01';
  assert.equal(R.inadimplencia(d, hoje).devedores.length, 1);
  assert.ok(R.todosAlertas(d, hoje).some((a) => a.tipo === 'Inadimplência'));
  // saída registrada (cálculo final): o que ficou devendo vai no acerto da saída, não na inadimplência
  R.inserir(d, 'encerramentos', { contrato_id: c.id, data_saida: '2026-08-20', saldo: 0 }, 'julio');
  assert.equal(R.contratoEncerrado(d, c), true);
  assert.equal(R.inadimplencia(d, hoje).devedores.length, 0);
  assert.ok(!R.todosAlertas(d, hoje).some((a) => a.tipo === 'Inadimplência'));
  // só inativo (sem cálculo final) também some
  const { d: d2, c: c2 } = base();
  R.gerarCobrancas(d2, '2026-06', 'julio');
  R.gerarCobrancas(d2, '2026-07', 'julio');
  assert.equal(R.inadimplencia(d2, hoje).devedores.length, 1);
  c2.ativo = false;
  assert.equal(R.inadimplencia(d2, hoje).devedores.length, 0);
});

test('C7: etapa "Banco" do fechamento avisa comprovantes não baixados e pagamentos sem confirmação, sem segurar a etapa', () => {
  const { d } = base();
  const ank = d.emitentes[0];
  d.config_banco = { ...R.CONFIG_BANCO_PADRAO, ativo: true, provedor: 'c6', conta_padrao_id: 'ank', contas: [{ id: 'ank', apelido: 'ANK', emitente_id: ank.id, ambiente: 'sandbox' }] };
  R.normalizar(d);
  d.config_banco.ultima_importacao.ank = '2026-11-30';
  const banco = () => R.etapasFechamento(d, '2026-11', '2026-12-02').find((e) => e.chave === 'banco');
  assert.deepEqual([banco().feito, banco().manual], [true, undefined], 'toda etapa é automática e também pode ser marcada à mão (E4)');
  R.inserir(d, 'movimentacoes_banco', { conta_id: 'ank', id_externo: 'r1', data: '2026-11-05', valor: 1000, tipo: 'saida', classificacao: 'tarifa', comprovante: null, comprovante_contador: null }, 'julio');
  R.inserir(d, 'pagamentos_banco', { conta_id: 'ank', situacao: 'agendado', valor: 5000, data_pagamento: '2026-11-10', competencia: '2026-11', tipo_conta: 'Luz' }, 'julio');
  assert.match(banco().detalhe, /ANK: tudo com destino · 1 comprovante\(s\) não baixado\(s\) · 1 pagamento\(s\) pelo banco sem confirmação$/);
  // desde 07/12/2026 (pedido do dono) o comprovante não baixado segura o passo; o pagamento sem confirmação continua só aviso
  assert.equal(banco().feito, false, 'comprovante não baixado segura a etapa');
  assert.equal(banco().pendentes, 1);
});

test('D1: busca global acha imóvel, inquilino (nome, CPF, fiador), NF pelo número e boleto pelo valor', () => {
  const { d, c } = base();
  R.inserir(d, 'fiadores', { contrato_id: c.id, nome: 'Carlos Fiador', cpf: '529.982.247-25' }, 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio');
  const cb = d.cobrancas.find((x) => x.competencia === '2026-07');
  const tipos = (t) => R.buscarGlobal(d, t, '2026-08-01').map((g) => g.tipo);
  assert.deepEqual(tipos('loja'), ['Imóveis']);
  assert.deepEqual(tipos('MARIA'), ['Inquilinos']);
  assert.deepEqual(tipos('52998224725'), ['Inquilinos']); // CPF do fiador, sem pontos
  assert.match(R.buscarGlobal(d, '529.982', '2026-08-01')[0].itens[0].detalhe, /fiador Carlos Fiador/);
  assert.deepEqual(tipos('nilo brandao'), ['Imóveis']); // endereço sem acento
  const valor = C.reais(R.totais(cb).a_pagar_pontual, false);
  const boletos = R.buscarGlobal(d, valor, '2026-08-01').find((g) => g.tipo === 'Boletos com esse valor');
  assert.equal(boletos.itens.length, 1);
  assert.equal(boletos.itens[0].link, `#/cobranca/${cb.id}`);
  R.inserir(d, 'faturas', { numero: 77, emitente_id: 1, cobranca_id: cb.id, emissao: '2026-07-12', valor: 100000, situacao: 'Emitida' }, 'julio');
  assert.deepEqual(tipos('0077'), ['NFs']);
  assert.deepEqual(tipos('770'), []);
  assert.deepEqual(tipos('   '), []);
});

test('D3: texto do lembrete muda com a fase do boleto e traz Pix quando emitido no banco', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-07', 'julio');
  const cb = d.cobrancas[0]; // vence 10/08/2026
  const antes = R.textoLembrete(d, cb, '2026-08-01');
  assert.equal(antes.fase, 'antes');
  assert.match(antes.texto, new RegExp(`vence em 10/08/2026, no valor de ${C.reais(R.totais(cb).a_pagar_pontual).replace(/[$.]/g, '\\$&')}`));
  assert.match(antes.texto, /ANK Administradora$/);
  assert.equal(antes.email, '');
  assert.equal(antes.telefone, '41900000000');
  assert.equal(R.textoLembrete(d, cb, '2026-08-10').fase, 'dia');
  const tarde = R.textoLembrete(d, cb, '2026-08-20');
  assert.equal(tarde.fase, 'atrasado');
  assert.match(tarde.texto, /10 dias de atraso/);
  assert.ok(tarde.texto.includes(`hoje (20/08/2026): ${C.reais(C.liquidar(cb, '2026-08-20').valor_devido)}`));
  assert.doesNotMatch(tarde.texto, /Pix copia e cola/);
  cb.banco = { pix_copia_cola: '00020126pixteste', linha_digitavel: '33690.00001 11111.111111 22222.222222 1 00000000012345' };
  assert.match(R.textoLembrete(d, cb, '2026-08-01').texto, /Pix copia e cola:\n00020126pixteste/);
});

test('alerta desligado para um inquilino: some só para ele até religar, fica na lista de desligados e sai quando o inquilino é excluído', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-07', 'julio'); // vence 10/08/2026
  const hoje = '2026-09-01';
  const inad = () => R.alertasComAdiamento(d, hoje).find((a) => a.tipo === 'Inadimplência');
  assert.ok(inad() && !inad().desligado);
  const c = R.buscar(d, 'contratos', inad().contrato_id);
  // alerta geral (sem inquilino nem imóvel) não se desliga; tipo desconhecido também não
  assert.throws(() => R.desligarAlerta(d, 'Banco', {}, 'julio', { hoje }), /não dá para desligar/);
  assert.throws(() => R.desligarAlerta(d, 'Inventado', { contrato_id: c.id }, 'julio', { hoje }), /desconhecido/);
  const r = R.desligarAlerta(d, 'Inadimplência', { contrato_id: String(c.id) }, 'julio', { hoje, quem: 'Ana' });
  assert.equal(R.desligarAlerta(d, 'Inadimplência', { contrato_id: c.id }, 'julio', { hoje }).id, r.id, 'desligar de novo não duplica');
  assert.equal(d.alertas_desligados.length, 1);
  assert.equal(inad().desligado.quem, 'Ana');
  assert.ok(R.alertasComAdiamento(d, '2027-09-01').find((a) => a.tipo === 'Inadimplência').desligado, 'não vence: continua desligado um ano depois');
  // só aquele tipo, só aquele inquilino
  assert.equal(R.desligamentoDe(d, { tipo: 'Seguro obrigatório', contrato_id: c.id }), null);
  assert.equal(R.desligamentoDe(d, { tipo: 'Inadimplência', contrato_id: c.id + 1000 }), null);
  const lista = R.alertasDesligados(d, hoje);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].pendentes, 1, 'está escondendo um alerta hoje');
  assert.ok(lista[0].nome.includes(c.inquilino_nome));
  assert.equal(R.alertasDesligados(d, hoje, { contrato_id: c.id }, []).length, 1);
  assert.equal(R.alertasDesligados(d, hoje, { contrato_id: c.id + 1000 }, []).length, 0);
  assert.match(d.historico[d.historico.length - 1].descricao, /Alerta "Inadimplência" desligado para/);
  // a rotina de abertura não apaga o desligamento enquanto o inquilino existe
  R.rotinaDeAbertura(d, 'julio', { hoje: '2026-09-02' });
  assert.equal(d.alertas_desligados.length, 1);
  assert.equal(R.religarAlerta(d, r.id, 'julio'), true);
  assert.ok(!inad().desligado, 'religado: volta a aparecer');
  assert.equal(R.religarAlerta(d, r.id, 'julio'), false);
  // imóvel: o alerta que é do imóvel (sem inquilino) desliga pelo imóvel; imóvel que não existe mais sai na abertura
  const i = d.imoveis[0];
  R.desligarAlerta(d, 'IPTU do proprietário', { imovel_id: i.id }, 'julio', { hoje });
  assert.ok(R.desligamentoDe(d, { tipo: 'IPTU do proprietário', imovel_id: i.id }));
  assert.equal(R.desligamentoDe(d, { tipo: 'IPTU do proprietário', imovel_id: i.id, contrato_id: c.id }), null, 'o do imóvel não esconde o do inquilino');
  d.alertas_desligados[0].imovel_id = 99999;
  assert.equal(R.desligamentosOrfaos(d).length, 1);
  R.rotinaDeAbertura(d, 'julio', { hoje: '2026-09-02' });
  assert.equal(d.alertas_desligados.length, 0);
  // excluir o inquilino leva junto o que estava desligado para ele
  R.desligarAlerta(d, 'Inadimplência', { contrato_id: c.id }, 'julio', { hoje });
  R.excluirContrato(d, c.id, 'julio');
  assert.equal(d.alertas_desligados.length, 0);
});

test('D14: alerta adiado some até a data, "cuidando" vale só o dia (volta amanhã), voltar reaparece e o vencido é limpo na abertura', () => {
  const { d } = base();
  R.gerarCobrancas(d, '2026-07', 'julio'); // vence 10/08/2026
  const hoje = '2026-09-01';
  const inad = R.alertasComAdiamento(d, hoje).find((a) => a.tipo === 'Inadimplência');
  assert.ok(inad && !inad.adiamento);
  R.adiarAlerta(d, inad.chave, 'adiado', 'julio', { hoje });
  assert.equal(R.alertasComAdiamento(d, hoje).find((a) => a.tipo === 'Inadimplência').adiamento.ate, '2026-09-07');
  assert.ok(R.alertasComAdiamento(d, '2026-09-08').find((a) => a.tipo === 'Inadimplência').adiamento === null);
  R.adiarAlerta(d, inad.chave, 'cuidando', 'ana', { hoje });
  assert.equal(d.adiamentos_alerta.length, 1); // trocou o anterior
  assert.equal(d.adiamentos_alerta[0].quem, 'ana');
  assert.equal(d.adiamentos_alerta[0].ate, '2026-09-01'); // some hoje, volta amanhã
  assert.ok(R.alertasComAdiamento(d, hoje).find((a) => a.tipo === 'Inadimplência').adiamento);
  assert.ok(R.alertasComAdiamento(d, '2026-09-02').find((a) => a.tipo === 'Inadimplência').adiamento === null);
  assert.equal(R.adiamentosVencidos(d, '2026-09-02').length, 1);
  assert.equal(R.rotinaDeAbertura(d, 'julio', { hoje: '2026-09-02', soConferir: true }) >= 1, true);
  R.rotinaDeAbertura(d, 'julio', { hoje: '2026-09-02' });
  assert.equal(d.adiamentos_alerta.length, 0);
  R.adiarAlerta(d, inad.chave, 'adiado', 'julio', { hoje });
  assert.equal(R.voltarAlerta(d, inad.chave, 'julio'), true);
  assert.equal(d.adiamentos_alerta.length, 0);
  assert.equal(R.voltarAlerta(d, inad.chave, 'julio'), false);
});

test('IPTU à vista no mapa: meses sem inquilino ficam com o proprietário, os ocupados com o inquilino', () => {
  const { d } = base(); // entrada 07/06/2026, cobra IPTU no mês seguinte
  const p = d.iptus[0];
  Object.assign(p, { pago_avista: true, valor_avista: 95000, data_quitacao: '2026-02-15', primeiro_vencimento_boleto: '2026-03', primeira_competencia: null, cobranca_inquilino: R.COBRANCA_IPTU_QUITADO[0] });
  const m = new Map(R.mapaIptuAvista(d, p).map((x) => [x.mesBoleto, x]));
  assert.equal(m.size, 10); // 10 parcelas, boletos de 03/2026 a 12/2026
  assert.deepEqual([m.get('2026-03').valorInquilino, m.get('2026-03').valorProprietario], [0, 10000]); // vazio: você arcou
  assert.equal(m.get('2026-07').valorProprietario > 0 && m.get('2026-07').valorInquilino > 0, true); // junho: entrou dia 7, dividido
  assert.deepEqual([m.get('2026-08').valorInquilino, m.get('2026-08').valorProprietario], [10000, 0]);
  assert.deepEqual(R.mapaIptuAvista(d, { ...p, pago_avista: false }), []);
});

test('D6: roteiro de saída segue a ordem e marca as etapas conforme os registros', () => {
  const { d, c } = base();
  assert.deepEqual(R.roteiroSaida(d, c, '2026-11-07'), []); // sem data de saída, não começou
  R.informarSaida(d, c.id, '2026-11-30', 'julio');
  let r = R.roteiroSaida(d, c, '2026-11-07');
  assert.deepEqual(r.map((x) => x.chave), ['aviso', 'vistoria', 'chaves', 'contas', 'calculo', 'garantia', 'boleto', 'arquivo']);
  assert.deepEqual(r.map((x) => x.feito), [true, false, false, false, false, false, false, false]);
  assert.equal(r[2].titulo, 'Devolução das chaves (termo assinado)');
  // Arquivo impresso ligado (padrão desde 2026-11-15): a pasta da saída espera a devolução da garantia
  assert.equal(r[7].titulo, 'Montar a pasta física da saída');
  assert.match(r[7].detalhe, /depois da devolução da garantia/);
  assert.match(r[2].detalhe, /prevista para 30\/11\/2026/);
  assert.match(r[1].detalhe, /data não marcada/);
  // B3: vistoria marcada e convite por e-mail
  R.marcarVistoriaSaida(d, c.id, '2026-12-02', '14:00', 'julio', '2026-11-07');
  r = R.roteiroSaida(d, c, '2026-11-07');
  assert.match(r[1].detalhe, /marcada para 02\/12\/2026 às 14:00 · falta mandar o convite/);
  R.inserir(d, 'envios_email', { data: '2026-11-08', chave: 'saida_vistoria', contrato_id: c.id, como: 'enviado' }, 'julio');
  assert.match(R.roteiroSaida(d, c, '2026-11-08')[1].detalhe, /convite enviado em 08\/11\/2026/);
  assert.throws(() => R.marcarVistoriaSaida(d, c.id, '2026-12-02', '25:00', 'julio'), /hora/);
  // saiu: as chaves só fecham com o termo de devolução assinado (B4)
  r = R.roteiroSaida(d, c, '2026-12-02');
  assert.equal(r[2].feito, false);
  assert.match(r[2].detalhe, /falta anexar o termo de devolução assinado/);
  R.anexarComprovante(d, 'contratos', c.id, 'termo_chaves_saida', 'termo-devolucao-chaves-2026-11-30.pdf', 'julio');
  r = R.roteiroSaida(d, c, '2026-12-02');
  assert.equal(r[2].feito, true);
  assert.ok(R.arquivosReferenciados(d).some((x) => x.nome === 'termo-devolucao-chaves-2026-11-30.pdf'));
  R.inserir(d, 'vistorias', { contrato_id: c.id, imovel_id: c.imovel_id, tipo: 'Saída', data: '2026-11-30', itens: [], inquilino_presente: 'Não veio' }, 'julio');
  assert.match(R.roteiroSaida(d, c, '2026-12-02')[1].detalhe, /inquilino: não veio · sem pendências · falta enviar o relatório/);
  R.inserir(d, 'envios_email', { data: '2026-12-01', chave: 'saida_chaves', contrato_id: c.id, como: 'enviado' }, 'julio');
  assert.match(R.roteiroSaida(d, c, '2026-12-02')[1].detalhe, /relatório enviado em 01\/12\/2026; ele pode contestar até 08\/12\/2026/);
  R.inserir(d, 'leituras', { contrato_id: c.id, imovel_id: c.imovel_id, momento: 'Saída do inquilino', data: '2026-11-30', agua: '100', energia: '200' }, 'julio');
  R.inserir(d, 'titularidades', { imovel_id: c.imovel_id, contrato_id: c.id, tipo: 'Volta para o proprietário', data: '2026-12-01', concessionaria: 'Copel' }, 'julio');
  r = R.roteiroSaida(d, c, '2026-12-02');
  assert.equal(r[1].feito, true);
  assert.equal(r[3].feito, true);
  assert.equal(r[4].feito, false);
  const e = R.inserir(d, 'encerramentos', { contrato_id: c.id, data_saida: '2026-11-30', garantia_valor: 270000, indice_percentual: 2, debitos: 0, ...R.calcularEncerramento(270000, 2, 0) }, 'julio');
  r = R.roteiroSaida(d, c, '2026-12-02');
  assert.equal(r[4].feito, true);
  assert.equal(r[5].feito, false);
  assert.match(r[5].detalhe, /devolver R\$ 2\.754,00/);
  R.marcarGarantiaDevolvida(d, e.id, '2026-12-05', 'julio');
  r = R.roteiroSaida(d, c, '2026-12-06');
  assert.equal(r[5].feito, true);
  assert.match(r[5].detalhe, /devolvida em 05\/12\/2026/);
  assert.equal(r[6].feito, false); // boleto de 11/2026 ainda não gerado
  assert.match(r[6].detalhe, /não gerado/);
  assert.match(r[7].detalhe, /guardar até 30\/11\/2036/); // garantia devolvida: a pasta já pode fechar
  assert.equal(r[7].pronta, true);
  // a etapa simples de antes (marcada à mão) continua valendo como pasta fechada
  R.marcarArquivoFisico(d, c.id, '2026-12-10', 'julio');
  assert.match(R.roteiroSaida(d, c, '2026-12-11')[7].detalhe, /pasta fechada em 10\/12\/2026/);
});

test('D9: declaração anual soma as NFs do ano por empresa, só do aluguel pago, e inclui o contrato anterior da cadeia', () => {
  const { d, c } = base();
  for (const m of ['2026-06', '2026-07', '2026-08']) R.gerarCobrancas(d, m, 'julio');
  const cbs = d.cobrancas.filter((x) => x.contrato_id === c.id).sort((a, b) => a.competencia.localeCompare(b.competencia));
  R.registrarPagamento(d, cbs[0].id, '2026-07-10', null, 'julio', { pagouEmDia: true });
  R.registrarPagamento(d, cbs[1].id, '2026-08-10', null, 'julio', { pagouEmDia: true });
  R.registrarPagamento(d, cbs[2].id, '2027-01-05', null, 'julio', {}); // pago só em 2027: fica fora de 2026
  R.numerarFaturas(d, 'julio');
  const r = R.declaracaoAnual(d, c.id, 2026);
  assert.equal(r.empresas.length, 2); // ANK e JCK, 50% cada
  assert.equal(r.empresas[0].itens.length, 2);
  assert.equal(r.total, cbs[0].valor_nf + cbs[1].valor_nf);
  assert.equal(r.empresas[0].total + r.empresas[1].total, r.total);
  assert.equal(R.declaracaoAnual(d, c.id, 2027).total, cbs[2].valor_nf);
  assert.equal(R.declaracaoAnual(d, c.id, 2025).empresas.length, 0);
});

test('impressos-002: na troca de titular cada um declara só o que pagou; na renovação da mesma pessoa, soma o anterior', () => {
  const { d, c } = base(); // Maria, CPF 000.000.000-00
  for (const m of ['2026-06', '2026-07']) R.gerarCobrancas(d, m, 'julio');
  for (const cb of d.cobrancas.filter((x) => x.contrato_id === c.id)) R.registrarPagamento(d, cb.id, cb.vencimento, null, 'julio', { pagouEmDia: true });
  R.numerarFaturas(d, 'julio');
  const daMaria = R.declaracaoAnual(d, c.id, 2026).total;
  assert.ok(daMaria > 0);
  // troca de titular: outra pessoa (sem CPF, nome diferente) → nada do anterior
  const pedro = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, inquilino_nome: 'Pedro Novo', contrato_anterior_id: c.id, data_entrada: '2026-08-01', ativo: true }, 'julio');
  assert.equal(R.declaracaoAnual(d, pedro.id, 2026).total, 0);
  // renovação: mesmo CPF (escrito sem pontos) → soma o anterior
  const renov = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, inquilino_nome: 'outro nome', inquilino_cpf: '00000000000', contrato_anterior_id: c.id, data_entrada: '2026-08-01', ativo: true }, 'julio');
  assert.equal(R.declaracaoAnual(d, renov.id, 2026).total, daMaria);
  // sem CPF nos dois: pelo nome, sem acento nem maiúsculas
  assert.equal(R.mesmaPessoaDoContrato({ inquilino_nome: 'José  da Silva' }, { inquilino_nome: 'JOSE DA SILVA' }), true);
  assert.equal(R.mesmaPessoaDoContrato({ inquilino_nome: 'José' }, { inquilino_nome: 'Pedro' }), false);
});

test('NFs: numera só os pagamentos marcados (mês fechado) e lembra do Airbnb antes', () => {
  const { d } = base();
  const sala = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 204', endereco: 'Rua Teste, 1' }, 'julio');
  d.proxima_fatura = 200;
  R.gerarCobrancas(d, '2026-09', 'julio');
  R.gerarCobrancas(d, '2026-10', 'julio');
  R.registrarPagamento(d, 1, '2026-10-10', null, 'julio'); // outubro: mês fechado em 09/11
  R.registrarPagamento(d, 2, '2026-11-05', null, 'julio'); // novembro: mês em andamento
  assert.deepEqual([R.mesFechado('2026-10', '2026-11-09'), R.mesFechado('2026-11', '2026-11-09')], [true, false]);
  const pend = R.pendentesDeFatura(d);
  assert.deepEqual(pend.map(R.chavePendente), ['cobranca:1', 'cobranca:2']);
  // sem nenhum imóvel Airbnb nem ganho lançado: não lembra (item 14 do teste de ponta a ponta, 16/11/2026)
  assert.deepEqual(R.lembretesAirbnb(d, ['2026-10'], '2026-11-09'), []);
  R.inserir(d, 'imoveis', { tipo: 'airbnb', nome: 'Grupo Airbnb' }, 'julio');
  // sem ganho do Airbnb em outubro: lembra de lançar; com a entrada no extrato sem destino: avisa a entrada
  assert.match(R.lembretesAirbnb(d, ['2026-10', '2026-11'], '2026-11-09').join(' | '), /Nenhuma entrada do Airbnb lançada em 10\/2026/);
  d.movimentacoes_banco = [{ id: 1, tipo: 'entrada', data: '2026-10-20', valor: 90000, titulo: 'PIX RECEBIDO AIRBNB PAYMENTS', classificacao: null }];
  const l = R.lembretesAirbnb(d, ['2026-10'], '2026-11-09');
  assert.equal(l.length, 1);
  assert.match(l[0], /1 entrada\(s\) do Airbnb no extrato de 10\/2026 ainda sem destino \(R\$ 900,00\)/);
  d.movimentacoes_banco[0].classificacao = 'airbnb';
  R.lancarGanhoAirbnb(d, sala.id, { data_recebimento: '2026-10-20', competencia: '2026-10', valor: 90000 }, 'julio');
  assert.match(R.lembretesAirbnb(d, ['2026-10'], '2026-11-09')[0], /ainda não viraram NF/);
  R.gerarNfAirbnb(d, '2026-10', 'julio', '2026-11-09');
  assert.deepEqual(R.lembretesAirbnb(d, ['2026-10', '2026-11'], '2026-11-09'), [], 'novembro (em andamento) não entra no lembrete');
  // marcados: o aluguel de outubro e a NF do Airbnb de outubro (31/10); novembro fica na fila
  const outubro = R.pendentesDeFatura(d).filter((p) => p.data.slice(0, 7) === '2026-10').map(R.chavePendente);
  const r = R.numerarFaturas(d, 'julio', { apenas: outubro });
  assert.deepEqual(r.numeradas.map((n) => [n.numero, n.data]), [[200, '2026-10-10'], [201, '2026-10-31']]);
  assert.deepEqual(R.pendentesDeFatura(d).map(R.chavePendente), ['cobranca:2']);
  assert.equal(R.airbnbDoMes(d, '2026-10').numerada, 201);
});

test('novo valor negociado: o complemento da caução continua (caução acompanha o aluguel novo)', () => {
  const d = R.bancoVazio();
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 9', endereco: 'Rua Teste, 9', cidade: 'Curitiba' }, 'julio');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Joana Teste', inquilino_cpf: '529.982.247-25',
    data_entrada: '2025-03-01', vigencia_inicio: '2025-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 10, garantia_tipo: 'Caução', caucao_valor: 540000, caucao_data: '2025-03-01', caucao_meses: 3, comprovante_caucao: 'c.pdf' }, 'julio');
  R.registrarRenovacao(d, c.id, { data: '2026-03-01', tipo: 'Novo valor negociado', novo_valor: 220000, novo_percentual: 10 }, 'julio');
  const x = R.complementoCaucao(d, c);
  assert.ok(x && x.complemento > 0, 'continua pedindo o complemento da caução');
  assert.equal(x.correcao.indice, 'Negociado');
});

test('aditivo da troca já gravado: a cláusula antiga das contas de consumo vira a nova (empresa troca, com autorização)', () => {
  const d = R.bancoVazio();
  const antiga = '**CLÁUSULA #** – {s:O LOCATÁRIO ENTRANTE transferirá|Os LOCATÁRIOS ENTRANTES transferirão} para o seu nome, em até 30 (trinta) dias, a titularidade das contas de consumo que estejam a seu cargo no contrato, com a colaboração {a:do LOCATÁRIO SAINTE|dos LOCATÁRIOS SAINTES}.[se seguro_inquilino] O seguro contra incêndio em vigor continua até o fim da apólice e será renovado em nome {s:do LOCATÁRIO ENTRANTE|dos LOCATÁRIOS ENTRANTES}.[fim]';
  d.modelos_contrato.push({ id: 7, nome: 'Troca (meu)', tipo: 'aditivo_troca', texto: `## DISPOSIÇÕES FINAIS\n\n${antiga}\n\nfim` });
  R.normalizar(d);
  const t = d.modelos_contrato.find((m) => m.id === 7).texto;
  assert.ok(!t.includes('em até 30 (trinta) dias, a titularidade'));
  assert.match(t, /DAS CONTAS DE CONSUMO/);
  assert.match(t, /autorizam expressamente/);
  assert.match(t, /O seguro contra incêndio em vigor continua/);
  R.normalizar(d);
  assert.equal(d.modelos_contrato.find((m) => m.id === 7).texto, t, 'não troca duas vezes');
});

test('B5: valor de cada reparo da vistoria de saída entra no roteiro e só guarda as pendências atuais', () => {
  const { d, c } = base();
  R.informarSaida(d, c.id, '2026-11-30', 'julio');
  const v = R.inserir(d, 'vistorias', { contrato_id: c.id, imovel_id: c.imovel_id, tipo: 'Saída', data: '2026-11-30', itens: [], inquilino_presente: 'Acompanhou',
    descritivo: '- Porta da sala: DIFERENÇA: riscada\n- Parede da sala: DIFERENÇA: furos de quadro' }, 'julio');
  const pend = K.resultadoVistoriaSaida(d, c).pendencias;
  assert.equal(pend.length, 2);
  assert.match(R.roteiroSaida(d, c, '2026-12-02')[1].detalhe, /2 reparo\(s\); falta o valor de 2/);
  R.valoresReparos(d, v.id, [{ pendencia: pend[0], valor: 35000, orcamento: 'Pinturas Silva' }, { pendencia: pend[1], valor: 70000, orcamento: '' }, { pendencia: 'outra', valor: 100, orcamento: '' }], 'julio');
  const r = K.resultadoVistoriaSaida(d, c);
  assert.equal(r.totalReparos, 105000);
  assert.equal(Object.keys(R.buscar(d, 'vistorias', v.id).reparos).length, 2);
  assert.equal(K.textoReparo(r.reparos[0]), `${pend[0]}: R$ 350,00 (Pinturas Silva)`);
  assert.match(R.roteiroSaida(d, c, '2026-12-02')[1].detalhe, /2 reparo\(s\): R\$ 1\.050,00/);
  assert.throws(() => R.valoresReparos(d, v.id, [{ pendencia: pend[0], valor: -1, orcamento: '' }], 'julio'), /Valor inválido/);
});

test('saida-031: termo aditivo que não valeu (arquivo errado ou sem assinatura de todos) desfaz a mudança', () => {
  // vencimento do dia 10 para o 15
  const { d, c } = base();
  for (const m of ['2026-11', '2026-12', '2027-01']) R.gerarCobrancas(d, m, 'julio');
  const dia = c.dia_vencimento;
  const a = R.salvarAditivoVencimento(d, c.id, { data: '2026-11-05', dia_novo: '15', mes: '2026-12', texto: 'texto' }, 'julio');
  R.assinarAditivo(d, a.id, { data: '2026-11-06', arquivo: 'termo.pdf' }, 'julio');
  assert.equal(c.dia_vencimento, 15);
  const emAberto = () => d.cobrancas.filter((x) => x.contrato_id === c.id && x.vencimento >= '2026-12-01').map((x) => Number(x.vencimento.slice(8)));
  assert.ok(emAberto().every((x) => x === 15));
  // um boleto alterado à mão também volta ao dia antigo, com os valores digitados (decisão do dono de 24/11/2026, BOL-08;
  // antes ficava no dia novo)
  const manual = d.cobrancas.find((x) => x.contrato_id === c.id && x.vencimento.startsWith('2027-01'));
  R.atualizar(d, 'cobrancas', manual.id, { editado_manual: true, outros: 12345 }, 'julio');
  const txt = R.desfazerAditivo(d, a.id, 'julio');
  assert.match(txt, new RegExp(`volta ao dia ${dia}`));
  assert.equal(c.dia_vencimento, dia);
  assert.equal(R.buscar(d, 'aditivos', a.id).arquivo, null, 'o termo volta a aguardar assinatura');
  assert.equal(Number(manual.vencimento.slice(8)), dia, 'alterado à mão também volta (BOL-08)');
  assert.equal(manual.outros, 12345, 'o valor digitado fica');
  assert.ok(d.cobrancas.filter((x) => x.contrato_id === c.id && x.vencimento >= '2026-12-01').every((x) => Number(x.vencimento.slice(8)) === dia));
  assert.match(d.historico.map((h) => h.descricao).join('\n'), /alterado à mão: os valores ficam/);
  // novo valor: a renovação sai e os boletos em aberto voltam ao aluguel anterior
  const antes = R.boletoDoMes(d, c.id, '2027-01').aluguel;
  const r = R.registrarRenovacao(d, c.id, { data: '2026-12-01', tipo: 'Novo valor negociado', novo_valor: 150000, vale_desde: '2027-01' }, 'julio');
  R.atualizar(d, 'cobrancas', manual.id, { editado_manual: false }, 'julio');
  R.recalcularCobrancas(d, (x) => x.contrato_id === c.id, 'julio');
  const termo = R.aditivoDaRenovacao(d, r.id);
  R.atualizar(d, 'aditivos', termo.id, { arquivo: 'aceite.pdf', assinado_em: '2026-12-02' }, 'julio');
  assert.notEqual(R.boletoDoMes(d, c.id, '2027-01').aluguel, antes);
  R.desfazerAditivo(d, termo.id, 'julio');
  assert.ok(!R.buscar(d, 'renovacoes', r.id));
  assert.ok(!R.buscar(d, 'aditivos', termo.id));
  assert.equal(R.boletoDoMes(d, c.id, '2027-01').aluguel, antes);
  // excluir o termo inteiro
  const b = R.salvarAditivoVencimento(d, c.id, { data: '2026-11-07', dia_novo: '20', mes: '2026-12', texto: 'texto' }, 'julio');
  R.assinarAditivo(d, b.id, { data: '2026-11-08', arquivo: 'termo2.pdf' }, 'julio');
  R.desfazerAditivo(d, b.id, 'julio', { excluirTermo: true });
  assert.ok(!R.buscar(d, 'aditivos', b.id));
  assert.equal(c.dia_vencimento, dia);
});

test('fechamento: o condomínio do mês corrente já pode ser conferido e o botão leva à tela Ressarcimentos do mês (24 e 27/11/2026)', () => {
  const { d, c } = base();
  c.conta_condominio = 'Por conta do inquilino';
  c.condominio_conferido_ate = '2026-10';
  const hoje = '2026-11-24';
  // Ascot: boleto do condomínio de 11/2026 vence em 05/12 e chegou em 24/11; o fechamento de 12/2026 dizia "nada a conferir"
  let e = R.etapasFechamento(d, '2026-12', hoje).find((x) => x.chave === 'condominio');
  assert.equal(e.pendentes, 1);
  assert.equal(e.feito, false);
  assert.equal(e.prevista, false);
  assert.match(e.titulo, /condomínio de 11\/2026 \(boleto do condomínio que vence em 12\/2026/);
  assert.equal(e.link, '#/ressarcimentos?mes=2026-11');
  // o alerta do Painel continua só para o mês que acabou
  assert.equal(R.alertaCondominio(c, hoje), null);
  assert.equal(R.condominioAConferir(c, hoje, { ate: '2026-11' }), '2026-11');
  // conferido: a etapa fica feita, e o botão continua levando ao inquilino (não à lista dos inquilinos)
  R.marcarCondominioConferido(d, c.id, '2026-11', 'julio');
  e = R.etapasFechamento(d, '2026-12', hoje).find((x) => x.chave === 'condominio');
  assert.equal(e.pendentes, 0);
  assert.equal(e.feito, true);
  assert.equal(e.detalhe, 'nada a conferir');
  assert.equal(e.link, '#/ressarcimentos?mes=2026-11');
  // mês de depois (01/2027 = condomínio de 12/2026): previsto até 01/12
  e = R.etapasFechamento(d, '2027-01', hoje).find((x) => x.chave === 'condominio');
  assert.equal(e.prevista, true);
  assert.equal(e.feito, false);
  // os meses passados continuam como antes: 11/2026 (condomínio de 10/2026) pendente se não conferido
  c.condominio_conferido_ate = '2026-09';
  e = R.etapasFechamento(d, '2026-11', hoje).find((x) => x.chave === 'condominio');
  assert.equal(e.pendentes, 1);
  // contrato sem conferência anotada não cobra meses antigos (só o que acabou)
  delete c.condominio_conferido_ate;
  assert.equal(R.etapasFechamento(d, '2026-09', hoje).find((x) => x.chave === 'condominio').pendentes, 0);
  // dois inquilinos que pagam condomínio: o "Abrir" leva à tela Ressarcimentos do mês (27/11/2026), com os dois
  R.inserir(d, 'contratos', { ...c, id: undefined, inquilino_nome: 'Fulano de Teste', condominio_conferido_ate: '2026-11' }, 'julio');
  e = R.etapasFechamento(d, '2026-12', hoje).find((x) => x.chave === 'condominio');
  assert.equal(e.link, '#/ressarcimentos?mes=2026-11');
});

test('ressarcimento lançado sem a data do pagamento: falta o comprovante e o desconto só entra com a data (24/11/2026)', () => {
  const { d, c } = base();
  c.conta_condominio = 'Por conta do inquilino';
  c.reserva_valor = 0;
  // condomínio de 11/2026 vence em 05/12: o boleto previsto é o que vence em 01/2027 (referência 12/2026)
  assert.equal(R.competenciaDoAbatimentoPrevisto(c, '2026-11'), '2026-12');
  assert.equal(R.competenciaDoAbatimentoPrevisto(c, '2026-11'), R.competenciaDoAbatimento(c, '2026-12-05'));
  R.gerarCobrancas(d, '2026-12', 'julio');
  const r = R.inserir(d, 'ressarcimentos', { contrato_id: c.id, competencia_condominio: '2026-11', descricao: 'Fundo de obras', valor: 15000, competencia_abatimento: '2026-12' }, 'julio');
  let cb = R.aplicarRessarcimentos(d, c, '2026-12', 'julio');
  assert.equal(cb.ressarcimento, 0, 'sem a data, o boleto sai sem o desconto');
  assert.match(R.alertaRessarcimentoSemComprovante(d, c).texto, /Falta o comprovante.*Fundo de obras R\$ 150,00 \(condomínio de 11\/2026\): o boleto que vence em 01\/2027 está sem o desconto/);
  assert.deepEqual(R.taxasNoBoleto(d, cb), []);
  // sem boleto ainda: não vira crédito na saída
  assert.deepEqual(R.ressarcimentosEmCredito(d, c), []);
  // comprovante chegou: a data posta faz o desconto entrar no boleto em aberto
  R.atualizar(d, 'ressarcimentos', r.id, { data_pagamento: '2026-12-05' }, 'julio');
  cb = R.aplicarRessarcimentos(d, c, '2026-12', 'julio');
  assert.equal(cb.ressarcimento, 15000);
  assert.equal(R.alertaRessarcimentoSemComprovante(d, c), null);
  // a data apagada de novo: o desconto sai
  R.atualizar(d, 'ressarcimentos', r.id, { data_pagamento: null }, 'julio');
  cb = R.aplicarRessarcimentos(d, c, '2026-12', 'julio');
  assert.equal(cb.ressarcimento, 0);
  // boleto pago sem o comprovante: o aviso diz que saiu sem o desconto
  R.registrarPagamento(d, cb.id, '2027-01-05', null, 'julio', { pagouEmDia: true });
  assert.match(R.alertaRessarcimentoSemComprovante(d, c).texto, /saiu sem o desconto/);
});

// Decisão do dono de 25/11/2026 ("Pedro sem reserva" e "abater do que a Maria deve"): na troca de titular a reserva não passa ao
// novo; a parte de quem saiu que não foi usada abate os boletos em aberto dele e o resto é crédito no acerto ou fica a devolver.
function trocaComReservaParada({ garantia = 'Fiador', pagarJulho = true } = {}) {
  const { d, c } = base(); // reserva de R$ 500,00
  c.reserva_competencia = '2026-11'; // marcada para um mês depois da troca: não chega a ser usada
  if (garantia === 'Caução') {
    Object.assign(c, { garantia_tipo: 'Caução', caucao_valor: 243000, caucao_meses: 2, caucao_data: '2026-06-07' });
    R.registrarDepositoGarantia(d, c.id, 'caucao', { data: '2026-06-08', valor: 243000, arquivo: 'cau.pdf' }, 'julio');
  } else c.garantia_tipo = garantia;
  R.gerarCobrancas(d, '2026-06', 'julio');
  R.gerarCobrancas(d, '2026-07', 'julio');
  for (const cb of d.cobrancas) if (cb.competencia === '2026-06' || pagarJulho) cb.data_pagamento = '2026-07-10';
  const { id, ...resto } = c;
  const novo = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Pedro Novo', contrato_anterior_id: c.id, data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01',
    reserva_valor: 0, reserva_data: null, reserva_competencia: null, garantia_tipo: 'Fiador', caucao_valor: null, comprovante_caucao: null, caucao_por_depositos: null, garantia_na_troca: 'nova' }, 'julio');
  R.inserir(d, 'aditivos', { contrato_id: novo.id, imovel_id: novo.imovel_id, tipo: 'Troca de titular', data: '2026-07-20', assunto: 'Troca', texto: 'termo', arquivo: 'termo.pdf' }, 'j');
  R.transferirHeranca(d, novo.id, 'julio', '2026-08-01');
  return { d, c, novo };
}

test('troca: reserva não usada de quem sai (sem garantia em dinheiro) fica a devolver, com "Devolvi"; o novo fica sem reserva', () => {
  const { d, c, novo } = trocaComReservaParada();
  assert.deepEqual([novo.reserva_valor, R.saldoReserva(d, novo)], [0, 0], 'Pedro sem reserva');
  assert.equal(R.reservaParadaNaTroca(d, c), 50000);
  assert.deepEqual(R.acertoDaReservaNaTroca(d, c), { valor: 50000, onde: 'devolver' });
  const alerta = () => R.todosAlertas(d, '2026-08-05').find((a) => a.contrato_id === c.id && a.tipo === 'Reserva do imóvel' && /Devolvi/.test(a.texto));
  assert.match(alerta().texto, /devolva R\$ 500,00 .* a Maria Exemplo/);
  assert.throws(() => R.registrarReservaDevolvida(d, c.id, '', 'julio'), /data/);
  assert.equal(R.registrarReservaDevolvida(d, c.id, '2026-08-05', 'julio'), 50000);
  assert.deepEqual([R.saldoReserva(d, c), R.acertoDaReservaNaTroca(d, c), alerta()], [0, null, undefined]);
  R.desfazerReservaDevolvida(d, c.id, 'julio');
  assert.equal(R.reservaParadaNaTroca(d, c), 50000, 'desfeito: volta a ficar a devolver');
});

test('troca: reserva não usada abate primeiro o boleto em aberto de quem sai (mesmo de mês antes do marcado)', () => {
  const { d, c } = trocaComReservaParada({ pagarJulho: false });
  const julho = R.boletoDoMes(d, c.id, '2026-07');
  assert.equal(julho.reserva_utilizada, 50000, 'o aluguel de julho, em aberto, abate a reserva');
  assert.equal(R.reservaParadaNaTroca(d, c), 0);
  assert.equal(R.acertoDaReservaNaTroca(d, c), null);
});

test('troca: com caução a devolver, a reserva não usada entra nos créditos: débitos R$ 300,00 → sobram R$ 200,00 com a garantia', () => {
  const { d, c } = trocaComReservaParada({ garantia: 'Caução' });
  assert.deepEqual(R.acertoDaReservaNaTroca(d, c), { valor: 50000, onde: 'devolucao' });
  const cred = R.creditosDaSaida(d, c);
  assert.equal(cred.total, 50000);
  assert.match(cred.itens[0].texto, /^Reserva não usada \(dada em .*\): R\$ 500,00$/);
  assert.equal(R.todosAlertas(d, '2026-08-05').some((a) => a.contrato_id === c.id && a.tipo === 'Reserva do imóvel' && /Devolvi/.test(a.texto)), false, 'vai na devolução da garantia');
  const dev = R.salvarDevolucaoGarantia(d, c.id, { data: '2026-08-10', garantia_valor: 243000, indice_percentual: 0, debitos: 30000, debitos_descricao: 'Conta de água',
    creditos: 50000, creditos_descricao: cred.itens[0].texto }, 'julio');
  assert.equal(dev.reserva_creditada, 50000);
  assert.equal(dev.saldo, 243000 - 30000 + 50000, 'garantia − R$ 300,00 + R$ 500,00: os R$ 200,00 que sobram voltam com ela');
  assert.deepEqual([R.saldoReserva(d, c), R.acertoDaReservaNaTroca(d, c)], [0, null]);
  // editar a devolução mantém o crédito (o da própria devolução não conta contra ela)
  assert.equal(R.salvarDevolucaoGarantia(d, c.id, { ...dev }, 'julio', dev.id).reserva_creditada, 50000);
  // excluída a devolução, a reserva volta a ficar parada
  R.excluir(d, 'devolucoes_garantia', dev.id, 'julio');
  assert.equal(R.reservaParadaNaTroca(d, c), 50000);
});
