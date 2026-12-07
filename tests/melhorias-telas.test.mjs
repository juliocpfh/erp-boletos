// Melhorias das telas (Pacote 100mil, 07/12/2026): "Conferido: sem taxa" para o prédio inteiro em Ressarcimentos (respeitando a
// ordem dos meses), busca do topo com um resultado só e percentual da empresa da NF com o que falta para 100%. Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bancoComUsuarios, carregarSite, entrarComo } from './tela-falsa.mjs';

const T = await carregarSite();
const { E, R } = T;
const HOJE = '2026-11-25';

/** Prédio com três apartamentos: Nina e Otávio conferidos até 09/2026 e Paula só até 08/2026 (falta 09/2026 antes de 10/2026). */
function predio(d) {
  const contratos = [['Nina Teste', '2026-09'], ['Otávio Teste', '2026-09'], ['Paula Teste', '2026-08']].map(([nome, ate], n) => {
    const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: `Apto ${n + 1}`, endereco: 'Rua Exemplo, 100', complemento: `apto ${n + 1}`, cidade: 'Curitiba' }, 'teste');
    return R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: nome, data_entrada: '2026-05-01', vigencia_inicio: '2026-05-01', vigencia_fim: '2029-04-30',
      aluguel_inicial: 200000, dia_vencimento: 10, conta_condominio: 'Por conta do inquilino', condominio_conferido_ate: ate }, 'teste');
  });
  return contratos;
}

test('prédio inteiro "sem taxa": marca quem pode e deixa quem tem mês anterior por conferir (a ordem dos meses vale)', () => {
  const d = R.bancoVazio();
  const [nina, otavio, paula] = predio(d);
  const r = R.marcarCondominiosConferidos(d, [nina.id, otavio.id, paula.id], '2026-10', 'teste', HOJE);
  assert.deepEqual(r.marcados, [nina.id, otavio.id]);
  assert.deepEqual(r.pulados, [{ id: paula.id, antes: '2026-09' }]);
  assert.equal(nina.condominio_conferido_ate, '2026-10');
  assert.equal(otavio.condominio_conferido_ate, '2026-10');
  assert.equal(paula.condominio_conferido_ate, '2026-08', 'Paula continua com 09/2026 por conferir');
  // quem tem taxa lançada no mês não é "sem taxa": fica de fora
  R.inserir(d, 'ressarcimentos', { contrato_id: paula.id, competencia_condominio: '2026-09', descricao: 'Fundo de obras', valor: 15000, competencia_abatimento: '2026-10' }, 'teste');
  const r2 = R.marcarCondominiosConferidos(d, [nina.id, paula.id], '2026-09', 'teste', HOJE);
  assert.deepEqual(r2, { marcados: [], pulados: [] }, 'Nina já conferida; Paula tem a taxa de 09/2026');
});

test('tela de Ressarcimentos: botão do prédio só com 2 ou mais prontos, sem quem tem mês antes por conferir', async () => {
  bancoComUsuarios(R, E);
  entrarComo(E, 'admin');
  predio(E.d);
  const { telaRessarcimentos } = await import('../docs/js/telas/ressarcimentos.js');
  const html = telaRessarcimentos({ mes: '2026-10' });
  assert.match(html, /data-acao="condominioConferidoPredio"/);
  assert.match(html, /Conferido: sem taxa para 2 inquilinos/);
  const ids = /data-acao="condominioConferidoPredio" data-ids="([^"]*)"/.exec(html)[1].split(',').map(Number);
  const paula = E.d.contratos.find((c) => c.inquilino_nome === 'Paula Teste');
  assert.ok(!ids.includes(paula.id), 'Paula precisa conferir 09/2026 antes');
});

test('busca do topo: com um resultado só, o endereço dele; com 0 ou vários, nada (fica a lista)', async () => {
  bancoComUsuarios(R, E);
  predio(E.d);
  const { resultadoUnico } = await import('../docs/js/telas/envios.js');
  const nina = E.d.contratos.find((c) => c.inquilino_nome === 'Nina Teste');
  assert.equal(resultadoUnico('nina', E.d), `#/contrato/${nina.id}`);
  assert.equal(resultadoUnico('Teste', E.d), null, 'três inquilinos');
  assert.equal(resultadoUnico('ninguém assim', E.d), null);
  assert.equal(resultadoUnico('   ', E.d), null);
});

test('Empresas da NF: o percentual vem com o que falta para 100% (100 no primeiro, 40 depois de 60)', async () => {
  bancoComUsuarios(R, E);
  entrarComo(E, 'admin');
  const e1 = R.inserir(E.d, 'emitentes', { nome: 'EMPRESA UM', razao_social: 'EMPRESA UM LTDA', cnpj: '11.222.333/0001-81', ativo: true }, 'teste');
  const e2 = R.inserir(E.d, 'emitentes', { nome: 'EMPRESA DOIS', razao_social: 'EMPRESA DOIS LTDA', cnpj: '11.222.333/0001-81', ativo: true }, 'teste');
  const i = R.inserir(E.d, 'imoveis', { tipo: 'normal', nome: 'Casa Teste', endereco: 'Rua Exemplo, 1', cidade: 'Curitiba' }, 'teste');
  const { telaImovel } = await import('../docs/js/telas/imovel.js');
  assert.match(telaImovel(i), /name="percentual" value="100"/);
  R.inserir(E.d, 'participacoes', { imovel_id: i.id, emitente_id: e1.id, percentual: 60 }, 'teste');
  const html = telaImovel(i);
  assert.match(html, /name="percentual" value="40"/);
  assert.match(html, new RegExp(`<option value="${e2.id}" selected>`), 'já vem a empresa que falta');
});

test('Contas do imóvel: botão "usar R$ 187,40" com o último valor; o campo fica vazio (sem o cinza que parecia preenchido)', async () => {
  bancoComUsuarios(R, E);
  entrarComo(E, 'admin');
  const i = R.inserir(E.d, 'imoveis', { tipo: 'normal', nome: 'Casa Teste', endereco: 'Rua Exemplo, 1', cidade: 'Curitiba' }, 'teste');
  R.inserir(E.d, 'despesas', { imovel_id: i.id, tipo: 'Água', competencia: '2026-10', valor: 18740, data_pagamento: '2026-10-20' }, 'teste');
  const { telaContas } = await import('../docs/js/telas/financeiro.js');
  const html = telaContas({ partes: ['contas', String(i.id)], q: { comp: '2026-11' } });
  assert.match(html, /data-acao="usarValorConta" data-n="0"/);
  assert.match(html, /usar R\$\s187,40/);
  assert.match(html, /name="valor_0" data-dinheiro inputmode="decimal" placeholder="0,00" data-ultimo="187,40"/);
});

test('Inquilinos: "Inativos e histórico" recolhido quando passa de 10 (aberto na busca)', async () => {
  bancoComUsuarios(R, E);
  entrarComo(E, 'admin');
  const { telaInquilinos } = await import('../docs/js/telas/consultas.js');
  const sair = (n) => {
    const i = R.inserir(E.d, 'imoveis', { tipo: 'normal', nome: `Casa ${n}`, endereco: 'Rua Exemplo, 1', cidade: 'Curitiba' }, 'teste');
    R.inserir(E.d, 'contratos', { imovel_id: i.id, inquilino_nome: `Antigo ${n} Teste`, data_entrada: '2024-01-01', vigencia_inicio: '2024-01-01', vigencia_fim: '2025-12-31',
      data_saida: '2025-12-31', ativo: false, aluguel_inicial: 100000, dia_vencimento: 10 }, 'teste');
  };
  for (let n = 1; n <= 10; n++) sair(n);
  assert.match(telaInquilinos({}), /<details class="cartao rolagem" id="inativos" open>/, 'até 10: aberta');
  sair(11);
  assert.match(telaInquilinos({}), /<details class="cartao rolagem" id="inativos">/, '11: recolhida');
  assert.match(telaInquilinos({}), /clique para ver/);
  assert.match(telaInquilinos({ busca: 'Antigo' }), /id="inativos" open>/, 'na busca vem aberta');
});
