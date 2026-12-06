// Kit de teste: NFS-e nacional na nuvem (06/12/2026). Liga a regra (teste do governo), pede a nota da NF de Bruno: vai para a fila
// da nuvem e a NF fica "na fila do programa do PC"; "Tirar da fila" tira (o PC ainda não buscou). Sem o programa do PC, nada vai
// ao governo. No fim volta a regra e a NF como estavam.
const regra = (t, liga) => t.pagina.evaluate(async (l) => {
  const A = await import('/js/app.js');
  await A.alterar((db) => A.R.salvarRegrasSistema(db, { ...A.R.regrasDe(db), nfse_nacional: l }, 'kit', 'Kit: NFS-e', 'nfse_nacional'));
}, liga);

export default [
  {
    nome: 'NFS-e nacional: pedir e tirar da fila (nuvem)', rota: (k) => `#/nfse?id=${k.ids.nfBruno}`, lugares: ['nuvem'], limite: 90000,
    async acoes(t) {
      await regra(t, true);
      try {
        await t.abrir(`#/nfse?id=${t.ids.nfBruno}`);
        await t.esperarTexto('Emissão ligada, no teste do governo');
        await t.clicar('[data-acao=pedirNfse]');
        await t.pagina.locator('dialog[open]').last().locator('button[value="sim"]').click();
        await t.esperarTexto('NFS-e na fila do programa do PC');
        const fila = await t.pagina.evaluate(async () => (await (await fetch('api/nfse', { cache: 'no-store' })).json()).pedidos);
        t.conferir(fila.length === 1 && fila[0].tipo === 'emitir' && fila[0].ambiente === 'restrita' && fila[0].situacao === 'pendente', 'o pedido está na fila da nuvem', JSON.stringify(fila).slice(0, 300));
        await t.clicar('[data-acao=tirarNfseDaFila]');
        await t.pagina.locator('dialog[open]').last().locator('button[value="sim"]').click();
        await t.esperarTexto('Tirada da fila antes de ir ao governo.');
        const depois = await t.pagina.evaluate(async () => (await (await fetch('api/nfse', { cache: 'no-store' })).json()).pedidos);
        t.conferir(depois.length === 0, 'saiu da fila da nuvem', JSON.stringify(depois).slice(0, 300));
      } finally {
        await t.pagina.evaluate(async (id) => { const A = await import('/js/app.js'); await A.alterar((db) => A.R.atualizar(db, 'faturas', id, { nfse_teste: null }, 'kit', 'Kit: volta a NF')); }, t.ids.nfBruno);
        await regra(t, false);
      }
    },
  },
];
