// Kit de teste: NFS-e nacional, melhorias do pacote 100mil (07/12/2026). Com a emissão desligada: a prévia da NF de Bruno (pago
// em 10/10/2026) avisa que a nota nacional vale só para pagamentos desde 01/01/2027; a página das NFS-e mostra as notas do mês
// (outubro/2026) e o imóvel ganhou "Rua/Número para a nota nacional", já preenchidos a partir do endereço ("Rua do Kit, 20").
// Na nuvem, com a emissão ligada: o aviso do programa do PC (ainda não olhou a fila) e "Emitir as NFS-e do mês", que põe a nota
// na fila; no fim tira da fila e volta tudo como estava. Nada vai ao governo.
const regra = (t, liga) => t.pagina.evaluate(async (l) => {
  const A = await import('/js/app.js');
  await A.alterar((db) => A.R.salvarRegrasSistema(db, { ...A.R.regrasDe(db), nfse_nacional: l }, 'kit', 'Kit: NFS-e', 'nfse_nacional'));
}, liga);

export default [
  {
    nome: 'NFS-e: prévia avisa o pagamento de 2026 (teste do governo)', rota: (k) => `#/nfse?id=${k.ids.nfBruno}`,
    espera: ['Para conferir:', 'a NFS-e nacional da locação vale para os pagamentos a partir de 01/01/2027', 'Rua do Kit, 20'],
    naoEspera: ['Falta acertar antes de emitir'],
  },
  {
    nome: 'NFS-e: notas do mês (outubro/2026), desligada', rota: '#/nfse?mes=2026-10',
    espera: ['Notas do mês', '10/2026', 'Bruno Fiador Teste', '1 nota pronta para emitir quando a emissão estiver ligada'],
    naoEspera: ['Emitir as 1 NFS-e do mês'],
  },
  {
    nome: 'Imóvel: rua e número para a nota nacional, vindos do endereço', rota: (k) => `#/nfse?id=${k.ids.nfBruno}`,
    // A versão PC é um arquivo só (sem /js/app.js para importar): fica de fora.
    lugares: ['computador', 'celular', 'nuvem'],
    async acoes(t) {
      const id = await t.pagina.evaluate(async (nf) => { const A = await import('/js/app.js'); const f = A.E.d.faturas.find((x) => x.id === nf); const cb = A.E.d.cobrancas.find((x) => x.id === f.origem_id); return A.E.d.contratos.find((c) => c.id === cb.contrato_id).imovel_id; }, t.ids.nfBruno);
      await t.abrir(`#/editar/imoveis/${id}`);
      await t.esperarTexto('Rua para a nota nacional');
      const v = await t.pagina.evaluate(() => [document.querySelector('[name=nfse_rua]')?.value, document.querySelector('[name=nfse_numero]')?.value]);
      t.conferir(v[0] === 'Rua do Kit' && v[1] === '20', 'rua e número vieram do endereço', JSON.stringify(v));
    },
  },
  {
    nome: 'NFS-e: emitir as notas do mês e aviso do programa do PC (nuvem)', rota: '#/nfse?mes=2026-10', lugares: ['nuvem'], limite: 90000,
    async acoes(t) {
      await regra(t, true);
      try {
        await t.abrir('#/nfse?mes=2026-10');
        await t.esperarTexto('O programa do PC (o que guarda o certificado digital) ainda não olhou a fila');
        await t.clicar('[data-acao=emitirNfseDoMes]');
        await t.pagina.locator('dialog[open]').last().locator('button[value="sim"]').click();
        await t.esperarTexto('1 nota foi para a fila');
        const fila = await t.pagina.evaluate(async () => (await (await fetch('api/nfse', { cache: 'no-store' })).json()).pedidos);
        t.conferir(fila.length === 1 && fila[0].situacao === 'pendente' && fila[0].fatura_id === t.ids.nfBruno, 'a nota do mês está na fila da nuvem', JSON.stringify(fila).slice(0, 300));
        const nf = await t.pagina.evaluate(async (id) => { const A = await import('/js/app.js'); return { n: A.E.d.faturas.find((x) => x.id === id).nfse_teste, contador: A.E.d.nfse_numeros }; }, t.ids.nfBruno);
        t.conferir(nf.n && nf.n.situacao === 'na_fila' && Object.keys(nf.contador || {}).some((k) => /^\d{14}:restrita:1$/.test(k)), 'NF na fila e contador da DPS pelo CNPJ', JSON.stringify(nf).slice(0, 300));
        const del = await t.pagina.evaluate(async (id) => (await fetch(`api/nfse/${id}`, { method: 'DELETE', headers: { 'X-Sistema': 'imoveis' } })).status, fila[0].id);
        t.conferir(del === 200, 'tirado da fila (o PC ainda não buscou)', String(del));
      } finally {
        await t.pagina.evaluate(async (id) => { const A = await import('/js/app.js'); await A.alterar((db) => A.R.atualizar(db, 'faturas', id, { nfse_teste: null }, 'kit', 'Kit: volta a NF')); }, t.ids.nfBruno);
        await regra(t, false);
      }
    },
  },
];
