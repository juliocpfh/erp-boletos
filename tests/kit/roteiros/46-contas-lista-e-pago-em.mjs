// Kit de teste: pedido do dono de 16/12/2026. Financeiro → Resultado bruto → "+ custo": a lista "Conta" se edita como as outras
// listas (incluir, trocar o nome com ✎, tirar com ×); "Pago em" sai do Tab, copia o vencimento (depois de hoje: hoje) e
// continua editável; o Tab vai do vencimento direto para a observação. A lista e as contas lançadas voltam como estavam no fim.

export default [
  {
    nome: 'Conta paga por nós: lista editável, "Pago em" copia o vencimento e o Tab pula para a observação', rota: '#/resultados', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      const id = await t.app((A) => (A.E.d.imoveis[0] || {}).id || null);
      t.conferir(!!id, 'imóvel do kit', String(id));
      if (!id) return;
      const antes = await t.app((A) => ({ lista: A.E.d.listas.contas ? [...A.E.d.listas.contas] : null, ren: A.E.d.listas.contas_renomeadas || null, ids: A.E.d.despesas.map((x) => x.id), reformas: A.E.d.reformas.map((x) => x.id) }));
      const hoje = await t.app((A) => A.C.hojeIso());
      try {
        await t.abrir(`#/resultados?custo=${id}&ir=lancar`);
        const p = t.pagina;
        const form = p.locator('form[data-form=lancarCusto]');
        const pago = form.locator('input[name=data_pagamento]');
        t.conferir(await pago.getAttribute('tabindex') === '-1', '"Pago em" fora do Tab', '');
        t.conferir(await form.locator('.atalhos-data').count() === 0, 'sem os botões Hoje/Ontem', '');
        await form.locator('input[name=vencimento]').fill('2026-11-10');
        t.conferir(await pago.inputValue() === '2026-11-10', '"Pago em" copia o vencimento', await pago.inputValue());
        await form.locator('input[name=vencimento]').fill('2099-01-10');
        t.conferir(await pago.inputValue() === hoje, 'vencimento depois de hoje: hoje', await pago.inputValue());
        await form.locator('input[name=vencimento]').fill('2026-11-10');
        if (t.lugar === 'computador') {
          // na data, o Tab passa pelas partes (dia, mês, ano) antes de sair: Tab até sair do vencimento
          await form.locator('input[name=vencimento]').focus();
          for (let k = 0; k < 4; k++) {
            await p.keyboard.press('Tab');
            if (await p.evaluate(() => !document.activeElement || document.activeElement.name !== 'vencimento')) break;
          }
          const foco = await p.evaluate(() => document.activeElement && (document.activeElement.name || document.activeElement.outerHTML.slice(0, 120)));
          t.conferir(foco === 'observacoes', 'Tab do vencimento vai para a observação', String(foco));
          await p.keyboard.press('Tab');
          const botao = await p.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
          t.conferir(botao === 'Lançar', 'mais um Tab: Lançar', String(botao));
        }
        // editado à mão: não segue mais o vencimento
        await pago.fill('2026-11-12');
        await form.locator('input[name=vencimento]').fill('2026-11-09');
        t.conferir(await pago.inputValue() === '2026-11-12', '"Pago em" editado fica o digitado', await pago.inputValue());
        // lista: incluir, trocar o nome, tirar
        await form.locator('button.link-botao[data-acao=abrirLista][data-lista=contas]').click();
        await form.locator('input[data-lista-novo=contas]').fill('Taxa de lixo kit');
        await form.locator('[data-acao=incluirNaLista][data-lista=contas]').click();
        await t.esperarTexto('"Taxa de lixo kit" incluído na lista', 15000);
        t.conferir(await form.locator('select[name=tipo]').inputValue() === 'Taxa de lixo kit', 'conta nova escolhida na caixa', '');
        t.conferir(await form.locator('[data-editor=contas]').isHidden(), 'a lista fecha depois do OK', '');
        await form.locator('button.link-botao[data-acao=abrirLista][data-lista=contas]').click();
        await form.locator('[data-acao=renomearNaLista][data-valor="Taxa de lixo kit"]').click();
        await p.locator('dialog[open] input[name=novo]').fill('Lixo kit');
        await p.locator('dialog[open] button', { hasText: 'Trocar' }).click();
        await t.esperarTexto('agora se chama "Lixo kit"', 15000);
        t.conferir(await form.locator('select[name=tipo] option', { hasText: 'Lixo kit' }).count() === 1, 'nome novo na caixa', '');
        await form.locator('input[name=valor]').fill('40,00');
        await form.locator('button', { hasText: 'Lançar' }).click();
        await t.esperarTexto('Lixo kit de', 15000);
        const lancada = await t.app((A) => A.E.d.despesas.find((x) => x.tipo === 'Lixo kit') || null);
        t.conferir(lancada && lancada.data_pagamento === '2026-11-12' && lancada.vencimento === '2026-11-09', 'lançada com o "Pago em" digitado', JSON.stringify(lancada));
        await t.abrir(`#/resultados?custo=${id}&ir=lancar`);
        const f2 = t.pagina.locator('form[data-form=lancarCusto]');
        await f2.locator('button.link-botao[data-acao=abrirLista][data-lista=contas]').click();
        await f2.locator('[data-acao=removerDaLista][data-valor="Lixo kit"]').click();
        await t.pagina.locator('dialog[open] button', { hasText: 'Remover' }).click();
        await t.pagina.waitForFunction(() => !document.querySelector('form[data-form=lancarCusto] [data-acao=removerDaLista][data-valor="Lixo kit"]'), null, { timeout: 15000 });
        t.conferir(!(await t.app((A) => A.R.tiposDespesa(A.E.d).includes('Lixo kit'))), 'tirada da lista', '');
        t.conferir(await t.app((A) => A.E.d.despesas.some((x) => x.tipo === 'Lixo kit')), 'a lançada continua', '');
        // reforma pela mesma caixa: vai para as reformas do imóvel
        const f3 = t.pagina.locator('form[data-form=lancarCusto]');
        await f3.locator('select[name=tipo]').selectOption('__reforma');
        t.conferir(await f3.locator('[data-so-reforma]').isVisible(), 'aviso de custo de reforma e campo da nota aparecem', '');
        await f3.locator('input[name=valor]').fill('1.800,00');
        await f3.locator('input[name=vencimento]').fill('2026-11-10');
        await f3.locator('input[name=observacoes]').fill('pintura kit');
        // nota fiscal (imagem de 1 ponto): vai para a pasta Reformas do imóvel
        await f3.locator('input[name=nota_reforma]').setInputFiles({ name: 'nota.png', mimeType: 'image/png',
          buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
        await f3.locator('button', { hasText: 'Lançar' }).click();
        await t.esperarTexto('Reforma lançada', 15000);
        const ref = await t.app((A) => A.E.d.reformas.find((x) => x.descricao === 'pintura kit') || null);
        t.conferir(ref && ref.valor === 180000 && ref.data === '2026-11-10', 'reforma nas reformas do imóvel, com a data do vencimento', JSON.stringify(ref));
        t.conferir(ref && /Nota fiscal: reforma-2026-11-10-pintura-kit-nf\.(png|jpg)/.test(ref.observacoes), 'nota fiscal anexada com a data no nome', ref && ref.observacoes);
      } finally {
        await t.app(async (A, o) => A.alterar((db) => {
          if (o.lista) db.listas.contas = o.lista; else delete db.listas.contas;
          if (o.ren) db.listas.contas_renomeadas = o.ren; else delete db.listas.contas_renomeadas;
          for (const x of db.despesas.filter((y) => !o.ids.includes(y.id))) A.R.excluir(db, 'despesas', x.id, 'kit');
          for (const x of db.reformas.filter((y) => !o.reformas.includes(y.id))) A.R.excluir(db, 'reformas', x.id, 'kit');
        }), antes);
      }
    },
  },
];
