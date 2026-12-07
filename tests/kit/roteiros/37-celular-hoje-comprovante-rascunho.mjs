// Kit de teste: melhorias do celular de 07/12/2026 (pacote 100mil, lote celular 2).
// 33: tela "Hoje" (#/hoje, botão "Hoje" no Painel) com quem vence hoje, quem atrasou e a saída marcada para hoje (Helena;
//     os atrasados mudam com os roteiros anteriores, que registram pagamentos: confere só o título).
// 32: comprovante recebido pelo Compartilhar (#/comprovante-recebido): sem arquivo, explica; com o arquivo (posto no cache como
//     o sw.js faria), procura o boleto pelo valor, "É este" anexa ao boleto e abre o pagamento (nada é registrado sozinho);
//     "Tirar" devolve o banco do kit como estava.
// 40: rascunho do formulário de solicitação: o que foi digitado volta depois de o aplicativo ser fechado (recarregar sem salvar)
//     e "Descartar e começar de novo" o apaga.
// (31, Compartilhar PDF, e 39, anexos sem internet no celular, dependem do celular de verdade: ficam para o olhar humano e
// para tests/melhorias-celular2.test.mjs.)
const SO_HTTP = ['computador', 'celular', 'nuvem']; // a versão PC (file:) não tem o cache do Compartilhar nem recarrega com login

/** Põe um arquivo no lugar em que o sw.js deixa o que chega pelo Compartilhar. */
async function porArquivoCompartilhado(pagina) {
  await pagina.evaluate(async () => {
    const c = await caches.open('imoveis-compartilhado');
    await c.put(new URL('__compartilhado', document.baseURI).href, new Response(new Blob(['foto do comprovante (kit)'], { type: 'image/jpeg' }),
      { headers: { 'Content-Type': 'image/jpeg', 'X-Nome': encodeURIComponent('comprovante pix.jpg') } }));
  });
}

export default [
  {
    nome: 'Hoje: atrasados e a saída de Helena; botão no Painel', rota: '#/hoje', limite: 45000,
    espera: ['Hoje, 25/11/2026', 'Vence hoje:', 'Compromissos de hoje', 'Saída do inquilino (entrega das chaves)', 'Helena Cálculo Teste', 'Em atraso:'],
    async acoes(t) {
      const lembrete = await t.pagina.locator('#app [data-acao="lembrete"]').count();
      t.conferir(lembrete > 0, 'botão do lembrete pronto em cada boleto', String(lembrete));
    },
  },
  {
    nome: 'Painel com o botão Hoje', rota: '#/',
    async acoes(t) {
      const botao = await t.pagina.locator('#app a[href="#/hoje"]').count();
      t.conferir(botao === 1, 'botão "Hoje" no Painel', String(botao));
    },
  },
  { nome: 'Comprovante recebido: sem arquivo', rota: '#/comprovante-recebido', espera: ['Nenhum arquivo recebido', 'Compartilhar'], lugares: SO_HTTP },
  {
    nome: 'Comprovante recebido: procurar pelo valor, anexar ao boleto de Ana e tirar', rota: (k) => `#/cobranca/${k.ids.anaBoleto}`, lugares: SO_HTTP, limite: 90000,
    async acoes(t) {
      const texto = await t.texto();
      const m = /Se for pago hoje \(25\/11\/2026\): R\$\s*([\d.]+,\d{2})/.exec(texto);
      t.conferir(!!m, 'valor de hoje do boleto de Ana', texto.slice(0, 200));
      if (!m) return;
      await porArquivoCompartilhado(t.pagina);
      await t.abrir('#/comprovante-recebido');
      await t.esperarTexto('comprovante pix.jpg');
      await t.esperarTexto('Não achei o valor no arquivo');
      await t.preencher('#cr_valor', m[1]);
      await t.pagina.locator('#app form[data-ir="comprovante-recebido"] button').click();
      await t.esperarTexto('Ana Caução Teste');
      await t.pagina.locator(`#app [data-acao="usarComprovanteRecebido"][data-id="${t.ids.anaBoleto}"]`).click();
      await t.esperarTexto('Comprovante mandado pelo inquilino', 20000);
      const pago = await t.pagina.locator('#app form[data-form="pagamento"]').count();
      t.conferir(pago === 1, 'o pagamento continua para a pessoa confirmar', String(pago));
      await t.pagina.locator('#app [data-acao="removerComprovantePagamento"]').click();
      await t.pagina.locator('dialog[open]').last().locator('button[value="sim"]').click();
      await t.pagina.waitForFunction(() => !document.querySelector('#app [data-acao="removerComprovantePagamento"]'), null, { timeout: 15000 });
      await t.abrir('#/comprovante-recebido');
      await t.esperarTexto('Nenhum arquivo recebido');
    },
  },
  {
    nome: 'Rascunho da solicitação volta depois de fechar o aplicativo', rota: (k) => `#/novo/solicitacoes?contrato=${k.ids.bruno}`, lugares: SO_HTTP, limite: 60000,
    espera: ['Nova solicitação do inquilino'],
    async acoes(t) {
      await t.preencher('#app textarea[name="descricao"]', 'Torneira da cozinha pingando (kit)');
      // o Android fecha o aplicativo sem perguntar: recarrega sem a pergunta "Sair sem salvar?"
      await t.pagina.evaluate(() => { for (const f of document.querySelectorAll('[data-alterado]')) delete f.dataset.alterado; });
      await t.pagina.reload();
      await t.esperarTexto('foi recuperado', 20000);
      const v = await t.pagina.locator('#app textarea[name="descricao"]').inputValue();
      t.conferir(v === 'Torneira da cozinha pingando (kit)', 'o texto digitado de volta', v);
      await t.pagina.evaluate(() => { for (const f of document.querySelectorAll('[data-alterado]')) delete f.dataset.alterado; });
      await t.clicar('Descartar e começar de novo');
      await t.esperarTexto('Nova solicitação do inquilino', 20000);
      await t.pagina.waitForTimeout(500);
      const nota = await t.pagina.locator('#app', { hasText: 'foi recuperado' }).count();
      const vazio = await t.pagina.locator('#app textarea[name="descricao"]').inputValue();
      t.conferir(nota === 0 && vazio === '', 'descartado: formulário vazio', `${nota} aviso(s), "${vazio}"`);
      const guardados = await t.pagina.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('rascunho-form-solicitacoes-')).length);
      t.conferir(guardados === 0, 'nada guardado da solicitação no navegador', String(guardados));
    },
  },
];
