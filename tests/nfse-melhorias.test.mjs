// NFS-e nacional: melhorias do pacote 100mil (07/12/2026, melhorias 41 a 53). Aviso do programa do PC, filas da nuvem sem ler
// cada pedido, nada de nota de verdade de pagamento de 2026, emitir as notas do mês, alertas no Painel, hora da emissão posta
// pela nuvem, aviso de versão do leiaute, rua e número separados, dígito do CIB, contador pelo CNPJ, e-mail da nota ao
// inquilino e o fechamento do mês para o contador. Nada vai à API do governo. Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as CR from '../docs/js/config-regras.js';
import { anexosProntos, dadosDoEmail } from '../docs/js/email-dados.js';
import { faturaHtml } from '../docs/js/fatura.js';
import { modeloEmail, montarEmail } from '../docs/js/modelos-email.js';
import * as N from '../docs/js/nfse.js';
import * as R from '../docs/js/regras.js';
import * as AS from '../nuvem/assinaturas.mjs';
import * as NV from '../nuvem/nfse.mjs';
import { r2Falso } from './r2-falso.mjs';

function base({ pago = '2027-01-05', imovel = {} } = {}) {
  const d = R.bancoVazio();
  const e = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', ativo: true, codigo_municipio: '4106902', inscricao_municipal: '1234567', regime_simples: '1', nfse_serie: '1' }, 't');
  const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 101', endereco: 'Rua das Flores, 100', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR', cep: '80010-000', codigo_municipio: '4106902', ...imovel }, 't');
  R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: e.id, percentual: 100 }, 't');
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25', inquilino_email: 'maria@exemplo.com.br', finalidade: 'Residencial',
    data_entrada: '2026-03-01', vigencia_inicio: '2026-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 0, multa_percentual: 10, juros_mensal_percentual: 1, conta_condominio: 'Por conta do inquilino' }, 't');
  R.gerarCobrancas(d, '2026-12', 't');
  const cb = R.boletoDoMes(d, c.id, '2026-12');
  R.registrarPagamento(d, cb.id, pago, null, 't', { dataPagou: pago });
  R.numerarFaturas(d, 't');
  return { d, e, i, c, cb, f: d.faturas[0] };
}
const comRegras = (valores, fn) => {
  CR.usarRegras({ config_regras: Object.entries(valores).map(([chave, valor]) => ({ chave, valor })) });
  try { return fn(); } finally { CR.usarRegras(null); }
};

test('CIB: dígito pela regra da Receita (base 32 sem I, L, O e U); I e L valem 1, O vale 0, hífen ignorado', () => {
  assert.ok(N.cibValido('A3N8Z4F-Y'), 'exemplo do manual da Receita');
  assert.ok(N.cibValido('a3n8z4fy'));
  assert.ok(!N.cibValido('A3N8Z4F-X'), 'dígito errado');
  assert.ok(!N.cibValido('A3N8Z4FU'), 'U não existe');
  assert.equal(N.cibNormalizado('ab12cd3-v'), 'AB12CD3V');
  assert.equal(N.cibNormalizado('O0I1L234'), '00111234');
  // só números: módulo 11, pesos 8 a 2. 1234567 → 8+14+18+20+20+18+14 = 112; 112 % 11 = 2 → 11 - 2 = 9
  assert.ok(N.cibValido('1234567-9'));
  assert.ok(!N.cibValido('12345678'));
  const { d, f } = base({ imovel: { cib: 'A3N8Z4F-X' } });
  assert.ok(N.dadosDaNfse(d, f, { ambiente: 'restrita' }).problemas.some((p) => /CIB A3N8Z4F-X não confere/.test(p)));
});

test('rua e número: separados no imóvel (migração sem perder o endereço) e aviso quando é palpite', () => {
  const { d, i, f } = base({ imovel: { endereco: 'Av. Sete de Setembro, 1.500 - fundos' } });
  delete i.nfse_rua; delete i.nfse_numero;
  R.normalizar(d);
  assert.equal(i.endereco, 'Av. Sete de Setembro, 1.500 - fundos', 'o endereço antigo fica');
  assert.equal(i.nfse_rua, 'Av. Sete de Setembro');
  assert.equal(i.nfse_numero, '1500');
  const x = N.xmlDaDps(N.dadosDaNfse(d, f, { ambiente: 'restrita' }).dados);
  assert.match(x, /<xLgr>Av\. Sete de Setembro<\/xLgr><nro>1500<\/nro><xCpl>fundos<\/xCpl>/);
  // sem vírgula: número adivinhado, a prévia pede para conferir; a migração não grava palpite
  i.endereco = 'Rua XV de Novembro 1200'; delete i.nfse_rua; delete i.nfse_numero;
  R.normalizar(d);
  assert.equal(i.nfse_rua, undefined);
  const r = N.dadosDaNfse(d, f, { ambiente: 'restrita' });
  assert.equal(r.dados.imovel.numero, '1200');
  assert.ok(r.avisos.some((a) => /confira a rua e o número/.test(a)));
  // os campos separados valem; endereço trocado depois avisa
  Object.assign(i, { nfse_rua: 'Rua Quinze de Novembro', nfse_numero: '1200' });
  const r2 = N.dadosDaNfse(d, f, { ambiente: 'restrita' });
  assert.equal(r2.dados.imovel.rua, 'Rua Quinze de Novembro');
  assert.ok(r2.avisos.some((a) => /não aparece no endereço/.test(a)));
});

test('pagamento de 2026: a nota de verdade não sai; no teste do governo só avisa', () => {
  const { d, f } = base({ pago: '2026-12-28' });
  assert.ok(N.dadosDaNfse(d, f, { ambiente: 'producao' }).problemas.some((p) => /a partir de 01\/01\/2027/.test(p)));
  const r = N.dadosDaNfse(d, f, { ambiente: 'restrita' });
  assert.deepEqual(r.problemas, []);
  assert.ok(r.avisos.some((a) => /01\/01\/2027/.test(a)));
  const { d: d2, f: f2 } = base();
  assert.deepEqual(N.dadosDaNfse(d2, f2, { ambiente: 'producao' }).problemas, []);
});

test('contador da DPS pelo CNPJ: a empresa cadastrada de novo continua do número em que parou', () => {
  const { d, e } = base();
  N.guardarNumeroDps(d, e.id, 'restrita', '1', 7);
  assert.deepEqual(d.nfse_numeros, { '11222333000181:restrita:1': 7 });
  const nova = R.inserir(d, 'emitentes', { nome: 'ANK nova', cnpj: '11222333000181', ativo: true }, 't');
  assert.equal(N.proximoNumeroDps(d, nova.id, 'restrita', '1'), 8);
  // contador de antes (pelo número interno da empresa) continua valendo
  d.nfse_numeros = { [`${e.id}:restrita:1`]: 12 };
  assert.equal(N.proximoNumeroDps(d, nova.id, 'restrita', '1'), 13);
});

test('versão do leiaute: a recusa E0001/E1260 é reconhecida', () => {
  assert.ok(N.versaoRecusada([{ codigo: 'E1260', descricao: 'Prazo da versão expirado' }]));
  assert.ok(!N.versaoRecusada([{ codigo: 'E0008' }]));
  assert.match(N.xmlDaDps(N.dadosDaNfse(base().d, base().f, { ambiente: 'restrita' }).dados), new RegExp(`versao="${N.VERSAO_DPS.replace('.', '\\.')}"`));
});

test('aviso do programa do PC: desligado e sem o certificado da empresa', () => {
  const agora = Date.parse('2027-01-06T21:00:00Z');
  const emp = [{ nome: 'ANK', cnpj: '11222333000181' }, { nome: 'JCK', cnpj: '11444777000161' }];
  assert.match(N.avisosDoPc(null, emp, agora)[0], /ainda não olhou a fila/);
  const visto = { visto_em: '2027-01-06T20:58:00Z', cnpjs: ['11222333000181'] };
  assert.deepEqual(N.avisosDoPc(visto, emp, agora).length, 1);
  assert.match(N.avisosDoPc(visto, emp, agora)[0], /não tem o certificado da JCK/);
  const velho = { visto_em: '2027-01-06T18:12:00Z', cnpjs: ['11222333000181', '11444777000161'] };
  assert.match(N.avisosDoPc(velho, emp, agora)[0], /não aparece desde 06\/01\/2027/);
});

test('emitir as notas do mês: prontas e as que ficam de fora com o motivo', () => {
  const { d, c, f } = base();
  assert.equal(N.nfsDoMes(d, '2027-01', 'restrita').prontas.length, 1);
  c.inquilino_cpf = '111'; f.tomador_documento = '111';
  const { prontas, comProblema } = N.nfsDoMes(d, '2027-01', 'restrita');
  assert.equal(prontas.length, 0);
  assert.match(comProblema[0].problemas.join(' '), /CPF ou CNPJ/);
  f.nfse_teste = { situacao: 'na_fila' };
  assert.equal(N.nfsDoMes(d, '2027-01', 'restrita').comProblema.length, 0, 'já pedida não entra');
});

test('fechamento do mês: planilha com o imposto do governo ao lado da estimativa', () => {
  const csv = N.planilhaDoFechamento([{ nf: '0001', numero: '15', chave: 'X', situacao: 'autorizada', data: '05/01/2027', inquilino: 'Maria "M"', valor: 200000, base: 140000, cbs: 4648, ibs: 140, est_base: 140000, est_cbs: 4704, est_ibs: 42, xml: 'a.xml' }]);
  assert.ok(csv.startsWith('﻿"NF";"NFS-e"'));
  assert.match(csv, /"Maria ""M""";"2000,00";"1400,00";"46,48";"1,40";"1400,00";"47,04";"0,42";"0,42";"a\.xml"/);
});

test('alertas no Painel: NF paga sem NFS-e há mais de 2 dias, recusada e a confirmar (só com a emissão ligada)', () => {
  const { d, f } = base();
  assert.deepEqual(R.alertasNfse(d, '2027-01-10'), []);
  comRegras({ nfse_nacional: true }, () => {
    assert.deepEqual(R.alertasNfse(d, '2027-01-06'), [], 'pago há 1 dia');
    const a = R.alertasNfse(d, '2027-01-10');
    assert.equal(a.length, 1);
    assert.match(a[0].texto, /1 NF paga sem NFS-e há mais de 2 dias \(a mais antiga, NF 0001 de 05\/01\/2027\)/);
    assert.equal(a[0].link, '#/nfse?mes=2027-01');
    f.nfse_teste = { situacao: 'rejeitada' };
    assert.match(R.alertasNfse(d, '2027-01-10')[0].texto, /recusada pelo governo/);
    f.nfse_teste = { situacao: 'na_fila', tentativa_erro: 'sem resposta' };
    assert.match(R.alertasNfse(d, '2027-01-10')[0].texto, /a confirmar no governo/);
    assert.ok(R.TIPOS_ALERTA.includes('NFS-e nacional'));
  });
});

test('e-mail da NFS-e ao inquilino: número, valor, link do governo e o PDF da pasta do contador; chave na NF', () => {
  const { d, c, f } = base();
  const chave = '41069022211222333000181000000000001527010000000019';
  f.nfse = { situacao: 'autorizada', numero: '15', chave, autorizada_em: '2027-01-06T13:31:00Z', arquivos: { xml: 'x.zip', pdf: 'NFSe 15 NF 0001 ANK.pdf' } };
  const alvo = { contrato: c, fatura: f };
  const m = modeloEmail(d, 'nfse_envio');
  const e = montarEmail(m, dadosDoEmail(d, alvo, {}, '2027-01-06'));
  assert.match(e.assunto, /Nota fiscal do aluguel de 12\/2026 \(Rua das Flores, 100\) · NFS-e nº 15/);
  assert.match(e.texto, /NFS-e nº 15, de 06\/01\/2027/);
  assert.match(e.texto, /Valor: R\$ 2\.000,00/);
  assert.ok(e.texto.includes(`https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=${chave}`));
  assert.doesNotMatch(e.texto + e.assunto, /\[preencher|\{[a-z_]+\}/);
  const anexos = anexosProntos(d, m, alvo);
  assert.equal(anexos.length, 1);
  assert.equal(anexos[0].escopo, 'contador');
  assert.equal(anexos[0].id, R.idContador(f.emitente_id, '2027-01'));
  assert.equal(anexos[0].nome, 'NFSe 15 NF 0001 ANK.pdf');
  assert.ok(faturaHtml(f, d.emitentes[0]).includes(`CHAVE DE ACESSO ${chave}`));
  f.nfse.situacao = 'cancelada';
  assert.ok(!faturaHtml(f, d.emitentes[0]).includes('CHAVE DE ACESSO'));
});

// --------------------------------------------------------------------------- filas da nuvem
/** R2 que conta as leituras (get) dos pedidos. */
function r2Contado() {
  const r2 = r2Falso();
  const get = r2.get.bind(r2);
  r2.leituras = 0;
  r2.get = async (k) => { if (/\/[a-z0-9]+\.json$/.test(k)) r2.leituras += 1; return get(k); };
  return r2;
}
const equipe = (env, metodo, rota, corpo, busca = '') => NV.atenderEquipeNfse(new Request(`https://x/api/nfse${rota ? `/${rota}` : ''}${busca}`, { method: metodo, body: corpo ? JSON.stringify(corpo) : undefined }),
  env, rota, 'dono@exemplo.com.br', { exigir: async () => {}, conferirGravacao: () => {} });
const doPc = (env, rota = '', op = {}) => NV.atenderAparelhoNfse(new Request(`https://x/api/aparelho/nfse${rota ? `/${rota}` : ''}`, { method: 'GET', headers: { 'X-Certificados': '11222333000181' }, ...op }), env, rota, 'pc@exemplo.com.br');

test('fila da NFS-e: a consulta do PC a cada minuto não lê pedido nenhum (só a lista do R2); a hora da emissão é posta pela nuvem', async () => {
  const env = { DADOS: r2Contado() };
  const { d, f } = base();
  for (let k = 0; k < 5; k += 1) {
    const { dados } = N.dadosDaNfse(d, f, { ambiente: 'restrita', numero: k + 1, agora: new Date('2030-01-01T00:00:00Z') });
    const r = await equipe(env, 'POST', '', { id: `pedido000${k}`, tipo: 'emitir', ambiente: 'restrita', cnpj: dados.cnpj, fatura_id: f.id + k, titulo: `NF ${k}`, xml: N.xmlDaDps(dados), id_dps: dados.id });
    assert.equal(r.status, 200);
  }
  env.DADOS.leituras = 0;
  const lista = await (await doPc(env)).json();
  assert.equal(lista.pendentes.length, 5);
  assert.equal(env.DADOS.leituras, 0, 'nenhuma leitura de pedido na consulta do PC');
  // a equipe: sem ids, o resumo de todos (sem leitura); com ids, o pedido inteiro só desses
  const todos = await (await equipe(env, 'GET', '')).json();
  assert.equal(todos.pedidos.length, 5);
  assert.equal(env.DADOS.leituras, 0);
  const um = await (await equipe(env, 'GET', '', null, '?ids=pedido0001')).json();
  assert.equal(um.pedidos.length, 1);
  assert.equal(um.pedidos[0].id, 'pedido0001');
  // hora da emissão: a DPS foi montada com o relógio do aparelho em 2030 (adiantado); a nuvem põe a dela na 1ª busca e mantém
  const x1 = await (await doPc(env, 'pedido0001/pedido.xml')).text();
  const hora = /<dhEmi>([^<]+)<\/dhEmi>/.exec(x1)[1];
  assert.ok(!hora.startsWith('2030'), hora);
  assert.ok(Math.abs(Date.parse(hora) - Date.now()) < 120000, hora);
  const x2 = await (await doPc(env, 'pedido0001/pedido.xml')).text();
  assert.equal(x2, x1, 'a mesma DPS nas tentativas seguintes');
  // pedido antigo, sem o resumo nos metadados: lido do jeito antigo
  const velho = JSON.parse(await (await env.DADOS.get('sistema/nfse/pedido0002.json')).text());
  await env.DADOS.put('sistema/nfse/pedido0002.json', JSON.stringify(velho));
  assert.equal((await (await doPc(env)).json()).pendentes.length, 5);
});

test('fila da assinatura: a consulta do PC não lê pedido nenhum', async () => {
  const env = { DADOS: r2Contado() };
  const pdf = new TextEncoder().encode('%PDF-1.4 teste');
  for (let k = 0; k < 3; k += 1) {
    const r = await AS.atenderEquipeAssinaturas(new Request(`https://x/api/assinaturas?titulo=Doc${k}&chave=c${k}`, { method: 'POST', body: pdf }), env, '', 'dono@exemplo.com.br', { exigir: async () => {}, conferirGravacao: () => {} });
    assert.equal(r.status, 200);
  }
  env.DADOS.leituras = 0;
  const r = await (await AS.atenderAparelhoAssinaturas(new Request('https://x/api/aparelho/assinaturas'), env, '', 'pc@exemplo.com.br')).json();
  assert.equal(r.pendentes.length, 3);
  assert.equal(env.DADOS.leituras, 0);
});
