import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../docs/js/calculos.js';
import * as R from '../docs/js/regras.js';

// Pedido do dono, 07/12/2026: o fechamento de agora é o do mês que acabou; contas pagas por nós só depois da virada (marcada
// antes não vale); etapa "imprimir as NFs e arquivar" depois de numerar; desfazer o "conferido" do condomínio. Dados fictícios.
function base() {
  const d = R.normalizar(R.bancoVazio());
  d.criado_em = '2026-01-01T00:00:00.000Z';
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true }, 'j');
  const casa = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Casa 9', endereco: 'Rua Exemplo, 9', cidade: 'Curitiba' }, 'j');
  R.inserir(d, 'participacoes', { imovel_id: casa.id, emitente_id: ank.id, percentual: 100 }, 'j');
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Inquilino Teste', inquilino_cpf: '529.982.247-25', data_entrada: '2026-01-01', vigencia_inicio: '2026-01-01',
    prazo_meses: 30, aluguel_inicial: 100000, dia_vencimento: 10, garantia_tipo: 'Fiador', condominio_pago_por: 'inquilino' }, 'j');
  return { d, casa, c, ank };
}

test('o fechamento de agora é o do mês que acabou', () => {
  assert.equal(C.mesEmFechamento('2026-12-07'), '2026-11');
  assert.equal(C.tituloFechamento(C.mesEmFechamento('2026-12-07')), 'Fechamento de dezembro de 2026 (referente a novembro de 2026)');
  assert.equal(C.mesEmFechamento('2027-01-02'), '2026-12');
});

test('contas pagas por nós: só depois da virada; marcada antes de o mês acabar não vale', () => {
  const { d } = base();
  R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Sala 3 (vaga)', endereco: 'Rua Exemplo, 3', cidade: 'Curitiba' }, 'j');
  const contas = (hoje) => R.etapasFechamento(d, '2026-11', hoje).find((e) => e.chave === 'contas');
  assert.equal(contas('2026-11-20').aPartirDe, '2026-12-01');
  R.marcarEtapaFechamento(d, '2026-11', 'contas', true, 'j');
  d.fechamentos.find((f) => f.etapa === 'contas').feito_em = '2026-11-10';
  const e = contas('2026-12-07');
  assert.ok(e.pendentes > 0);
  assert.equal(e.feito, false, 'marcada em 10/11 não vale');
  assert.match(e.detalhe, /Sala 3.*marcada em 10\/11\/2026, antes de o mês acabar/);
  d.fechamentos.find((f) => f.etapa === 'contas').feito_em = '2026-12-05';
  assert.equal(contas('2026-12-07').feito, true, 'marcada depois da virada vale');
});

test('imprimir as NFs e arquivar: logo depois de numerar, pede no fechamento recente até marcar', () => {
  const { d, ank } = base();
  const etapas = (hoje) => R.etapasFechamento(d, '2026-11', hoje);
  const chaves = etapas('2026-12-07').map((e) => e.chave);
  assert.equal(chaves.indexOf('imprimir'), chaves.indexOf('nfs') + 1);
  assert.equal(etapas('2026-12-07').find((e) => e.chave === 'imprimir').feito, true, 'sem NF no mês: feita sozinha');
  R.inserir(d, 'faturas', { numero: 7, emissao: '2026-11-12', situacao: 'Emitida', emitente_id: ank.id, valor: 100000, origem_tipo: 'avulsa', origem_id: 1, percentual: 100 }, 'j');
  const im = () => etapas('2026-12-07').find((e) => e.chave === 'imprimir');
  assert.deepEqual([im().feito, im().link], [false, '#/faturas?mes=2026-11']);
  assert.match(im().detalhe, /1 NF emitida/);
  assert.equal(etapas('2027-04-01').find((e) => e.chave === 'imprimir').feito, true, 'meses antigos não voltam a cobrar');
  R.marcarEtapaFechamento(d, '2026-11', 'imprimir', true, 'j');
  assert.equal(im().feito, true);
});

test('condomínio: desfazer o "Conferido: sem taxa" volta o mês (e os seguintes sem taxa) a conferir', () => {
  const { d, c } = base();
  c.condominio_conferido_ate = '2026-11';
  assert.throws(() => R.desfazerCondominioConferido(d, c.id, '2026-12', 'j'), /não está marcado/);
  R.desfazerCondominioConferido(d, c.id, '2026-10', 'j');
  assert.equal(R.buscar(d, 'contratos', c.id).condominio_conferido_ate, '2026-09');
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, competencia_condominio: '2026-09', descricao: 'Fundo de obras', valor: 15000 }, 'j');
  assert.throws(() => R.desfazerCondominioConferido(d, c.id, '2026-09', 'j'), /exclua a taxa/);
});
