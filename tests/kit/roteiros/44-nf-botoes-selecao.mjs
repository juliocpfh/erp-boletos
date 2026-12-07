// Kit de teste: pedido do dono de 07/12/2026. Na tela NF, os botões das NFs emitidas ficam todos ao lado de "selecionar todas";
// os que repetiam a seleção embaixo da lista (imprimir todas, PDF e Excel em ZIP) saíram. "Todas em PDF" por empresa continua, em cima.

export default [
  {
    nome: 'NF: botões das emitidas ao lado de "selecionar todas", sem os repetidos embaixo', rota: '#/faturas', lugares: ['computador', 'celular', 'nuvem'], limite: 30000,
    async acoes(t) {
      const mes = await t.app((A) => ((A.E.d.faturas.find((f) => f.situacao === 'Emitida') || {}).emissao || '').slice(0, 7));
      t.conferir(!!mes, 'banco do kit com NF emitida', mes);
      await t.abrir(`#/faturas?mes=${mes}`);
      const barra = t.pagina.locator('.barra-nf', { has: t.pagina.locator('input[data-marcar-todas]:not([data-marcar-todas^="nfp"])') });
      const textos = await barra.locator('button').allInnerTexts();
      t.conferir(['Imprimir selecionadas', 'PDF das selecionadas', 'Excel das selecionadas'].every((x) => textos.some((b) => b.includes(x))) && textos.some((b) => /^Todas de .* em PDF/.test(b)),
        'botões juntos ao lado de "selecionar todas"', textos.join(' | '));
      const tudo = await t.texto();
      t.conferir(!/Imprimir todas as NFs|Baixar todas em (PDF|Excel)/.test(tudo), 'sem os botões repetidos embaixo', '');
    },
  },
];
