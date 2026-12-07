// NFS-e nacional no programa do PC (06/12/2026): a rodada da fila só assina a DPS de locação da empresa do certificado,
// devolve a resposta do governo e, na DPS repetida, aproveita a nota só se for a mesma. Sem Windows nem internet: tudo falso.
import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import { conferirAntesDeAssinar, emitir, rodadaNfse } from '../atualizador-pc/nfse.mjs';

const CNPJ = '11222333000181';
const dps = (cnpj = CNPJ, cod = '990301') => `<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infDPS Id="DPS410690221122233300018100001000000000000001"><tpAmb>2</tpAmb><prest><CNPJ>${cnpj}</CNPJ></prest><toma><CPF>52998224725</CPF></toma><serv><cServ><cTribNac>${cod}</cTribNac></cServ></serv><valores><vServPrest><vServ>2000.00</vServ></vServPrest></valores></infDPS></DPS>`;
const cert = { cnpj: '11.222.333/0001-81', nome: 'ANK', validade: '2027-12-31', pfx: 'x', senha: 'y' };
const pedido = { id: 'abc12345', tipo: 'emitir', ambiente: 'restrita', cnpj: CNPJ, titulo: 'NF 0001' };
const gz = (t) => zlib.gzipSync(Buffer.from(t)).toString('base64');
const resposta = (status, dados) => ({ status, tipo: 'application/json', corpo: Buffer.from(JSON.stringify(dados)) });
const assinar = (xml) => xml.replace('</infDPS>', '</infDPS><Signature/>');

test('confere antes de assinar: só locação, só a empresa do certificado, só o ambiente pedido', () => {
  assert.equal(conferirAntesDeAssinar(pedido, dps(), cert), 'infDPS');
  assert.throws(() => conferirAntesDeAssinar(pedido, dps('11444777000161'), cert), /empresa/);
  assert.throws(() => conferirAntesDeAssinar(pedido, dps(CNPJ, '010101'), cert), /99\.03\.01/);
  assert.throws(() => conferirAntesDeAssinar({ ...pedido, ambiente: 'producao' }, dps(), cert), /ambiente/);
  assert.throws(() => conferirAntesDeAssinar({ ...pedido, cnpj: '11444777000161' }, dps(), cert), /certificado/);
});

test('repetida: aproveita a nota se for a mesma; se o número já foi de outra nota, avisa', () => {
  const chave = '4106902211222333000181000000000000127010000000019A'.slice(0, 50);
  const nota = (vServ) => `<NFSe><infNFSe Id="NFS${chave}"><nNFSe>9</nNFSe>${dps().replace('2000.00', vServ)}</infNFSe></NFSe>`;
  const chamar = (vServ) => (c, { url, metodo }) => (metodo === 'POST' ? resposta(400, { erros: [{ Codigo: 'E0014', Descricao: 'DPS já utilizada' }] })
    : url.includes('/dps/') ? resposta(200, { chaveAcesso: chave }) : url.includes('/danfse/') ? resposta(404, {}) : resposta(200, { nfseXmlGZipB64: gz(nota(vServ)) }));
  const ok = emitir(pedido, dps(), cert, { assinar, chamar: chamar('2000.00') });
  assert.equal(ok.ok, true);
  assert.equal(ok.ja_existia, true);
  assert.equal(ok.numero, '9');
  const outra = emitir(pedido, dps(), cert, { assinar, chamar: chamar('1500.00') });
  assert.equal(outra.ok, false);
  assert.equal(outra.numero_usado, true);
});

test('rodada: sem certificado não vai à internet; com ele, manda e devolve o resultado à nuvem', async () => {
  const chamadas = [];
  const nada = await rodadaNfse({ site: 'https://x', cracha: 'c' }, [], { buscar: async (u) => { chamadas.push(u); return new Response('{}'); } });
  assert.deepEqual(nada, { feitos: 0, erros: [] });
  assert.equal(chamadas.length, 0);
  const enviados = [];
  const buscar = async (url, op = {}) => {
    chamadas.push(`${op.method || 'GET'} ${url}`);
    if (url.endsWith('/api/aparelho/nfse')) { assert.equal(op.headers['X-Certificados'], CNPJ); return Response.json({ pendentes: [pedido, { ...pedido, id: 'outra000', cnpj: '11444777000161' }] }); }
    if (url.endsWith('/pedido.xml')) return new Response(dps());
    if (url.endsWith('/resultado')) { enviados.push(JSON.parse(op.body)); return Response.json({ ok: true }); }
    return new Response('{}', { status: 404 });
  };
  const r = await rodadaNfse({ site: 'https://x', cracha: 'c' }, [cert], { buscar, hoje: '2027-01-06', emitirFn: () => ({ ok: true, chave_acesso: 'K' }) });
  assert.deepEqual(r, { feitos: 1, erros: [] });
  assert.deepEqual(enviados, [{ ok: true, chave_acesso: 'K' }]);
  assert.ok(!chamadas.some((c) => c.includes('outra000')), 'pedido de outra empresa nem é baixado');
  // certificado vencido: não manda, avisa a nuvem
  const erros = [];
  const r2 = await rodadaNfse({ site: 'https://x', cracha: 'c' }, [{ ...cert, validade: '2026-12-31' }], { hoje: '2027-01-06', emitirFn: () => assert.fail('não manda'),
    buscar: async (url, op = {}) => { if (url.endsWith('/erro')) { erros.push(JSON.parse(op.body).mensagem); return Response.json({ ok: true }); } return buscar(url, op); } });
  assert.equal(r2.feitos, 0);
  assert.match(erros[0], /venceu/);
});
