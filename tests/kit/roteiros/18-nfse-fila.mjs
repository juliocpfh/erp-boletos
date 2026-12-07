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
        // pacote 100mil (06/12): o código do pedido é dado pelo site e fica na NF; o número da DPS é contador na nuvem
        const nf = await t.pagina.evaluate(async (id) => { const A = await import('/js/app.js'); const f = A.E.d.faturas.find((x) => x.id === id); return { n: f.nfse_teste, contador: A.E.d.nfse_numeros }; }, t.ids.nfBruno);
        t.conferir(nf.n && nf.n.pedido_id === fila[0].id && nf.n.id_dps === fila[0].id_dps, 'a NF guarda o código do pedido da fila', JSON.stringify(nf).slice(0, 300));
        t.conferir(Object.values(nf.contador || {}).includes(nf.n && nf.n.numero_dps), 'o contador da DPS na nuvem tem o número usado', JSON.stringify(nf.contador));
        // a resposta da nuvem se perdeu e o site repete o mesmo pedido (mesmo código): a nuvem devolve o que já tem, sem outro
        const outro = await t.pagina.evaluate(async (p) => { const r = await fetch('api/nfse', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sistema': 'imoveis' }, body: JSON.stringify({ id: p.id, tipo: 'emitir', ambiente: 'restrita', cnpj: p.cnpj, fatura_id: p.fatura_id, titulo: 'repetido', xml: '<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infDPS Id="x"><prest><CNPJ>' + p.cnpj + '</CNPJ></prest><cTribNac>990301</cTribNac></infDPS></DPS>' }) }); return { status: r.status, dados: await r.json() }; }, fila[0]);
        t.conferir(outro.status === 200 && outro.dados.repetido === true && outro.dados.pedido.id === fila[0].id, 'repetir o mesmo pedido (resposta perdida) não cria outro', JSON.stringify(outro).slice(0, 300));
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
