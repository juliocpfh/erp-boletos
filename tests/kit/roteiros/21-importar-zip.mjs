// Kit de teste: Importar ZIP (pacote de 06/12/2026, A5). Antes, qualquer arquivo de dados passava, até {}, e trocava os dados da
// pasta por um banco vazio. Em Sistema → Importar ZIP: o ZIP com {} é recusado ("não é uma exportação deste sistema") e o ZIP de
// verdade sem nenhum contrato nem imóvel pergunta antes ("Importar um ZIP vazio?"); "Cancelar" não importa nada (o banco do kit
// fica como estava). Só onde a importação existe (pasta no computador; na nuvem não há "Importar ZIP").
import zlib from 'node:zlib';

/** ZIP mínimo (sem compactar) com um arquivo só. */
function zipCom(nome, texto) {
  const dados = Buffer.from(texto, 'utf8'); const n = Buffer.from(nome, 'utf8');
  const crc = zlib.crc32(dados);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(dados.length, 18); local.writeUInt32LE(dados.length, 22); local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(dados.length, 20); central.writeUInt32LE(dados.length, 24); central.writeUInt16LE(n.length, 28);
  const fim = Buffer.alloc(22); fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(1, 8); fim.writeUInt16LE(1, 10);
  fim.writeUInt32LE(46 + n.length, 12); fim.writeUInt32LE(30 + n.length + dados.length, 16);
  return Buffer.concat([local, n, dados, central, n, fim]);
}

async function importar(t, nome, texto) {
  await t.pagina.setInputFiles('form[data-form="importar"] input[name=zip]', { name: nome, mimeType: 'application/zip', buffer: zipCom('imoveis-dados.json', texto) });
  await t.pagina.locator('form[data-form="importar"] input[name=confirmo]').check();
  await t.clicar('form[data-form="importar"] button');
}

export default [
  {
    nome: 'Importar ZIP: recusa o que não é exportação e pergunta antes do ZIP vazio', rota: '#/dados', lugares: ['computador', 'celular'], limite: 60000,
    async acoes(t) {
      await t.esperarTexto('Importar ZIP');
      const contratos = await t.app((A) => A.E.d.contratos.length);
      await importar(t, 'qualquer.zip', '{}');
      await t.esperarTexto('O ZIP não é uma exportação deste sistema');
      await t.clicar('dialog[open] button');
      await importar(t, 'vazio.zip', JSON.stringify({ formato: 'imoveis-v1', contratos: [], imoveis: [] }));
      await t.esperarTexto('não tem nenhum contrato nem imóvel');
      t.conferir((await t.texto()).includes(`esta pasta tem ${contratos} contrato(s)`), `a pergunta diz que a pasta tem ${contratos} contratos`, (await t.texto()).slice(0, 300));
      await t.clicar('dialog[open] button[data-nao]');
      await t.esperarTexto('Nada foi importado.');
      t.conferir(await t.app((A) => A.E.d.contratos.length) === contratos, 'os dados da pasta ficaram como estavam', 'mudaram');
    },
  },
];
