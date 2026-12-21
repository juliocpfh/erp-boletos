// NFS-e nacional (decisão do dono de 06/12/2026): montagem da DPS a partir da NF, número que nunca se repete, conferência dos
// cadastros, cancelamento e leitura da nota autorizada. Dados fictícios.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as N from '../docs/js/nfse.js';
import * as R from '../docs/js/regras.js';
import { mesmaNota } from '../atualizador-pc/nfse.mjs';

const AGORA = new Date('2027-01-06T13:30:00Z'); // 10h30 em Brasília

function base({ finalidade = 'Residencial', partes = [100], imovel = {}, empresa = {} } = {}) {
  const d = R.bancoVazio();
  const emps = partes.map((_, i) => R.inserir(d, 'emitentes', { nome: i ? 'JCK' : 'ANK', razao_social: i ? 'JCK LTDA' : 'ANK LTDA', cnpj: i ? '11.444.777/0001-61' : '11.222.333/0001-81',
    municipio: 'CURITIBA', ativo: true, codigo_municipio: '4106902', inscricao_municipal: '1234567', regime_simples: '1', nfse_serie: '1', ...empresa }, 't'));
  const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: 'Apto 101', endereco: 'Rua das Flores, 100', complemento: 'apto 101', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR',
    cep: '80010-000', codigo_municipio: '4106902', inscricao_iptu: '12.345.678', ...imovel }, 't');
  partes.forEach((p, k) => R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: emps[k].id, percentual: p }, 't'));
  const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: 'Maria Exemplo', inquilino_cpf: '529.982.247-25', finalidade,
    data_entrada: '2026-03-01', vigencia_inicio: '2026-03-01', aluguel_inicial: 200000, dia_vencimento: 10, cobranca_mes_seguinte: true,
    desconto_pontualidade_percentual: 0, multa_percentual: 10, juros_mensal_percentual: 1, conta_condominio: 'Por conta do inquilino' }, 't');
  R.gerarCobrancas(d, '2026-12', 't');
  const cb = R.boletoDoMes(d, c.id, '2026-12');
  R.registrarPagamento(d, cb.id, '2027-01-05', null, 't', { dataPagou: '2027-01-05' });
  R.numerarFaturas(d, 't');
  return { d, cb, emps };
}

test('DPS da locação residencial: Id, ordem das tags, valores e o redutor social', () => {
  const { d } = base();
  const f = d.faturas[0];
  const { dados, problemas } = N.dadosDaNfse(d, f, { ambiente: 'restrita', agora: AGORA });
  assert.deepEqual(problemas, []);
  assert.equal(dados.id, 'DPS410690221122233300018100001000000000000001');
  assert.equal(dados.id.length, 45);
  assert.equal(dados.dhEmi, '2027-01-06T10:30:00-03:00');
  assert.equal(dados.dCompet, '2027-01-05');
  assert.equal(dados.vServ, f.valor);
  assert.equal(dados.classificacao.classe, '210003');
  assert.equal(dados.redutor, Math.min(60000, f.valor));
  const xml = N.xmlDaDps(dados);
  assert.match(xml, /^<DPS xmlns="http:\/\/www\.sped\.fazenda\.gov\.br\/nfse" versao="1\.01"><infDPS Id="DPS4106902/);
  const ordem = ['tpAmb', 'dhEmi', 'verAplic', 'serie', 'nDPS', 'dCompet', 'tpEmit', 'finNFSe', 'cLocEmi', 'prest', 'toma', 'indDest', 'serv', 'valores', 'IBSCBS'];
  const pos = ordem.map((t) => xml.indexOf(`<${t}>`));
  assert.deepEqual([...pos].sort((a, b) => a - b), pos, 'tags na ordem do leiaute');
  assert.ok(pos.every((p) => p > 0));
  assert.match(xml, /<toma><CPF>52998224725<\/CPF><xNome>Maria Exemplo<\/xNome><\/toma>/);
  assert.match(xml, /<cTribNac>990301<\/cTribNac><xDescServ>[^<]+<\/xDescServ><cNBS>110021000<\/cNBS><cIntContrib>CONTRATO-\d+<\/cIntContrib><\/cServ>/);
  assert.match(xml, new RegExp(`<vServ>${(f.valor / 100).toFixed(2)}</vServ>`));
  assert.match(xml, /<gLocacao><pCopropriedade>100\.00<\/pCopropriedade>/);
  assert.match(xml, /<end><CEP>80010000<\/CEP><xLgr>Rua das Flores<\/xLgr><nro>100<\/nro><xCpl>apto 101<\/xCpl><xBairro>Centro<\/xBairro><\/end>/);
  assert.match(xml, /<tpAjusteBCLocImoveis>04<\/tpAjusteBCLocImoveis><vAjusteBCLocImoveis>600\.00<\/vAjusteBCLocImoveis>/);
  assert.match(xml, /<CST>210<\/CST><cClassTrib>210003<\/cClassTrib>/);
  assert.ok(!/<Signature/.test(xml) && !/>\s+</.test(xml), 'sem assinatura e sem espaços entre as tags');
  assert.match(xml, /<tpAmb>2<\/tpAmb>/);
  // o PC confere a mesma DPS antes de assinar (nota devolvida igual = mesma nota)
  assert.ok(mesmaNota(xml, `<NFSe>${xml}</NFSe>`));
});

test('não residencial e duas empresas: 60% e 40% do mesmo aluguel, sem redutor', () => {
  const { d } = base({ finalidade: 'Não residencial', partes: [60, 40] });
  const [a, b] = d.faturas;
  const da = N.dadosDaNfse(d, a, { ambiente: 'producao', agora: AGORA }).dados;
  const db = N.dadosDaNfse(d, b, { ambiente: 'producao', agora: AGORA }).dados;
  assert.equal(da.vTotOper, a.valor + b.valor);
  assert.equal(da.pCopropriedade, 60);
  assert.equal(db.pCopropriedade, 40);
  assert.equal(da.redutor, 0);
  assert.equal(da.classificacao.classe, '200027');
  assert.equal(da.nbs, '110022000');
  assert.match(N.xmlDaDps(db), /<prest><CNPJ>11444777000161<\/CNPJ>/);
  assert.match(N.xmlDaDps(da), /<tpAmb>1<\/tpAmb>/);
  // estimativa: base × 10,4% × 30% (redução de 70%; alíquota de referência de 10,5% do Senado, Resolução 61/2026)
  assert.equal(da.estimativa.base, a.valor);
  assert.equal(da.estimativa.cbs, Math.round(a.valor * 0.104 * 0.3));
});

test('cadastro incompleto: diz o que falta e onde corrigir', () => {
  const { d } = base({ imovel: { codigo_municipio: '', cep: '' }, empresa: { codigo_municipio: '', regime_simples: '3' } });
  const { problemas } = N.dadosDaNfse(d, d.faturas[0], { agora: AGORA });
  assert.ok(problemas.some((p) => /código IBGE do município da sede/.test(p)));
  assert.ok(problemas.some((p) => /Imóvel Apto 101: falta o código IBGE/.test(p)));
  assert.ok(problemas.some((p) => /falta o CEP/.test(p)));
  assert.ok(problemas.some((p) => /Simples/.test(p)));
});

test('com CIB, o imóvel vai pelo cadastro imobiliário, sem endereço', () => {
  const { d } = base({ imovel: { cib: 'ab12cd3-v' } });
  const xml = N.xmlDaDps(N.dadosDaNfse(d, d.faturas[0], { agora: AGORA }).dados);
  assert.match(xml, /<cCIB>AB12CD3V<\/cCIB>/);
  assert.ok(!xml.includes('<end>'));
});

test('número da DPS: nunca volta, nem com a NF apagada; cada empresa, ambiente e série tem o seu', () => {
  const { d, emps } = base();
  const f = d.faturas[0];
  assert.equal(N.proximoNumeroDps(d, emps[0].id, 'restrita', '1'), 1);
  f.nfse_teste = { situacao: 'rejeitada', serie: '1', numero_dps: 7 };
  assert.equal(N.proximoNumeroDps(d, emps[0].id, 'restrita', '1'), 8);
  N.guardarNumeroDps(d, emps[0].id, 'restrita', '1', 7);
  d.faturas = [];
  assert.equal(N.proximoNumeroDps(d, emps[0].id, 'restrita', '1'), 8);
  assert.equal(N.proximoNumeroDps(d, emps[0].id, 'producao', '1'), 1);
  N.guardarNumeroDps(d, emps[0].id, 'restrita', '1', 3); // nunca diminui
  assert.equal(N.proximoNumeroDps(d, emps[0].id, 'restrita', '1'), 8);
});

test('NFS-e de verdade autorizada trava cancelar ou desfazer a NF; a do teste não', () => {
  const { d } = base();
  const f = d.faturas[0];
  f.nfse_teste = { situacao: 'autorizada', numero: '1' };
  assert.ok(!R.nfseVale(f));
  f.nfse = { situacao: 'autorizada', numero: '15' };
  assert.ok(R.nfseVale(f));
  assert.throws(() => R.cancelarNumero(d, f.numero, 't'), /cancele a NFS-e/);
  f.nfse.situacao = 'cancelada';
  assert.ok(!R.nfseVale(f));
});

test('rua e número; texto do XML escapado', () => {
  assert.deepEqual(N.ruaENumero('Rua das Flores, 100'), { rua: 'Rua das Flores', numero: '100', resto: '', certo: true });
  assert.deepEqual(N.ruaENumero('Av. Brasil, 1.500, fundos'), { rua: 'Av. Brasil', numero: '1500', resto: 'fundos', certo: true });
  assert.deepEqual(N.ruaENumero('Rua Sem Número'), { rua: 'Rua Sem Número', numero: 'S/N', resto: '', certo: false });
  assert.equal(N.textoXml(' A & B <c>  d\n', 100), 'A &amp; B &lt;c&gt; d');
});

test('cancelamento: Id PRE + chave + 101101, motivo e justificativa de 15 letras', () => {
  const chave = '4106902211222333000181000000000000127010000000019A'.slice(0, 50);
  const xml = N.xmlDoCancelamento({ ambiente: 'producao', cnpj: '11.222.333/0001-81', chave, motivo: '1', texto: 'Valor do aluguel informado errado', agora: AGORA });
  assert.match(xml, new RegExp(`<infPedReg Id="PRE${chave}101101"><tpAmb>1</tpAmb>`));
  assert.match(xml, /<CNPJAutor>11222333000181<\/CNPJAutor>/);
  assert.match(xml, /<e101101><xDesc>Cancelamento de NFS-e<\/xDesc><cMotivo>1<\/cMotivo><xMotivo>Valor do aluguel informado errado<\/xMotivo><\/e101101>/);
  assert.throws(() => N.xmlDoCancelamento({ ambiente: 'producao', cnpj: '1', chave, motivo: '1', texto: 'curto', agora: AGORA }), /15 letras/);
  assert.throws(() => N.xmlDoCancelamento({ ambiente: 'producao', cnpj: '1', chave: 'x', motivo: '1', texto: 'Valor do aluguel informado errado' }), /Chave/);
});

test('lê a nota autorizada: número, chave e os impostos calculados pelo governo', () => {
  const chave = '41069022211222333000181000000000001527010000000019';
  const xml = `<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infNFSe Id="NFS${chave}"><xLocEmi>Curitiba</xLocEmi><nNFSe>15</nNFSe><dhProc>2027-01-06T10:31:02-03:00</dhProc>
    <emit><CNPJ>11222333000181</CNPJ><xNome>ANK LTDA</xNome></emit><valores><vLiq>2000.00</vLiq></valores>
    <IBSCBS><valores><vBC>1400.00</vBC></valores><totCIBS><vTotNF>2047.88</vTotNF><gIBS><vIBSTot>1.40</vIBSTot><gIBSUFTot><vIBSUF>0.70</vIBSUF></gIBSUFTot><gIBSMunTot><vIBSMun>0.70</vIBSMun></gIBSMunTot></gIBS><gCBS><vCBS>46.48</vCBS></gCBS></totCIBS></IBSCBS>
    <DPS><infDPS><dCompet>2027-01-05</dCompet><toma><CPF>52998224725</CPF><xNome>Maria Exemplo</xNome></toma><serv><cServ><xDescServ>Aluguel &amp; condomínio</xDescServ></cServ></serv><valores><vServPrest><vServ>2000.00</vServ></vServPrest></valores></infDPS></DPS></infNFSe></NFSe>`;
  const n = N.lerNotaAutorizada(xml);
  assert.equal(n.chave, chave);
  assert.equal(n.numero, '15');
  assert.equal(n.prestador.nome, 'ANK LTDA');
  assert.equal(n.tomador.documento, '52998224725');
  assert.equal(n.descricao, 'Aluguel & condomínio');
  assert.equal(n.valor, 200000);
  assert.equal(n.base, 140000);
  assert.equal(n.cbs, 4648);
  assert.equal(n.ibs_uf, 70);
  assert.equal(n.total, 204788);
});
