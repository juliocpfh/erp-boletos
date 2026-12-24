// Kit de teste: visual da "placa azul" (24/12/2026), 1ª parte: menu e Painel. Nenhuma função sai; só os repetidos (em Boletos, os
// botões debaixo da lista e "Tela NF"; no celular, o ☰ e a busca do alto, conferidos no roteiro 36). Nada grava.
const MENU = ['Painel', 'Inquilinos', 'Reajustes', 'Boletos', 'NF', 'Banco', 'Imóveis', 'Financeiro', 'Sistema', 'Usuários'];
export default [
  {
    nome: 'Painel: menu na mesma ordem, botões, quadros, calendário e alertas com a placa do número da casa', rota: '#/', lugares: ['computador', 'nuvem', 'pc'],
    async acoes(t) {
      const itens = (await t.pagina.locator('header.topo nav a').allInnerTexts()).map((x) => x.replace(/\s*\d+$/, '').trim());
      t.conferir(itens.join('|') === MENU.join('|'), 'os 10 itens do menu, na ordem de sempre', itens.join('|'));
      const linhas = await t.pagina.locator('header.topo nav a').evaluateAll((l) => new Set(l.map((a) => a.offsetTop)).size);
      t.conferir(linhas === 1, 'menu numa linha só', `${linhas} linhas`);
      for (const alvo of ['.busca-topo input', '.conta a[href="#/minha-senha"]', '.conta [data-acao="sair"]']) t.conferir(await t.pagina.locator(`header.topo ${alvo}`).isVisible(), `topo com ${alvo}`, 'sumiu');
      const botoes = (await t.pagina.locator('main .cabecalho').first().innerText()).replace(/\s+/g, ' ');
      t.conferir(/Confirmar pagamento.*Acompanhar boletos.*Hoje/.test(botoes), 'os três botões do alto do Painel', botoes);
      t.conferir(await t.pagina.locator('.numeros .cartao').count() === 5, 'os 5 quadros de números', String(await t.pagina.locator('.numeros .cartao').count()));
      t.conferir(await t.pagina.locator('#calendario').isVisible(), 'calendário no lugar', 'sumiu');
      const linha = t.pagina.locator('#alertas .alerta.com-adiar', { hasText: 'Bruno Fiador Teste' }).first();
      t.conferir((await linha.locator('.placa').innerText()).trim() === '20', 'placa 20 no alerta do Bruno (Rua do Kit, 20)', await linha.innerText());
      const texto = await linha.innerText();
      t.conferir(['Adiar 7 dias', 'Já estou cuidando', 'Desligar'].every((x) => texto.includes(x)), 'os três botões do alerta', texto);
    },
  },
  {
    nome: 'Boletos no computador: imprimir e excluir uma vez só, em cima da lista', rota: '#/cobrancas?comp=2026-11', lugares: ['computador', 'pc'],
    async acoes(t) {
      const visiveis = (s) => t.pagina.locator(s).evaluateAll((l) => l.filter((e) => e.offsetParent).length);
      for (const s of ['main [data-acao="imprimirDemonstrativos"]', 'main [data-acao="excluirBoletosSelecionados"]', 'main a[href^="#/imprimir/demonstrativos?comp="]']) t.conferir(await visiveis(s) === 1, `um só: ${s}`, String(await visiveis(s)));
      t.conferir(await t.pagina.locator('main .botao', { hasText: 'Tela NF' }).count() === 0, 'sem o "Tela NF" repetido do menu', 'continuou');
    },
  },
  {
    nome: 'Boletos no celular: imprimir todos embaixo; marcar um boleto não esconde a barra do pé', rota: '#/cobrancas?comp=2026-11', lugares: ['celular'],
    async acoes(t) {
      t.conferir(await t.pagina.locator('.lote-pe a[href^="#/imprimir/demonstrativos"]').isVisible(), '"Imprimir todos" depois da lista', 'sumiu');
      await t.pagina.locator('input[data-boleto]').first().check();
      const lote = t.pagina.locator('.barra-lote.com-marcados');
      await lote.waitFor({ timeout: 5000 });
      const [a, b] = [await lote.boundingBox(), await t.pagina.locator('.barra-pe').boundingBox()];
      t.conferir(a && b && a.y + a.height <= b.y + 3, 'barra dos marcados em cima da barra do pé, sem cobrir', JSON.stringify([a, b]));
      await t.pagina.locator('input[data-boleto]').first().uncheck();
    },
  },
  {
    nome: 'Letra Barlow nas telas; demonstrativo com a letra de antes', rota: '#/imprimir/demonstrativos?comp=2026-11', lugares: ['computador', 'celular', 'nuvem'],
    async acoes(t) {
      const r = await t.pagina.evaluate(async () => {
        const pesos = await Promise.all([400, 500, 600, 700].map((p) => document.fonts.load(`${p} 16px Barlow`)));
        const placa = await document.fonts.load('700 16px "Barlow Condensed"');
        const letra = (s) => getComputedStyle(document.querySelector(s)).fontFamily;
        return { arquivos: [...pesos, placa].filter((l) => l.length && l.every((f) => f.status === 'loaded')).length, tela: letra('body'), doc: letra('.demonstrativo') };
      });
      t.conferir(r.arquivos === 5, 'os 5 arquivos da letra abrem', String(r.arquivos));
      t.conferir(/^"?Barlow/.test(r.tela), 'telas com a Barlow', r.tela);
      t.conferir(/^"?Segoe UI/.test(r.doc), 'demonstrativo com a letra de antes', r.doc);
    },
  },
];
