// Ressarcimentos do condomínio: os meses são conferidos em ordem (busca de 06/12/2026). Antes, conferir (ou lançar a taxa de)
// 11/2026 com 10/2026 por conferir dava 10/2026 como conferido sem ninguém olhar, e o alerta "Condomínio" de outubro sumia.
// Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as R from '../docs/js/regras.js';

const HOJE = '2026-11-25';

function banco() {
  const d = R.bancoVazio();
  const imovel = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 12', endereco: 'Rua Exemplo, 100', complemento: 'apto 12', cidade: 'Curitiba' }, 'teste');
  const c = R.inserir(d, 'contratos', { imovel_id: imovel.id, inquilino_nome: 'Otávio Condomínio Teste', data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01',
    vigencia_fim: '2029-01-31', aluguel_inicial: 200000, dia_vencimento: 10, conta_condominio: 'Por conta do inquilino', condominio_conferido_ate: '2026-09' }, 'teste');
  return { d, c };
}

test('conferir 11/2026 com 10/2026 por conferir: nada muda e a tela pede 10/2026 antes', () => {
  const { d, c } = banco();
  assert.equal(R.condominioAConferir(c, HOJE), '2026-10');
  assert.equal(R.condominioPendenteAntes(c, '2026-11', HOJE), '2026-10');
  assert.equal(R.condominioPendenteAntes(c, '2026-10', HOJE), null, 'o mês seguinte ao "conferido até" pode ser conferido');
  assert.equal(R.marcarCondominioConferido(d, c.id, '2026-11', 'teste', HOJE), false);
  assert.equal(c.condominio_conferido_ate, '2026-09', 'outubro continua por conferir');
  assert.match(R.alertaCondominio(c, HOJE).texto, /condomínio de 10\/2026/);
  // em ordem: 10/2026 e depois 11/2026
  assert.equal(R.marcarCondominioConferido(d, c.id, '2026-10', 'teste', HOJE), true);
  assert.equal(c.condominio_conferido_ate, '2026-10');
  assert.equal(R.alertaCondominio(c, HOJE), null);
  assert.equal(R.marcarCondominioConferido(d, c.id, '2026-11', 'teste', HOJE), true);
  assert.equal(c.condominio_conferido_ate, '2026-11');
  // mês já conferido: continua como está
  assert.equal(R.marcarCondominioConferido(d, c.id, '2026-09', 'teste', HOJE), true);
  assert.equal(c.condominio_conferido_ate, '2026-11');
});

test('taxa lançada num mês depois do pendente não fecha o mês do meio; conferido o do meio, o "até" passa pelo da taxa', () => {
  const { d, c } = banco();
  // fundo de obras de R$ 150,00 no condomínio de 11/2026, lançado com 10/2026 ainda por conferir (o que a tela de lançar faz)
  R.inserir(d, 'ressarcimentos', { contrato_id: c.id, competencia_condominio: '2026-11', descricao: 'Fundo de obras', valor: 15000, competencia_abatimento: '2026-12' }, 'teste');
  R.marcarCondominioConferido(d, c.id, '2026-11', 'teste', HOJE);
  assert.equal(c.condominio_conferido_ate, '2026-09');
  assert.match(R.alertaCondominio(c, HOJE).texto, /condomínio de 10\/2026/);
  R.marcarCondominioConferido(d, c.id, '2026-10', 'teste', HOJE);
  assert.equal(c.condominio_conferido_ate, '2026-11', '11/2026 já tinha a taxa lançada: conferido junto');
});

test('contrato sem "conferido até": o mês do alerta pode ser conferido; mês mais novo que ele espera', () => {
  const { d, c } = banco();
  delete c.condominio_conferido_ate;
  assert.equal(R.condominioAConferir(c, HOJE), '2026-10', 'sem a anotação, só o mês que acabou');
  assert.equal(R.condominioPendenteAntes(c, '2026-11', HOJE), '2026-10');
  assert.equal(R.condominioPendenteAntes(c, '2026-09', HOJE), null, 'mês antigo: dá para conferir, como antes');
  assert.equal(R.marcarCondominioConferido(d, c.id, '2026-10', 'teste', HOJE), true);
  assert.equal(c.condominio_conferido_ate, '2026-10');
});
