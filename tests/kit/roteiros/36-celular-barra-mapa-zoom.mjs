// Kit de teste: melhorias do celular do "Pacote melhorias 100mil" (07/12/2026). Barra de botões no pé (só no celular: Painel ·
// Boletos · Inquilinos · Buscar · Mais; o ☰ e a busca do alto saíram em 24/12/2026, eram repetidos), telefone que liga e endereço que abre no mapa (página do inquilino e do
// imóvel) e os botões − e + do visualizador de PDF. Nada grava.
export default [
  {
    nome: 'Celular: barra no pé com Painel, Boletos, Inquilinos, Buscar e Mais', rota: '#/', lugares: ['celular'],
    async acoes(t) {
      const barra = t.pagina.locator('.barra-pe');
      t.conferir(await barra.isVisible(), 'barra no pé visível', 'escondida');
      const textos = (await barra.innerText()).replace(/\s+/g, ' ');
      t.conferir(/Painel.*Boletos.*Inquilinos.*Buscar.*Mais/.test(textos), 'os cinco botões, em ordem', textos);
      t.conferir(await t.pagina.locator('.menu-botao').count() === 0 && !(await t.pagina.locator('.busca-topo').isVisible()), 'sem ☰ e sem busca repetidos no alto', 'apareceram');
      const presa = await barra.evaluate((el) => { const r = el.getBoundingClientRect(); return Math.abs(r.bottom - window.innerHeight) < 2; });
      t.conferir(presa, 'barra presa no pé da tela', 'fora do pé');
      t.conferir(await barra.locator('a[href="#/"]').evaluate((a) => a.classList.contains('ativo')), 'Painel aceso no Painel', 'não aceso');
      await barra.locator('a[href="#/cobrancas"]').click();
      await t.esperarTexto('Boletos');
      t.conferir(/#\/cobrancas/.test(t.pagina.url()), 'Boletos abre a lista de boletos', t.pagina.url());
      t.conferir(await t.pagina.locator('.barra-pe a[href="#/cobrancas"]').evaluate((a) => a.classList.contains('ativo')), 'Boletos aceso', 'não aceso');
      await t.pagina.locator('.barra-pe [data-pe=mais]').click();
      t.conferir(await t.pagina.locator('header.topo nav').isVisible(), '"Mais" abre o menu do alto', 'menu fechado');
      t.conferir(await t.pagina.locator('header.topo nav a[href="#/faturas"]').isVisible(), 'menu com as outras telas (NF)', 'sem NF');
      t.conferir(await t.pagina.locator('header.topo .conta a[href="#/minha-senha"]').isVisible() && await t.pagina.locator('header.topo [data-acao="sair"]').isVisible(), '"Mais" tem Trocar senha e Sair', 'faltou');
      await t.pagina.locator('.barra-pe [data-pe=mais]').click();
      t.conferir(!(await t.pagina.locator('header.topo nav').isVisible()), 'tocar de novo fecha o menu', 'continuou aberto');
      await t.pagina.locator('.barra-pe [data-pe=buscar]').click();
      const foco = await t.pagina.evaluate(() => document.activeElement?.closest?.('.busca-topo') != null);
      t.conferir(foco, '"Buscar" põe o cursor na busca do topo', 'sem o cursor na busca');
      t.conferir(!(await t.pagina.locator('.barra-pe').isVisible()), 'digitando, a barra sai da frente do teclado', 'continuou visível');
    },
  },
  {
    nome: 'Computador: sem a barra do pé', rota: '#/', lugares: ['computador'],
    async acoes(t) {
      t.conferir(!(await t.pagina.locator('.barra-pe').isVisible()), 'barra do pé escondida no computador', 'apareceu');
    },
  },
  {
    nome: 'Inquilino: telefone liga e endereço abre no mapa (Bruno)', rota: (k) => `#/contrato/${k.ids.bruno}`, lugares: ['computador', 'celular', 'nuvem'],
    async acoes(t) {
      const tel = t.pagina.locator('a.tel-link[href="tel:+5541999990000"]').first();
      t.conferir(await tel.count() > 0 && (await tel.innerText()).includes('(41) 99999-0000'), 'telefone do inquilino com link de ligar', 'sem o link');
      const mapa = t.pagina.locator('.endereco a.mapa-link').first();
      const href = await mapa.getAttribute('href').catch(() => '');
      t.conferir(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Rua%20do%20Kit/.test(href || ''), 'endereço do imóvel abre no mapa', href || 'sem o link');
      t.conferir(await mapa.getAttribute('target') === '_blank', 'mapa abre fora do sistema', String(await mapa.getAttribute('target')));
    },
  },
  {
    nome: 'Imóvel: endereço abre no mapa', rota: (k) => `#/contrato/${k.ids.bruno}`, lugares: ['computador', 'celular'],
    async acoes(t) {
      await t.pagina.locator('main a[href^="#/imovel/"]').first().click();
      await t.pagina.locator('.endereco a.mapa-link').first().waitFor({ timeout: 10000 });
      const href = await t.pagina.locator('.endereco a.mapa-link').first().getAttribute('href');
      t.conferir(/query=Rua%20do%20Kit.*Curitiba%2FPR/.test(href || ''), 'endereço completo vai ao mapa', href || 'sem o link');
    },
  },
  {
    nome: 'Visualizador de PDF: + aumenta e − diminui, com a página desenhada de novo', rota: '#/', lugares: ['celular'], limite: 60000,
    async acoes(t) {
      await t.app(async (A) => {
        const J = await A.jsPdf(); const doc = new J(); doc.text('Kit: letra pequena da matrícula', 10, 10);
        const V = await import('/js/visualizador.js');
        V.visualizar(doc.output('blob'), 'kit-zoom.pdf', 'application/pdf', () => {});
      });
      await t.pagina.locator('.vis-pagina canvas').first().waitFor({ timeout: 15000 });
      const medida = () => t.pagina.evaluate(() => { const p = document.querySelector('.vis-pagina'); const c = p.querySelector('canvas');
        return { w: p.getBoundingClientRect().width, h: p.getBoundingClientRect().height, tela: c ? c.width : 0, tamanho: document.querySelector('.vis-tamanho').textContent }; });
      const antes = await medida();
      t.conferir(antes.tamanho === '100%' && await t.pagina.locator('.visualizador [data-vis=menos]').isDisabled(), 'começa em 100%, sem diminuir', JSON.stringify(antes));
      await t.pagina.locator('.visualizador [data-vis=mais]').click();
      await t.pagina.locator('.vis-pagina canvas').first().waitFor({ timeout: 15000 });
      await t.pagina.waitForTimeout(300);
      const maior = await medida();
      t.conferir(maior.tamanho === '150%' && Math.abs(maior.w / antes.w - 1.5) < 0.05 && Math.abs(maior.h / maior.w - antes.h / antes.w) < 0.03,
        '150%: folha 1,5 vez mais larga, mesma proporção', JSON.stringify({ antes, maior }));
      t.conferir(maior.tela > antes.tela, 'imagem desenhada de novo com mais pontos (letra nítida)', `${antes.tela} → ${maior.tela}`);
      const rola = await t.pagina.evaluate(() => { const c = document.querySelector('.vis-corpo'); return c.scrollWidth > c.clientWidth; });
      t.conferir(rola, 'ampliada, a página rola para o lado', 'não rola');
      await t.pagina.locator('.visualizador [data-vis=menos]').click();
      await t.pagina.waitForTimeout(300);
      const volta = await medida();
      t.conferir(volta.tamanho === '100%' && Math.abs(volta.w - antes.w) < 2, '− volta ao tamanho da tela', JSON.stringify(volta));
      await t.pagina.locator('.visualizador [data-vis=fechar]').click();
    },
  },
];
