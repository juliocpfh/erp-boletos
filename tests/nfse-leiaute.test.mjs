// Conferência da DPS contra o leiaute oficial da NFS-e nacional (pacote 100mil, melhoria 47). O ideal seria validar contra os
// esquemas XSD do governo (pacote "NFSe-ESQUEMAS_XSD" v1.01 de 27/07/2026, em gov.br/nfse → Documentação técnica), mas validar
// XSD em Node pede uma biblioteca nova, e os esquemas não foram baixados para o repositório. Aqui fica a conferência que dá
// sem biblioteca: a árvore de cada grupo que o sistema manda, na ordem do leiaute, com quantas vezes cada tag pode aparecer,
// tamanho máximo e formato, transcrita do AnexoVI v1.04.02 (abas "LEIAUTE DPS_NFS-e - RT" e "RN DPS_NFS-e") e da NT 009 v1.02
// (23/10/2026), como conferidos na revisão de 06/12/2026 (PACOTE_100MIL.md, frente 2). A ordem do grupo cServ (cTribNac,
// cTribMun, xDescServ, cNBS, cAtvSN, cIntContrib) foi achada aqui, em 07/12/2026: o sistema mandava a descrição por último.
// Nota técnica nova = conferir este quadro com o leiaute novo (e o VERSAO_DPS de nfse.js). Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as N from '../docs/js/nfse.js';
import * as R from '../docs/js/regras.js';

const DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const DEC2 = /^\d{1,13}\.\d{2}$/;
const PCT = /^\d{1,3}\.\d{2}$/;
const txt = (max) => (v) => v.length >= 1 && v.length <= max && v === v.trim();
const re = (r) => (v) => r.test(v);

/**
 * Leiaute: caminho do grupo → filhos na ordem, cada um [nome (ou lista de nomes que se excluem), mínimo, máximo, conferência
 * do valor (folha) ou nada (grupo)]. Tag fora do quadro é erro.
 */
const LEIAUTE = {
  DPS: [['infDPS', 1, 1], ['Signature', 0, 1]],
  'DPS/infDPS': [['tpAmb', 1, 1, re(/^[12]$/)], ['dhEmi', 1, 1, re(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[-+]\d\d:\d\d$/)], ['verAplic', 1, 1, txt(20)],
    ['serie', 1, 1, (v) => /^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= 49999], ['nDPS', 1, 1, re(/^[1-9]\d{0,14}$/)], ['dCompet', 1, 1, re(DATA)],
    ['tpEmit', 1, 1, re(/^[123]$/)], ['cMotivoEmisTI', 0, 1, re(/^\d$/)], ['chNFSeRej', 0, 1, re(/^\d{50}$/)], ['finNFSe', 1, 1, re(/^0$/)], ['cLocEmi', 1, 1, re(/^\d{7}$/)],
    ['subst', 0, 1], ['prest', 1, 1], ['toma', 0, 1], ['interm', 0, 1], ['indDest', 1, 1, re(/^[01]$/)], ['serv', 1, 1], ['valores', 1, 1], ['IBSCBS', 1, 1]],
  'DPS/infDPS/prest': [[['CNPJ', 'CPF', 'NIF', 'cNaoNIF'], 1, 1, re(/^([0-9A-Z]{12}\d{2}|\d{11})$/)], ['CAEPF', 0, 1], ['IM', 0, 1, txt(15)], ['xNome', 0, 1, txt(300)],
    ['end', 0, 1], ['fone', 0, 1], ['email', 0, 1], ['regTrib', 1, 1]],
  'DPS/infDPS/prest/regTrib': [['opSimpNac', 1, 1, re(/^[123]$/)], ['regApTribSN', 0, 1, re(/^[123]$/)], ['regEspTrib', 1, 1, re(/^\d$/)]],
  'DPS/infDPS/toma': [[['CNPJ', 'CPF', 'NIF', 'cNaoNIF'], 1, 1, re(/^([0-9A-Z]{12}\d{2}|\d{11})$/)], ['CAEPF', 0, 1], ['IM', 0, 1, txt(15)], ['xNome', 1, 1, txt(150)],
    ['end', 0, 1], ['fone', 0, 1], ['email', 0, 1]],
  'DPS/infDPS/serv': [['locPrest', 1, 1], ['cServ', 1, 1], ['comExt', 0, 1], ['obra', 0, 1], ['atvEvento', 0, 1], ['infoCompl', 0, 1]],
  'DPS/infDPS/serv/locPrest': [[['cLocPrestacao', 'cPaisPrestacao'], 1, 1, re(/^(\d{7}|[A-Z]{2})$/)]],
  'DPS/infDPS/serv/cServ': [['cTribNac', 1, 1, re(/^\d{6}$/)], ['cTribMun', 0, 1, re(/^\d{3}$/)], ['xDescServ', 1, 1, txt(2000)], ['cNBS', 0, 1, re(/^\d{9}$/)],
    ['cAtvSN', 0, 1], ['cIntContrib', 0, 1, txt(20)]],
  'DPS/infDPS/serv/infoCompl': [['idDocTec', 0, 1], ['docRef', 0, 1], ['xPed', 0, 1], ['gItemPed', 0, 1], ['xInfComp', 0, 1, txt(2000)]],
  'DPS/infDPS/valores': [['vServPrest', 1, 1], ['vDescCondIncond', 0, 1], ['vDedRed', 0, 1], ['trib', 1, 1]],
  'DPS/infDPS/valores/vServPrest': [['vReceb', 0, 1, re(DEC2)], ['vServ', 1, 1, re(DEC2)]],
  'DPS/infDPS/valores/trib': [['tribMun', 1, 1], ['tribFed', 0, 1], ['totTrib', 1, 1]],
  'DPS/infDPS/valores/trib/tribMun': [['tribISSQN', 1, 1, re(/^[1-4]$/)], ['cPaisResult', 0, 1], ['tpImunidade', 0, 1], ['exigSusp', 0, 1], ['BM', 0, 1], ['tpRetISSQN', 0, 1, re(/^[123]$/)], ['pAliq', 0, 1]],
  'DPS/infDPS/valores/trib/totTrib': [[['vTotTrib', 'pTotTrib', 'indTotTrib', 'pTotTribSN'], 1, 1, re(/^0$/)]],
  'DPS/infDPS/IBSCBS': [['cIndOp', 1, 1, re(/^\d{6}$/)], ['imovel', 0, 1], ['valores', 1, 1]],
  'DPS/infDPS/IBSCBS/imovel': [['cMun', 1, 1, re(/^\d{7}$/)], ['gLocacao', 0, 1], ['gUnidImob', 1, 1]],
  'DPS/infDPS/IBSCBS/imovel/gLocacao': [['pCopropriedade', 1, 1, re(PCT)], ['vTotOper', 1, 1, re(DEC2)], ['dVencOrig', 0, 1, re(DATA)]],
  'DPS/infDPS/IBSCBS/imovel/gUnidImob': [['inscImobFisc', 0, 1, txt(30)], [['cCIB', 'end'], 1, 1], ['gAjusteBCLocImoveis', 0, 4]],
  'DPS/infDPS/IBSCBS/imovel/gUnidImob/cCIB': null, // folha conferida abaixo (é uma das opções de grupo)
  'DPS/infDPS/IBSCBS/imovel/gUnidImob/end': [['CEP', 1, 1, re(/^\d{8}$/)], ['xLgr', 1, 1, txt(255)], ['nro', 1, 1, txt(60)], ['xCpl', 0, 1, txt(156)], ['xBairro', 1, 1, txt(60)]],
  'DPS/infDPS/IBSCBS/imovel/gUnidImob/gAjusteBCLocImoveis': [['tpAjusteBCLocImoveis', 1, 1, re(/^0[1-4]$/)], ['vAjusteBCLocImoveis', 1, 1, re(DEC2)]],
  'DPS/infDPS/IBSCBS/valores': [['trib', 1, 1]],
  'DPS/infDPS/IBSCBS/valores/trib': [['CST', 1, 1, re(/^\d{3}$/)], ['cClassTrib', 1, 1, re(/^\d{6}$/)]],
};

/** Árvore do XML (só tags, atributos e texto; o XML da DPS não tem comentário nem CDATA). */
function arvore(xml) {
  const raiz = { nome: '', filhos: [] };
  const pilha = [raiz];
  for (const m of xml.matchAll(/<(\/?)([A-Za-z][\w]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    const topo = pilha[pilha.length - 1];
    if (m[5] !== undefined) { topo.texto = (topo.texto || '') + m[5]; continue; }
    if (m[1]) { assert.equal(topo.nome, m[2], `fecha ${m[2]} sem abrir`); pilha.pop(); continue; }
    const no = { nome: m[2], atributos: m[3], filhos: [] };
    topo.filhos.push(no);
    if (!m[4]) pilha.push(no);
  }
  assert.equal(pilha.length, 1, 'tag sem fechar');
  return raiz.filhos[0];
}

/** Confere o nó contra o leiaute; devolve a lista de problemas (vazia = confere). */
function conferir(no, caminho = no.nome, out = []) {
  const quadro = LEIAUTE[caminho];
  if (!quadro) { if (no.filhos.length) out.push(`${caminho}: grupo fora do quadro`); return out; }
  let i = 0;
  for (const [nomes, min, max, valor] of quadro) {
    const aceita = [].concat(nomes);
    let n = 0;
    while (i < no.filhos.length && aceita.includes(no.filhos[i].nome)) {
      const f = no.filhos[i];
      if (valor) { if (f.filhos.length || !valor(f.texto || '')) out.push(`${caminho}/${f.nome}: valor fora do formato ("${f.texto || ''}")`); }
      else if (f.nome === 'cCIB') { if (!/^[0-9A-Z]{8}$/.test(f.texto || '')) out.push(`${caminho}/cCIB: formato`); }
      else conferir(f, `${caminho}/${f.nome}`, out);
      i += 1; n += 1;
    }
    if (n < min) out.push(`${caminho}: falta ${aceita.join(' ou ')}`);
    if (n > max) out.push(`${caminho}: ${aceita.join('/')} demais (${n})`);
  }
  if (i < no.filhos.length) out.push(`${caminho}: "${no.filhos[i].nome}" fora de ordem ou fora do leiaute`);
  return out;
}

function base({ finalidade = 'Residencial', partes = [100], imovel = {}, contrato = {} } = {}) {
  const d = R.bancoVazio();
  const emps = partes.map((_, k) => R.inserir(d, 'emitentes', { nome: k ? 'JCK' : 'ANK', razao_social: k ? 'JCK LTDA' : 'ANK LTDA', cnpj: k ? '11.444.777/0001-61' : '11.222.333/0001-81',
    municipio: 'CURITIBA', ativo: true, codigo_municipio: '4106902', inscricao_municipal: '1234567', regime_simples: '1', nfse_serie: '1' }, 't'));
  const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 101', endereco: 'Av. Sete de Setembro, 1.500 - fundos', complemento: 'apto 101', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR',
    cep: '80010-000', codigo_municipio: '4106902', inscricao_iptu: '12.345.678', ...imovel }, 't');
  partes.forEach((p, k) => R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: emps[k].id, percentual: p }, 't'));
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria & Filhos <Exemplo>', inquilino_cpf: '529.982.247-25', finalidade,
    data_entrada: '2026-03-01', vigencia_inicio: '2026-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 0, multa_percentual: 10, juros_mensal_percentual: 1, conta_condominio: 'Por conta do inquilino', ...contrato }, 't');
  R.gerarCobrancas(d, '2026-12', 't');
  const cb = R.boletoDoMes(d, c.id, '2026-12');
  R.registrarPagamento(d, cb.id, '2027-01-05', null, 't', { dataPagou: '2027-01-05' });
  R.numerarFaturas(d, 't');
  return d;
}

const CASOS = {
  'residencial 100%, endereço com "fundos"': () => base(),
  'comercial 60/40 (duas empresas)': () => base({ finalidade: 'Não residencial', partes: [60, 40] }),
  'com CIB, sem endereço': () => base({ imovel: { cib: 'A3N8Z4F-Y' } }),
  'inquilino empresa (CNPJ) com nome comprido': () => base({ contrato: { inquilino_cpf: '11.222.333/0001-81', inquilino_nome: `Empresa ${'X'.repeat(200)} LTDA` } }),
};

for (const [nome, montar] of Object.entries(CASOS)) {
  test(`DPS confere com o leiaute oficial: ${nome}`, () => {
    const d = montar();
    for (const f of d.faturas) {
      f.observacoes = f.observacoes || 'Pagamento referente ao aluguel & encargos';
      const { dados, problemas } = N.dadosDaNfse(d, f, { ambiente: 'restrita' });
      assert.deepEqual(problemas, []);
      const xml = N.xmlDaDps(dados);
      const dps = arvore(xml);
      assert.equal(dps.nome, 'DPS');
      assert.match(dps.atributos, new RegExp(`versao="${N.VERSAO_DPS.replace('.', '\\.')}"`));
      assert.match(dps.filhos[0].atributos, /^ Id="DPS\d{42}"$/);
      assert.deepEqual(conferir(dps), [], xml);
    }
  });
}

test('a conferência pega a ordem errada e o tamanho passado (prova do próprio quadro)', () => {
  const d = base();
  const xml = N.xmlDaDps(N.dadosDaNfse(d, d.faturas[0], { ambiente: 'restrita' }).dados);
  const trocado = xml.replace(/(<xDescServ>[^<]*<\/xDescServ>)(<cNBS>[^<]*<\/cNBS>)/, '$2$1');
  assert.match(conferir(arvore(trocado)).join(' '), /cServ: "xDescServ" fora de ordem/);
  const comprido = xml.replace(/<xNome>[^<]*<\/xNome>/, `<xNome>${'A'.repeat(151)}</xNome>`);
  assert.match(conferir(arvore(comprido)).join(' '), /toma\/xNome: valor fora do formato/);
});

test('o cancelamento confere com o leiaute (pedRegEvento, Id de 59 posições, e101101)', () => {
  const chave = '41069022211222333000181000000000001527010000000019';
  const xml = N.xmlDoCancelamento({ ambiente: 'restrita', cnpj: '11.222.333/0001-81', chave, motivo: '1', texto: 'Valor do aluguel informado errado' });
  const ev = arvore(xml);
  assert.equal(ev.nome, 'pedRegEvento');
  const inf = ev.filhos[0];
  assert.match(inf.atributos, /^ Id="PRE\d{50}101101"$/);
  assert.equal(/Id="([^"]+)"/.exec(inf.atributos)[1].length, 59);
  assert.deepEqual(inf.filhos.map((x) => x.nome), ['tpAmb', 'verAplic', 'dhEvento', 'CNPJAutor', 'chNFSe', 'e101101']);
  assert.deepEqual(inf.filhos[5].filhos.map((x) => x.nome), ['xDesc', 'cMotivo', 'xMotivo']);
});
