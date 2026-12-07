// Kit de teste: pacote 100mil (07/12/2026), melhorias de Boletos e pagamentos.
// 1 e 3: a confirmação do pagamento (página do boleto e janela da lista) pergunta quando pagou, como a baixa em lote ("Pago em dia"
// ou o dia), e o valor acompanha as datas digitadas. Bruno: R$ 2.000,00, venceu em 10/11; hoje (25/11) R$ 2.049,90 (15 dias).
// 2: o valor recebido da janela vira "2.049,90" ao sair do campo. 4: "Confirmar e ir para o próximo". 7: 2ª via com a conta da multa.
// 5: gerar os boletos de 12/2026 mostra o que mudou (Diego deixa de ser proporcional). 8: boleto descontado da garantia diz o cálculo.
// O roteiro 22 paga o boleto de Bruno no computador: aqui ele volta a ficar em aberto e, no fim, é pago de novo pela janela (o estado
// fica como estava). O que é gravado só para conferir (boletos de 12/2026, cálculo final de Helena) é desfeito no mesmo passo.

/** Boleto de Bruno em aberto (o roteiro 22 o paga no computador): desfaz o pagamento, se houver. */
async function brunoEmAberto(t) {
  await t.app(async (A, id) => {
    const cb = A.E.d.cobrancas.find((x) => x.id === id);
    if (cb && cb.data_pagamento) await A.alterar((db) => A.R.estornarPagamento(db, id, 'kit'));
  }, t.ids.brunoAtrasado);
}

const previsto = async (form) => (await form.locator('[data-previsto]').innerText()).replace(/\s+/g, ' ');

export default [
  {
    nome: 'Boleto vencido: pergunta quando pagou e o valor acompanha a data (Bruno)', rota: (k) => `#/cobranca/${k.ids.brunoAtrasado}`, lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      await brunoEmAberto(t);
      await t.abrir(`#/cobranca/${t.ids.brunoAtrasado}`);
      const form = t.pagina.locator('form[data-form=pagamento]');
      t.conferir(await form.locator('input[name=pagou]').isVisible() && await form.locator('input[name=em_dia]').isVisible(), 'o dia em que pagou e "Pago em dia" na pergunta', 'sem a pergunta');
      t.conferir((await form.innerText()).includes('Pago em dia'), 'rótulo "Pago em dia" (como na baixa em lote)', (await form.innerText()).slice(0, 200));
      let p = await previsto(form);
      t.conferir(p.includes('Informe quando pagou. Se pagou hoje: R$ 2.049,90 (15 dias de atraso)'), 'sem resposta: o valor de hoje', p);
      await form.locator('input[name=pagou]').fill('2026-11-20');
      p = await previsto(form);
      t.conferir(/Valor para pagamento em 20\/11\/2026: R\$ [\d.,]+ \(10 dias de atraso: multa R\$ 40,00 e juros R\$ [\d.,]+\)/.test(p), 'valor de 20/11 com 10 dias', p);
      await form.locator('input[name=em_dia]').check();
      t.conferir(await form.locator('input[name=pagou]').inputValue() === '', '"Pago em dia" apaga o dia em que pagou', await form.locator('input[name=pagou]').inputValue());
      p = await previsto(form);
      t.conferir(p.includes('até o vencimento (10/11/2026)') && p.includes('(em dia)'), '"Pago em dia": o valor em dia', p);
      await form.locator('input[name=pagou]').fill('2026-11-21');
      t.conferir(!(await form.locator('input[name=em_dia]').isChecked()), 'pôr o dia desmarca "Pago em dia"', 'continuou marcado');
    },
  },
  {
    nome: '2ª via com a conta da multa (Bruno)', rota: (k) => `#/cobranca/${k.ids.brunoAtrasado}`, lugares: ['computador', 'celular', 'nuvem'], limite: 40000,
    async acoes(t) {
      await brunoEmAberto(t);
      await t.abrir(`#/cobranca/${t.ids.brunoAtrasado}`);
      await t.clicar('[data-acao=segundaVia]');
      const tabela = (await t.pagina.locator('dialog[open] table').innerText()).replace(/\s+/g, ' ');
      t.conferir(tabela.includes('Multa (2% sobre R$ 2.000,00) R$ 40,00') && tabela.includes('Juros (1% ao mês sobre R$ 2.000,00, 15 dias) R$ 9,90'), 'multa e juros com a base', tabela);
      const texto = (await t.pagina.locator('dialog[open] textarea[name=texto]').inputValue()).replace(/\s+/g, ' ');
      t.conferir(texto.includes('Multa (2% sobre R$ 2.000,00): R$ 40,00'), 'texto ao inquilino com a conta da multa', texto.slice(0, 400));
      await t.pagina.keyboard.press('Escape');
    },
  },
  {
    nome: 'Janela "Confirmar pagamento": pergunta, valor formatado e "Confirmar e ir para o próximo"', rota: '#/cobrancas?filtro=abertos', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      await brunoEmAberto(t);
      await t.abrir('#/cobrancas?filtro=abertos');
      await t.pagina.locator(`[data-acao=pagarBoleto][data-id="${t.ids.brunoAtrasado}"]`).first().click();
      const dlg = t.pagina.locator('dialog[open]');
      await dlg.waitFor({ timeout: 10000 });
      t.conferir(await dlg.locator('input[name=pagou]').isVisible() && await dlg.locator('input[name=em_dia]').isVisible(), 'a mesma pergunta da página', 'sem a pergunta');
      t.conferir((await previsto(dlg)).includes('Se pagou hoje: R$ 2.049,90'), 'valor de hoje na janela', await previsto(dlg));
      await dlg.locator('input[name=pagou]').fill('2026-11-12');
      t.conferir((await previsto(dlg)).includes('Valor para pagamento em 12/11/2026'), 'valor da data digitada (12/11), não o de hoje', await previsto(dlg));
      await dlg.locator('input[name=pagou]').fill('2026-11-25');
      await dlg.locator('input[name=valor]').fill('2049,9');
      await dlg.locator('input[name=valor]').press('Tab');
      t.conferir(await dlg.locator('input[name=valor]').inputValue() === '2.049,90', 'valor recebido vira 2.049,90', await dlg.locator('input[name=valor]').inputValue());
      const proximo = dlg.locator('button[data-outro=proximo]');
      t.conferir(await proximo.count() === 1 && (await proximo.innerText()).includes('Confirmar e ir para o próximo'), 'botão "Confirmar e ir para o próximo"', 'sem o botão');
      if (t.lugar !== 'computador') { await dlg.locator('button[data-nao]').click(); return; }
      await proximo.click();
      await t.esperarTexto('Pagamento com 15 dias de atraso', 15000);
      const outra = t.pagina.locator('dialog[open]');
      await outra.waitFor({ timeout: 10000 });
      const titulo = await outra.locator('h3').textContent();
      t.conferir(titulo.startsWith('Confirmar pagamento') && !titulo.includes('Bruno'), 'abre a janela do próximo boleto da lista', titulo);
      await outra.locator('button[data-nao]').click();
      const cb = await t.app((A, x) => { const b = A.E.d.cobrancas.find((y) => y.id === x); return { situacao: b.situacao, pago: b.valor_pago, pagou: b.data_pagou }; }, t.ids.brunoAtrasado);
      t.conferir(cb.situacao === 'Paga com atraso' && cb.pago === 204990 && cb.pagou === '2026-11-25', 'Bruno pago com 15 dias (R$ 2.049,90)', JSON.stringify(cb));
    },
  },
  {
    nome: 'Gerar boletos de 12/2026: o que mudou do mês anterior', rota: '#/cobrancas?comp=2026-12', lugares: ['computador'], limite: 60000,
    async acoes(t) {
      const antes = await t.app((A) => A.E.d.cobrancas.map((x) => x.id));
      try {
        await t.clicar('[data-acao=gerarCobrancas]');
        const dlg = t.pagina.locator('dialog[open]');
        await dlg.waitFor({ timeout: 15000 });
        const texto = (await dlg.textContent()).replace(/\s+/g, ' ');
        t.conferir(texto.includes('Boletos de 12/2026: o que mudou'), 'janela do resumo', texto.slice(0, 200));
        t.conferir(/Diego Proporcional Teste: R\$ 900,00 → R\$ 1\.800,00 \(mês inteiro \(o anterior era proporcional: 15\/30 dias\)\)/.test(texto), 'Diego deixa de ser proporcional', texto.slice(0, 600));
        t.conferir(!texto.includes('Ana Caução Teste'), 'Ana, com o mesmo valor, fica fora', texto.slice(0, 1500));
        await dlg.locator('button[value=sim]').click();
      } finally {
        // desfaz: os boletos de 12/2026 saem e a reserva volta ao lugar
        await t.app(async (A, ids) => {
          const velhos = new Set(ids);
          await A.alterar((db) => {
            const novos = db.cobrancas.filter((x) => !velhos.has(x.id));
            const contratos = new Set(novos.map((x) => x.contrato_id));
            for (const x of novos) A.R.excluir(db, 'cobrancas', x.id, 'kit', 'Boleto do teste do kit');
            for (const id of contratos) A.R.realocarReserva(db, A.R.buscar(db, 'contratos', id), 'kit');
          });
        }, antes);
      }
    },
  },
  {
    nome: 'Boleto descontado da garantia: em qual cálculo final entrou e por quanto (Helena)', rota: (k) => `#/cobranca/${k.ids.helenaBoleto}`, lugares: ['computador'], limite: 60000,
    async acoes(t) {
      const enc = await t.app(async (A, id) => {
        let e = null;
        await A.alterar((db) => {
          const c = A.R.buscar(db, 'contratos', id);
          const deb = A.R.debitosDaSaida(db, c, '2026-11-25');
          e = A.R.encerrarContrato(db, id, { data_saida: '2026-11-25', garantia_valor: 540000, indice_percentual: 0, debitos: deb.total, debitos_descricao: deb.itens.map((x) => x.texto).join('\n'),
            creditos: 0, creditos_descricao: '', leitura_agua: '100', leitura_energia: '200', leitura_gas: '0' }, 'kit', '2026-11-25');
        });
        return e.id;
      }, t.ids.helena);
      try {
        await t.abrir(`#/cobranca/${t.ids.helenaBoleto}`);
        await t.esperarTexto('Descontado da garantia no cálculo final da saída de 25/11/2026, por R$ 1.800,00');
        t.conferir(await t.pagina.locator(`#desconto-garantia a[href^="#/contrato/${t.ids.helena}"]`).count() === 1, 'link para o cálculo final', 'sem o link');
      } finally {
        // desfaz o cálculo final (como o "Excluir" do cálculo): o boleto volta a ser cobrado e Helena volta a ativa
        await t.app(async (A, x) => {
          await A.alterar((db) => {
            A.R.liberarBoletosDaSaida(db, x.enc, 'kit');
            A.R.excluirBoletoDoSaldo(db, x.enc, 'kit');
            A.R.excluir(db, 'encerramentos', x.enc, 'kit', 'Cálculo final do teste do kit');
            A.R.atualizar(db, 'contratos', x.helena, { ativo: true }, 'kit', 'Volta a ativo (teste do kit)');
          });
        }, { enc, helena: t.ids.helena });
      }
    },
  },
];
