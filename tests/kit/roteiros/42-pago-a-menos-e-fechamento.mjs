// Kit de teste: pedido do dono de 07/12/2026.
// 1: valor menor que o devido na confirmação do pagamento abre a janela "Valor menor que o devido", com a justificativa obrigatória;
// confirmado, o boleto fica pago com a diferença anotada (não cobrada depois). Bruno: R$ 2.000,00 vencido em 10/11; pago em 25/11
// seria R$ 2.049,90; entrou R$ 2.000,00 → R$ 49,90 a menos. O estado de Bruno volta a ser o de antes no fim do passo.
// 2: o título do Fechamento diz o mês em que se fecha e o de referência.

export default [
  {
    nome: 'Valor menor com justificativa: aceito e a diferença não é cobrada (Bruno)', rota: (k) => `#/cobranca/${k.ids.brunoAtrasado}`, lugares: ['computador'], limite: 60000,
    async acoes(t) {
      const antes = await t.app(async (A, id) => {
        const cb = A.E.d.cobrancas.find((x) => x.id === id);
        const r = cb.data_pagamento ? { data: cb.data_pagamento, valor: cb.valor_pago, emDia: !!cb.pagou_em_dia || cb.situacao === 'Paga em dia', pagou: cb.data_pagou } : null;
        if (r) await A.alterar((db) => A.R.estornarPagamento(db, id, 'kit'));
        return r;
      }, t.ids.brunoAtrasado);
      try {
        await t.abrir(`#/cobranca/${t.ids.brunoAtrasado}`);
        const form = t.pagina.locator('form[data-form=pagamento]');
        t.conferir((await t.pagina.locator('main').innerText()).includes('Valor menor que o devido só com justificativa'), 'explicação nova abaixo do formulário', 'sem a explicação');
        await form.locator('input[name=pagou]').fill('2026-11-25');
        await form.locator('input[name=valor]').fill('2000');
        await form.locator('button', { hasText: 'Confirmar pagamento' }).click();
        const dlg = t.pagina.locator('dialog[open]');
        await dlg.waitFor({ timeout: 10000 });
        const txt = (await dlg.innerText()).replace(/\s+/g, ' ');
        t.conferir(/valor menor que o devido/i.test(txt) && txt.includes('R$ 2.049,90') && txt.includes('−R$ 49,90') && txt.includes('não é cobrada depois'), 'janela com o devido, o recebido e a diferença', txt.slice(0, 400));
        await dlg.locator('textarea[name=justificativa]').fill('Combinado com o inquilino');
        await dlg.locator('button', { hasText: 'Confirmar com valor menor' }).click();
        await t.esperarTexto('a menos (não será cobrado)', 15000);
        const cb = await t.app((A, x) => { const b = A.E.d.cobrancas.find((y) => y.id === x); return { pago: b.valor_pago, menos: b.valor_a_menos, just: b.divergencia, sit: b.situacao }; }, t.ids.brunoAtrasado);
        t.conferir(cb.pago === 200000 && cb.menos === 4990 && cb.just === 'Combinado com o inquilino' && cb.sit === 'Paga com atraso', 'pago com R$ 49,90 a menos e a justificativa', JSON.stringify(cb));
      } finally {
        await t.app(async (A, [id, r]) => {
          const cb = A.E.d.cobrancas.find((x) => x.id === id);
          if (cb.data_pagamento) await A.alterar((db) => A.R.estornarPagamento(db, id, 'kit'));
          if (r) await A.alterar((db) => A.R.registrarPagamento(db, id, r.data, r.valor, 'kit', { pagouEmDia: r.emDia, dataPagou: r.emDia ? null : r.pagou }));
        }, [t.ids.brunoAtrasado, antes]);
      }
    },
  },
  {
    nome: 'Título do Fechamento: mês em que se fecha e mês de referência', rota: '#/fechamento?mes=2026-11', lugares: ['computador', 'celular', 'nuvem'], limite: 30000,
    async acoes(t) {
      await t.abrir('#/fechamento?mes=2026-11');
      const h1 = (await t.pagina.locator('main h1').first().innerText()).trim();
      t.conferir(h1 === 'Fechamento de dezembro de 2026 (referente a novembro de 2026)', 'título com os dois meses', h1);
    },
  },
];
