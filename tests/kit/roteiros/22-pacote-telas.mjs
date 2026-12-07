// Kit de teste: correções de telas e celular do "Pacote melhorias 100mil" (busca de 06/12/2026). Ressarcimentos: os meses são
// conferidos em ordem (Otávio, conferido até 09/2026, na tela de 11/2026 pede 10/2026 antes); Nova mensagem: o modelo "Aviso geral"
// sem mexer e a mensagem sem o telefone da empresa não salvam; Boletos no celular: "Selecionar todos" fora da tabela (a linha de
// títulos some nos cartões); Baixa em lote (decisão do dono de 07/12/2026): boleto vencido pede o dia em que pagou ou "Pago em
// dia". Só o último passo grava (no computador: a baixa do boleto atrasado de Bruno, com multa e juros); fica no fim do kit.
export default [
  {
    nome: 'Ressarcimentos: mês depois de um pendente pede o anterior antes (Otávio)', rota: '#/ressarcimentos?mes=2026-11', lugares: ['computador', 'celular', 'nuvem'],
    async acoes(t) {
      await t.esperarTexto('Otávio Condomínio Teste');
      const linha = t.pagina.locator('tr', { hasText: 'Otávio Condomínio Teste' }).first();
      const falta = await linha.locator('a[href="#/ressarcimentos?mes=2026-10"]').innerText().catch(() => '');
      t.conferir(/Falta conferir 10\/2026 antes/.test(falta), 'link "Falta conferir 10/2026 antes" no lugar do botão', falta || 'sem o link');
      const botoes = await linha.locator('[data-acao=condominioConferido]').count();
      t.conferir(botoes === 0, 'sem o botão "Conferido: sem taxa" para Otávio em 11/2026', `${botoes} botão(ões)`);
      // Nina (conferida até 10/2026, com a taxa de 10/2026) pode conferir 11/2026
      const nina = await t.pagina.locator('tr', { hasText: 'Nina Condomínio Teste' }).first().locator('[data-acao=condominioConferido]').count();
      t.conferir(nina === 1, 'Nina com o botão "Conferido: sem taxa" (10/2026 já conferido)', `${nina} botão(ões)`);
    },
  },
  {
    nome: 'Ressarcimentos: no mês pendente, o botão "Conferido: sem taxa" aparece (Otávio, 10/2026)', rota: '#/ressarcimentos?mes=2026-10', lugares: ['computador'],
    async acoes(t) {
      const n = await t.pagina.locator('tr', { hasText: 'Otávio Condomínio Teste' }).first().locator('[data-acao=condominioConferido]').count();
      t.conferir(n === 1, 'botão "Conferido: sem taxa" em 10/2026', `${n} botão(ões)`);
    },
  },
  {
    nome: 'Nova mensagem: o modelo "Aviso geral" sem mexer e sem o telefone da empresa não salvam', rota: '#/comunicacoes?ver=escrever', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      await t.esperarTexto('Nova mensagem aos inquilinos');
      const whats = await t.pagina.locator('[name=whatsapp]').inputValue();
      t.conferir(whats.includes('[escreva aqui o aviso]'), 'lugar do aviso entre colchetes no modelo', whats);
      await t.preencher('[name=telefone_empresa]', '(41) 3333-0000');
      await t.clicar('[data-marcar=inquilino]');
      await t.clicar('form[data-mensagem-form] button:not([type])');
      await t.esperarTexto('Complete o texto antes: [escreva aqui o aviso]');
      await t.clicar('dialog[open] button');
      // texto completo, mas sem o telefone da empresa (usado no fim do texto): diz onde completar, sem o nome técnico do campo
      await t.preencher('[name=texto]', 'Olá, {nome}.\n\nA água será desligada amanhã.\n\nCordialmente,\n{empresas}\n{telefone_empresa}');
      await t.preencher('[name=whatsapp]', 'Olá, {nome}! A água será desligada amanhã. Dúvidas: {telefone_empresa}.');
      await t.preencher('[name=telefone_empresa]', '');
      await t.clicar('form[data-mensagem-form] button:not([type])');
      await t.esperarTexto('Preencha "Telefone da empresa", aqui nesta tela, ou tire esse campo do texto');
      const tela = await t.texto();
      t.conferir(!tela.includes('falta um dado no cadastro'), 'sem a culpa no cadastro', tela.slice(0, 200));
      await t.clicar('dialog[open] button');
      t.conferir(/ver=escrever/.test(t.pagina.url()), 'continua na tela de escrever (nada foi salvo)', t.pagina.url());
    },
  },
  {
    nome: 'Boletos no celular: "Selecionar todos" fora da tabela marca todos', rota: '#/cobrancas', lugares: ['celular'],
    async acoes(t) {
      const caixa = t.pagina.locator('label.marcar-todos-celular').first();
      t.conferir(await caixa.isVisible(), '"Selecionar todos" visível no celular', 'escondido');
      await caixa.locator('input').check();
      await t.esperarDesenho();
      const [marcados, total] = await t.pagina.evaluate(() => [document.querySelectorAll('input[data-boleto]:checked').length, document.querySelectorAll('input[data-boleto]').length]);
      t.conferir(total > 0 && marcados === total, 'todos os boletos marcados', `${marcados} de ${total}`);
      await t.esperarTexto('boletos marcados');
      await caixa.locator('input').uncheck();
      const depois = await t.pagina.evaluate(() => document.querySelectorAll('input[data-boleto]:checked').length);
      t.conferir(depois === 0, 'desmarcar tira todos', `${depois} marcados`);
    },
  },
  {
    nome: 'Boletos no computador: "Selecionar todos" continua na linha de títulos', rota: '#/cobrancas', lugares: ['computador'],
    async acoes(t) {
      t.conferir(!(await t.pagina.locator('label.marcar-todos-celular').first().isVisible()), 'caixa do celular escondida no computador', 'apareceu');
      t.conferir(await t.pagina.locator('th input[data-marcar-todas=boleto]').first().isVisible(), 'caixa na linha de títulos', 'não apareceu');
    },
  },
  {
    nome: 'Celular girado (deitado → em pé): tabelas largas viram cartões e o PDF diminui sem esticar', rota: '#/', lugares: ['celular'], limite: 60000,
    async acoes(t) {
      const deitado = { width: 844, height: 390 }; const emPe = { width: 375, height: 812 };
      try {
        // uma tela com tabela que cabe deitado e não cabe em pé (sem virar cartões no desenho)
        let achou = null;
        await t.pagina.setViewportSize(deitado);
        for (const rota of ['#/inadimplencia', '#/faturas', '#/inquilinos', '#/financeiro', '#/imoveis', '#/historico']) {
          await t.abrir(rota);
          await t.pagina.waitForTimeout(400);
          const n = await t.pagina.evaluate(() => [...document.querySelectorAll('main table')].filter((x) => !x.classList.contains('responsiva') && !x.closest('.fatura-xls') && x.scrollWidth > 380).length);
          if (n) { achou = rota; break; }
        }
        t.conferir(!!achou, 'uma tela com tabela larga para girar', 'nenhuma tela com tabela larga');
        await t.pagina.setViewportSize(emPe);
        await t.pagina.waitForTimeout(900); // a arrumação espera a largura parar de mudar (300 ms)
        const sobrando = await t.pagina.evaluate(() => [...document.querySelectorAll('main table')].filter((x) => x.offsetParent && !x.closest('.fatura-xls, .rolagem, .demonstrativo')
          && x.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !x.matches('.responsiva, .linhas-celular')).length);
        const cartoes = await t.pagina.evaluate(() => document.querySelectorAll('main table.cartoes-auto, main table.linhas-celular').length);
        t.conferir(sobrando === 0 && cartoes > 0, `em ${achou}, depois de girar, as tabelas largas viram cartões`, `${sobrando} tabela(s) passando da borda, ${cartoes} em cartões`);
        // visualizador: folha A4 aberta deitado e girada; a proporção continua a da folha (antes a altura ficava e a folha esticava)
        await t.pagina.setViewportSize(deitado);
        await t.app(async (A) => {
          const J = await A.jsPdf(); const doc = new J(); doc.text('Kit', 10, 10);
          const V = await import('/js/visualizador.js');
          V.visualizar(doc.output('blob'), 'kit.pdf', 'application/pdf', () => {});
        });
        await t.pagina.locator('.vis-pagina').first().waitFor({ timeout: 15000 });
        const proporcao = () => t.pagina.evaluate(() => { const r = document.querySelector('.vis-pagina').getBoundingClientRect(); return { p: r.height / r.width, w: r.width }; });
        const antes = await proporcao();
        await t.pagina.setViewportSize(emPe);
        await t.pagina.waitForTimeout(400);
        const depois = await proporcao();
        t.conferir(Math.abs(antes.p - depois.p) < 0.03 && depois.w <= emPe.width, 'folha com a mesma proporção depois de girar', `antes ${antes.p.toFixed(2)} (${Math.round(antes.w)} px), depois ${depois.p.toFixed(2)} (${Math.round(depois.w)} px)`);
        await t.pagina.locator('.visualizador [data-vis=fechar]').click();
      } finally {
        await t.pagina.setViewportSize(emPe);
      }
    },
  },
  {
    nome: 'Baixa em lote: boleto vencido pede o dia em que pagou ou "Pago em dia" (Bruno, venceu 10/11)', rota: '#/cobrancas?filtro=vencidos', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      const id = t.ids.brunoAtrasado;
      await t.clicar('details.baixa-lote summary');
      const linha = t.pagina.locator(`[data-linha-baixa="${id}"]`);
      const form = t.pagina.locator('form[data-form=baixaLote]', { has: linha });
      t.conferir(await linha.locator(`input[name=pagou_${id}]`).isVisible(), 'campo "pagou em" no boleto vencido', 'sem o campo');
      t.conferir(await linha.locator(`input[name=pagou_${id}]`).inputValue() === '', 'dia em que pagou começa vazio', await linha.locator(`input[name=pagou_${id}]`).inputValue());
      t.conferir(await linha.locator(`input[name=emdia_${id}]`).isVisible() && !(await linha.locator(`input[name=emdia_${id}]`).isChecked()), '"Pago em dia" desmarcado', 'marcado ou ausente');
      await linha.locator('input[name=ids]').check();
      // sem a data e sem "Pago em dia": nada é baixado
      await form.locator('button:not([type])').click();
      await t.esperarTexto('Boleto vencido: informe o dia em que pagou, ou marque "Pago em dia"');
      await t.clicar('dialog[open] button');
      // com o dia em que pagou: mostra o valor com multa e juros antes de gravar
      await linha.locator(`input[name=pagou_${id}]`).fill('2026-11-20');
      await form.locator('button:not([type])').click();
      await t.esperarTexto('com 10 dias de atraso');
      const janela = await t.pagina.locator('dialog[open]').innerText();
      t.conferir(/Bruno .*pagou em 20\/11\/2026, R\$ [\d.,]+ com 10 dias de atraso \(multa R\$ [\d.,]+ e juros R\$ [\d.,]+\)/i.test(janela.replace(/\s+/g, ' ')), 'valor com multa e juros na conferência', janela.slice(0, 300));
      if (t.lugar !== 'computador') { await t.clicar('dialog[open] button[data-nao]'); return; }
      await t.clicar('dialog[open] button[value=sim]');
      await t.esperarTexto('1 pagamento confirmado, com entrada em 25/11/2026: 1 com atraso (com multa e juros)', 15000);
      const cb = await t.app((A, x) => { const b = A.E.d.cobrancas.find((y) => y.id === x); return { situacao: b.situacao, multa: b.multa, juros: b.juros, pagou: b.data_pagou }; }, id);
      t.conferir(cb.situacao === 'Paga com atraso' && cb.multa > 0 && cb.juros > 0 && cb.pagou === '2026-11-20', 'baixa com atraso, multa e juros até 20/11', JSON.stringify(cb));
    },
  },
];
