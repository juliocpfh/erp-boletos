// Melhorias 56 a 64 do Pacote 100mil (nuvem e e-mails, 07/12/2026): agendar sem dobrar, contagem do que se perde ao voltar
// para um backup, lista dos agendados no backup diário, assinatura da atualização do programa do PC, falha que não gasta o
// limite de e-mails, "esperando desde" na faixa, recusas de outra aba, só os registros que faltam e a cópia aberta com nomes
// que só diferem em maiúsculas. Dados fictícios; nada vai ao Google nem ao GitHub.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import * as A from '../atualizador-pc/atualizador.mjs';
import * as U from '../atualizador-pc/se-atualizar.mjs';
import * as CA from '../docs/js/copia-aberta.js';
import * as GM from '../docs/js/gmail.js';
import * as N from '../docs/js/nuvem.js';
import * as R from '../docs/js/regras.js';
import * as AG from '../nuvem/agendados.mjs';
import { backupDoDia, CofreDO, MAX_EMAILS_DIA, MAX_REGISTROS_AVULSOS } from '../nuvem/cofre.mjs';
import * as G from '../nuvem/gmail.mjs';
import * as W from '../nuvem/worker.mjs';
import { assinadorDoAviso } from '../tools/assinar-aviso-programa.mjs';
import { gravarPublica, publicaDe } from '../tools/chave-programa-pc.mjs';
import { PastaDisco } from './pasta-disco.mjs';
import { r2Falso } from './r2-falso.mjs';

const BASE = 'http://localhost:8787';
const AGORA = '2026-11-24T20:00:00.000Z'; // 17h de 24/11 em Brasília
const SEGREDOS = { GMAIL_CLIENT_ID: 'id-teste', GMAIL_CLIENT_SECRET: 'segredo-teste', GMAIL_REFRESH_TOKEN: 'refresh-teste', GMAIL_REMETENTE: 'administracao@exemplo.com.br' };
const respostaJson = (status, dados) => new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } });
const ID = 'ab'.repeat(16);

function montar() {
  W.esquecerPapeis();
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...p) { if (!p.length && q.trim().split(';').filter((x) => x.trim()).length > 1) { db.exec(q); return { toArray: () => [] }; } const l = db.prepare(q).all(...p).map((x) => ({ ...x })); return { toArray: () => l }; } };
  const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const r2 = r2Falso();
  const dobj = new CofreDO({ storage: { sql, transactionSync: tx } }, { DADOS: r2 });
  const usuario = (id, email, papel) => ({ id, login: email, email, nome: `Pessoa ${id}`, papel, ativo: true });
  dobj.cofre.importar({ formato: 'imoveis-v1', imoveis: [{ id: 1, nome: 'Casa Exemplo' }], envios_email: [], usuarios: [usuario(1, 'dono@exemplo.com.br', 'admin'), usuario(2, 'operador@exemplo.com.br', 'operador'), usuario(3, 'leitor@exemplo.com.br', 'consulta')] }, 'dono@exemplo.com.br');
  const env = { ORIGEM: BASE, MODO_TESTE: '1', SIMULAR_GMAIL: '1', DADOS: r2, COFRE: { idFromName: (n) => n, get: () => ({ fetch: (req) => dobj.fetch(req) }) } };
  const pedir = (metodo, caminho, corpo, email = 'operador@exemplo.com.br') => W.atender(new Request(`${BASE}/api/${caminho}`, {
    method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    headers: metodo !== 'GET' ? { 'X-Sistema': 'imoveis', Origin: BASE, 'Content-Type': 'application/json' } : {},
  }), { ...env, EMAIL_TESTE: email });
  const agendar = async (quando, extra = {}, email) => {
    const r = await pedir('POST', 'email/agendar', { para: ['inquilino@exemplo.com.br'], assunto: 'Boleto de dezembro', texto: 'Segue o boleto.', quando, descricao: 'Boleto 12/2026',
      registro: { contrato_id: 7, chave: 'boleto_envio' }, ...extra }, email);
    return { status: r.status, corpo: await r.json() };
  };
  const lista = async () => (await (await pedir('GET', 'email/agendados', undefined)).json()).agendados;
  const rodar = (agora, op = {}) => AG.rodarAgendados(env, { agora: new Date(agora), simular: true, registrar: () => {}, ...op });
  const contaDoDia = () => Number(dobj.cofre.q('SELECT COUNT(*) AS n FROM emails_enviados WHERE falhou IS NULL')[0].n);
  return { dobj, r2, env, pedir, agendar, lista, rodar, contaDoDia };
}

function pararRelogio(t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(AGORA) });
  t.after(() => t.mock.timers.reset());
}

// --- 56 -------------------------------------------------------------------------------------------------------------------
test('56: o mesmo código de agendado (2º clique depois de uma resposta perdida) não agenda dois', async (t) => {
  pararRelogio(t);
  const n = montar();
  const a = await n.agendar('2026-11-25T00:20:00.000Z', { id: ID });
  assert.equal(a.status, 200);
  assert.equal(a.corpo.id, ID);
  const b = await n.agendar('2026-11-25T00:20:00.000Z', { id: ID });
  assert.equal(b.status, 200);
  assert.equal(b.corpo.repetido, true);
  assert.equal((await n.lista()).length, 1, 'um agendado só');
  // já enviado: um clique atrasado não manda de novo nem deixa o e-mail montado no R2
  await n.rodar('2026-11-25T00:30:00.000Z');
  const c = await n.agendar('2026-11-25T00:40:00.000Z', { id: ID });
  assert.equal(c.corpo.repetido, true);
  assert.equal((await n.lista()).filter((x) => x.situacao === 'enviado').length, 1);
  assert.ok(![...n.r2.m.keys()].some((k) => k.startsWith(AG.PASTA)), 'o R2 não ficou com a cópia repetida');
  // outra pessoa com o mesmo código: recusado, e o guardado não é apagado
  const d = await n.agendar('2026-11-25T00:40:00.000Z', { id: ID }, 'dono@exemplo.com.br');
  assert.equal(d.status, 409);
  // sem código (site de antes): continua sorteando
  const e = await n.agendar('2026-11-25T00:40:00.000Z');
  assert.match(e.corpo.id, /^[0-9a-f]{32}$/);
  assert.notEqual(e.corpo.id, ID);
});

test('56: o site manda o mesmo código quando a resposta se perdeu, e outro depois que agendou', async (t) => {
  const pedidos = [];
  let falhar = true;
  GM.configurarEmail({ base: 'api/', online: () => true, buscar: async (url, op) => {
    pedidos.push(JSON.parse(op.body));
    if (falhar) { falhar = false; throw Object.assign(new Error('demorou'), { name: 'TimeoutError' }); }
    return respostaJson(200, { ok: true, id: pedidos.at(-1).id, quando: '2026-11-25T11:00:00.000Z' });
  } });
  t.after(() => GM.configurarEmail({ buscar: (...a) => fetch(...a) }));
  const email = { para: 'inquilino@exemplo.com.br', assunto: 'Aviso', texto: 'Texto', quando: '2026-11-25T11:00:00.000Z' };
  await assert.rejects(GM.agendarEmail(email), /demorou demais/);
  const r = await GM.agendarEmail(email);
  assert.equal(pedidos[0].id, pedidos[1].id, 'o 2º clique leva o mesmo código');
  assert.equal(r.id, pedidos[0].id);
  await GM.agendarEmail(email);
  assert.notEqual(pedidos[2].id, pedidos[0].id, 'depois de agendado, o mesmo e-mail de novo é outro agendamento');
  assert.notEqual(GM.chaveDoAgendamento(email), GM.chaveDoAgendamento({ ...email, quando: '2026-11-26T11:00:00.000Z' }));
});

// --- 60 -------------------------------------------------------------------------------------------------------------------
test('60: agendado que o Gmail não aceitou não gasta o limite de e-mails do dia; o enviado gasta', async (t) => {
  pararRelogio(t);
  const n = montar();
  await n.agendar('2026-11-25T00:20:00.000Z');
  Object.assign(n.env, SEGREDOS);
  G.esquecerToken();
  const fora = async (url) => (String(url).startsWith('https://oauth2.googleapis.com/token') ? respostaJson(200, { access_token: 'acesso', expires_in: 3599 }) : respostaJson(503, { error: { message: 'fora' } }));
  await n.rodar('2026-11-25T00:30:00.000Z', { simular: false, buscar: fora, pausa: 0 });
  await n.rodar('2026-11-25T00:40:00.000Z', { simular: false, buscar: fora, pausa: 0 });
  assert.equal(n.contaDoDia(), 0, 'duas tentativas que falharam não contam');
  assert.equal(n.dobj.cofre.q('SELECT COUNT(*) AS n FROM emails_enviados')[0].n, 2, 'mas ficam no registro, marcadas');
  const ok = async (url) => (String(url).startsWith('https://oauth2.googleapis.com/token') ? respostaJson(200, { access_token: 'acesso', expires_in: 3599 }) : respostaJson(200, { id: 'gmail-1' }));
  assert.equal((await n.rodar('2026-11-25T00:50:00.000Z', { simular: false, buscar: ok, pausa: 0 })).enviados, 1);
  assert.equal(n.contaDoDia(), 1);
});

test('60: "Enviar agora" que falhou no Gmail não conta no limite (só a linha da própria pessoa, da última hora)', async (t) => {
  pararRelogio(t);
  const n = montar();
  const c = n.dobj.cofre;
  const { registro } = c.registrarEmail({ para: ['a@exemplo.com.br'], assunto: 'x' }, 'operador@exemplo.com.br');
  c.emailNaoSaiu({ registro }, 'dono@exemplo.com.br'); // de outra pessoa: nada
  assert.equal(n.contaDoDia(), 1);
  c.emailNaoSaiu({ registro }, 'operador@exemplo.com.br');
  assert.equal(n.contaDoDia(), 0);
  // pela rota do Worker: Gmail recusa → a tentativa sai da conta
  Object.assign(n.env, SEGREDOS, { SIMULAR_GMAIL: '0' });
  G.esquecerToken();
  const r = await W.atender(new Request(`${BASE}/api/email/enviar`, { method: 'POST', body: JSON.stringify({ para: ['inquilino@exemplo.com.br'], assunto: 'Oi', texto: 'Texto' }),
    headers: { 'X-Sistema': 'imoveis', Origin: BASE, 'Content-Type': 'application/json' } }), { ...n.env, EMAIL_TESTE: 'operador@exemplo.com.br' },
  undefined, async (url) => (String(url).startsWith('https://oauth2.googleapis.com/token') ? respostaJson(200, { access_token: 'acesso', expires_in: 3599 }) : respostaJson(400, { error: { message: 'recusado' } })));
  assert.notEqual(r.status, 200);
  assert.equal(n.contaDoDia(), 0);
  assert.ok(MAX_EMAILS_DIA > 0);
});

// --- 58 -------------------------------------------------------------------------------------------------------------------
test('58: o backup diário leva ao lado a lista dos e-mails agendados esperando (sem o texto)', async (t) => {
  pararRelogio(t);
  const n = montar();
  await n.agendar('2026-11-25T00:20:00.000Z');
  n.r2.m.clear();
  n.dobj.cofre.controle('ultimo_backup', '2026-11-23'); // o de hoje já tinha sido feito ao abrir o cofre
  assert.equal(await backupDoDia(n.dobj.cofre, n.r2, new Date(AGORA)), true);
  const nomes = [...n.r2.m.keys()];
  assert.ok(nomes.includes('backups/imoveis-dados-2026-11-24.json'));
  const lista = JSON.parse(await (await n.r2.get('backups/agendados-2026-11-24.json')).text());
  assert.equal(lista.agendados.length, 1);
  assert.equal(lista.agendados[0].para, 'inquilino@exemplo.com.br');
  assert.equal(lista.agendados[0].assunto, 'Boleto de dezembro');
  assert.equal(lista.agendados[0].registro.contrato_id, 7);
  assert.ok(!JSON.stringify(lista).includes('Segue o boleto'), 'o texto do e-mail não vai');
});

// --- 57 -------------------------------------------------------------------------------------------------------------------
test('57: "Voltar para este dia" conta o que foi lançado depois (NFs, NFS-e e e-mails)', () => {
  const h = (quando, tabela, acao = 'Inclusão') => ({ quando, tabela, acao, usuario: 'x' });
  const d = { historico: [h('2026-12-01T05:00:00.000Z', 'faturas'), h('2026-12-02T12:00:00.000Z', 'faturas'), h('2026-12-02T12:01:00.000Z', 'faturas'),
    h('2026-12-03T12:00:00.000Z', 'envios_email'), h('2026-12-03T12:00:00.000Z', 'contratos', 'Alteração'), h('2026-11-30T12:00:00.000Z', 'faturas')],
  faturas: [{ id: 1, nfse: { situacao: 'autorizada', autorizada_em: '2026-12-02T13:00:00-03:00' } }, { id: 2, nfse: { situacao: 'autorizada', autorizada_em: '2026-11-20T13:00:00-03:00' } }] };
  // backup de 01/12 (às 3h de Brasília = 06h UTC): a NF das 05h UTC é de antes
  const p = R.perdidosNaVolta(d, '2026-12-01T03:00:00-03:00');
  assert.deepEqual(p, { lancamentos: 4, nfs: 2, nfse: 1, emails: 1 });
  const t = R.textoPerdidosNaVolta(p, '2026-12-01');
  assert.match(t, /Depois de 01\/12\/2026 foram feitos 4 lançamentos, entre eles 2 NFs, 1 nota do governo \(NFS-e\) e 1 e-mail registrado: tudo isso some do sistema\./);
  assert.match(t, /continuam valendo/);
  assert.equal(R.textoPerdidosNaVolta(R.perdidosNaVolta(d, '2026-12-05T03:00:00-03:00'), '2026-12-05'), '', 'nada depois: sem frase');
});

// --- 61 -------------------------------------------------------------------------------------------------------------------
test('61: faixa do topo diz desde quando a mudança mais velha espera (hora de Brasília)', () => {
  const agora = Date.parse('2026-12-07T15:00:00-03:00');
  assert.equal(N.esperaDesde('2026-12-07T14:55:00-03:00', agora), '', 'menos de 10 minutos: nada');
  assert.equal(N.esperaDesde('2026-12-07T09:05:00-03:00', agora), 'desde hoje 09h05');
  assert.equal(N.esperaDesde('2026-12-06T18:00:00-03:00', agora), 'desde ontem 18h00');
  assert.equal(N.esperaDesde('2026-12-03T18:30:00-03:00', agora), 'desde 03/12 18h30');
  assert.equal(N.esperaDesde('2025-12-03T18:30:00-03:00', agora), 'desde 03/12/2025 18h30');
  assert.equal(N.esperaDesde('', agora), '');
});

// --- 62 -------------------------------------------------------------------------------------------------------------------
test('62: recusa guardada por outra aba aparece sem recarregar (releRecusas)', async () => {
  const guardado = new Map();
  const guardar = { ler: async (k) => guardado.get(k), gravar: async (k, v) => { guardado.set(k, v); }, apagar: async (k) => { guardado.delete(k); } };
  const s = new N.Sincronia({ api: async () => ({}), guardar });
  assert.equal(await s.releRecusas(), false);
  guardado.set('recusas', [{ lote: 'outra-aba-000001', em: '2026-12-07T12:00:00.000Z', erro: 'Sem permissão', mudancas: 1 }]);
  assert.equal(await s.releRecusas(), true);
  assert.equal(s.recusas.length, 1);
  assert.equal(await s.releRecusas(), false, 'igual: não muda');
});

// --- 63 -------------------------------------------------------------------------------------------------------------------
test('63: alteração de registro que a cópia não tem pede só esse registro, não o banco inteiro', async () => {
  const base = { formato: 'imoveis-v1', imoveis: [{ id: 1, nome: 'Casa' }], historico: [], _nuvem: { seq: 10 } };
  const pedidos = [];
  const api = async (metodo, rota) => {
    pedidos.push(rota.split('?')[0]);
    if (rota.startsWith('mudancas')) return { seq: 11, mudancas: [{ seq: 11, tipo: 'campos', tabela: 'imoveis', id: 2, dados: { campos: { nome: 'Apto 2 (corrigido)' } } }], conflitos: [] };
    if (rota.startsWith('registros')) { assert.equal(decodeURIComponent(rota.split('ids=')[1]), 'imoveis:2'); return { registros: [{ tabela: 'imoveis', id: 2, dados: { id: 2, nome: 'Apto 2 (corrigido)', cidade: 'Exemplo' } }] }; }
    if (rota === 'tudo') throw new Error('não devia baixar tudo');
    return {};
  };
  const guardado = new Map();
  const s = new N.Sincronia({ api, guardar: { ler: async (k) => guardado.get(k), gravar: async (k, v) => { guardado.set(k, v); } } });
  s.base = base;
  assert.equal(await s.puxarAgora({ chaves: new Set(), historico: 0 }), true);
  assert.deepEqual(pedidos, ['mudancas', 'registros']);
  assert.deepEqual(s.base.imoveis.find((x) => x.id === 2), { id: 2, nome: 'Apto 2 (corrigido)', cidade: 'Exemplo' });
  assert.deepEqual(N.registrosQueFaltam(base, [{ tipo: 'registro', tabela: 'imoveis', id: 3, dados: { id: 3 } }, { tipo: 'campos', tabela: 'imoveis', id: 3, dados: {} }]), []);
  assert.equal(N.MAX_REGISTROS_AVULSOS, MAX_REGISTROS_AVULSOS);
});

test('63: a nuvem entrega só os registros pedidos (e recusa pedido estranho)', async (t) => {
  pararRelogio(t);
  const n = montar();
  const r = await (await n.pedir('GET', 'dados/registros?ids=imoveis%3A1%2Cimoveis%3A99', undefined, 'leitor@exemplo.com.br')).json();
  assert.deepEqual(r.registros, [{ tabela: 'imoveis', id: 1, dados: { id: 1, nome: 'Casa Exemplo' } }]);
  assert.equal((await n.pedir('GET', 'dados/registros?ids=imoveis%3Bx', undefined, 'leitor@exemplo.com.br')).status, 400);
  const muitos = Array.from({ length: MAX_REGISTROS_AVULSOS + 1 }, (_, i) => `imoveis:${i + 1}`).join(',');
  assert.equal((await n.pedir('GET', `dados/registros?ids=${encodeURIComponent(muitos)}`, undefined, 'leitor@exemplo.com.br')).status, 400);
});

// --- 64 -------------------------------------------------------------------------------------------------------------------
test('64: "Contrato.pdf" e "contrato.pdf" não se confundem na cópia aberta (site e PC iguais)', () => {
  const nuvem = [{ caminho: 'Casa/Contrato.pdf', tamanho: 10, alterado: 'a' }, { caminho: 'Casa/contrato.pdf', tamanho: 20, alterado: 'b' }];
  const p = CA.planoCopia(nuvem, {});
  assert.equal(p.atual['Casa/Contrato.pdf'].local, 'Casa/Contrato.pdf');
  assert.equal(p.atual['Casa/contrato.pdf'].local, 'Casa/contrato (2).pdf');
  assert.deepEqual(A.planoCopia(nuvem, {}), p);
  // o 1º sai da nuvem: o 2º continua com o nome dele, e só o 1º vai para "Apagados"
  const q = CA.planoCopia([nuvem[1]], p.atual);
  assert.deepEqual(q.apagar, ['Casa/Contrato.pdf']);
  assert.deepEqual(q.baixar, []);
  assert.equal(q.atual['Casa/contrato.pdf'].local, 'Casa/contrato (2).pdf');
  assert.deepEqual(A.planoCopia([nuvem[1]], p.atual), q);
  // registro de antes (sem `local`), os dois no mesmo nome do Windows: o 2º ganha "(2)" e é baixado de novo
  const velho = { 'Casa/Contrato.pdf': { tamanho: 10, alterado: 'a' }, 'Casa/contrato.pdf': { tamanho: 20, alterado: 'b' } };
  const v = CA.planoCopia(nuvem, velho);
  assert.deepEqual(v.baixar, ['Casa/contrato.pdf']);
  assert.equal(v.atual['Casa/contrato.pdf'].local, 'Casa/contrato (2).pdf');
  assert.equal(CA.comNumero('foto', 3), 'foto (3)');
  assert.deepEqual(CA.localDe('x/y.pdf', { local: '../../fora.pdf' }), ['_', '_', 'fora.pdf'], 'registro alterado à mão não sai da pasta');
});

test('64: no disco (site), os dois arquivos ficam, e apagar um não apaga o outro', async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'copia-caixa-'));
  try {
    const dir = new PastaDisco(raiz);
    let arquivos = { 'Casa/Contrato.pdf': 'um', 'Casa/contrato.pdf': 'dois' };
    const listar = async () => Object.entries(arquivos).map(([caminho, texto]) => ({ caminho, tamanho: texto.length, alterado: 'x' }));
    const ler = async (c) => new Blob([arquivos[c]]);
    await CA.atualizarCopia(dir, { listar, ler });
    assert.equal(await (await CA.lerDaCopia(dir, 'Casa/contrato.pdf')).text(), 'dois');
    arquivos = { 'Casa/contrato.pdf': 'dois' };
    await CA.atualizarCopia(dir, { listar, ler });
    assert.equal(await (await CA.lerDaCopia(dir, 'Casa/contrato.pdf')).text(), 'dois', 'o que ficou na nuvem continua na cópia');
  } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
});

// --- 59 -------------------------------------------------------------------------------------------------------------------
const programa = { versao: '2026-12-07 abc1234', sha256: 'a'.repeat(64), tamanho: 80 * 1024 * 1024 };

test('59: sem chave pública no programa, o aviso sem assinatura continua valendo (PCs instalados não quebram)', () => {
  assert.deepEqual(U.lerManifesto(JSON.stringify(programa), ''), programa);
  // o GitHub sem o segredo e sem a chave pública: gera como antes
  assert.equal(assinadorDoAviso({ privada: '', publica: '', noGitHub: true })(programa), '');
});

test('59: com chave pública, só o aviso assinado pela privada passa', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const publica = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
  const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
  const assinar = assinadorDoAviso({ privada: pem, publica, noGitHub: true });
  const assinado = { ...programa, assinatura: assinar(programa) };
  assert.deepEqual(U.lerManifesto(JSON.stringify(assinado), publica), programa);
  assert.throws(() => U.lerManifesto(JSON.stringify(programa), publica), /assinatura/, 'sem assinatura');
  assert.throws(() => U.lerManifesto(JSON.stringify({ ...assinado, sha256: 'b'.repeat(64) }), publica), /assinatura/, 'outro arquivo com a assinatura de antes');
  const outra = crypto.generateKeyPairSync('ed25519').privateKey.export({ format: 'pem', type: 'pkcs8' });
  assert.throws(() => U.lerManifesto(JSON.stringify({ ...programa, assinatura: assinadorDoAviso({ privada: outra, publica: '' })(programa) }), publica), /assinatura/, 'assinado por outra chave');
  // geração: chave pública sem o segredo no GitHub para; segredo que não é o par também
  assert.throws(() => assinadorDoAviso({ privada: '', publica, noGitHub: true }), /falta o segredo/);
  assert.equal(assinadorDoAviso({ privada: '', publica, noGitHub: false, avisar: () => {} })(programa), '', 'no computador só avisa');
  assert.throws(() => assinadorDoAviso({ privada: outra, publica, noGitHub: true }), /não é o par/);
  assert.equal(publicaDe(pem), publica);
});

test('59: o script põe a parte pública no arquivo do programa (e o programa começa vazio)', () => {
  const real = fs.readFileSync(new URL('../atualizador-pc/chave-atualizacao.mjs', import.meta.url), 'utf8');
  assert.match(real, /CHAVE_PUBLICA_ATUALIZACAO = '';/, 'a chave pública entra só quando o dono rodar o script');
  assert.ok(!/PRIVATE KEY/.test(real));
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chave-')), 'chave.mjs');
  fs.writeFileSync(tmp, real);
  gravarPublica('QUJD', tmp);
  assert.match(fs.readFileSync(tmp, 'utf8'), /CHAVE_PUBLICA_ATUALIZACAO = 'QUJD';/);
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
});
