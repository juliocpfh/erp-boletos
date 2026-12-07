// Worker da nuvem (nuvem/worker.mjs) com um R2 de mentira em memória: repasse ao cofre (testes do cofre em cofre.test.mjs),
// anexos, listagem, mover/juntar pastas, caminhos perigosos e login do Access (JWT assinado aqui mesmo). Dados fictícios.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { resumoSenha } from '../docs/js/auth.js';
import * as A from '../nuvem/aparelhos.mjs';
import { CofreDO } from '../nuvem/cofre.mjs';
import * as W from '../nuvem/worker.mjs';
import { r2Falso } from './r2-falso.mjs';

const BASE = 'http://localhost:8787'; // MODO_TESTE só vale no próprio computador
const pedir = (env, metodo, caminho, corpo, cab = {}) => W.atender(new Request(`${BASE}${caminho}`, {
  method: metodo, body: corpo, headers: { ...(metodo !== 'GET' ? { 'X-Sistema': 'imoveis', Origin: BASE } : {}), ...cab },
}), { ORIGEM: BASE, ...env });
const banco = (extra = {}) => JSON.stringify({ formato: 'imoveis-v1', imoveis: [], ...extra });

test('modo de teste publicado por engano continua pedindo login; OPTIONS recusado', async () => {
  const env = { MODO_TESTE: '1', DADOS: r2Falso() };
  const r = await W.atender(new Request('https://erp.ankjck.com.br/api/saude'), env);
  assert.equal(r.status, 503, 'sem Access configurado: recusa');
  assert.equal((await pedir(env, 'GET', '/api/saude')).status, 200, 'no computador: entra');
  assert.equal((await W.atender(new Request(`${BASE}/api/arquivos/a.pdf`, { method: 'OPTIONS' }), env)).status, 405);
});

test('dados: o Worker repassa ao cofre com o e-mail conferido, sem deixar o navegador mandar o e-mail', async () => {
  const pedidos = [];
  const COFRE = { idFromName: (n) => n, get: () => ({ fetch: async (req) => { pedidos.push({ url: req.url, metodo: req.method, email: req.headers.get('X-Email-Conferido'), corpo: req.body ? await req.text() : null }); return new Response('{"ok":true}'); } }) };
  const env = { MODO_TESTE: '1', EMAIL_TESTE: 'dono@exemplo.com.br', DADOS: r2Falso(), COFRE };
  assert.equal((await pedir(env, 'GET', '/api/dados/mudancas?desde=5', undefined, { 'X-Email-Conferido': 'outro@exemplo.com.br' })).status, 200);
  assert.deepEqual(pedidos[0], { url: 'https://cofre/mudancas?desde=5', metodo: 'GET', email: 'dono@exemplo.com.br', corpo: null });
  assert.equal((await pedir(env, 'POST', '/api/dados/lote', '{"id":"x"}')).status, 200);
  assert.equal(pedidos[1].corpo, '{"id":"x"}');
  assert.equal((await pedir(env, 'GET', '/api/dados/lote')).status, 404, 'método errado');
  assert.equal((await pedir(env, 'POST', '/api/dados/qualquer', '{}')).status, 404);
  const semCab = await W.atender(new Request(`${BASE}/api/dados/lote`, { method: 'POST', body: '{}' }), { ORIGEM: BASE, ...env });
  assert.equal(semCab.status, 403, 'gravação sem o cabeçalho do sistema');
  assert.equal(pedidos.length, 2);
});

test('anexos seguem o papel do usuário: consulta lê, mas não grava', async () => {
  const COFRE = { idFromName: (n) => n, get: () => ({ fetch: async (req) => (new URL(req.url).searchParams.get('nivel') !== 'consulta' ? new Response('{"erro":"Seu usuário não pode fazer isso."}', { status: 403 }) : new Response('{"papel":"consulta"}')) }) };
  const env = { MODO_TESTE: '1', DADOS: r2Falso(), COFRE };
  await env.DADOS.put('arquivos/a.pdf', 'x');
  assert.equal((await pedir(env, 'GET', '/api/arquivos/a.pdf')).status, 200);
  const r = await pedir(env, 'PUT', '/api/arquivos/b.pdf', 'x');
  assert.equal(r.status, 403);
  assert.match((await r.json()).erro, /não pode/);
  assert.equal((await pedir(env, 'DELETE', '/api/arquivos/a.pdf')).status, 403);
  assert.equal((await pedir(env, 'POST', '/api/mover', '{"de":"arquivos/a.pdf","para":"arquivos/c.pdf"}')).status, 403);
  assert.ok(env.DADOS.m.has('arquivos/a.pdf'));
  await env.DADOS.put('backups/imoveis-dados-2026-01-01.json', '{}');
  assert.equal((await pedir(env, 'GET', '/api/backups/imoveis-dados-2026-01-01.json')).status, 403, 'backup (banco inteiro, com senhas) só o administrador baixa');
});

test('arquivos: gravar, ler com tipo seguro, não sobrescrever, apagar; backups só leitura; página/script barrados', async () => {
  const env = { MODO_TESTE: '1', DADOS: r2Falso() };
  const pdf = '/api/arquivos/Sala%20101/Inquilinos/Jo%C3%A3o/contrato.pdf';
  assert.equal((await pedir(env, 'PUT', pdf, new Uint8Array([37, 80, 68, 70]), { 'If-None-Match': '*' })).status, 200);
  assert.ok(env.DADOS.m.has('arquivos/Sala 101/Inquilinos/João/contrato.pdf'), 'nome com acento e espaço guardado legível');
  assert.equal((await pedir(env, 'PUT', pdf, 'x', { 'If-None-Match': '*' })).status, 412, 'não sobrescreve sem querer');
  const lido = await pedir(env, 'GET', pdf);
  assert.equal(lido.headers.get('Content-Type'), 'application/pdf');
  assert.match(lido.headers.get('Content-Security-Policy'), /sandbox/);
  assert.equal(lido.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.deepEqual([...new Uint8Array(await lido.arrayBuffer())], [37, 80, 68, 70]);
  await pedir(env, 'PUT', '/api/arquivos/Sala%20101/planilha.xlsx', 'x');
  const xlsx = await pedir(env, 'GET', '/api/arquivos/Sala%20101/planilha.xlsx');
  assert.equal(xlsx.headers.get('Content-Type'), 'application/octet-stream');
  assert.match(xlsx.headers.get('Content-Disposition'), /^attachment/);
  for (const nome of ['pagina.html', 'desenho.SVG', 'x.js', 'y.xml']) assert.equal((await pedir(env, 'PUT', `/api/arquivos/Sala%20101/${nome}`, 'x')).status, 415, nome);
  assert.equal((await pedir(env, 'PUT', '/api/backups/imoveis-dados-2026-01-01.json', banco())).status, 403);
  // backups têm o banco inteiro (senhas de todos): só o administrador baixa; a lista qualquer um vê
  await env.DADOS.put('backups/imoveis-dados-2026-01-01.json', banco());
  assert.equal((await pedir(env, 'GET', '/api/backups/imoveis-dados-2026-01-01.json')).status, 200, 'administrador (modo de teste) lê');
  assert.equal((await pedir(env, 'GET', '/api/lista/backups/')).status, 200);
  assert.equal((await pedir(env, 'DELETE', pdf)).status, 200);
  assert.equal((await pedir(env, 'GET', pdf)).status, 404);
});

test('caminhos perigosos ou fora das pastas do sistema são recusados', async () => {
  const env = { MODO_TESTE: '1', DADOS: r2Falso() };
  for (const c of ['/api/arquivos/../imoveis-dados.json', '/api/arquivos/a%2Fb.pdf', '/api/arquivos/a%5Cb.pdf', '/api/arquivos/a%00.pdf', '/api/arquivos//b.pdf', '/api/outra/b.pdf', '/api/arquivos/a/%E0%A4%A.pdf']) {
    const r = await pedir(env, 'PUT', c, 'x');
    assert.ok([400, 404].includes(r.status), `${c} → ${r.status}`);
  }
  assert.throws(() => W.caminhoSeguro(`arquivos/${'a'.repeat(201)}`), /inválido/);
  assert.equal(W.caminhoSeguro('arquivos/Sala%20101/', { pasta: true }), 'arquivos/Sala 101');
  assert.equal(env.DADOS.m.size, 0);
  // "%2E%2E" o próprio endereço resolve antes de chegar aqui: continua dentro de arquivos/
  await pedir(env, 'PUT', '/api/arquivos/a/%2E%2E/b.pdf', 'x');
  assert.deepEqual([...env.DADOS.m.keys()], ['arquivos/b.pdf']);
});

test('lista: subpastas e arquivos de uma pasta, em ordem, com mais de 1000 itens', async () => {
  const env = { MODO_TESTE: '1', DADOS: r2Falso() };
  for (const k of ['arquivos/Sala 2/a.pdf', 'arquivos/Sala 10/b.pdf', 'arquivos/Sala 2/Inquilinos/Ana/c.pdf', 'arquivos/leia.pdf']) await env.DADOS.put(k, 'x');
  const raiz = await (await pedir(env, 'GET', '/api/lista/arquivos/')).json();
  assert.deepEqual(raiz.pastas, ['Sala 10', 'Sala 2']);
  assert.deepEqual(raiz.arquivos, [{ nome: 'leia.pdf', tamanho: 1 }]);
  const sala = await (await pedir(env, 'GET', '/api/lista/arquivos/Sala%202/')).json();
  assert.deepEqual(sala, { pastas: ['Inquilinos'], arquivos: [{ nome: 'a.pdf', tamanho: 1 }] });
  for (let i = 0; i < 1005; i += 1) await env.DADOS.put(`arquivos/Muitos/f${String(i).padStart(4, '0')}.pdf`, 'x');
  assert.equal((await (await pedir(env, 'GET', '/api/lista/arquivos/Muitos/')).json()).arquivos.length, 1005);
});

test('lista-tudo: todos os arquivos de uma pasta com as subpastas numa resposta só, em partes quando é grande', async () => {
  const env = { MODO_TESTE: '1', DADOS: r2Falso() };
  for (const k of ['arquivos/Sala 2/a.pdf', 'arquivos/Sala 2/Inquilinos/Ana/c.pdf', 'arquivos/leia.pdf', 'modelos/x.xlsx']) await env.DADOS.put(k, 'x');
  const tudo = await (await pedir(env, 'GET', '/api/lista-tudo/arquivos/')).json();
  // alterado: data de envio (a cópia aberta do PC vê arquivo trocado com o mesmo tamanho)
  assert.deepEqual(tudo, { arquivos: [{ caminho: 'Sala 2/Inquilinos/Ana/c.pdf', tamanho: 1, alterado: '2026-11-01T00:00:02.000Z' }, { caminho: 'Sala 2/a.pdf', tamanho: 1, alterado: '2026-11-01T00:00:01.000Z' }, { caminho: 'leia.pdf', tamanho: 1, alterado: '2026-11-01T00:00:03.000Z' }], mais: false });
  const sala = await (await pedir(env, 'GET', '/api/lista-tudo/arquivos/Sala%202/')).json();
  assert.deepEqual(sala.arquivos.map((a) => a.caminho), ['Inquilinos/Ana/c.pdf', 'a.pdf']);
  for (let i = 0; i < 5003; i += 1) await env.DADOS.put(`arquivos/Muitos/f${String(i).padStart(4, '0')}.pdf`, 'x');
  const p1 = await (await pedir(env, 'GET', '/api/lista-tudo/arquivos/Muitos/')).json();
  assert.equal(p1.arquivos.length, 5000); assert.equal(p1.mais, true); assert.ok(p1.cursor);
  const p2 = await (await pedir(env, 'GET', `/api/lista-tudo/arquivos/Muitos/?cursor=${encodeURIComponent(p1.cursor)}`)).json();
  assert.equal(p2.arquivos.length, 3); assert.equal(p2.mais, false);
  assert.equal((await pedir(env, 'GET', '/api/lista-tudo/outra/')).status, 404);
});

test('papel conferido no cofre fica guardado 1 minuto (o Painel pede muitos anexos seguidos); o "não pode" não fica', async () => {
  W.esquecerPapeis();
  let consultas = 0; let papel = 'consulta';
  const NIVEL = { consulta: 1, operador: 2, admin: 3 };
  // o registro de acessos (anexo gravado) também vai ao cofre: aqui só contam as conferências do papel
  const COFRE = { idFromName: (n) => n, get: () => ({ fetch: async (req) => { if (new URL(req.url).pathname === '/registrar-acessos') return new Response('{"ok":true}'); consultas += 1; return NIVEL[papel] < NIVEL[new URL(req.url).searchParams.get('nivel')] ? new Response('{"erro":"Seu usuário não pode fazer isso."}', { status: 403 }) : new Response(`{"papel":"${papel}"}`); } }) };
  const env = { MODO_TESTE: '1', DADOS: r2Falso(), COFRE };
  await env.DADOS.put('arquivos/a.pdf', 'x');
  for (let i = 0; i < 5; i += 1) assert.equal((await pedir(env, 'GET', '/api/lista/arquivos/')).status, 200);
  assert.equal(consultas, 1, 'cinco listagens, uma consulta ao cofre');
  assert.equal((await pedir(env, 'PUT', '/api/arquivos/b.pdf', 'x')).status, 403);
  assert.equal((await pedir(env, 'PUT', '/api/arquivos/b.pdf', 'x')).status, 403);
  assert.equal(consultas, 3, 'o "não pode" é conferido toda vez');
  papel = 'operador';
  assert.equal((await pedir(env, 'PUT', '/api/arquivos/b.pdf', 'x')).status, 200, 'promovido: vale na hora');
  assert.equal((await pedir(env, 'GET', '/api/lista/arquivos/')).status, 200);
  assert.equal(consultas, 4, 'leitura ainda guardada');
  W.esquecerPapeis();
});

test('mover: renomeia pasta, recusa destino ocupado, junta devolvendo o que sobrou e nunca para dentro dela mesma', async () => {
  const env = { MODO_TESTE: '1', DADOS: r2Falso() };
  for (const k of ['arquivos/Sala 1/Inquilinos/Ana/a.pdf', 'arquivos/Sala 1/Inquilinos/Ana/b.pdf', 'arquivos/Sala 1/Inquilinos/Bia/c.pdf']) await env.DADOS.put(k, k);
  const mover = (corpo) => pedir(env, 'POST', '/api/mover', JSON.stringify(corpo), { 'Content-Type': 'application/json' });
  const r = await mover({ de: 'arquivos/Sala 1/Inquilinos/Ana', para: 'arquivos/Sala 1/Inquilinos/Ana Souza' });
  assert.deepEqual(await r.json(), { ok: true, movidos: 2, sobraram: [], mais: false });
  assert.equal(await (await env.DADOS.get('arquivos/Sala 1/Inquilinos/Ana Souza/a.pdf')).text(), 'arquivos/Sala 1/Inquilinos/Ana/a.pdf', 'conteúdo preservado');
  assert.ok(![...env.DADOS.m.keys()].some((k) => k.includes('/Ana/')));
  await env.DADOS.put('arquivos/Sala 1/Inquilinos/Bia/a.pdf', 'outro');
  assert.equal((await mover({ de: 'arquivos/Sala 1/Inquilinos/Bia', para: 'arquivos/Sala 1/Inquilinos/Ana Souza' })).status, 409);
  const j = await (await mover({ de: 'arquivos/Sala 1/Inquilinos/Bia', para: 'arquivos/Sala 1/Inquilinos/Ana Souza', juntar: true })).json();
  assert.deepEqual([j.movidos, j.sobraram], [1, ['a.pdf']]);
  assert.equal(await (await env.DADOS.get('arquivos/Sala 1/Inquilinos/Ana Souza/a.pdf')).text(), 'arquivos/Sala 1/Inquilinos/Ana/a.pdf', 'o do destino não foi trocado');
  assert.equal((await mover({ de: 'arquivos/Sala 1', para: 'arquivos/Sala 1/Inquilinos/X' })).status, 400);
  assert.equal((await mover({ de: 'arquivos/Sala 1', para: 'backups/x' })).status, 403);
  assert.equal((await mover({ de: 'arquivos/Nada', para: 'arquivos/Outra' })).status, 404);
  // pasta grande: move em partes (limite de chamadas do plano grátis) e o site repete até acabar
  for (let i = 0; i < 450; i += 1) await env.DADOS.put(`arquivos/Grande/f${i}.pdf`, 'x');
  const partes = [];
  for (let n = 0; n < 5; n += 1) { const p = await (await mover({ de: 'arquivos/Grande', para: 'arquivos/Nova' })).json(); partes.push(p.movidos); if (!p.mais) break; }
  assert.deepEqual(partes, [200, 200, 50]);
  assert.equal([...env.DADOS.m.keys()].filter((k) => k.startsWith('arquivos/Nova/')).length, 450);
});


const b64 = (bytes) => Buffer.from(bytes).toString('base64url');
const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwkPublica = { ...(await crypto.subtle.exportKey('jwk', par.publicKey)), kid: 'chave1', alg: 'RS256' };
const EQUIPE = 'exemplo.cloudflareaccess.com';
const AUD = 'aud-de-teste';
async function token(dados, kid = 'chave1') {
  const cab = b64(Buffer.from(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' })));
  const corpo = b64(Buffer.from(JSON.stringify(dados)));
  const ass = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(`${cab}.${corpo}`));
  return `${cab}.${corpo}.${b64(new Uint8Array(ass))}`;
}
const buscarCerts = async (url) => {
  assert.equal(url, `https://${EQUIPE}/cdn-cgi/access/certs`);
  return new Response(JSON.stringify({ keys: [jwkPublica] }));
};

// ---------------------------------------------------------------------------
// Login do Access: token assinado com uma chave RSA criada no teste
// ---------------------------------------------------------------------------
test('chave de serviço do Access (token sem e-mail) não entra mais, mesmo com o segredo SERVICOS antigo no ambiente', async () => {
  const env = { DADOS: r2Falso(), ACCESS_EQUIPE: EQUIPE, ACCESS_AUD: AUD, SERVICOS: ' abc123.access = dono@exemplo.com.br , outra=socia@exemplo.com.br' };
  const agora = Math.floor(Date.now() / 1000);
  const servico = { aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, common_name: 'abc123.access', type: 'app' };
  const saude = async (jwt, e = env) => W.atender(new Request('https://erp.ankjck.com.br/api/saude', { headers: { 'Cf-Access-Jwt-Assertion': jwt } }), e, buscarCerts);
  assert.equal((await saude(await token(servico))).status, 403, 'a chave que antes entrava como o dono agora é recusada');
  assert.equal((await saude(await token(servico), { ...env, SERVICOS: '' })).status, 403);
  assert.equal((await (await saude(await token({ ...servico, email: 'x@exemplo.com.br' }))).json()).email, 'x@exemplo.com.br', 'com e-mail no token, o e-mail manda');
  assert.equal(W.emailDoServico, undefined, 'a função saiu');
});

test('login: só com token do Access válido, da equipe e do aplicativo certos, não vencido e de e-mail da lista', async () => {
  const env = { DADOS: r2Falso(), ACCESS_EQUIPE: EQUIPE, ACCESS_AUD: AUD, EMAILS: 'dono@exemplo.com.br, Socio@Exemplo.com.br' };
  const agora = Math.floor(Date.now() / 1000);
  const valido = { aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email: 'socio@exemplo.com.br' };
  const saude = async (jwt, e = env) => W.atender(new Request('https://erp.ankjck.com.br/api/saude', { headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {} }), e, buscarCerts);
  const ok = await saude(await token(valido));
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).email, 'socio@exemplo.com.br', 'e-mail sem diferença de maiúsculas');
  assert.equal((await saude('')).status, 401);
  assert.equal((await saude('a.b.c')).status, 401);
  assert.equal((await saude(await token({ ...valido, exp: agora - 10 }))).status, 401, 'vencido');
  assert.equal((await saude(await token({ ...valido, aud: ['outro-app'] }))).status, 401, 'outro aplicativo');
  assert.equal((await saude(await token({ ...valido, iss: 'https://outra.cloudflareaccess.com' }))).status, 401, 'outra equipe');
  assert.equal((await saude(await token({ ...valido, email: 'estranho@exemplo.com.br' }))).status, 403, 'fora da lista');
  assert.equal((await saude(await token(valido, 'chave-desconhecida'))).status, 401);
  const adulterado = (await token(valido)).split('.');
  adulterado[1] = b64(Buffer.from(JSON.stringify({ ...valido, email: 'dono@exemplo.com.br', exp: agora + 99999 })));
  assert.equal((await saude(adulterado.join('.'))).status, 401, 'assinatura não confere');
  assert.equal((await saude(await token(valido), { DADOS: r2Falso() })).status, 503, 'sem configuração do Access: recusa tudo');
  const semLista = { ...env, EMAILS: '' };
  assert.equal((await saude(await token({ ...valido, email: 'estranho@exemplo.com.br' }), semLista)).status, 200, 'sem EMAILS: a porta é o Access e o cadastro de usuários (o cofre confere)');
  assert.equal((await saude(await token({ ...valido, email: '' }), semLista)).status, 403, 'token sem e-mail');
});

test('ícone do aplicativo: padrão até o administrador gravar; só PNG do tamanho certo; operador não grava; fora das rotas genéricas', async () => {
  W.esquecerPapeis();
  const png = (larg, alt, extra = 0) => { // assinatura + IHDR (o resto não importa para o Worker)
    const b = new Uint8Array(33 + extra); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
    const v = new DataView(b.buffer); v.setUint32(16, larg); v.setUint32(20, alt); return b;
  };
  const env = { MODO_TESTE: '1', DADOS: r2Falso() }; // modo de teste sem cofre: administrador
  for (const t of ['192', '512']) {
    const r = await pedir(env, 'GET', `/api/icone-${t}.png`);
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('Location'), `/icones/erp-${t}.png`);
    assert.equal(r.headers.get('Cache-Control'), 'no-cache');
  }
  assert.deepEqual(await (await pedir(env, 'PUT', '/api/icone/512', png(512, 512))).json(), { ok: true });
  assert.equal((await pedir(env, 'PUT', '/api/icone/192', png(192, 192))).status, 200);
  const lido = await pedir(env, 'GET', '/api/icone-512.png');
  assert.equal(lido.status, 200);
  assert.equal(lido.headers.get('Content-Type'), 'image/png');
  assert.equal(lido.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(lido.headers.get('Cache-Control'), 'no-cache');
  assert.deepEqual([...new Uint8Array(await lido.arrayBuffer())], [...png(512, 512)]);
  // recusas
  assert.equal((await pedir(env, 'PUT', '/api/icone/512', new TextEncoder().encode('<svg onload=alert(1)>'))).status, 400, 'não é PNG');
  assert.equal((await pedir(env, 'PUT', '/api/icone/512', png(100, 100))).status, 400, 'tamanho errado');
  assert.equal((await pedir(env, 'PUT', '/api/icone/192', png(512, 512))).status, 400, 'tamanho de outra rota');
  assert.equal((await pedir(env, 'PUT', '/api/icone/512', png(512, 512, 1024 * 1024))).status, 400, 'mais de 1 MB');
  assert.equal((await pedir(env, 'PUT', '/api/icone/256', png(256, 256))).status, 404);
  assert.equal((await W.atender(new Request(`${BASE}/api/icone/512`, { method: 'PUT', body: png(512, 512) }), { ORIGEM: BASE, ...env })).status, 403, 'sem o cabeçalho do sistema');
  // a pasta sistema/ não é alcançada pelas rotas genéricas
  for (const [m, c, corpo] of [['GET', '/api/arquivos/../sistema/icone-512.png'], ['GET', '/api/arquivos/%2E%2E/sistema/icone-512.png'], ['GET', '/api/sistema/icone-512.png'], ['PUT', '/api/sistema/icone-512.png', 'x'], ['DELETE', '/api/sistema/icone-512.png'],
    ['GET', '/api/lista/sistema/'], ['GET', '/api/lista-tudo/sistema/'], ['POST', '/api/mover', '{"de":"sistema","para":"arquivos/x"}'], ['POST', '/api/mover', '{"de":"arquivos/a.pdf","para":"sistema/icone-192.png"}'], ['POST', '/api/apagar', '{"caminho":"sistema"}']]) {
    const r = await pedir(env, m, c, corpo);
    assert.ok(r.status >= 400, `${m} ${c} → ${r.status}`);
  }
  assert.equal(env.DADOS.m.size, 2, 'os dois ícones continuam lá');
  // operador não grava nem apaga
  W.esquecerPapeis();
  const COFRE = { idFromName: (n) => n, get: () => ({ fetch: async (req) => (new URL(req.url).searchParams.get('nivel') === 'admin' ? new Response('{"erro":"Seu usuário não pode fazer isso."}', { status: 403 }) : new Response('{"papel":"operador"}')) }) };
  const envOp = { ...env, COFRE };
  assert.equal((await pedir(envOp, 'PUT', '/api/icone/512', png(512, 512))).status, 403);
  assert.equal((await pedir(envOp, 'DELETE', '/api/icone')).status, 403);
  assert.equal((await pedir(envOp, 'GET', '/api/icone-512.png')).status, 200, 'qualquer um que entrou vê o ícone');
  // o administrador volta ao padrão
  W.esquecerPapeis();
  assert.deepEqual(await (await pedir(env, 'DELETE', '/api/icone')).json(), { ok: true });
  for (const t of ['192', '512']) assert.equal((await pedir(env, 'GET', `/api/icone-${t}.png`)).status, 302);
  assert.equal(env.DADOS.m.size, 0);
});

// ---------------------------------------------------------------------------
// Crachá do aparelho (programa do PC, nuvem/aparelhos.mjs): entra com e-mail e senha, só lê, desliga, para com o usuário
// ---------------------------------------------------------------------------
async function nuvemComCofre({ comOperador = false } = {}) {
  W.esquecerPedidosPorIp(); W.esquecerCrachas(); // limites por endereço do Worker (em memória) começam do zero
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...p) { if (!p.length && q.trim().split(';').filter((x) => x.trim()).length > 1) { db.exec(q); return { toArray: () => [] }; } const l = db.prepare(q).all(...p).map((x) => ({ ...x })); return { toArray: () => l }; } };
  const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const r2 = r2Falso();
  const dobj = new CofreDO({ storage: { sql, transactionSync: tx } }, { DADOS: r2 });
  const usuario = async (id, login, papel, senha, extra = {}) => ({ id, login, email: login, nome: `Pessoa ${id}`, papel, ativo: true, senha_sal: `sal${id}`, senha_hash: await resumoSenha(senha, `sal${id}`, 1000), senha_iteracoes: 1000, ...extra });
  const usuarios = [
    await usuario(1, 'dono@exemplo.com.br', 'admin', 'senha do dono 2026'),
    await usuario(2, 'leitor@exemplo.com.br', 'consulta', 'senha do leitor 2026'),
    await usuario(3, 'antigo@exemplo.com.br', 'admin', 'senha antiga 2026', { senha_iteracoes: undefined, senha_hash: await resumoSenha('senha antiga 2026', 'sal3', 150000) }),
    ...(comOperador ? [await usuario(4, 'operador@exemplo.com.br', 'operador', 'senha do operador 2026')] : []),
  ];
  dobj.cofre.importar({ formato: 'imoveis-v1', imoveis: [], usuarios }, 'dono@exemplo.com.br');
  // cada um já entrou no site com a senha: o verificador do programa do PC está na nuvem (com poucas voltas, para o teste andar)
  const senhas = ['senha do dono 2026', 'senha do leitor 2026', 'senha antiga 2026', 'senha do operador 2026'];
  const verificador = async (u, senha, voltas = 1000) => {
    const sal = `aparelho:${String(u.id).padStart(32, '0')}`;
    dobj.cofre.sql.exec('INSERT OR REPLACE INTO verificadores_aparelho (usuario_id, sal, iteracoes, hash, marca, em) VALUES (?, ?, ?, ?, ?, ?)',
      u.id, sal, voltas, await A.hashDoCracha(await resumoSenha(senha, sal, voltas)), await A.hashDoCracha(u.senha_hash), '2026-11-17T00:00:00.000Z');
  };
  for (const [i, u] of usuarios.entries()) await verificador(u, senhas[i]);
  await r2.put('arquivos/Sala 101/contrato.pdf', 'pdf');
  await r2.put('backups/imoveis-dados-2026-11-08.json', '{}');
  W.esquecerPapeis(); W.esquecerCrachas();
  // sem MODO_TESTE e com o Access configurado: só o caminho do aparelho entra sem o token do Access
  const env = { ACCESS_EQUIPE: EQUIPE, ACCESS_AUD: AUD, ORIGEM: 'https://erp.ankjck.com.br', DADOS: r2, COFRE: { idFromName: (n) => n, get: () => ({ fetch: (req) => dobj.fetch(req) }) } };
  const github = [];
  const buscar = async (url, op = {}) => {
    if (String(url).includes('cloudflareaccess')) return buscarCerts(url);
    github.push({ url, metodo: op.method, se: op.headers?.['If-None-Match'] });
    if (op.headers?.['If-None-Match'] === '"v1"') return new Response(null, { status: 304, headers: { ETag: '"v1"' } });
    return new Response(op.method === 'HEAD' ? null : '<html>programa</html>', { headers: { ETag: '"v1"' } });
  };
  const pedir = (metodo, caminho, { corpo, cracha, ip = '203.0.113.5', cab = {} } = {}) => W.atender(new Request(`https://erp.ankjck.com.br/api/${caminho}`, {
    method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    headers: { 'CF-Connecting-IP': ip, ...(cracha ? { Authorization: `Bearer ${cracha}` } : {}), ...cab },
  }), env, buscar);
  // como o programa do PC (ligar.mjs): 1) pede o sal e as voltas; 2) manda o resumo da senha calculado no computador
  const desafio = (email, extra = {}) => pedir('POST', 'aparelho/entrar', { corpo: { email, computador: 'ESCRITORIO-01' }, ...extra });
  const entrar = async (email, senha, extra = {}) => {
    const r = await desafio(email, extra);
    if (!r.ok) return r;
    const { sal, iteracoes } = (await r.json()).desafio;
    return pedir('POST', 'aparelho/entrar', { corpo: { email, senha: `pbkdf2:${await resumoSenha(senha, sal, iteracoes)}`, computador: 'ESCRITORIO-01' }, ...extra });
  };
  dobj.aparelhos.esperas = [];
  dobj.aparelhos.esperar = async (ms) => { dobj.aparelhos.esperas.push(ms); }; // a espera do limite geral não atrasa o teste
  return { dobj, env, pedir, entrar, desafio, github, usuarios, verificador };
}

test('crachá do aparelho: entra com e-mail e senha conferidos no servidor e só lê; nada fora de /api/aparelho/ passa sem o Access', async () => {
  const { dobj, pedir, entrar, github } = await nuvemComCofre();
  const r = await entrar('Dono@Exemplo.com.br', 'senha do dono 2026');
  assert.equal(r.status, 200);
  const { cracha, computador, papel } = await r.json();
  assert.match(cracha, /^ap1_[A-Za-z0-9_-]{43}$/);
  assert.deepEqual([computador, papel], ['ESCRITORIO-01', 'admin']);
  const guardado = dobj.cofre.q('SELECT * FROM aparelhos')[0];
  assert.equal(guardado.hash, await A.hashDoCracha(cracha), 'o cofre guarda só o hash');
  assert.ok(!JSON.stringify(dobj.cofre.q('SELECT * FROM aparelhos')).includes(cracha));
  assert.ok(!JSON.stringify(dobj.cofre.tudo()).includes(guardado.hash), 'os aparelhos não vão para o banco (JSON)');
  assert.equal(guardado.ligado_por, 'dono@exemplo.com.br');

  // lê: dados, lista, arquivos, backups (o dono é administrador) e a versão PC
  assert.equal((await (await pedir('GET', 'aparelho/saude', { cracha })).json()).email, 'dono@exemplo.com.br');
  const tudo = await (await pedir('GET', 'aparelho/dados/tudo', { cracha })).json();
  assert.equal(tudo.formato, 'imoveis-v1');
  assert.equal((await pedir('GET', 'aparelho/dados/mudancas?desde=0', { cracha })).status, 200);
  assert.equal((await (await pedir('GET', 'aparelho/lista-tudo/arquivos/', { cracha })).json()).arquivos[0].caminho, 'Sala 101/contrato.pdf');
  assert.equal(await (await pedir('GET', 'aparelho/arquivos/Sala%20101/contrato.pdf', { cracha })).text(), 'pdf');
  assert.equal((await pedir('GET', 'aparelho/backups/imoveis-dados-2026-11-08.json', { cracha })).status, 200);
  const prog = await pedir('GET', 'aparelho/programa', { cracha });
  assert.equal(await prog.text(), '<html>programa</html>');
  assert.equal(prog.headers.get('ETag'), '"v1"');
  assert.equal((await pedir('GET', 'aparelho/programa', { cracha, cab: { 'If-None-Match': '"v1"' } })).status, 304, 'versão igual: não baixa de novo');
  assert.equal((await pedir('HEAD', 'aparelho/programa', { cracha })).status, 200);
  assert.equal(github[0].url, W.URL_PROGRAMA);

  // não grava nada, nem pelo caminho do aparelho
  for (const [m, c] of [['POST', 'aparelho/dados/lote'], ['PUT', 'aparelho/arquivos/x.pdf'], ['DELETE', 'aparelho/arquivos/Sala%20101/contrato.pdf'], ['POST', 'aparelho/mover'], ['POST', 'aparelho/apagar']]) {
    assert.equal((await pedir(m, c, { cracha, corpo: {} })).status, 405, `${m} ${c}`);
  }
  assert.equal((await pedir('GET', 'aparelho/dados/conflitos', { cracha })).status, 404, 'só tudo e mudancas');
  assert.equal((await pedir('GET', 'aparelho/dados/aparelhos', { cracha })).status, 404);
  assert.equal((await pedir('GET', 'aparelho/email/estado', { cracha })).status, 404);
  // sem crachá (ou inventado), nada; e o crachá não abre as rotas normais (elas pedem o Access)
  assert.equal((await pedir('GET', 'aparelho/dados/tudo')).status, 401);
  assert.equal((await pedir('GET', 'aparelho/dados/tudo', { cracha: `ap1_${'A'.repeat(43)}` })).status, 401);
  assert.equal((await pedir('GET', 'dados/tudo', { cracha })).status, 401, 'fora de /api/aparelho/ vale só o Access');
  assert.equal((await pedir('GET', 'aparelho/%2e%2e/dados/tudo', { cracha })).status, 401, '"../" sai do caminho do aparelho e cai no Access');
});

test('crachá do aparelho: a conta da senha é feita no computador (o Workers recusa PBKDF2 acima de 100.000 voltas); a senha não chega à nuvem', async () => {
  const { dobj, pedir, desafio } = await nuvemComCofre();
  // passo 1: sal e voltas do usuário; e-mail desconhecido recebe um sal de mentira, sempre o mesmo (não entrega quem tem cadastro)
  // o sal é o do verificador (só a nuvem guarda), não o senha_sal do banco
  assert.deepEqual(await (await desafio('Dono@Exemplo.com.br')).json(), { desafio: { sal: `aparelho:${'0'.repeat(31)}1`, iteracoes: 1000 } });
  const falso = (await (await desafio('ninguem@exemplo.com.br')).json()).desafio;
  assert.match(falso.sal, /^[0-9a-f]{32}$/, 'parece um sal de verdade (docs/js/auth.js novoSal)');
  assert.ok([150000, 600000].includes(falso.iteracoes), 'voltas de mentira entre os dois valores que os usuários de verdade têm (as voltas não dizem quem tem cadastro)');
  assert.deepEqual((await (await desafio('ninguem@exemplo.com.br')).json()).desafio, falso, 'o mesmo a cada pedido');
  assert.notEqual((await (await desafio('outro@exemplo.com.br')).json()).desafio.sal, falso.sal);
  assert.equal(dobj.cofre.q('SELECT COUNT(*) AS n FROM tentativas_aparelho')[0].n, 0, 'pedir o sal não conta como tentativa');
  // o cofre não faz PBKDF2 nenhum: nem com a senha certa em texto (programa antigo) entra
  const daSenha = await resumoSenha('senha do dono 2026', `aparelho:${'0'.repeat(31)}1`, 1000);
  const original = crypto.subtle.deriveBits;
  crypto.subtle.deriveBits = () => { throw new Error('o cofre não pode fazer PBKDF2 (limite de 100.000 voltas do Workers)'); };
  try {
    const antigo = await pedir('POST', 'aparelho/entrar', { corpo: { email: 'dono@exemplo.com.br', senha: 'senha do dono 2026', computador: 'PC' } });
    assert.equal(antigo.status, 400);
    assert.match((await antigo.json()).erro, /programa do computador é antigo/);
    // quem tem o banco aberto (o senha_hash gravado) não entra: o verificador é outro (2ª rodada do mutirão de 16/11)
    const doBanco = await pedir('POST', 'aparelho/entrar', { corpo: { email: 'dono@exemplo.com.br', senha: `pbkdf2:${dobj.cofre.q("SELECT dados FROM registros WHERE tabela = 'usuarios' AND id = 1").map((x) => JSON.parse(x.dados))[0].senha_hash}`, computador: 'PC' } });
    assert.equal(doBanco.status, 401, 'o resumo do banco não abre crachá');
    const certo = await pedir('POST', 'aparelho/entrar', { corpo: { email: 'dono@exemplo.com.br', senha: `pbkdf2:${daSenha}`, computador: 'PC' } });
    assert.equal(certo.status, 200, 'com o resumo certo entra, sem conta pesada no servidor');
  } finally { crypto.subtle.deriveBits = original; }
  assert.equal((await pedir('POST', 'aparelho/entrar', { corpo: { email: 'dono@exemplo.com.br', senha: '', computador: 'PC' } })).status, 400, 'senha vazia não é pedido de sal');
  assert.equal((await pedir('POST', 'aparelho/entrar', { corpo: { email: 'dono@exemplo.com.br', senha: `pbkdf2:${'0'.repeat(64)}`, computador: 'PC' } })).status, 401);
  assert.equal((await pedir('POST', 'aparelho/entrar', { corpo: { email: 'ninguem@exemplo.com.br', senha: `pbkdf2:${'0'.repeat(64)}`, computador: 'PC' } })).status, 401, 'sem usuário, o resumo de comparação nunca bate');
});

test('crachá do aparelho: verificador separado da senha, mandado pelo site; senha trocada ou sem verificador pede para entrar no site', async () => {
  const { dobj, env, entrar, desafio, usuarios } = await nuvemComCofre();
  const site = async (email, corpo) => {
    const agora = Math.floor(Date.now() / 1000);
    const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email });
    return W.atender(new Request('https://erp.ankjck.com.br/api/dados/verificador-aparelho', {
      method: 'POST', body: JSON.stringify(corpo), headers: { 'Cf-Access-Jwt-Assertion': jwt, 'X-Sistema': 'imoveis', Origin: 'https://erp.ankjck.com.br' },
    }), env, buscarCerts);
  };
  // sem verificador (ainda não entrou no site com a senha): o mesmo erro da senha errada, e o desafio parece o de quem não existe
  dobj.cofre.sql.exec('DELETE FROM verificadores_aparelho WHERE usuario_id = 2');
  const semV = (await (await desafio('leitor@exemplo.com.br')).json()).desafio;
  assert.match(semV.sal, /^[0-9a-f]{32}$/);
  const r = await entrar('leitor@exemplo.com.br', 'senha do leitor 2026');
  assert.equal(r.status, 401);
  assert.equal((await r.json()).erro, A.ERRO_ENTRAR);
  // o site manda (como auth.js verificadorDoAparelho, com a senha em mãos no login), só para o próprio usuário
  const { verificadorDoAparelho, sha256 } = await import('../docs/js/auth.js');
  const v = await verificadorDoAparelho('senha do leitor 2026', usuarios[1].senha_hash);
  assert.match(v.sal, /^aparelho:[0-9a-f]{32}$/);
  assert.equal(v.marca, await sha256(usuarios[1].senha_hash));
  assert.equal((await site('leitor@exemplo.com.br', v)).status, 200);
  assert.ok(!JSON.stringify(dobj.cofre.q('SELECT * FROM verificadores_aparelho')).includes(v.resumo), 'a nuvem guarda só o SHA-256 do resumo');
  assert.ok(!JSON.stringify(dobj.cofre.tudo()).includes(v.sal), 'o verificador não vai para o banco (JSON)');
  assert.equal((await site('leitor@exemplo.com.br', { ...v, resumo: 'x' })).status, 400);
  assert.equal((await site('leitor@exemplo.com.br', { ...v, sal: 'sal2' })).status, 400, 'o sal do banco não serve');
  assert.equal((await site('ninguem@exemplo.com.br', v)).status, 403);
  assert.deepEqual((await (await desafio('leitor@exemplo.com.br')).json()).desafio, { sal: v.sal, iteracoes: 600000 });
  const certo = await entrar('leitor@exemplo.com.br', 'senha do leitor 2026');
  assert.equal(certo.status, 200, 'entra com a senha');
  // senha trocada depois (o senha_hash do banco mudou): o verificador antigo não vale até entrar no site com a nova
  const u = dobj.cofre.q("SELECT dados FROM registros WHERE tabela = 'usuarios' AND id = 2").map((x) => JSON.parse(x.dados))[0];
  dobj.cofre.sql.exec("UPDATE registros SET dados = ? WHERE tabela = 'usuarios' AND id = 2", JSON.stringify({ ...u, senha_hash: await resumoSenha('senha nova 2026 x', 'sal9', 1000) }));
  assert.equal((await entrar('leitor@exemplo.com.br', 'senha do leitor 2026', { ip: '198.51.100.77' })).status, 401, 'a senha velha não liga mais');
});

test('crachá do aparelho: senha errada e limite de tentativas (por e-mail e por endereço; o total só atrasa); usuário antigo e pendente', async () => {
  const { dobj, entrar } = await nuvemComCofre();
  const r = await entrar('dono@exemplo.com.br', 'senha errada');
  assert.equal(r.status, 401);
  assert.equal((await r.json()).erro, A.ERRO_ENTRAR);
  assert.equal((await entrar('ninguem@exemplo.com.br', 'qualquer coisa')).status, 401, 'e-mail desconhecido: mesma resposta');
  assert.equal((await entrar('', '')).status, 400);
  assert.equal((await entrar('dono@exemplo.com.br', 'senha do dono 2026', { ip: '198.51.100.1' })).status, 200, 'acertou: entra e zera o e-mail');
  for (let i = 0; i < 5; i += 1) assert.equal((await entrar('leitor@exemplo.com.br', `errada ${i}`, { ip: '198.51.100.10' })).status, 401);
  const barrado = await entrar('leitor@exemplo.com.br', 'senha do leitor 2026', { ip: '198.51.100.10' });
  assert.equal(barrado.status, 429, '5 erros no mesmo e-mail e do mesmo endereço: espera, mesmo com a senha certa');
  assert.match((await barrado.json()).erro, /Espere 15 minutos/);
  // de outro endereço, o dono do e-mail entra: quem erra de propósito não bloqueia o e-mail dos outros
  assert.equal((await entrar('leitor@exemplo.com.br', 'senha do leitor 2026', { ip: '198.51.100.98' })).status, 200, 'outro endereço não fica bloqueado');
  dobj.cofre.relogio = () => new Date(Date.now() + 16 * 60000);
  assert.equal((await entrar('leitor@exemplo.com.br', 'senha do leitor 2026', { ip: '198.51.100.10' })).status, 200, 'passados 15 minutos, entra');
  // por endereço: 10 erros com e-mails diferentes do mesmo lugar
  for (let i = 0; i < 10; i += 1) await entrar(`x${i}@exemplo.com.br`, 'errada', { ip: '192.0.2.7' });
  assert.equal((await entrar('dono@exemplo.com.br', 'senha do dono 2026', { ip: '192.0.2.7' })).status, 429);
  // no total: 50 erros por hora NÃO param todo mundo (qualquer pessoa de fora trancaria o dono): cada tentativa só demora
  dobj.cofre.relogio = () => new Date(Date.now() + 2 * 3600000);
  for (let i = 0; i < 50; i += 1) await entrar(`y${i}@exemplo.com.br`, 'errada', { ip: `10.0.${i}.1` });
  assert.deepEqual(dobj.aparelhos.esperas, [], 'até 50, sem espera');
  assert.equal((await entrar('dono@exemplo.com.br', 'senha do dono 2026', { ip: '10.9.9.9' })).status, 200, 'o dono entra mesmo com 50 erros de outros');
  assert.deepEqual(dobj.aparelhos.esperas, [A.ATRASO_GERAL], 'só esperou um pouco');
  // faxina: as linhas vencidas (e-mails e endereços que nunca mais voltam) saem na tentativa seguinte
  assert.ok(dobj.cofre.q('SELECT COUNT(*) AS n FROM tentativas_aparelho')[0].n > 50);
  dobj.cofre.relogio = () => new Date(Date.now() + 4 * 3600000);
  await entrar('z@exemplo.com.br', 'errada', { ip: '10.8.8.8' });
  assert.deepEqual(dobj.cofre.q('SELECT chave FROM tentativas_aparelho ORDER BY chave').map((l) => l.chave), ['email:z@exemplo.com.br|10.8.8.8', 'geral', 'ip:10.8.8.8']);
  assert.equal((await entrar('antigo@exemplo.com.br', 'senha antiga 2026', { ip: '10.9.9.9' })).status, 200, 'senha gravada com as voltas antigas (sem senha_iteracoes)');
  // pedido de acesso ainda não aprovado não liga computador
  const u = dobj.cofre.q("SELECT dados FROM registros WHERE tabela = 'usuarios' AND id = 2").map((x) => JSON.parse(x.dados))[0];
  dobj.cofre.sql.exec("UPDATE registros SET dados = ? WHERE tabela = 'usuarios' AND id = 2", JSON.stringify({ ...u, pendente: true }));
  assert.equal((await entrar('leitor@exemplo.com.br', 'senha do leitor 2026', { ip: '10.9.9.8' })).status, 401);
});

test('crachá do aparelho: papel do usuário, desligar em Usuários, usuário desativado e 90 dias parado', async () => {
  const { dobj, env, pedir, entrar } = await nuvemComCofre();
  const leitor = (await (await entrar('leitor@exemplo.com.br', 'senha do leitor 2026')).json()).cracha;
  const dono = (await (await entrar('dono@exemplo.com.br', 'senha do dono 2026')).json()).cracha;
  assert.equal((await pedir('GET', 'aparelho/backups/imoveis-dados-2026-11-08.json', { cracha: leitor })).status, 403, 'consulta não baixa backup');
  const tudo = await (await pedir('GET', 'aparelho/dados/tudo', { cracha: leitor })).json();
  assert.equal(tudo.usuarios.find((u) => u.id === 1).senha_hash, undefined, 'consulta não recebe a senha dos outros');

  // a lista e o Desligar, pelo site (com o login do Access)
  const site = async (email, metodo, rota, corpo) => {
    const agora = Math.floor(Date.now() / 1000);
    const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email });
    return W.atender(new Request(`https://erp.ankjck.com.br/api/dados/${rota}`, {
      method: metodo, body: corpo && JSON.stringify(corpo),
      headers: { 'Cf-Access-Jwt-Assertion': jwt, ...(metodo === 'POST' ? { 'X-Sistema': 'imoveis', Origin: 'https://erp.ankjck.com.br' } : {}) },
    }), env, buscarCerts);
  };
  const lista = (await (await site('dono@exemplo.com.br', 'GET', 'aparelhos')).json()).aparelhos;
  assert.deepEqual(lista.map((a) => [a.computador, a.ligado_por, a.nome]), [['ESCRITORIO-01', 'leitor@exemplo.com.br', 'Pessoa 2'], ['ESCRITORIO-01', 'dono@exemplo.com.br', 'Pessoa 1']]);
  assert.ok(lista.every((a) => a.ligado_em && a.ultimo_uso && !('hash' in a)));
  const doLeitor = (await (await site('leitor@exemplo.com.br', 'GET', 'aparelhos')).json()).aparelhos;
  assert.deepEqual(doLeitor.map((a) => a.ligado_por), ['leitor@exemplo.com.br'], 'quem não é administrador vê só os seus');
  assert.equal((await site('leitor@exemplo.com.br', 'POST', 'desligar-aparelho', { id: lista[1].id })).status, 403, 'não desliga o do outro');
  assert.equal((await site('dono@exemplo.com.br', 'POST', 'desligar-aparelho', { id: lista[0].id })).status, 200);
  W.esquecerCrachas(); W.esquecerPapeis(); // o Worker guarda o "vale" por 1 minuto
  assert.equal((await pedir('GET', 'aparelho/dados/tudo', { cracha: leitor })).status, 401, 'desligado: para');
  assert.equal((await site('dono@exemplo.com.br', 'POST', 'desligar-aparelho', { id: lista[0].id })).status, 404);
  assert.equal((await (await site('dono@exemplo.com.br', 'GET', 'aparelhos')).json()).aparelhos.length, 1);

  // usuário desativado: o crachá que ele ligou para
  const u = dobj.cofre.q("SELECT dados FROM registros WHERE tabela = 'usuarios' AND id = 1").map((x) => JSON.parse(x.dados))[0];
  dobj.cofre.sql.exec("UPDATE registros SET dados = ? WHERE tabela = 'usuarios' AND id = 1", JSON.stringify({ ...u, ativo: false }));
  W.esquecerCrachas();
  const r = await pedir('GET', 'aparelho/dados/tudo', { cracha: dono });
  assert.equal(r.status, 403);
  assert.match((await r.json()).erro, /desativado/);
  dobj.cofre.sql.exec("UPDATE registros SET dados = ? WHERE tabela = 'usuarios' AND id = 1", JSON.stringify(u));
  W.esquecerCrachas(); W.esquecerPapeis();
  assert.equal((await pedir('GET', 'aparelho/dados/tudo', { cracha: dono })).status, 200, 'reativado: volta');

  // 90 dias sem usar: vence
  W.esquecerCrachas();
  dobj.cofre.relogio = () => new Date(Date.now() + 91 * 86400000);
  assert.equal((await pedir('GET', 'aparelho/saude', { cracha: dono })).status, 401);
  assert.equal(dobj.cofre.q('SELECT desligado_por FROM aparelhos WHERE id = 2')[0].desligado_por, 'parado 90 dias');
});

test('crachá do aparelho: a versão do programa do PC fica guardada por computador e aparece em Aparelhos ligados', async () => {
  const { env, pedir, entrar } = await nuvemComCofre();
  const cracha = (await (await entrar('dono@exemplo.com.br', 'senha do dono 2026')).json()).cracha;
  const site = async () => {
    const agora = Math.floor(Date.now() / 1000);
    const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email: 'dono@exemplo.com.br' });
    const r = await W.atender(new Request('https://erp.ankjck.com.br/api/dados/aparelhos', { headers: { 'Cf-Access-Jwt-Assertion': jwt } }), env, buscarCerts);
    return (await r.json()).aparelhos[0].versao_programa;
  };
  assert.equal(await site(), '', 'ligado e ainda sem usar: sem versão');
  assert.equal((await pedir('GET', 'aparelho/saude', { cracha })).status, 200);
  assert.equal(await site(), '', 'programa antigo (não manda a versão): continua sem');
  W.esquecerCrachas();
  assert.equal((await pedir('GET', 'aparelho/saude', { cracha, cab: { 'X-Programa-Versao': '2026-11-17 abc1234' } })).status, 200);
  assert.equal(await site(), '2026-11-17 abc1234');
  W.esquecerCrachas();
  assert.equal((await pedir('GET', 'aparelho/saude', { cracha, cab: { 'X-Programa-Versao': '<b>2026-11-18</b>' } })).status, 200, 'versão estranha não barra o computador');
  assert.equal(await site(), '2026-11-17 abc1234', 'e é ignorada');
  W.esquecerCrachas();
  await pedir('GET', 'aparelho/saude', { cracha, cab: { 'X-Programa-Versao': '2026-11-20 def5678' } });
  assert.equal(await site(), '2026-11-20 def5678', 'trocou sozinho: a versão nova aparece');
});

test('fila da NFS-e nacional: o site pede, o PC só vê as empresas do certificado, devolve a nota ou a recusa do governo', async () => {
  const { entrar, env } = await nuvemComCofre();
  const { cracha } = await (await entrar('dono@exemplo.com.br', 'senha do dono 2026')).json();
  const agora = Math.floor(Date.now() / 1000);
  const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email: 'dono@exemplo.com.br' });
  const buscar = async (url) => buscarCerts(url);
  const equipe = (metodo, caminho, corpo) => W.atender(new Request(`https://erp.ankjck.com.br/api/${caminho}`, {
    method: metodo, body: corpo, headers: { 'Cf-Access-Jwt-Assertion': jwt, ...(metodo !== 'GET' ? { 'X-Sistema': 'imoveis', Origin: 'https://erp.ankjck.com.br', 'Content-Type': 'application/json' } : {}) },
  }), env, buscar);
  const pc = (metodo, caminho, corpo, cab = {}) => W.atender(new Request(`https://erp.ankjck.com.br/api/aparelho/${caminho}`, {
    method: metodo, body: corpo, headers: { Authorization: `Bearer ${cracha}`, 'CF-Connecting-IP': '203.0.113.5', ...cab },
  }), env, buscar);
  const dps = '<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infDPS Id="DPS410690221122233300018100001000000000000001"><tpAmb>2</tpAmb><prest><CNPJ>11222333000181</CNPJ></prest><serv><cServ><cTribNac>990301</cTribNac></cServ></serv></infDPS></DPS>';
  const pedidoNf = { tipo: 'emitir', ambiente: 'restrita', cnpj: '11.222.333/0001-81', fatura_id: 12, titulo: 'NF 0012 · ANK', xml: dps, id_dps: 'DPS410690221122233300018100001000000000000001' };
  // o site pede; a DPS precisa ser de locação, da empresa e sem assinatura
  assert.equal((await equipe('POST', 'nfse', JSON.stringify({ ...pedidoNf, xml: dps.replace('990301', '010101') }))).status, 400);
  assert.equal((await equipe('POST', 'nfse', JSON.stringify({ ...pedidoNf, cnpj: '99.999.999/0001-91' }))).status, 400);
  const p = (await (await equipe('POST', 'nfse', JSON.stringify(pedidoNf))).json()).pedido;
  assert.equal(p.situacao, 'pendente');
  assert.equal(p.cnpj, '11222333000181');
  // de novo (dados corrigidos): troca, não duplica
  assert.equal((await (await equipe('POST', 'nfse', JSON.stringify(pedidoNf))).json()).pedido.id, p.id);
  // o PC sem o certificado desta empresa não vê o pedido; com ele, vê
  assert.deepEqual((await (await pc('GET', 'nfse', undefined, { 'X-Certificados': '99999999000191' })).json()).pendentes, []);
  const lista = (await (await pc('GET', 'nfse', undefined, { 'X-Certificados': '11222333000181' })).json()).pendentes;
  assert.equal(lista.length, 1);
  assert.equal(await (await pc('GET', `nfse/${p.id}/pedido.xml`)).text(), dps);
  // enquanto o PC manda ao governo, o site não tira da fila
  assert.equal((await equipe('DELETE', `nfse/${p.id}`)).status, 409);
  assert.equal((await equipe('POST', 'nfse', JSON.stringify(pedidoNf))).status, 409, 'nem troca o pedido (poderia sair duas notas)');
  // o governo recusou: fica com os motivos
  assert.equal((await pc('PUT', `nfse/${p.id}/resultado`, JSON.stringify({ ok: false, erros: [{ codigo: 'E0312', descricao: 'CPF do tomador inválido' }] }))).status, 200);
  let lido = (await (await equipe('GET', `nfse/${p.id}`)).json()).pedido;
  assert.equal(lido.situacao, 'erro');
  assert.equal(lido.erros[0].codigo, 'E0312');
  assert.equal(lido.recusada, true);
  // corrigido e mandado de novo: autorizada, com o XML e o PDF
  await equipe('POST', 'nfse', JSON.stringify(pedidoNf));
  const chave = '41069022211222333000181000000000001526120000000001'.slice(0, 50);
  const nfse = `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS${chave}"><nNFSe>15</nNFSe></infNFSe></NFSe>`;
  const b64 = (t) => Buffer.from(t).toString('base64');
  assert.equal((await pc('PUT', `nfse/${p.id}/resultado`, JSON.stringify({ ok: true, chave_acesso: chave, numero: '15', xml_b64: b64('<outra/>') }))).status, 400, 'XML de outra nota não entra');
  assert.equal((await pc('PUT', `nfse/${p.id}/resultado`, JSON.stringify({ ok: true, chave_acesso: chave, numero: '15', xml_b64: b64(nfse), pdf_b64: b64('%PDF-1.4 danfse') }))).status, 200);
  lido = (await (await equipe('GET', `nfse/${p.id}`)).json()).pedido;
  assert.equal(lido.situacao, 'feito');
  assert.equal(lido.resultado.numero, '15');
  assert.equal(await (await equipe('GET', `nfse/${p.id}/nfse.xml`)).text(), nfse);
  assert.equal((await equipe('GET', `nfse/${p.id}/danfse.pdf`)).status, 200);
  // o XML vem do programa do PC: só para baixar, com sandbox (nunca abre como página na origem do sistema)
  const xmlServido = await equipe('GET', `nfse/${p.id}/nfse.xml`);
  assert.equal(xmlServido.headers.get('Content-Type'), 'application/octet-stream');
  assert.match(xmlServido.headers.get('Content-Disposition'), /^attachment/);
  assert.match(xmlServido.headers.get('Content-Security-Policy'), /sandbox/);
  // nota emitida: não sai da fila, não se pede de novo (a resposta traz o pedido feito, para o site ligar à NF) e o PC não devolve outra resposta
  assert.equal((await equipe('DELETE', `nfse/${p.id}`)).status, 409);
  const deNovo = await equipe('POST', 'nfse', JSON.stringify(pedidoNf));
  assert.equal(deNovo.status, 409);
  assert.equal((await deNovo.json()).pedido.id, p.id);
  assert.equal((await pc('PUT', `nfse/${p.id}/resultado`, JSON.stringify({ ok: true }))).status, 409);
  // cancelada no governo: a mesma NF pode pedir outra nota
  const ev = `<pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infPedReg Id="PRE${chave}101101"><chNFSe>${chave}</chNFSe></infPedReg></pedRegEvento>`;
  assert.equal((await equipe('POST', 'nfse', JSON.stringify({ ...pedidoNf, tipo: 'cancelar', chave_acesso: 'curta', xml: ev }))).status, 400);
  const pc2 = (await (await equipe('POST', 'nfse', JSON.stringify({ ...pedidoNf, tipo: 'cancelar', chave_acesso: chave, xml: ev }))).json()).pedido;
  assert.equal((await pc('PUT', `nfse/${pc2.id}/resultado`, JSON.stringify({ ok: true, chave_acesso: chave, xml_b64: b64('<evento/>') }))).status, 400, 'evento de fora da NFS-e não entra');
  assert.equal((await pc('PUT', `nfse/${pc2.id}/resultado`, JSON.stringify({ ok: true, chave_acesso: chave, xml_b64: b64(`<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infEvento Id="EVT${chave}"/></evento>`) }))).status, 200);
  assert.equal((await equipe('POST', 'nfse', JSON.stringify({ ...pedidoNf, tipo: 'cancelar', chave_acesso: chave, xml: ev }))).status, 409, 'não cancela duas vezes');
  assert.equal((await equipe('POST', 'nfse', JSON.stringify(pedidoNf))).status, 200, 'cancelada, pode emitir de novo');
  // sem crachá, a fila não abre
  assert.equal((await W.atender(new Request('https://erp.ankjck.com.br/api/aparelho/nfse'), env, buscar)).status, 401);
});

test('matriz de papéis do crachá: só quem grava pelo site (operador ou administrador) grava nas filas; consulta só lê', async () => {
  const { pedir, entrar, env } = await nuvemComCofre({ comOperador: true });
  const cracha = {};
  for (const [papel, email, senha] of [['consulta', 'leitor@exemplo.com.br', 'senha do leitor 2026'], ['operador', 'operador@exemplo.com.br', 'senha do operador 2026'], ['admin', 'dono@exemplo.com.br', 'senha do dono 2026']]) {
    const r = await entrar(email, senha, { ip: `198.51.100.${Object.keys(cracha).length + 20}` });
    assert.equal(r.status, 200, `${papel} liga o computador`);
    cracha[papel] = (await r.json()).cracha;
  }
  // as rotas que gravam pelo crachá estão todas na lista central (rota nova que grave entra lá e aqui)
  assert.deepEqual(Object.keys(W.PAPEL_DO_CRACHA).sort(), ['assinaturas', 'nfse']);
  assert.equal(W.nivelDoCracha('nfse/abc/resultado'), 'operador');
  assert.equal(W.nivelDoCracha('assinaturas'), 'operador');
  assert.equal(W.nivelDoCracha('dados/tudo'), 'consulta');
  assert.equal(W.nivelDoCracha('constructor'), 'consulta', 'nome herdado de objeto não vira papel');
  const resumo = Buffer.from(JSON.stringify({ computador: 'PC-FALSO', certificado: { nome: 'FALSO', cnpj: '11.222.333/0001-81', validade: '2099-12-31', emissor: 'X' } })).toString('base64');
  const pdf = new TextEncoder().encode('%PDF-1.3\nx\n%%EOF\n');
  const nota = JSON.stringify({ ok: true, chave_acesso: 'A'.repeat(50), numero: '9', xml_b64: Buffer.from('<x/>').toString('base64') });
  // [método, rota, corpo, cabeçalhos, o que cada papel recebe: consulta, operador, admin] ("!403" = passa da conferência do papel)
  const ROTAS = [
    ['GET', 'aparelho/saude', undefined, {}, [200, 200, 200]],
    ['GET', 'aparelho/dados/tudo', undefined, {}, [200, 200, 200]],
    ['GET', 'aparelho/lista/arquivos', undefined, {}, [200, 200, 200]],
    ['GET', 'aparelho/backups/imoveis-dados-2026-11-08.json', undefined, {}, [403, 403, 200]],
    ['GET', 'aparelho/assinaturas', undefined, { 'X-Certificado-Resumo': resumo }, [403, 200, 200]],
    ['GET', 'aparelho/assinaturas/naoexiste.pdf', undefined, {}, [403, '!403', '!403']],
    ['PUT', 'aparelho/assinaturas/naoexiste/assinado', pdf, { 'X-Certificado': 'FALSO:11222333000181' }, [403, '!403', '!403']],
    ['POST', 'aparelho/assinaturas/naoexiste/erro', JSON.stringify({ mensagem: 'x' }), {}, [403, '!403', '!403']],
    ['GET', 'aparelho/nfse', undefined, { 'X-Certificados': '11222333000181' }, [403, 200, 200]],
    ['GET', 'aparelho/nfse/naoexiste/pedido.xml', undefined, {}, [403, '!403', '!403']],
    ['PUT', 'aparelho/nfse/naoexiste/resultado', nota, {}, [403, '!403', '!403']],
    ['PUT', 'aparelho/arquivos/x.pdf', pdf, {}, [405, 405, 405]],
    ['DELETE', 'aparelho/dados/tudo', undefined, {}, [405, 405, 405]],
  ];
  const site = async (rota) => {
    const agora = Math.floor(Date.now() / 1000);
    const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email: 'dono@exemplo.com.br' });
    return (await W.atender(new Request(`https://erp.ankjck.com.br/api/${rota}`, { headers: { 'Cf-Access-Jwt-Assertion': jwt } }), env, buscarCerts)).json();
  };
  for (const [i, papel] of ['consulta', 'operador', 'admin'].entries()) {
    for (const [metodo, rota, corpo, cab, esperado] of ROTAS) {
      const r = await W.atender(new Request(`https://erp.ankjck.com.br/api/${rota}`, {
        method: metodo, body: corpo, headers: { Authorization: `Bearer ${cracha[papel]}`, 'CF-Connecting-IP': `203.0.113.${i + 10}`, ...cab },
      }), env, async () => new Response(''));
      if (esperado[i] === '!403') assert.notEqual(r.status, 403, `${papel} ${metodo} ${rota}`);
      else assert.equal(r.status, esperado[i], `${papel} ${metodo} ${rota}`);
    }
    // a consulta da fila pelo crachá do Consulta não troca o certificado mostrado em Empresas nem a lista de CNPJs do PC
    if (papel === 'consulta') assert.equal((await site('assinaturas')).pc, null, 'o resumo do certificado do Consulta não entrou');
  }
  assert.equal((await site('assinaturas')).pc.certificado.nome, 'FALSO', 'o do operador entrou (papel que grava pelo site)');
  void pedir;
});

test('pacote 100mil (65 e 72): só o computador do certificado grava nas filas; a situação fica por computador; transição sem parar', async () => {
  const { entrar, env } = await nuvemComCofre({ comOperador: true });
  const cracha = {};
  for (const [nome, email, senha, ip] of [['dono', 'dono@exemplo.com.br', 'senha do dono 2026', 31], ['operador', 'operador@exemplo.com.br', 'senha do operador 2026', 32], ['dono2', 'dono@exemplo.com.br', 'senha do dono 2026', 33]]) {
    cracha[nome] = (await (await entrar(email, senha, { ip: `198.51.100.${ip}` })).json()).cracha;
  }
  const agora = Math.floor(Date.now() / 1000);
  const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email: 'dono@exemplo.com.br' });
  const equipe = (metodo, caminho, corpo) => W.atender(new Request(`https://erp.ankjck.com.br/api/${caminho}`, {
    method: metodo, body: corpo, headers: { 'Cf-Access-Jwt-Assertion': jwt, ...(metodo !== 'GET' ? { 'X-Sistema': 'imoveis', Origin: 'https://erp.ankjck.com.br', 'Content-Type': 'application/json' } : {}) },
  }), env, buscarCerts);
  const pc = (quem, metodo, caminho, corpo, cab = {}) => W.atender(new Request(`https://erp.ankjck.com.br/api/aparelho/${caminho}`, {
    method: metodo, body: corpo, headers: { Authorization: `Bearer ${cracha[quem]}`, 'CF-Connecting-IP': '203.0.113.40', ...cab },
  }), env, buscarCerts);
  const resumo = (nome, computador) => Buffer.from(JSON.stringify({ computador, certificado: { nome, cnpj: '11.222.333/0001-81', validade: '2027-01-02', emissor: 'AC' } })).toString('base64');
  const original = new TextEncoder().encode('%PDF-1.3\nrecibo\n%%EOF\n');
  const assinado = new Uint8Array([...original, ...new TextEncoder().encode('9 0 obj << /Type /Sig /SubFilter /adbe.pkcs7.detached /ByteRange [0 1 2 3] >>\n%%EOF\n')]);
  const pedido = async (chave) => (await (await equipe('POST', `assinaturas?titulo=Recibo&chave=${chave}&nome=r.pdf`, original)).json()).pedido;
  // transição: a lista nunca usada, o PC antigo (sem resumo) continua vendo e assinando como antes
  const p1 = await pedido('recibo:garantia:c1');
  assert.deepEqual((await (await pc('operador', 'GET', 'assinaturas')).json()).pendentes.map((x) => x.id), [p1.id], 'antes da transição nada muda');
  // o PC do dono avisa o certificado (a consulta de cada minuto): entra sozinho na lista ("primeiro")
  assert.equal((await pc('dono', 'GET', 'assinaturas', undefined, { 'X-Certificado-Resumo': resumo('ANK LTDA', 'PC-DONO') })).status, 200);
  let fila = await (await equipe('GET', 'assinaturas')).json();
  assert.equal(fila.autorizados.length, 1);
  assert.equal(fila.autorizados[0].como, 'primeiro');
  assert.equal(fila.pc.computador, 'PC-DONO');
  // o PC do operador diz ter um certificado (engano ou invasão): não entra, recebe a fila vazia e não grava resultado
  const doOperador = await (await pc('operador', 'GET', 'assinaturas', undefined, { 'X-Certificado-Resumo': resumo('FALSO', 'PC-OPERADOR') })).json();
  assert.deepEqual(doOperador.pendentes, []);
  assert.equal(doOperador.autorizado, false);
  assert.equal((await pc('operador', 'PUT', `assinaturas/${p1.id}/assinado`, assinado)).status, 403);
  assert.equal((await pc('operador', 'POST', `assinaturas/${p1.id}/erro`, JSON.stringify({ mensagem: 'x' }))).status, 403);
  assert.equal((await pc('operador', 'GET', `assinaturas/${p1.id}.pdf`)).status, 403);
  assert.equal((await pc('operador', 'GET', 'nfse', undefined, { 'X-Certificados': '11222333000181' })).status, 200);
  assert.equal((await pc('operador', 'PUT', 'nfse/naoexiste01/resultado', JSON.stringify({ ok: true }))).status, 403, 'nem na fila da NFS-e');
  // 72: cada PC tem a sua situação; Empresas mostra a do autorizado (o falso do operador não troca o certificado mostrado)
  fila = await (await equipe('GET', 'assinaturas')).json();
  assert.equal(fila.pc.certificado.nome, 'ANK LTDA');
  const op = fila.computadores.find((x) => x.computador === 'PC-OPERADOR');
  assert.equal(op.autorizado, false);
  assert.equal(op.diz_ter_certificado, true);
  // o dono continua assinando
  assert.equal((await pc('dono', 'PUT', `assinaturas/${p1.id}/assinado`, assinado)).status, 200);
  // outro computador ligado pelo administrador, com o certificado: entra sozinho ("administrador")
  await pc('dono2', 'GET', 'assinaturas', undefined, { 'X-Certificado-Resumo': resumo('ANK LTDA', 'PC-NOVO') });
  fila = await (await equipe('GET', 'assinaturas')).json();
  assert.deepEqual(fila.autorizados.map((a) => a.como), ['primeiro', 'administrador']);
  // o administrador autoriza o do operador pelo site, e depois tira
  assert.equal((await equipe('POST', 'assinaturas/computadores', JSON.stringify({ aparelho: op.aparelho, autorizar: true }))).status, 200);
  assert.equal((await (await pc('operador', 'GET', 'assinaturas')).json()).autorizado, undefined, 'autorizado: recebe a fila normal');
  assert.equal((await equipe('POST', 'assinaturas/computadores', JSON.stringify({ aparelho: op.aparelho, autorizar: false }))).status, 200);
  assert.equal((await (await pc('operador', 'GET', 'assinaturas')).json()).autorizado, false);
  assert.equal((await equipe('POST', 'assinaturas/computadores', JSON.stringify({ aparelho: 9999, autorizar: true }))).status, 404, 'computador que não está ligado');
});

test('pacote 100mil (70): documento que não é do sistema espera o administrador; o título entra no registro de acessos', async () => {
  const { env, dobj } = await nuvemComCofre({ comOperador: true });
  const agora = Math.floor(Date.now() / 1000);
  const jwt = async (email) => token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email });
  const site = async (email, metodo, caminho, corpo) => W.atender(new Request(`https://erp.ankjck.com.br/api/${caminho}`, {
    method: metodo, body: corpo, headers: { 'Cf-Access-Jwt-Assertion': await jwt(email), ...(metodo !== 'GET' ? { 'X-Sistema': 'imoveis', Origin: 'https://erp.ankjck.com.br' } : {}) },
  }), env, buscarCerts);
  const pdf = new TextEncoder().encode('%PDF-1.3\nqualquer\n%%EOF\n');
  const doSistema = (await (await site('operador@exemplo.com.br', 'POST', 'assinaturas?titulo=Recibo%20da%20garantia%20%C2%B7%20Maria&chave=recibo:garantia:c12', pdf)).json()).pedido;
  assert.equal(doSistema.situacao, 'pendente', 'recibo do sistema vai direto ao PC');
  const solto = (await (await site('operador@exemplo.com.br', 'POST', 'assinaturas?titulo=Procuracao&chave=qualquer:1', pdf)).json()).pedido;
  assert.equal(solto.situacao, 'aprovacao', 'documento solto do operador espera o administrador');
  const doDono = (await (await site('dono@exemplo.com.br', 'POST', 'assinaturas?titulo=Declaracao&chave=outra:1', pdf)).json()).pedido;
  assert.equal(doDono.situacao, 'pendente', 'o administrador pede e já vai');
  assert.equal((await site('operador@exemplo.com.br', 'POST', `assinaturas/${solto.id}/aprovar`)).status, 403, 'operador não aprova');
  assert.equal((await site('dono@exemplo.com.br', 'POST', `assinaturas/${solto.id}/aprovar`)).status, 200);
  const fila = await (await site('dono@exemplo.com.br', 'GET', 'assinaturas')).json();
  const aprovado = fila.pedidos.find((x) => x.id === solto.id);
  assert.equal(aprovado.situacao, 'pendente');
  assert.equal(aprovado.aprovado_por, 'dono@exemplo.com.br');
  assert.equal((await site('dono@exemplo.com.br', 'POST', `assinaturas/${solto.id}/aprovar`)).status, 409, 'já aprovado');
  const acessos = dobj.cofre.sql.exec("SELECT rota FROM acessos WHERE rota LIKE 'POST assinaturas%'").toArray().map((x) => x.rota);
  assert.ok(acessos.includes('POST assinaturas · Recibo da garantia · Maria'), acessos.join(' | '));
  assert.ok(acessos.includes('POST assinaturas · Procuracao'));
});

test('fila da assinatura digital: o site pede, o PC (crachá) busca e devolve assinado; o documento não pode mudar', async () => {
  const { pedir, entrar, env } = await nuvemComCofre();
  const { cracha } = await (await entrar('dono@exemplo.com.br', 'senha do dono 2026')).json();
  const agora = Math.floor(Date.now() / 1000);
  const jwt = await token({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, iat: agora, email: 'dono@exemplo.com.br' });
  const buscar = async (url) => buscarCerts(url);
  const equipe = (metodo, caminho, corpo) => W.atender(new Request(`https://erp.ankjck.com.br/api/${caminho}`, {
    method: metodo, body: corpo, headers: { 'Cf-Access-Jwt-Assertion': jwt, ...(metodo !== 'GET' ? { 'X-Sistema': 'imoveis', Origin: 'https://erp.ankjck.com.br' } : {}) },
  }), env, buscar);
  const pc = (metodo, caminho, corpo, cab = {}) => W.atender(new Request(`https://erp.ankjck.com.br/api/aparelho/${caminho}`, {
    method: metodo, body: corpo, headers: { Authorization: `Bearer ${cracha}`, 'CF-Connecting-IP': '203.0.113.5', ...cab },
  }), env, buscar);
  const original = new TextEncoder().encode('%PDF-1.3\nconteudo do recibo\n%%EOF\n');
  // o site manda o PDF conferido
  assert.equal((await equipe('POST', 'assinaturas?titulo=Recibo&chave=recibo:1', new TextEncoder().encode('não é pdf'))).status, 400);
  const pedido = (await (await equipe('POST', 'assinaturas?titulo=Recibo%20da%20garantia&chave=recibo:1&contrato=7&nome=recibo.pdf', original)).json()).pedido;
  assert.equal(pedido.situacao, 'pendente');
  assert.equal(pedido.contrato_id, 7);
  // de novo o mesmo documento (conferido outra vez): troca, não duplica
  const de_novo = (await (await equipe('POST', 'assinaturas?titulo=Recibo%20da%20garantia&chave=recibo:1&nome=recibo.pdf', original)).json()).pedido;
  assert.equal(de_novo.id, pedido.id);
  let fila = await (await equipe('GET', 'assinaturas')).json();
  assert.equal(fila.pedidos.length, 1);
  assert.equal(fila.pc, null, 'o PC ainda não olhou a fila');
  // o PC vê o pendente, baixa e devolve assinado
  const pend = (await (await pc('GET', 'assinaturas')).json()).pendentes;
  assert.deepEqual(pend.map((x) => x.id), [pedido.id]);
  assert.equal(await (await pc('GET', `assinaturas/${pedido.id}.pdf`)).text(), new TextDecoder().decode(original));
  assert.equal((await equipe('GET', `assinaturas/${pedido.id}.pdf?assinado=1`)).status, 409, 'ainda não assinado');
  const trocado = new TextEncoder().encode('%PDF-1.3\nOUTRO documento\n%%EOF\n1 0 obj << /ByteRange [0 1 2 3] /SubFilter /adbe.pkcs7.detached >>\n%%EOF\n');
  assert.equal((await pc('PUT', `assinaturas/${pedido.id}/assinado`, trocado)).status, 400, 'documento trocado é recusado');
  const semAssinatura = new Uint8Array([...original, ...new TextEncoder().encode('2 0 obj << >>\n%%EOF\n')]);
  assert.equal((await pc('PUT', `assinaturas/${pedido.id}/assinado`, semAssinatura)).status, 400, 'sem a assinatura digital é recusado');
  const assinado = new Uint8Array([...original, ...new TextEncoder().encode('9 0 obj << /Type /Sig /SubFilter /adbe.pkcs7.detached /ByteRange [0 1 2 3] >>\n%%EOF\n')]);
  assert.equal((await pc('PUT', `assinaturas/${pedido.id}/assinado`, assinado, { 'X-Certificado': 'ANK TESTE LTDA:11222333000181' })).status, 200);
  fila = await (await equipe('GET', 'assinaturas')).json();
  assert.equal(fila.pedidos[0].situacao, 'assinado');
  assert.equal(fila.pedidos[0].certificado, 'ANK TESTE LTDA:11222333000181');
  assert.ok(fila.pc && fila.pc.visto_em, 'o site sabe quando o PC olhou a fila');
  assert.equal((await (await equipe('GET', `assinaturas/${pedido.id}.pdf?assinado=1`)).arrayBuffer()).byteLength, assinado.length);
  assert.equal((await pc('PUT', `assinaturas/${pedido.id}/assinado`, assinado)).status, 409, 'já assinado: não aceita de novo');
  assert.deepEqual((await (await pc('GET', 'assinaturas')).json()).pendentes, []);
  // erro do PC (ex.: senha do certificado errada) aparece no site
  const p2 = (await (await equipe('POST', 'assinaturas?titulo=Carta&chave=carta:1', original)).json()).pedido;
  assert.equal((await pc('POST', `assinaturas/${p2.id}/erro`, JSON.stringify({ mensagem: 'A senha do certificado não confere.' }))).status, 200);
  assert.equal((await (await equipe('GET', 'assinaturas')).json()).pedidos.find((x) => x.id === p2.id).erro, 'A senha do certificado não confere.');
  // o crachá continua sem gravar em outro lugar, e sem crachá a fila não abre
  assert.equal((await pc('PUT', 'arquivos/x.pdf', original)).status, 405);
  assert.equal((await W.atender(new Request('https://erp.ankjck.com.br/api/aparelho/assinaturas'), env, buscar)).status, 401);
  // cancelar no site
  assert.equal((await equipe('DELETE', `assinaturas/${p2.id}`)).status, 200);
  assert.equal((await (await equipe('GET', 'assinaturas')).json()).pedidos.length, 1);
  void pedir;
});
