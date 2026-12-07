// Celular e aplicativo instalado (pacote melhorias 100mil, 07/12/2026): número no ícone, aviso de versão nova, ligar e abrir
// no mapa, tamanhos do visualizador de PDF e os atalhos do ícone (manifest). Dados fictícios.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

globalThis.window = globalThis.window || { addEventListener() {}, innerHeight: 800, matchMedia: null };
globalThis.location = globalThis.location || { protocol: 'https:', search: '' };
const R = await import('../docs/js/regras.js');
const CEL = await import('../docs/js/celular.js');
const { proximoTamanho, TAMANHOS } = await import('../docs/js/visualizador.js');
const { sanearParametros } = await import('../docs/js/calculos.js');

function base() {
  const d = R.bancoVazio();
  const loja = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Loja 1', endereco: 'Rua Exemplo, 1', cidade: 'Curitiba' }, 'teste');
  const c = R.inserir(d, 'contratos', { imovel_id: loja.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25', data_entrada: '2026-06-07',
    vigencia_inicio: '2026-06-07', aluguel_inicial: 135000, dia_vencimento: 10, cobranca_mes_seguinte: true }, 'teste');
  const boleto = (vencimento, extra = {}) => d.cobrancas.push({ id: d.cobrancas.length + 1, contrato_id: c.id, competencia: vencimento.slice(0, 7), vencimento, situacao: 'Em aberto', ...extra });
  return { d, c, boleto };
}

test('número no ícone: só os boletos vencidos ainda sem baixa (o mesmo do filtro "vencidos e não pagos")', () => {
  const { d, boleto } = base();
  boleto('2026-11-10'); // vencido em 07/12
  boleto('2026-10-10', { data_pagamento: '2026-10-09' }); // pago
  boleto('2026-09-10', { situacao: 'Carência' }); // carência
  boleto('2026-12-10'); // ainda vai vencer
  boleto('2026-12-05'); // sábado 05/12/2026: vale até segunda 07/12 → ainda não venceu em 07/12
  d.cobrancas.push({ id: 99, contrato_id: 999, competencia: '2026-08', vencimento: '2026-08-10', situacao: 'Em aberto' }); // sem contrato
  assert.equal(CEL.boletosVencidosSemBaixa(d, '2026-12-07'), 1);
  assert.equal(CEL.boletosVencidosSemBaixa(d, '2026-12-08'), 2, 'no dia útil seguinte, o de sábado passa a contar');
  assert.equal(CEL.boletosVencidosSemBaixa({}, '2026-12-07'), 0);
});

test('número no ícone: manda só quando muda, 0 tira; navegador sem o recurso não quebra', () => {
  const chamadas = [];
  const nav = { setAppBadge: async (n) => chamadas.push(['por', n]), clearAppBadge: async () => chamadas.push(['tirar']) };
  assert.equal(CEL.marcarIcone(4, nav), true);
  assert.equal(CEL.marcarIcone(4, nav), false, 'o mesmo número não é mandado de novo');
  assert.equal(CEL.marcarIcone(0, nav), true);
  assert.deepEqual(chamadas, [['por', 4], ['tirar']]);
  assert.equal(CEL.marcarIcone(3, {}), false);
  assert.equal(CEL.marcarIcone(3, undefined), false);
});

test('versão nova: só mais de 1 minuto mais nova; conferência no máximo uma vez por hora; texto com o dia de Brasília', () => {
  const emUso = 'Mon, 07 Dec 2026 21:00:00 GMT';
  assert.equal(CEL.versaoMaisNova(emUso, 'Mon, 07 Dec 2026 21:00:30 GMT'), null, 'datas de uma mesma publicação');
  assert.equal(CEL.versaoMaisNova(emUso, 'Mon, 07 Dec 2026 20:00:00 GMT'), null, 'mais velha');
  assert.equal(CEL.versaoMaisNova(emUso, null), null);
  assert.equal(CEL.versaoMaisNova('', 'Tue, 08 Dec 2026 01:00:00 GMT'), null);
  const nova = CEL.versaoMaisNova(emUso, 'Wed, 09 Dec 2026 01:00:00 GMT'); // 08/12 às 22h em Brasília
  assert.ok(nova instanceof Date);
  assert.equal(CEL.textoVersaoNova(nova), 'Versão nova de 08/12 pronta: tocar para atualizar');
  assert.equal(CEL.horaDeConferirVersao(0, 1000), true);
  assert.equal(CEL.horaDeConferirVersao(1000, 1000 + 59 * 60 * 1000), false);
  assert.equal(CEL.horaDeConferirVersao(1000, 1000 + 60 * 60 * 1000), true);
});

test('ligar e abrir no mapa: tel:+55 com o DDD, texto sem número fica texto, endereço vai codificado ao Google Maps', () => {
  assert.equal(CEL.linkTelefone('(41) 98888-0000', 'Maria'), '<a class="tel-link" href="tel:+5541988880000" title="Ligar para Maria">(41) 98888-0000</a>');
  assert.match(CEL.linkTelefone('+55 41 98888-0000'), /href="tel:\+5541988880000"/);
  assert.equal(CEL.linkTelefone('ramal 12'), 'ramal 12');
  assert.equal(CEL.linkTelefone(''), '-');
  assert.equal(CEL.linkTelefone('<b>41 3333-0000</b>'), '<a class="tel-link" href="tel:+554133330000" title="Ligar">&lt;b&gt;41 3333-0000&lt;/b&gt;</a>', 'texto escapado');
  const mapa = CEL.linkMapa('Rua Exemplo, 1 · Centro', 'Rua Exemplo, 1, Centro, Curitiba/PR');
  assert.match(mapa, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=Rua%20Exemplo%2C%201%2C%20Centro%2C%20Curitiba%2FPR"/);
  assert.match(mapa, /target="_blank" rel="noopener noreferrer"/);
  assert.equal(CEL.linkMapa('', ''), '');
  assert.ok(!CEL.linkMapa('"><script>').includes('<script>'), 'endereço com HTML não vira código');
});

test('visualizador: + e − passam pelos tamanhos 100%, 150%, 200% e 300% sem passar dos limites', () => {
  assert.deepEqual(TAMANHOS, [1, 1.5, 2, 3]);
  assert.equal(proximoTamanho(1, 1), 1.5);
  assert.equal(proximoTamanho(1.5, 1), 2);
  assert.equal(proximoTamanho(3, 1), 3);
  assert.equal(proximoTamanho(2, -1), 1.5);
  assert.equal(proximoTamanho(1, -1), 1);
  assert.equal(proximoTamanho(7, 1), 1.5, 'tamanho desconhecido começa do 100%');
});

test('manifest: atalhos do ícone para endereços que existem e passam pela conferência dos parâmetros', () => {
  const m = JSON.parse(readFileSync(new URL('../docs/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.deepEqual(m.shortcuts.map((s) => s.name), ['Boletos em aberto', 'Buscar inquilino', 'Painel']);
  for (const s of m.shortcuts) {
    assert.match(s.url, /^\.\/#\//, `${s.name}: dentro do aplicativo`);
    const [, consulta] = s.url.split('#')[1].split('?');
    const q = Object.fromEntries(new URLSearchParams(consulta || ''));
    assert.deepEqual(sanearParametros(q), q, `${s.name}: parâmetros aceitos`);
  }
});
