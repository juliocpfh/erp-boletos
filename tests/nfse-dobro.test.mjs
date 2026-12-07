// NFS-e nacional sem nota em dobro (pacote melhorias 100mil, 06/12/2026, lote 3): resposta do governo perdida (tempo esgotado,
// 504, PC desligado no meio, nuvem que não recebeu, consulta que não respondeu), dois aparelhos com o mesmo número de DPS,
// pedido cuja resposta da nuvem se perdeu, cancelamento perdido, "Voltar para este dia" e os formatos do leiaute (série, nome,
// CNPJ alfanumérico). Governo de mentira (guarda as notas pelo Id da DPS e responde E0014 à repetida), fila de verdade
// (nuvem/nfse.mjs com o R2 falso) e a rodada de verdade do programa do PC. Nada vai à API do governo. Dados fictícios.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import zlib from 'node:zlib';
import * as PC from '../atualizador-pc/nfse.mjs';
import * as CR from '../docs/js/config-regras.js';
import * as N from '../docs/js/nfse.js';
import * as NU from '../docs/js/nuvem.js';
import * as R from '../docs/js/regras.js';
import * as K from '../nuvem/cofre.mjs';
import * as NV from '../nuvem/nfse.mjs';
import { r2Falso } from './r2-falso.mjs';

const AGORA = new Date('2027-01-06T13:30:00Z');
const CERT = { cnpj: '11.222.333/0001-81', nome: 'ANK', validade: '2027-12-31', pfx: 'x', senha: 'y' };
const LIGACAO = { site: 'https://x', cracha: 'c' };
const assinar = (xml) => xml.replace(/<\/(infDPS|infPedReg)>/, '</$1><Signature xmlns="http://www.w3.org/2000/09/xmldsig#"/>');
const gz = (t) => zlib.gzipSync(Buffer.from(t)).toString('base64');
const resp = (status, dados) => ({ status, tipo: 'application/json', corpo: Buffer.from(typeof dados === 'string' ? dados : JSON.stringify(dados)) });

function base({ meses = ['2026-12'] } = {}) {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true, codigo_municipio: '4106902', inscricao_municipal: '1234567', regime_simples: '1', nfse_serie: '1' }, 't');
  const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 101', endereco: 'Rua das Flores, 100', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR', cep: '80010-000', codigo_municipio: '4106902' }, 't');
  R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: e.id, percentual: 100 }, 't');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25', finalidade: 'Residencial',
    data_entrada: '2026-03-01', vigencia_inicio: '2026-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 0, multa_percentual: 10, juros_mensal_percentual: 1, conta_condominio: 'Por conta do inquilino' }, 't');
  for (const m of meses) {
    R.gerarCobrancas(d, m, 't');
    const cb = R.boletoDoMes(d, c.id, m);
    const dia = cb.vencimento < '2027-01-05' ? '2027-01-05' : cb.vencimento;
    R.registrarPagamento(d, cb.id, dia, null, 't', { dataPagou: dia });
  }
  R.numerarFaturas(d, 't');
  return { d, e, c, i };
}

/** Governo de mentira: `modo` muda o próximo POST; `consulta` muda a próxima consulta pelo Id da DPS. */
function governoFalso() {
  const notas = new Map(); // Id da DPS → { chave, xml }
  const canceladas = new Map(); // chave → evento
  const g = { notas, canceladas, modo: 'normal', consulta: 'normal', posts: 0 };
  g.chamar = (cert, { metodo = 'GET', url, corpo }) => {
    if (metodo === 'POST' && url.endsWith('/eventos')) {
      g.posts += 1;
      const chave = /\/nfse\/([0-9A-Z]{50})\/eventos$/.exec(url)[1];
      if (canceladas.has(chave)) return resp(400, { erros: [{ Codigo: 'E0840', Descricao: 'NFS-e já cancelada: evento já registrado' }] });
      const evento = `<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infEvento Id="EVT${chave}1011011"><chNFSe>${chave}</chNFSe></infEvento></evento>`;
      canceladas.set(chave, evento);
      const modo = g.modo; g.modo = 'normal';
      if (modo === 'timeout') throw new Error('O Windows não conseguiu usar o certificado (A operação expirou.).');
      return resp(201, { eventoXmlGZipB64: gz(evento) });
    }
    if (metodo === 'POST' && url.endsWith('/nfse')) {
      g.posts += 1;
      const dps = zlib.gunzipSync(Buffer.from(JSON.parse(corpo).dpsXmlGZipB64, 'base64')).toString('utf8');
      const id = /Id="(DPS\d{42})"/.exec(dps)[1];
      const modo = g.modo; g.modo = 'normal';
      if (modo === 'recusar') return resp(400, { erros: [{ Codigo: 'E0008', Descricao: 'Data de emissão posterior à do processamento' }] });
      if (notas.has(id)) return resp(400, { erros: [{ Codigo: 'E0014', Descricao: 'DPS já existe em uma NFS-e' }] });
      const chave = `41069022${id.slice(11, 25)}${String(notas.size + 1).padStart(13, '0')}27010000`.padEnd(50, '0').slice(0, 50);
      const xml = `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infNFSe Id="NFS${chave}"><nNFSe>${notas.size + 1}</nNFSe><dhProc>2027-01-06T10:31:00-03:00</dhProc>${dps}</infNFSe></NFSe>`;
      notas.set(id, { chave, xml });
      if (modo === 'timeout') throw new Error('O Windows não conseguiu usar o certificado (A operação expirou.).'); // gravou e a resposta não chegou
      if (modo === '504') return resp(504, '<html><body>504 Gateway Time-out</body></html>'); // o balanceador desistiu, o governo gravou
      return resp(201, { chaveAcesso: chave, idDps: id, nfseXmlGZipB64: gz(xml) });
    }
    const ev = /\/nfse\/([0-9A-Z]{50})\/eventos\/101101\/1$/.exec(url);
    if (ev) return canceladas.has(ev[1]) ? resp(200, { eventoXmlGZipB64: gz(canceladas.get(ev[1])) }) : resp(404, { erros: [{ Codigo: 'E404', Descricao: 'evento não encontrado' }] });
    const dpsId = /\/dps\/(DPS\d{42})$/.exec(url);
    if (dpsId) {
      const c = g.consulta; g.consulta = 'normal';
      if (c === 'falha') return resp(503, '<html>Service Unavailable</html>');
      const x = notas.get(dpsId[1]);
      return x ? resp(200, { chaveAcesso: x.chave }) : resp(404, { erros: [{ Codigo: 'E404', Descricao: 'DPS não encontrada' }] });
    }
    const ch = /\/nfse\/([0-9A-Z]{50})$/.exec(url);
    if (ch) { const x = [...notas.values()].find((v) => v.chave === ch[1]); return x ? resp(200, { nfseXmlGZipB64: gz(x.xml) }) : resp(404, {}); }
    return resp(404, {}); // DANFSe: a API do PDF está suspensa
  };
  return g;
}

/** A fila de verdade (nuvem/nfse.mjs) com o R2 em memória; `falharPut`: quantos PUT /resultado respondem 503. */
function nuvemFalsa() {
  const env = { DADOS: r2Falso() };
  const n = { env, falharPut: 0 };
  n.equipe = async (metodo, rota = '', corpo) => {
    const req = new Request(`https://x/api/nfse${rota ? `/${rota}` : ''}`, { method: metodo, body: corpo ? JSON.stringify(corpo) : undefined });
    try { return await NV.atenderEquipeNfse(req, env, rota, 'dono@exemplo.com.br', { exigir: async () => {}, conferirGravacao: () => {} }); } catch (e) { return Response.json({ erro: e.message }, { status: e.status || 500 }); }
  };
  n.buscarPc = async (url, op = {}) => {
    const rota = url.replace(/^.*\/api\/aparelho\/nfse\/?/, '');
    if (rota.endsWith('/resultado') && n.falharPut > 0) { n.falharPut -= 1; return new Response('erro', { status: 503 }); }
    const req = new Request(url, { method: op.method || 'GET', body: op.body, headers: op.headers });
    try { return await NV.atenderAparelhoNfse(req, env, rota, 'dono@exemplo.com.br'); } catch (e) { return Response.json({ erro: e.message }, { status: e.status || 500 }); }
  };
  n.pedido = async (id) => JSON.parse(await (await env.DADOS.get(`sistema/nfse/${id}.json`)).text());
  /** Passa a hora da próxima tentativa (a espera entre tentativas, sem esperar de verdade). */
  n.adiantar = async (id) => { const p = await n.pedido(id); p.tentar_depois_de = new Date(Date.now() - 1000).toISOString(); await env.DADOS.put(`sistema/nfse/${id}.json`, JSON.stringify(p)); };
  n.listaDoPc = async () => (await (await n.buscarPc('https://x/api/aparelho/nfse', { headers: { 'X-Certificados': '11222333000181' } })).json()).pendentes;
  return n;
}

const rodada = (nuvem, gov, op = {}) => PC.rodadaNfse(LIGACAO, [CERT], { buscar: nuvem.buscarPc, hoje: '2027-01-06',
  emitirFn: (p, x, c) => PC.emitir(p, x, c, { assinar, chamar: gov.chamar }), cancelarFn: (p, x, c) => PC.cancelar(p, x, c, { assinar, chamar: gov.chamar }), ...op });

/** Pede a NFS-e da NF como a tela (código do pedido dado pelo site). */
async function pedirNota(d, f, nuvem, id = 'pedido0001') {
  const numero = N.proximoNumeroDps(d, f.emitente_id, 'restrita', '1');
  N.guardarNumeroDps(d, f.emitente_id, 'restrita', '1', numero);
  const { dados } = N.dadosDaNfse(d, f, { ambiente: 'restrita', numero, agora: AGORA });
  const corpo = { id, tipo: 'emitir', ambiente: 'restrita', cnpj: dados.cnpj, fatura_id: f.id, titulo: `NF ${dados.nf}`, xml: N.xmlDaDps(dados), id_dps: dados.id };
  return { corpo, dados, r: await nuvem.equipe('POST', '', corpo) };
}

for (const [nome, preparar] of [
  ['A) tempo esgotado depois de o governo gravar', (g) => { g.modo = 'timeout'; }],
  ['B) governo responde 504 depois de gravar', (g) => { g.modo = '504'; }],
  ['D) a nuvem não recebe o resultado (503) uma vez', (g, n) => { n.falharPut = 1; }],
]) {
  test(`resposta perdida, ${nome}: o pedido fica na fila, a mesma DPS vai de novo e sai uma nota só`, async () => {
    const { d } = base();
    const f = d.faturas[0];
    const gov = governoFalso();
    const nuvem = nuvemFalsa();
    const { corpo } = await pedirNota(d, f, nuvem);
    preparar(gov, nuvem);
    const r1 = await rodada(nuvem, gov);
    assert.match(r1.erros.join(' '), /mesma nota de novo|nuvem recusou|resposta certa/);
    let p = await nuvem.pedido('pedido0001');
    assert.equal(p.situacao, 'pendente', 'sem resposta certa não vira "erro" (o site pediria outra nota)');
    assert.equal(p.talvez_no_governo, true);
    assert.equal(gov.notas.size, 1);
    // o site não troca nem tira da fila (a resposta traz o pedido que está esperando)
    const troca = await nuvem.equipe('POST', '', { ...corpo, id: 'pedido0002' });
    assert.equal(troca.status, 409);
    assert.equal((await troca.json()).pedido.id, 'pedido0001');
    assert.equal((await nuvem.equipe('DELETE', 'pedido0001')).status, 409);
    // espera antes da próxima tentativa
    assert.deepEqual(await nuvem.listaDoPc(), []);
    await nuvem.adiantar('pedido0001');
    const r2 = await rodada(nuvem, gov);
    assert.deepEqual(r2.erros, []);
    p = await nuvem.pedido('pedido0001');
    assert.equal(p.situacao, 'feito');
    assert.equal(p.resultado.ja_existia, true, 'a nota veio da consulta pela DPS (E0014)');
    assert.equal(gov.notas.size, 1, 'uma nota só no governo');
  });
}

test('resposta perdida, C) o PC cai depois de mandar: "Tirar da fila" recusa e a volta do PC acha a nota', async () => {
  const { d } = base();
  const f = d.faturas[0];
  const gov = governoFalso();
  const nuvem = nuvemFalsa();
  await pedirNota(d, f, nuvem);
  // o PC baixa, manda e cai antes de devolver
  const p0 = (await nuvem.listaDoPc())[0];
  const dps = await (await nuvem.buscarPc('https://x/api/aparelho/nfse/pedido0001/pedido.xml')).text();
  PC.emitir(p0, dps, CERT, { assinar, chamar: gov.chamar });
  // horas depois: continua sem poder tirar (pode ser nota)
  const j = await nuvem.pedido('pedido0001');
  j.enviando_em = new Date(Date.now() - 3 * 3600000).toISOString();
  await nuvem.env.DADOS.put('sistema/nfse/pedido0001.json', JSON.stringify(j));
  assert.equal((await nuvem.equipe('DELETE', 'pedido0001')).status, 409);
  const lista = await nuvem.listaDoPc();
  assert.equal(lista[0].talvez, true);
  await rodada(nuvem, gov);
  const p = await nuvem.pedido('pedido0001');
  assert.equal(p.situacao, 'feito');
  assert.equal(gov.notas.size, 1);
});

test('resposta perdida, E) "repetida" e a consulta da nota não responde: continua esperando, depois acha a nota', async () => {
  const { d } = base();
  const gov = governoFalso();
  const nuvem = nuvemFalsa();
  await pedirNota(d, d.faturas[0], nuvem);
  gov.modo = 'timeout';
  await rodada(nuvem, gov);
  await nuvem.adiantar('pedido0001');
  gov.consulta = 'falha';
  await rodada(nuvem, gov);
  let p = await nuvem.pedido('pedido0001');
  assert.equal(p.situacao, 'pendente');
  assert.equal(p.tentativas, 2);
  assert.ok(Date.parse(p.tentar_depois_de) - Date.now() > 60000, 'espera cada vez maior');
  await nuvem.adiantar('pedido0001');
  await rodada(nuvem, gov);
  p = await nuvem.pedido('pedido0001');
  assert.equal(p.situacao, 'feito');
  assert.equal(gov.notas.size, 1);
});

test('recusa depois de uma tentativa sem resposta: o PC consulta pela DPS antes de aceitar a recusa', async () => {
  const { d } = base();
  const gov = governoFalso();
  const nuvem = nuvemFalsa();
  await pedirNota(d, d.faturas[0], nuvem);
  gov.modo = 'timeout';
  await rodada(nuvem, gov);
  await nuvem.adiantar('pedido0001');
  gov.modo = 'recusar'; // o governo recusa a 2ª (outro motivo), mas a 1ª já é nota
  await rodada(nuvem, gov);
  const p = await nuvem.pedido('pedido0001');
  assert.equal(p.situacao, 'feito', 'a nota da 1ª tentativa vale; a recusa não deixa pedir outra');
  assert.equal(gov.notas.size, 1);
});

test('recusa certa (1ª tentativa) e erro antes de mandar: a NF pode pedir de novo; depois de uma dúvida, não', async () => {
  const { d } = base();
  const f = d.faturas[0];
  const gov = governoFalso();
  const nuvem = nuvemFalsa();
  const { corpo } = await pedirNota(d, f, nuvem);
  gov.modo = 'recusar';
  await rodada(nuvem, gov);
  let p = await nuvem.pedido('pedido0001');
  assert.equal(p.situacao, 'erro');
  assert.equal(p.recusada, true);
  assert.equal((await nuvem.equipe('POST', '', { ...corpo, id: 'pedido0002' })).status, 200, 'recusado com certeza: troca pelo pedido novo');
  // certificado vencido antes de mandar: erro certo
  await rodada(nuvem, gov, { hoje: '2028-01-10' });
  p = await nuvem.pedido('pedido0002');
  assert.equal(p.situacao, 'erro');
  assert.equal(p.recusada, false);
  // depois de uma tentativa sem resposta, o erro antes de mandar não libera o pedido
  await nuvem.equipe('POST', '', { ...corpo, id: 'pedido0003' });
  gov.modo = 'timeout';
  await rodada(nuvem, gov);
  await nuvem.adiantar('pedido0003');
  await rodada(nuvem, gov, { hoje: '2028-01-10' });
  p = await nuvem.pedido('pedido0003');
  assert.equal(p.situacao, 'pendente');
  assert.match(p.erro, /venceu/);
});

test('pedido cuja resposta da nuvem se perdeu: repetir o mesmo código não cria outro; o 409 de "já emitida" traz o pedido', async () => {
  const { d } = base();
  const f = d.faturas[0];
  const gov = governoFalso();
  const nuvem = nuvemFalsa();
  const { corpo, r } = await pedirNota(d, f, nuvem);
  assert.equal(r.status, 200);
  const deNovo = await nuvem.equipe('POST', '', corpo);
  assert.equal(deNovo.status, 200);
  assert.equal((await deNovo.json()).repetido, true);
  assert.equal((await (await nuvem.equipe('GET')).json()).pedidos.length, 1);
  await rodada(nuvem, gov);
  const outro = await nuvem.equipe('POST', '', { ...corpo, id: 'pedido0009' });
  assert.equal(outro.status, 409);
  const j = await outro.json();
  assert.equal(j.pedido.id, 'pedido0001');
  assert.equal(j.pedido.situacao, 'feito');
  assert.equal(gov.notas.size, 1);
});

test('mesmo número de DPS em duas NFs: a nuvem recusa o 2º pedido e o PC não aproveita a nota de outro mês', async () => {
  const { d } = base({ meses: ['2026-12', '2027-01'] });
  const [dez, jan] = d.faturas;
  const nuvem = nuvemFalsa();
  const a = N.dadosDaNfse(d, dez, { ambiente: 'restrita', numero: 1, agora: AGORA }).dados;
  const b = N.dadosDaNfse(d, jan, { ambiente: 'restrita', numero: 1, agora: new Date('2027-02-06T13:30:00Z') }).dados;
  assert.equal(a.id, b.id);
  assert.equal(a.vServ, b.vServ, 'mesmo inquilino e mesmo valor: o caso que enganava');
  const pedido = (x, f, id) => ({ id, tipo: 'emitir', ambiente: 'restrita', cnpj: x.cnpj, fatura_id: f.id, titulo: `NF ${x.nf}`, xml: N.xmlDaDps(x), id_dps: x.id });
  assert.equal((await nuvem.equipe('POST', '', pedido(a, dez, 'pedidodez1'))).status, 200);
  const r = await nuvem.equipe('POST', '', pedido(b, jan, 'pedidojan1'));
  assert.equal(r.status, 409);
  assert.match((await r.json()).erro, /número desta DPS já foi usado/);
  // o PC: a nota de dezembro não é a DPS de janeiro, nem com o mesmo valor e o mesmo CPF
  const notaDez = `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFSx"><nNFSe>1</nNFSe>${N.xmlDaDps(a)}</infNFSe></NFSe>`;
  assert.equal(PC.mesmaNota(N.xmlDaDps(b), notaDez), false);
  assert.equal(PC.mesmaNota(N.xmlDaDps(a), notaDez), true);
  assert.equal(PC.mesmaNota(assinar(N.xmlDaDps(a)), notaDez), true, 'a assinatura não conta');
});

// ---------------------------------------------------------------------------- número da DPS na nuvem (contador)
function novoCofreDO() {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...p) { if (!p.length && q.trim().split(';').filter((x) => x.trim()).length > 1) { db.exec(q); return { toArray: () => [] }; } const l = db.prepare(q).all(...p).map((x) => ({ ...x })); return { toArray: () => l }; } };
  const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  return new K.CofreDO({ storage: { sql, transactionSync: tx } }, { DADOS: r2Falso() });
}
const DONO = 'dono@exemplo.com.br';
const SOCIA = 'socia@exemplo.com.br';
function aparelho(cofre, email) {
  const guardado = new Map();
  const api = async (metodo, rota, corpo) => {
    const r = await cofre.fetch(new Request(`https://cofre/${rota}`, { method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo), headers: { 'X-Email-Conferido': email } }));
    const dados = await r.json();
    if (!r.ok) throw new NU.ErroNuvem(dados.erro, r.status, dados);
    return dados;
  };
  const guardar = { ler: async (k) => structuredClone(guardado.get(k)), gravar: async (k, v) => { guardado.set(k, structuredClone(v)); }, apagar: async (k) => { guardado.delete(k); } };
  return new NU.Sincronia({ api, guardar, agrupar: 1e9 });
}
function bancoDaNuvem() {
  const d = R.bancoVazio();
  R.inserir(d, 'usuarios', { login: DONO, nome: 'Dono', papel: 'admin', ativo: true }, 't');
  R.inserir(d, 'usuarios', { login: 'socia', email: SOCIA, nome: 'Sócia', papel: 'operador', ativo: true }, 't');
  R.inserir(d, 'emitentes', { nome: 'ANK', cnpj: '11.222.333/0001-81' }, 't');
  R.inserir(d, 'faturas', { emitente_id: 1, numero: 157, valor: 200000 }, 't');
  R.inserir(d, 'faturas', { emitente_id: 1, numero: 158, valor: 200000 }, 't');
  d.proxima_fatura = 159;
  return d;
}
const cofreRota = (cofre, rota, corpo, email = DONO) => cofre.fetch(new Request(`https://cofre${rota}`, { method: corpo ? 'POST' : 'GET', body: corpo ? JSON.stringify(corpo) : undefined, headers: { 'X-Email-Conferido': email } }));

test('dois aparelhos pedindo NFS-e ao mesmo tempo: o número da DPS é contador na nuvem e cada NF ganha o seu', async () => {
  assert.ok(NU.CONTADORES.includes('nfse_numeros') && K.CONTADORES.includes('nfse_numeros'));
  const cofre = novoCofreDO();
  const a = aparelho(cofre, DONO);
  const b = aparelho(cofre, SOCIA);
  await a.iniciar();
  await a.importar(bancoDaNuvem());
  await b.iniciar();
  // como a tela: o número sai dentro da gravação, do mais novo (b ainda não viu o número de a)
  const pedir = (sinc, faturaId, quem) => sinc.alterar((db) => {
    const numero = N.proximoNumeroDps(db, 1, 'restrita', '1');
    N.guardarNumeroDps(db, 1, 'restrita', '1', numero);
    R.atualizar(db, 'faturas', faturaId, { nfse_teste: { situacao: 'preparada', serie: '1', numero_dps: numero } }, quem);
  });
  await pedir(a, 1, 'dono');
  await pedir(b, 2, 'socia');
  await a.sincronizar(); await b.sincronizar();
  const d = b.atual();
  assert.deepEqual(d.faturas.map((f) => f.nfse_teste.numero_dps), [1, 2]);
  // o contador é pelo CNPJ da empresa (pacote 100mil, melhoria 51)
  const k = Object.keys(d.nfse_numeros)[0];
  assert.match(k, /^\d{14}:restrita:1$/);
  assert.deepEqual(d.nfse_numeros, { [k]: 2 });
  // direto no cofre: o número visto antes não é mais o atual → 409 (o aparelho refaz); voltar o número → recusado
  const velho = await cofreRota(cofre, '/lote', { id: 'x-1-000001', ops: [{ op: 'raiz', campo: 'nfse_numeros', antes: { [k]: 1 }, depois: { [k]: 2 } }] });
  assert.equal(velho.status, 409);
  const volta = await cofreRota(cofre, '/lote', { id: 'x-1-000002', ops: [{ op: 'raiz', campo: 'nfse_numeros', antes: { [k]: 2 }, depois: { [k]: 1 } }] });
  assert.equal(volta.status, 403);
});

test('"Voltar para este dia" nunca faz o número da DPS voltar (fica o maior)', async () => {
  const cofre = novoCofreDO();
  const backup = bancoDaNuvem();
  backup.nfse_numeros = { '1:producao:1': 10, '1:restrita:1': 3 };
  await cofreRota(cofre, '/importar', { dados: backup });
  const lote = await cofreRota(cofre, '/lote', { id: 'pc-1-000001', ops: [{ op: 'raiz', campo: 'nfse_numeros', antes: backup.nfse_numeros, depois: { '1:producao:1': 24, '1:restrita:1': 3 } }] });
  assert.equal(lote.status, 200);
  await cofreRota(cofre, '/importar', { dados: backup, substituir: true, manterUsuarios: true });
  const depois = await (await cofreRota(cofre, '/tudo')).json();
  assert.deepEqual(depois.nfse_numeros, { '1:producao:1': 24, '1:restrita:1': 3 });
  assert.equal(N.proximoNumeroDps(depois, 1, 'producao', '1'), 25);
});

test('"Voltar para este dia" também não faz o número da NF voltar (decisão do dono de 07/12) e a janela avisa', async () => {
  const cofre = novoCofreDO();
  const backup = bancoDaNuvem(); // backup de 05/12: a próxima NF era a 159
  await cofreRota(cofre, '/importar', { dados: backup });
  // até hoje saíram as NFs 159 a 170
  const lote = await cofreRota(cofre, '/lote', { id: 'pc-1-000001', ops: [{ op: 'raiz', campo: 'proxima_fatura', antes: 159, depois: 171 }] });
  assert.equal(lote.status, 200);
  const hoje = await (await cofreRota(cofre, '/tudo')).json();
  assert.equal(R.avisoNumeroNfNaVolta(hoje, '2026-12-05'), 'O número da próxima NF continua 0171: números de NF nunca voltam, mesmo voltando o sistema para 05/12/2026.');
  assert.equal(R.avisoNumeroNfNaVolta({}, '2026-12-05'), '');
  await cofreRota(cofre, '/importar', { dados: backup, substituir: true, manterUsuarios: true });
  const depois = await (await cofreRota(cofre, '/tudo')).json();
  assert.equal(depois.proxima_fatura, 171, 'fica o maior entre hoje e o backup');
  assert.equal(depois.faturas.length, 2, 'o resto volta a ser o do backup');
  // backup com número maior que o de hoje (raro): vale o do backup
  await cofreRota(cofre, '/importar', { dados: { ...backup, proxima_fatura: 300 }, substituir: true, manterUsuarios: true });
  assert.equal((await (await cofreRota(cofre, '/tudo')).json()).proxima_fatura, 300);
});

// ---------------------------------------------------------------------------- cancelamento
test('cancelamento com a resposta perdida: na volta, "já cancelada" é conferido no governo e a NF fica cancelada', async () => {
  const gov = governoFalso();
  const nuvem = nuvemFalsa();
  const chave = '41069022112223330001810000000000001270100001000100';
  const xml = N.xmlDoCancelamento({ ambiente: 'restrita', cnpj: '11222333000181', chave, motivo: '1', texto: 'Valor do aluguel informado errado', agora: AGORA });
  await nuvem.equipe('POST', '', { id: 'cancela001', tipo: 'cancelar', ambiente: 'restrita', cnpj: '11222333000181', fatura_id: 1, titulo: 'Cancelar', xml, chave_acesso: chave });
  gov.modo = 'timeout';
  await rodada(nuvem, gov);
  let p = await nuvem.pedido('cancela001');
  assert.equal(p.situacao, 'pendente', 'não volta para "autorizada" sem saber');
  await nuvem.adiantar('cancela001');
  await rodada(nuvem, gov);
  p = await nuvem.pedido('cancela001');
  assert.equal(p.situacao, 'feito');
  assert.equal(p.resultado.chave_acesso, chave);
  // recusa de verdade (sem dúvida antes e sem evento no governo): continua recusa
  const gov2 = governoFalso();
  const outra = '41069022112223330001810000000000002270100001000100';
  const chamar = (c, op) => (op.metodo === 'POST' ? resp(400, { erros: [{ Codigo: 'E0850', Descricao: 'Prazo de cancelamento expirado' }] }) : gov2.chamar(c, op));
  const r = PC.cancelar({ tipo: 'cancelar', ambiente: 'restrita', chave_acesso: outra }, xml.replace(chave, outra), CERT, { assinar, chamar });
  assert.equal(r.ok, false);
  assert.ok(!r.incerto);
});

// ---------------------------------------------------------------------------- formatos do leiaute
test('formatos: série de 1 a 49999, nome do inquilino até 150 letras, CNPJ alfanumérico, classificação por regra', () => {
  assert.equal(N.serieDa({ nfse_serie: '' }), '1');
  assert.equal(N.serieDa({ nfse_serie: '7' }), '7');
  assert.equal(N.serieDa({ nfse_serie: '49999' }), '49999');
  for (const s of ['0', '0000', '50000', '70000', '89999', 'A1']) assert.equal(N.serieDa({ nfse_serie: s }), '', s);
  const { d, e } = base();
  R.atualizar(d, 'emitentes', e.id, { nfse_serie: '50000' }, 't');
  assert.match(N.dadosDaNfse(d, d.faturas[0], { ambiente: 'restrita', agora: AGORA }).problemas.join(' '), /1 a 49999/);
  R.atualizar(d, 'emitentes', e.id, { nfse_serie: '1' }, 't');
  // nome com 151 letras: vai cortado em 150
  const longo = `EMPRESA ${'X'.repeat(143)}`;
  assert.equal(longo.length, 151);
  const f = { ...d.faturas[0], tomador_nome: longo, tomador_documento: '12.ABC.345/01DE-35' };
  const r = N.dadosDaNfse(d, f, { ambiente: 'restrita', agora: AGORA });
  assert.deepEqual(r.problemas, [], 'CNPJ alfanumérico da Receita é aceito');
  const xml = N.xmlDaDps(r.dados);
  assert.match(xml, new RegExp(`<toma><CNPJ>12ABC34501DE35</CNPJ><xNome>${longo.slice(0, 150)}</xNome></toma>`));
  assert.equal(N.cnpjAlfanumericoValido('12.ABC.345/01DE-35'), true);
  assert.equal(N.cnpjAlfanumericoValido('12.ABC.345/01DE-36'), false);
  assert.equal(N.cnpjAlfanumericoValido('11.222.333/0001-81'), true, 'o numérico de sempre também passa');
  assert.match(N.dadosDaNfse(d, { ...f, tomador_documento: '12.ABC.345/01DE-36' }, { ambiente: 'restrita', agora: AGORA }).problemas.join(' '), /CPF ou CNPJ/);
  // classificação do residencial com redutor: padrão 210003; a regra troca para 200027 (o redutor continua no ajuste 04)
  assert.match(N.xmlDaDps(N.dadosDaNfse(d, d.faturas[0], { ambiente: 'restrita', agora: AGORA }).dados), /<CST>210<\/CST><cClassTrib>210003<\/cClassTrib>/);
  R.inserir(d, 'config_regras', { chave: 'nfse_classificacao_residencial', valor: '200027' }, 't');
  CR.usarRegras(d);
  try {
    const x = N.xmlDaDps(N.dadosDaNfse(d, d.faturas[0], { ambiente: 'restrita', agora: AGORA }).dados);
    assert.match(x, /<CST>200<\/CST><cClassTrib>200027<\/cClassTrib>/);
    assert.match(x, /<tpAjusteBCLocImoveis>04<\/tpAjusteBCLocImoveis>/);
  } finally { CR.usarRegras(null); }
});

// ---------------------------------------------------------------------------- XML servido e devolvido
test('XML da fila: o PC só devolve NFS-e ou evento da NFS-e (sem página nem script), e o site só o baixa', async () => {
  const nuvem = nuvemFalsa();
  const { d } = base();
  await pedirNota(d, d.faturas[0], nuvem);
  const p0 = (await nuvem.listaDoPc())[0];
  await nuvem.buscarPc(`https://x/api/aparelho/nfse/${p0.id}/pedido.xml`);
  const chave = '41069022112223330001810000000000001270100001000100';
  const b64 = (t) => Buffer.from(t).toString('base64');
  const devolver = (xml) => nuvem.buscarPc(`https://x/api/aparelho/nfse/${p0.id}/resultado`, { method: 'PUT', body: JSON.stringify({ ok: true, chave_acesso: chave, xml_b64: b64(xml) }) });
  assert.equal((await devolver(`<html xmlns="http://www.w3.org/1999/xhtml"><script>fetch('/api/dados/tudo')</script>${chave}</html>`)).status, 400);
  assert.equal((await devolver(`<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><x:script xmlns:x="http://www.w3.org/1999/xhtml">alert(1)</x:script>${chave}</NFSe>`)).status, 400);
  assert.equal((await devolver(`<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infNFSe Id="NFS${chave}"/></NFSe>`)).status, 200);
  const r = await nuvem.equipe('GET', `${p0.id}/nfse.xml`);
  assert.equal(r.headers.get('Content-Type'), 'application/octet-stream');
  assert.match(r.headers.get('Content-Disposition'), /^attachment/);
  assert.match(r.headers.get('Content-Security-Policy'), /sandbox; default-src 'none'/);
});
