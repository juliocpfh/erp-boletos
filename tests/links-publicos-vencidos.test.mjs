// Links públicos de contatos (nuvem/contatos-publico.mjs) e do termo da reserva (nuvem/aceite-reserva.mjs), como a ficha já faz
// (pacote de segurança, 06/12/2026): passado o prazo, a página recebe só a situação (sem e-mail, celular, imóvel, termo nem a
// conta: um link encaminhado não expõe os dados, LGPD); 30 dias depois o link deixa de abrir e a faxina apaga o ponteiro, mas o
// registro com a prova do aceite fica. E o corpo do pedido é lido só até o limite (sem ler 40 MB para recusar). Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as AR from '../nuvem/aceite-reserva.mjs';
import * as CP from '../nuvem/contatos-publico.mjs';
import * as FP from '../nuvem/ficha-publica.mjs';
import * as W from '../nuvem/worker.mjs';
import { r2Falso } from './r2-falso.mjs';

const ERP = 'http://localhost:8787';
const FICHA = 'https://ficha.ankjck.com.br';
const DIA = 86400000;

function ambiente() {
  const env = { MODO_TESTE: '1', EMAIL_TESTE: 'dono@exemplo.com.br', ORIGEM: ERP, URL_FICHA: `${FICHA}/`, HOST_FICHA: 'ficha.ankjck.com.br', SIMULAR_GMAIL: '1', GMAIL_REMETENTE: 'administracao@exemplo.com.br', DADOS: r2Falso() };
  const equipe = (raiz, caminho, corpo) => W.atender(new Request(`${ERP}/api/${raiz}/${caminho}`, {
    method: 'POST', body: JSON.stringify(corpo), headers: { 'X-Sistema': 'imoveis', Origin: ERP },
  }), env);
  const publico = (chave, metodo, caminho, corpo) => FP.atenderFicha(new Request(`${FICHA}/api/publico/${caminho}`, {
    method: metodo, body: corpo,
    headers: { 'X-Ficha-Token': chave, ...(metodo !== 'GET' ? { 'X-Ficha': '1', Origin: FICHA } : {}), 'CF-Connecting-IP': '203.0.113.7', 'User-Agent': 'Teste/1.0' },
  }), env);
  /** Põe o fim do link `dias` dias atrás (no registro guardado na nuvem). */
  const vencer = async (chaveRegistro, dias, resposta = undefined) => {
    const reg = JSON.parse(await (await env.DADOS.get(chaveRegistro)).text());
    reg.vence_em = new Date(Date.now() - dias * DIA).toISOString();
    if (resposta) reg.resposta = resposta;
    await env.DADOS.put(chaveRegistro, JSON.stringify(reg));
  };
  return { env, equipe, publico, vencer };
}

const CONTATOS = {
  empresas: ['ANK Administradora Ltda'], cnpjs: ['11.222.333/0001-81'], cidade: 'Curitiba/PR', logo: '', titulo: 'Novo e-mail da administração',
  nome: 'Ana Teste da Silva', tipo: 'inquilino', imovel: 'Rua Exemplo, 100, apto 101', desde: '03/2025', email: 'ana@exemplo.com.br', telefone: '(41) 99999-0000',
  whatsapp: true, prazo: '2099-11-28', aviso: 'Nossos e-mails saem de administracao@exemplo.com.br.', ciencia: 'Li e concordo.',
  email_empresa: 'administracao@exemplo.com.br', telefone_empresa: '(41) 3333-0000',
};
const ACEITE = {
  empresa: 'ANK Administradora Ltda', cnpj: '11.222.333/0001-81', logo: '', nome: 'Maria Souza Teste', imovel: 'Rua das Flores, 120, apto 3', email: 'maria@exemplo.com.br',
  reserva_valor: 50000, reserva: 'R$ 500,00', termo: 'TERMO DE ACEITE DA RESERVA\n\nTexto do termo.', aviso: 'Leia antes de pagar.',
  condicoes: { retencao_pct: 100, dias_arrependimento: 0, dias_uteis_documentos: 7, documentos_corridos: true, dias_validade: 7, dias_uteis_devolucao: 2 },
  deposito: 'Banco Exemplo, ag 0001, conta 12345-6', email_empresa: 'administracao@exemplo.com.br', telefone_empresa: '(41) 3333-0000',
};
const PESSOAIS = /ana@exemplo|99999-0000|Rua Exemplo|Silva|maria@exemplo|Rua das Flores|Souza|12345-6|TERMO DE ACEITE|Leia antes/;

test('contatos: vencido, a página recebe só a empresa, o primeiro nome e quando respondeu; 30 dias depois o link não abre', async () => {
  const ctx = ambiente();
  const chave = (await (await ctx.equipe('contatos', 'link', { comunicado_id: 3, destino: 'c12', contexto: CONTATOS })).json()).url.split('#')[1];
  const reg = 'publico/contatos/3/c12.json';
  let d = await (await ctx.publico(chave, 'GET', 'contatos')).json();
  assert.equal(d.vencido, false);
  assert.equal(d.contexto.email, 'ana@exemplo.com.br', 'no prazo, a página tem tudo');
  await ctx.vencer(reg, 2, { em: '2026-10-01T15:00:00.000Z', email: 'ana@exemplo.com.br', telefone: '41999990000', whatsapp: true, melhor: 'WhatsApp', ip: '203.0.113.7' });
  const r = await ctx.publico(chave, 'GET', 'contatos');
  assert.equal(r.status, 200);
  d = await r.json();
  assert.equal(d.vencido, true);
  assert.equal(d.contexto.nome, 'Ana');
  assert.equal(d.contexto.empresas[0], 'ANK Administradora Ltda');
  assert.deepEqual(d.resposta, { em: '2026-10-01T15:00:00.000Z' });
  assert.doesNotMatch(JSON.stringify(d), PESSOAIS, 'nada de e-mail, celular, imóvel ou nome inteiro');
  assert.equal((await ctx.publico(chave, 'POST', 'contatos/codigo', JSON.stringify({ email: 'x@exemplo.com.br' }))).status, 410, 'vencido não grava');
  // passados 30 dias do prazo: o link não abre e a faxina tira o ponteiro, mas a prova fica
  await ctx.vencer(reg, CP.DIAS_LEITURA_CONTATOS + 1);
  assert.equal((await ctx.publico(chave, 'GET', 'contatos')).status, 410);
  assert.equal((await ctx.env.DADOS.list({ prefix: 'publico/tokens-contatos/' })).objects.length, 1);
  assert.equal(await CP.faxinaDosContatos(ctx.env), 0, 'o registro não sai antes da guarda');
  assert.equal((await ctx.env.DADOS.list({ prefix: 'publico/tokens-contatos/' })).objects.length, 0, 'o ponteiro do link saiu');
  assert.ok(await ctx.env.DADOS.get(reg), 'o registro com a prova continua');
  assert.equal((await ctx.publico(chave, 'GET', 'contatos')).status, 404);
});

test('termo da reserva: vencido, sem o e-mail, o imóvel, o termo e a conta; 30 dias depois o link não abre', async () => {
  const ctx = ambiente();
  const chave = (await (await ctx.equipe('aceite-reserva', 'link', { ficha_id: 5, contexto: ACEITE })).json()).url.split('#')[1];
  const reg = 'publico/aceites/5.json';
  let d = await (await ctx.publico(chave, 'GET', 'aceite')).json();
  assert.equal(d.vencido, false);
  assert.match(d.contexto.deposito, /12345-6/, 'no prazo, a página tem a conta');
  await ctx.vencer(reg, 1, { em: '2026-12-01T13:00:00.000Z', email: 'maria@exemplo.com.br', ip: '203.0.113.7', texto_aceito: 'x', texto_sha256: 'a'.repeat(64) });
  d = await (await ctx.publico(chave, 'GET', 'aceite')).json();
  assert.equal(d.vencido, true);
  assert.equal(d.contexto.nome, 'Maria');
  assert.equal(d.contexto.empresa, 'ANK Administradora Ltda');
  assert.deepEqual(d.resposta, { em: '2026-12-01T13:00:00.000Z' });
  assert.doesNotMatch(JSON.stringify(d), PESSOAIS);
  await ctx.vencer(reg, AR.DIAS_LEITURA_ACEITE + 1);
  assert.equal((await ctx.publico(chave, 'GET', 'aceite')).status, 410);
  assert.equal(await AR.faxinaDosAceites(ctx.env), 0);
  assert.equal((await ctx.env.DADOS.list({ prefix: 'publico/tokens-aceites/' })).objects.length, 0, 'o ponteiro do link saiu');
  assert.ok(await ctx.env.DADOS.get(reg), 'o registro com a prova continua');
});

test('contatos e termo: corpo grande sem Content-Length para de ser lido no limite (413)', async () => {
  const ctx = ambiente();
  const cc = (await (await ctx.equipe('contatos', 'link', { comunicado_id: 3, destino: 'c12', contexto: CONTATOS })).json()).url.split('#')[1];
  const ca = (await (await ctx.equipe('aceite-reserva', 'link', { ficha_id: 5, contexto: ACEITE })).json()).url.split('#')[1];
  const grande = () => {
    let lidos = 0; const pedaco = new Uint8Array(64 * 1024).fill(32);
    const corpo = new ReadableStream({ pull(c) { if (lidos >= 40 * 1024 * 1024) { c.close(); return; } lidos += pedaco.byteLength; c.enqueue(pedaco); } });
    return { corpo, lidos: () => lidos };
  };
  for (const [chave, caminho] of [[cc, 'contatos/codigo'], [ca, 'aceite/codigo']]) {
    const g = grande();
    const r = await FP.atenderFicha(new Request(`${FICHA}/api/publico/${caminho}`, {
      method: 'POST', body: g.corpo, duplex: 'half', headers: { 'X-Ficha-Token': chave, 'X-Ficha': '1', Origin: FICHA, 'CF-Connecting-IP': '203.0.113.7' },
    }), ctx.env);
    assert.equal(r.status, 413, caminho);
    assert.ok(g.lidos() < 2 * 1024 * 1024, `${caminho}: leu ${g.lidos()} bytes antes de recusar`);
  }
});
