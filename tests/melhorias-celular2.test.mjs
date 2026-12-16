// Melhorias do celular (pacote 100mil, 07/12/2026): 31 (mandar o PDF pelo Compartilhar), 32 (receber o comprovante pelo
// Compartilhar e sugerir o boleto pelo valor), 33 (tela "Hoje"), 39 (anexos abertos nos últimos 7 dias abrem sem internet no
// celular, apagados ao Sair) e 40 (rascunho dos formulários longos). Dados fictícios (CPF de teste 529.982.247-25).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test, { mock } from 'node:test';
import * as S from '../docs/js/armazenamento.js';
import * as CP from '../docs/js/compartilhado.js';
import * as H from '../docs/js/hoje.js';
import { AnexosNuvem, DIAS_RECENTES, MAX_RECENTES } from '../docs/js/pasta-nuvem.js';
import * as RS from '../docs/js/rascunhos.js';
import * as R from '../docs/js/regras.js';
import { atender } from '../nuvem/worker.mjs';
import { r2Falso } from './r2-falso.mjs';

const DIA = 24 * 60 * 60 * 1000;

function cenario() {
  const d = R.normalizar(R.bancoVazio());
  const i = R.inserir(d, 'imoveis', { nome: 'Apto 604', endereco: 'Rua das Flores, 120', complemento: 'Apto 604', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR' }, 't');
  const base = { inquilino_cpf: '529.982.247-25', inquilino_tipo: 'Pessoa física', aluguel_inicial: 150000, dia_vencimento: 7, data_entrada: '2026-01-01', vigencia_inicio: '2026-01-01', vigencia_fim: '2028-12-31' };
  const maria = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria Exemplo', inquilino_telefone: '(41) 98888-0000', ...base }, 't');
  const joao = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'João Exemplo', ...base, vistoria_saida_data: '2026-12-07', vistoria_saida_hora: '14:00' }, 't');
  const hoje = R.inserir(d, 'cobrancas', { contrato_id: maria.id, competencia: '2026-12', vencimento: '2026-12-07', aluguel: 150000, desconto: 15000, multa_percentual: 2, juros_mensal_percentual: 1 }, 't');
  const atrasado = R.inserir(d, 'cobrancas', { contrato_id: joao.id, competencia: '2026-11', vencimento: '2026-11-09', aluguel: 150000, desconto: 0, multa_percentual: 2, juros_mensal_percentual: 1 }, 't');
  const pago = R.inserir(d, 'cobrancas', { contrato_id: joao.id, competencia: '2026-10', vencimento: '2026-12-07', aluguel: 150000, desconto: 15000, data_pagamento: '2026-12-01', valor_pago: 135000 }, 't');
  return { d, i, maria, joao, hoje, atrasado, pago };
}

test('33: tela Hoje — vence hoje, atrasados, vistoria marcada; ligar e mapa', () => {
  const { d, hoje, atrasado, joao } = cenario();
  const a = H.agendaDoDia(d, '2026-12-07');
  assert.deepEqual(a.venceHoje.map((x) => x.cb.id), [hoje.id], 'o pago com o mesmo vencimento não entra');
  assert.equal(a.total_hoje, 135000, 'até o vencimento, com o desconto: R$ 1.350,00');
  assert.deepEqual(a.atrasados.map((x) => x.cb.id), [atrasado.id]);
  assert.ok(a.atrasados[0].valor > 150000, 'o atrasado vem com multa e juros de hoje');
  assert.ok(a.atrasados[0].dias > 0);
  assert.deepEqual(a.vistorias.map((x) => [x.c.id, x.hora]), [[joao.id, '14:00']]);
  assert.equal(H.agendaDoDia(d, '2026-12-08').vistorias.length, 0, 'amanhã a vistoria não aparece');
  assert.equal(H.telefoneParaLigar('(41) 98888-0000'), '+5541988880000');
  assert.equal(H.telefoneParaLigar('123'), '', 'número curto demais: sem botão');
  assert.equal(H.linkDoMapa('Rua das Flores, 120, Curitiba/PR'), 'https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%20120%2C%20Curitiba%2FPR');
  assert.equal(H.linkDoMapa(''), '');
});

test('32: valores achados no comprovante e o boleto sugerido (só sugere)', () => {
  assert.deepEqual(CP.valoresNoTexto('Pix enviado. Valor: R$ 1.350,00 · Tarifa R$ 0,00 · CPF 529.982.247-25 · 07/12/2026'), [135000]);
  assert.deepEqual(CP.valoresNoTexto('R$1350,00 e 2.000,50'), [200050, 135000]);
  assert.deepEqual(CP.valoresNoTexto('código 34191.79001 01043.510047'), [], 'código de barras não é valor');
  const { d, hoje, atrasado } = cenario();
  const s = CP.boletosPeloValor(d, [135000], '2026-12-07');
  assert.deepEqual(s.map((x) => [x.cb.id, x.como]), [[hoje.id, 'hoje']], 'o pago com o mesmo valor não é sugerido');
  // R$ 1.500,00: o cheio do de hoje e o valor do boleto atrasado (sem a multa): os dois são sugeridos, o que vence mais perto primeiro
  assert.deepEqual(CP.boletosPeloValor(d, [150000], '2026-12-07').map((x) => [x.cb.id, x.como]), [[hoje.id, 'cheio'], [atrasado.id, 'ate_vencimento']]);
  assert.equal(CP.boletosPeloValor(d, [], '2026-12-07').length, 0);
  assert.equal(R.buscar(d, 'cobrancas', atrasado.id).data_pagamento, undefined, 'nada é registrado sozinho');
  assert.equal(CP.nomeDoComprovante(hoje, 'Comprovante Pix.PDF', '2026-12-07'), 'comprovante-pagamento-2026-12-2026-12-07.pdf');
});

test('32: comprovante anexado ao boleto entra na lista de arquivos (sai junto ao excluir) e pode ser tirado', () => {
  const { d, hoje, maria } = cenario();
  R.anexarComprovantePagamento(d, hoje.id, 'comprovante-pagamento-2026-12-2026-12-07.pdf', 't');
  const cb = R.buscar(d, 'cobrancas', hoje.id);
  assert.equal(cb.comprovante_pagamento_contrato, maria.id);
  assert.equal(cb.data_pagamento, undefined, 'anexar não confirma o pagamento');
  assert.ok(R.arquivosReferenciados(d).some((a) => a.nome === 'comprovante-pagamento-2026-12-2026-12-07.pdf' && a.escopo === 'contrato'));
  R.anexarComprovantePagamento(d, hoje.id, null, 't');
  assert.equal(R.buscar(d, 'cobrancas', hoje.id).comprovante_pagamento, null);
  assert.throws(() => R.anexarComprovantePagamento(d, hoje.id, null, 't'), /não tem comprovante/);
});

test('32: manifest recebe o arquivo e o sw.js o guarda à parte (sem apagar ao trocar de versão)', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../docs/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(m.share_target.method, 'POST');
  assert.equal(m.share_target.enctype, 'multipart/form-data');
  assert.equal(m.share_target.params.files[0].name, 'arquivo');
  const sw = fs.readFileSync(new URL('../docs/sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes(`const COMPARTILHADO = '${CP.CACHE_COMPARTILHADO}'`), 'o mesmo nome do cache nos dois lados');
  assert.ok(sw.includes(m.share_target.action.replace('./', '/')), 'o sw.js atende o endereço do share_target');
  assert.match(sw, /k !== COMPARTILHADO/, 'a troca de versão não apaga o arquivo recebido');
});

// ---------------------------------------------------------------------------------------------- 39: anexos recentes
function montarNuvem() {
  const R2 = r2Falso();
  const env = { MODO_TESTE: '1', ORIGEM: 'http://localhost:8787', DADOS: R2 };
  const estado = { internet: true };
  const buscar = async (url, op = {}) => {
    if (!estado.internet) throw new TypeError('Failed to fetch');
    return atender(new Request(url, { ...op, headers: { Origin: 'http://localhost:8787', ...op.headers } }), env);
  };
  const guardado = new Map();
  const guardar = { ler: async (k) => guardado.get(k), gravar: async (k, v) => { guardado.set(k, v); }, apagar: async (k) => { guardado.delete(k); } };
  const cliente = new AnexosNuvem({ base: 'http://localhost:8787/api/', buscar, guardar });
  return { estado, cliente, raiz: cliente.raiz(), guardado };
}

test('39: anexo aberto no celular abre sem internet; o que só foi lido (ZIP, cópia) não fica', async () => {
  const { estado, cliente, raiz, guardado } = montarNuvem();
  cliente.recentesLigados = true;
  const dir = await S.subpasta(await raiz.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true }), ['Apto 604', 'Inquilinos', 'Maria Exemplo']);
  await S.salvarArquivo(dir, new File(['%PDF-contrato'], 'contrato.pdf'));
  await S.salvarArquivo(dir, new File(['%PDF-vistoria'], 'vistoria.pdf'));
  assert.equal(await (await S.abrirParaVer(dir, 'contrato.pdf')).text(), '%PDF-contrato');
  await S.abrirArquivo(dir, 'vistoria.pdf'); // leitura de rotina (ZIP, cópia): não guarda
  assert.deepEqual([...guardado.keys()].filter((k) => k.startsWith('recente:')), ['recente:arquivos/Apto 604/Inquilinos/Maria Exemplo/contrato.pdf']);
  estado.internet = false;
  assert.equal(await (await S.abrirParaVer(dir, 'contrato.pdf')).text(), '%PDF-contrato', 'sem internet: abre o guardado');
  await assert.rejects(S.abrirParaVer(dir, 'vistoria.pdf'), /Sem internet/, 'o que não foi aberto antes pede internet');
  // computador (sem a marca de celular): nada guardado
  const pc = montarNuvem();
  const dirPc = await S.subpasta(await pc.raiz.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true }), ['Apto 604']);
  await S.salvarArquivo(dirPc, new File(['%PDF-1'], 'a.pdf'));
  await S.abrirParaVer(dirPc, 'a.pdf');
  assert.equal([...pc.guardado.keys()].filter((k) => k.startsWith('recente')).length, 0);
});

test('39: só os últimos 7 dias, no máximo MAX_RECENTES, apagados ao Sair e quando o arquivo muda', async () => {
  const { estado, cliente, raiz, guardado } = montarNuvem();
  cliente.recentesLigados = true;
  const partes = ['arquivos', 'Apto 604', 'contrato.pdf'];
  const agora = Date.parse('2026-12-07T12:00:00Z');
  await cliente.guardarRecente(partes, new Blob(['%PDF-1']), agora);
  assert.ok(await cliente.lerRecente(partes, agora + (DIAS_RECENTES * DIA) - 1000), 'no 7º dia ainda abre');
  assert.equal(await cliente.lerRecente(partes, agora + (DIAS_RECENTES * DIA) + 1000), null, 'passou de 7 dias: não abre');
  await cliente.limparRecentes({ agora: agora + 8 * DIA });
  assert.equal(guardado.has('recente:arquivos/Apto 604/contrato.pdf'), false, 'e sai do aparelho ao abrir o sistema');
  for (let n = 0; n < MAX_RECENTES + 3; n += 1) await cliente.guardarRecente(['arquivos', `f${n}.pdf`], new Blob(['x']), agora + n);
  assert.equal((await cliente.recentes()).length, MAX_RECENTES);
  assert.equal(guardado.has('recente:arquivos/f0.pdf'), false, 'os mais antigos saem');
  // arquivo apagado ou trocado: a cópia guardada sai
  const dir = await S.subpasta(await raiz.getDirectoryHandle('arquivos', { create: true }), []);
  await S.salvarArquivo(dir, new File(['%PDF-a'], 'g.pdf'));
  await S.abrirParaVer(dir, 'g.pdf');
  assert.ok(guardado.has('recente:arquivos/g.pdf'));
  await dir.removeEntry('g.pdf');
  assert.equal(guardado.has('recente:arquivos/g.pdf'), false);
  // Sair: tudo
  await cliente.limparRecentes({ tudo: true });
  assert.equal([...guardado.keys()].filter((k) => k.startsWith('recente') || k === 'anexos-recentes').length, 0);
  estado.internet = false;
});

// ---------------------------------------------------------------------------------------------- 40: rascunho dos formulários
function formFalso(chave, campos) {
  const eventos = [];
  const elements = campos.map((c) => ({ tagName: c.tag || 'INPUT', type: c.type || 'text', name: c.name, value: c.value || '', checked: !!c.checked, disabled: false,
    options: c.options, dispatchEvent: (ev) => eventos.push([c.name, ev.type]) }));
  return { form: { dataset: { rascunhoForm: chave }, elements }, eventos };
}
function armazem() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i], get length() { return m.size; }, m };
}

test('40: o rascunho guarda o que foi digitado (sem escondido, arquivo e senha) e põe de volta', () => {
  const chave = RS.chaveRascunho('fiadores', 'novo', 12);
  assert.equal(chave, 'rascunho-form-fiadores-novo-12');
  const a = armazem();
  const { form } = formFalso(chave, [{ name: 'nome', value: 'Carlos Fiador' }, { name: 'cpf', value: '529.982.247-25' }, { name: 'contrato_id', type: 'hidden', value: '12' },
    { name: 'arquivo', type: 'file', value: 'C:\\fakepath\\rg.pdf' }, { name: 'solidario', type: 'checkbox', checked: true }, { name: 'obs', tag: 'TEXTAREA', type: 'textarea', value: 'mora em Curitiba' }]);
  RS.guardarRascunhoForm(form, Date.parse('2026-12-07T10:00:00Z'), a);
  const guardado = RS.lerRascunhoForm(chave, Date.parse('2026-12-07T11:00:00Z'), a);
  assert.deepEqual(guardado.map((x) => x.n), ['nome', 'cpf', 'solidario', 'obs'], 'escondido e arquivo ficam de fora');
  // o aplicativo foi fechado: o formulário volta vazio e recebe o guardado
  const { form: novo, eventos } = formFalso(chave, [{ name: 'nome' }, { name: 'cpf' }, { name: 'contrato_id', type: 'hidden', value: '12' }, { name: 'arquivo', type: 'file' },
    { name: 'solidario', type: 'checkbox' }, { name: 'obs', tag: 'TEXTAREA', type: 'textarea' }]);
  assert.equal(RS.aplicarNoForm(novo, guardado), 4);
  assert.deepEqual(novo.elements.map((e) => (e.type === 'checkbox' ? e.checked : e.value)), ['Carlos Fiador', '529.982.247-25', '12', '', true, 'mora em Curitiba']);
  assert.deepEqual(eventos, [['nome', 'input'], ['cpf', 'input'], ['solidario', 'change'], ['obs', 'input']], 'a tela é avisada como se fosse digitado');
  assert.equal(RS.aplicarNoForm(novo, guardado), 0, 'igual: nada muda');
});

test('40: o rascunho some depois de 7 dias, ao salvar/desistir e ao Sair', () => {
  const a = armazem();
  const chave = RS.chaveRascunho('solicitacoes', 'novo', 3);
  const { form } = formFalso(chave, [{ name: 'descricao', value: 'Torneira pingando' }]);
  const em = Date.parse('2026-12-01T10:00:00Z');
  RS.guardarRascunhoForm(form, em, a);
  RS.guardarRascunhoForm(formFalso('outra-coisa', [{ name: 'x', value: '1' }]).form, em, a);
  assert.equal(a.m.has('outra-coisa'), false, 'só formulário marcado com a chave do rascunho');
  assert.ok(RS.lerRascunhoForm(chave, em + RS.DIAS_RASCUNHO * DIA - 1, a));
  RS.limparRascunhosVencidos(em + RS.DIAS_RASCUNHO * DIA + 1, a);
  assert.equal(a.m.has(chave), false, 'passou de 7 dias: apagado');
  RS.guardarRascunhoForm(form, em, a);
  assert.equal(RS.lerRascunhoForm(chave, em + 1000, a, em), null, 'guardado nesta mesma abertura da página: não volta (só depois de o aplicativo ser fechado)');
  assert.ok(RS.lerRascunhoForm(chave, em + 1000, a, em + 1), 'guardado antes da abertura: volta');
  RS.apagarRascunhoForm(chave, a);
  assert.equal(a.m.has(chave), false, 'salvou ou desistiu: apagado');
  // ao Sair: GUARDADOS_DO_LOGIN (app.js) inclui os rascunhos (têm dado pessoal)
  const app = fs.readFileSync(new URL('../docs/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /GUARDADOS_DO_LOGIN = \(k\) => [^\n]*ehRascunhoForm\(k\)/);
  assert.ok(RS.ehRascunhoForm(chave) && !RS.ehRascunhoForm('vistoria-3-saida-nova'), 'o da vistoria continua com o jeito dele');
});

test('31, 33 e 40 nas telas: Compartilhar PDF só no aparelho que manda arquivo; tela Hoje; formulários com rascunho', async () => {
  const { carregarSite, entrarComo } = await import('./tela-falsa.mjs');
  const T = await carregarSite();
  const { COM_RASCUNHO } = await import('../docs/js/telas/cadastros.js');
  assert.deepEqual(COM_RASCUNHO, ['solicitacoes', 'fiadores', 'encerramentos']);
  const nt = fs.readFileSync(new URL('../docs/js/telas/notificacoes.js', import.meta.url), 'utf8');
  assert.match(nt, /data-form="salvarNotificacao" data-rascunho-form=/);
  assert.match(nt, /data-rascunho-apaga=/, '"Montar o texto" de novo descarta o texto guardado');

  const { d, hoje, maria } = cenario();
  R.inserir(d, 'usuarios', { login: 'dono@exemplo.com.br', nome: 'Dono', papel: 'admin', ativo: true }, 't');
  T.E.d = d; entrarComo(T.E, 'admin');
  const form = await T.TELAS.novo({ partes: ['novo', 'solicitacoes'], q: { contrato: String(maria.id) } });
  assert.match(form, new RegExp(`data-rascunho-form="rascunho-form-solicitacoes-novo-${maria.id}"`));
  const rota = { partes: ['cobranca', String(hoje.id)], q: {} };
  assert.doesNotMatch(await T.TELAS.cobranca(rota), /Compartilhar PDF/, 'computador sem o Compartilhar de arquivos: só o Baixar PDF');
  const antes = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { ...(globalThis.navigator || {}), canShare: () => true, share: async () => {} }, configurable: true });
  try {
    const tela = await T.TELAS.cobranca(rota);
    assert.match(tela, /data-acao="compartilharPdfTela"/);
    assert.match(tela, /Boleto do aluguel de 12\/2026 \(Apto 604\), vencimento 07\/12\/2026: R\$\s1\.350,00 até o vencimento/);
  } finally { if (antes) Object.defineProperty(globalThis, 'navigator', antes); else delete globalThis.navigator; }
  // a tela Hoje usa o relógio: fica parado em 07/12/2026, dia do cenário (o teste quebrou quando o dia passou)
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-07T12:00:00-03:00') });
  let telaHoje;
  try { telaHoje = await T.TELAS.hoje({ partes: ['hoje'], q: {} }); } finally { mock.timers.reset(); }
  const h = String(telaHoje).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(h, /Vence hoje: 1 boleto/);
  assert.match(h, /Maria Exemplo/);
  assert.match(h, /Em atraso: 1 boleto/);
  assert.match(h, /14:00 · Vistoria de saída/);
});
