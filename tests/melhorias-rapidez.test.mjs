// Melhorias 73, 76, 77, 79, 80 e 81 (pacote de 06/12/2026, frente 8), no banco do kit de teste: o resultado é o mesmo de antes,
// com menos conta; e o que mudou de regra (excluir contrato com novo titular, imagem do Pix fora do histórico).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../docs/js/regras.js';
import { HOJE, montarBanco } from './kit/banco.mjs';

const kit = await montarBanco();
const copia = () => structuredClone(kit.banco);

test('73: calendário e etapas atrasadas com as etapas já calculadas dão o mesmo resultado', () => {
  const d = copia();
  const mes = HOJE.slice(0, 7);
  const pend = R.pendentesDeFatura(d);
  let contas = 0;
  const guardadas = new Map();
  const etapasDe = (m) => { if (!guardadas.has(m)) { contas += 1; guardadas.set(m, R.etapasFechamento(d, m, HOJE, { pendentes: pend })); } return guardadas.get(m); };
  assert.deepEqual(R.eventosDoMes(d, mes, HOJE, { etapasDe }), R.eventosDoMes(d, mes, HOJE));
  assert.deepEqual(R.etapasAtrasadas(d, mes, HOJE, { etapasDe }), R.etapasAtrasadas(d, mes, HOJE));
  const antes = contas;
  R.eventosDoMes(d, mes, HOJE, { etapasDe });
  assert.equal(contas, antes, 'o segundo calendário do mesmo banco não refaz o fechamento');
});

test('76: tamanho dos dados sem os bytes só conta; com os bytes, igual a antes', () => {
  const d = copia();
  const leve = R.tamanhoDoBanco(d, { bytes: false });
  assert.equal(leve.bytes, null);
  assert.equal(leve.historico.bytes, null);
  assert.equal(leve.historico.registros, d.historico.length);
  assert.ok(leve.tabelas.every((t) => t.bytes === null));
  const cheio = R.tamanhoDoBanco(d);
  assert.equal(cheio.bytes, new TextEncoder().encode(JSON.stringify(d)).length);
  assert.equal(leve.registros, cheio.registros);
  assert.equal(leve.anexos, cheio.anexos);
  assert.deepEqual(leve.tabelas.map((t) => [t.tabela, t.registros]).sort(), cheio.tabelas.map((t) => [t.tabela, t.registros]).sort());
  assert.equal(R.tamanhoDoBanco(d, { bytes: false }), cheio, 'depois de medido, mostra a medida');
});

test('77: a cópia da prévia do Desfazer não muda o banco e copia só o que a prévia usa', () => {
  const d = copia();
  const antes = JSON.stringify(d);
  const c = R.copiaParaPrevia(d);
  assert.deepEqual(Object.keys(c), Object.keys(d));
  assert.notEqual(c.historico, d.historico);
  assert.equal(c.historico[0], d.historico[0], 'linhas antigas do histórico: as mesmas (nunca mudam)');
  c.contratos[0].inquilino_nome = 'Mudado na cópia';
  c.cobrancas.push({ id: 9999 });
  c.historico.push({ descricao: 'na cópia' });
  c.seq.cobrancas = 123456;
  c.revisao = 999;
  assert.equal(JSON.stringify(d), antes, 'o banco de verdade não mudou');
  // prévia de uma alteração sem boleto (seguradora): nenhum boleto, e o banco fica igual
  const s = R.inserir(d, 'seguros', { contrato_id: kit.ids.ana, seguradora: 'Seguradora A', vigencia_inicio: '2026-11-01', vigencia_fim: '2027-10-31' }, 'kit');
  R.atualizar(d, 'seguros', s.id, { seguradora: 'Seguradora B' }, 'kit', 'Troca da seguradora');
  const linha = d.historico.length - 1;
  const depois = JSON.stringify(d);
  const p = R.previaDoDesfazer(d, R.gravacaoDesfazivel(d, linha), (db, itens) => R.desfazerAlteracoes(db, itens, 'admin'));
  assert.equal(p.campos.length, 1);
  assert.match(p.campos[0], /Seguradora B → Seguradora A/);
  assert.deepEqual(p.boletos, []);
  assert.equal(JSON.stringify(d), depois);
  // alteração com boleto recalculado: o boleto aparece, como antes
  R.atualizar(d, 'contratos', kit.ids.ana, { aluguel_inicial: 190000 }, 'kit', 'Aluguel corrigido');
  R.recalcularCobrancas(d, (cb) => cb.contrato_id === kit.ids.ana && !cb.data_pagamento, 'kit');
  const alt = d.historico.findLastIndex((h) => h.descricao === 'Aluguel corrigido');
  const q = R.previaDoDesfazer(d, R.gravacaoDesfazivel(d, alt), (db, itens) => {
    for (const { tabela, id } of R.desfazerAlteracoes(db, itens, 'admin')) if (tabela === 'contratos') R.recalcularCobrancas(db, (cb) => cb.contrato_id === id && !cb.data_pagamento, 'admin');
  });
  assert.deepEqual(q.boletos, ['Boleto 11/2026 de Ana Caução Teste: R$ 1.908,50 → R$ 1.808,50']);
});

test('79: excluir o contrato que continua com o novo titular é barrado também na regra (Elisa → Fábio)', () => {
  const d = copia();
  assert.throws(() => R.excluirContrato(d, kit.ids.elisa, 'kit'), /continua com Fábio Novo Teste/);
  assert.ok(R.buscar(d, 'contratos', kit.ids.elisa), 'Elisa continua');
});

test('80: fila de NF com os contratos num Map: a mesma lista', () => {
  const d = copia();
  const fila = R.pendentesDeFatura(d);
  const esperado = d.cobrancas.filter((cb) => cb.data_pagamento && cb.valor_nf > 0 && !R.faturasDe(d, 'cobranca', cb.id).length
    && R.geraNf(R.buscar(d, 'contratos', cb.contrato_id))).map((cb) => cb.id).sort((a, b) => a - b);
  assert.deepEqual(fila.filter((p) => p.tipo === 'cobranca').map((p) => p.registro.id).sort((a, b) => a - b), esperado);
  assert.ok(esperado.length > 0);
});

test('81: boleto excluído vai ao histórico sem a imagem do Pix (o resto do banco fica)', () => {
  const d = copia();
  const cb = R.buscar(d, 'cobrancas', kit.ids.diegoBoleto);
  cb.banco = { situacao: 'cancelado', nosso_numero: '123', pix_qr_base64: 'A'.repeat(4000), linha_digitavel: '33690.00001' };
  R.excluir(d, 'cobrancas', cb.id, 'kit', 'Boleto excluído');
  const h = d.historico[d.historico.findLastIndex((x) => x.acao === 'Exclusão' && x.tabela === 'cobrancas')];
  assert.equal(h.detalhes.banco.pix_qr_base64, '(imagem guardada só no boleto)');
  assert.equal(h.detalhes.banco.nosso_numero, '123');
  assert.equal(cb.banco.pix_qr_base64.length, 4000, 'o registro excluído não foi mexido');
});
