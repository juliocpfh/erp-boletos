// Melhoria 74 (pacote de 06/12/2026): teste leve de rapidez. Monta pelas regras um banco médio (100 imóveis, 150 contratos, 24
// meses) com tools/medir-rapidez.mjs e confere que as contas das telas e as ações em lote ficam abaixo dos limites do banco grande
// (aqui sobra folga: o teste não falha por um computador lento, só se alguma conta voltar a crescer ao quadrado). O banco grande
// de verdade (10.800 boletos) roda com `node tools/medir-rapidez.mjs`, fora do checar. Também os índices novos (melhoria 75):
// o resultado é o mesmo de procurar na lista inteira.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../docs/js/regras.js';
import { HOJE, LIMITES, medirTelas, montarBancoGrande } from '../tools/medir-rapidez.mjs';
import { conferirNadaSePerde } from './kit/nada-se-perde.mjs';

test('banco médio (2.400 boletos): telas e ações em lote abaixo dos limites, e o dinheiro fecha', () => {
  const a = performance.now();
  const d = montarBancoGrande({ imoveis: 100, contratos: 150, meses: 24 });
  assert.ok(performance.now() - a < 20000, 'montar o banco médio');
  assert.equal(d.contratos.length, 150);
  assert.ok(d.cobrancas.length > 2000 && d.faturas.length > 1800, `${d.cobrancas.length} boletos, ${d.faturas.length} NFs`);
  assert.deepEqual(conferirNadaSePerde(d, HOJE), []);
  const medidas = medirTelas(d, { vezes: 1 });
  assert.deepEqual(medidas.map((m) => m.chave).sort(), Object.keys(LIMITES).sort());
  for (const m of medidas) assert.ok(m.ms < m.limite, `${m.nome}: ${m.ms.toFixed(0)} ms (limite ${m.limite})`);
});

test('códigos e buscas com as listas guardadas: o mesmo de procurar na lista inteira, também depois de excluir e incluir', () => {
  const d = montarBancoGrande({ imoveis: 30, contratos: 30, meses: 4 });
  const lista = d.cobrancas;
  assert.ok(lista.length >= 64, 'lista grande o bastante para usar o lugar guardado');
  for (const cb of lista.slice(0, 20)) assert.equal(R.buscar(d, 'cobrancas', cb.id), cb);
  assert.equal(R.buscar(d, 'cobrancas', String(lista[5].id)), lista[5], 'código como texto, como antes');
  // exclui um do meio: os de depois mudam de lugar e continuam achados
  const meio = lista[10];
  const depois = lista[11];
  R.excluir(d, 'cobrancas', meio.id, 'teste');
  assert.equal(R.buscar(d, 'cobrancas', meio.id), undefined);
  assert.equal(R.buscar(d, 'cobrancas', depois.id), depois);
  // registro posto por fora no lugar de outro (mesmo tamanho): a busca confere e acha o certo
  const trocado = { ...lista[3], id: 99999 };
  const velho = lista[3];
  lista[3] = trocado;
  assert.equal(R.buscar(d, 'cobrancas', velho.id), undefined);
  assert.equal(R.buscar(d, 'cobrancas', 99999), trocado);
  lista[3] = velho;
  // o próximo código nunca repete um que já existe, mesmo com o seq atrasado
  const maior = Math.max(...lista.map((x) => x.id));
  d.seq.cobrancas = 1;
  const novo = R.inserir(d, 'cobrancas', { contrato_id: lista[0].contrato_id, competencia: '2030-01' }, 'teste');
  assert.equal(novo.id, maior + 1);
  assert.equal(R.buscar(d, 'cobrancas', novo.id), novo);
  const outro = R.inserir(d, 'cobrancas', { contrato_id: lista[0].contrato_id, competencia: '2030-02' }, 'teste');
  assert.equal(outro.id, maior + 2);
  // NFs da origem: as canceladas saem na hora (a situação é conferida a cada uso)
  const nf = d.faturas.find((f) => f.situacao === 'Emitida' && f.origem_tipo === 'cobranca');
  assert.deepEqual(R.faturasDe(d, 'cobranca', nf.origem_id).map((f) => f.id), d.faturas.filter((f) => f.origem_tipo === 'cobranca' && f.origem_id === nf.origem_id && f.situacao === 'Emitida').map((f) => f.id));
  R.atualizar(d, 'faturas', nf.id, { situacao: 'Cancelada' }, 'teste');
  assert.ok(!R.faturasDe(d, 'cobranca', nf.origem_id).includes(nf));
  assert.ok(R.faturasDe(d, 'cobranca', nf.origem_id, false).includes(nf));
  const nova = R.inserir(d, 'faturas', { origem_tipo: 'cobranca', origem_id: nf.origem_id, situacao: 'Emitida', numero: 1 }, 'teste');
  assert.ok(R.faturasDe(d, 'cobranca', nf.origem_id).includes(nova), 'NF incluída entra na hora');
});
