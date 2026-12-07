// Kit de teste: pedido do dono de 07/12/2026.
// 1: na página do imóvel vago, a chave "Aparece no Airbnb do mês"; ligada, o imóvel aparece em Financeiro → Airbnb do mês, onde o
// valor é lançado (Kit Ficha, R$ 1.500,00 em 11/2026). No fim do passo, o ganho é excluído e a chave desligada (estado de antes).
// 2: o Fechamento de 11/2026 tem os passos novos (extratos e comprovantes, NF avulsa, entradas do Airbnb).

export default [
  {
    nome: 'Airbnb do mês: chave no imóvel vago e lançamento de vários de uma vez', rota: (k) => `#/imovel/${k.ids.imovelVago}`, lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      const id = t.ids.imovelVago;
      try {
        await t.abrir(`#/imovel/${id}`);
        const chave = t.pagina.locator('input[data-acao=alternarAirbnb]');
        t.conferir(await chave.count() === 1, 'chave "Aparece no Airbnb do mês" no imóvel vago', 'sem a chave');
        if (t.lugar !== 'computador') return; // só o computador grava; celular e nuvem conferem que a chave aparece
        await chave.click();
        await t.esperarTexto('Lançar o Airbnb');
        await t.abrir('#/airbnb?mes=2026-11');
        t.conferir((await t.texto()).includes('Airbnb de 11/2026'), 'tela do Airbnb do mês', (await t.texto()).slice(0, 200));
        // linhas (07/12): preencher o valor da 1ª abre a 2ª, que traz o imóvel e o "recebido em" de cima
        const p = t.pagina;
        await p.locator('[name=recebido_0]').fill('2026-11-10');
        await p.locator('[name=de_0]').fill('2026-11-03');
        await p.locator('[name=ate_0]').fill('2026-11-05');
        await p.locator('[name=valor_0]').fill('1500');
        await p.locator('[name=valor_1]').waitFor({ timeout: 5000 });
        // a reserva vem depois do valor e o Tab passa por cima dela (só entra clicando; pedido do dono, 07/12)
        await p.locator('[name=valor_0]').focus();
        await p.keyboard.press('Tab');
        const foco = await p.evaluate(() => document.activeElement && document.activeElement.name);
        t.conferir(foco === 'obs_0', 'Tab do valor pula a reserva', String(foco));
        t.conferir(await p.locator('[name=recebido_1]').inputValue() === '2026-11-10', 'linha nova com o "recebido em" de cima', await p.locator('[name=recebido_1]').inputValue());
        await p.locator('[name=recebido_1]').fill('2026-11-25');
        await p.locator('[name=valor_1]').fill('700');
        await p.locator('[name=valor_2]').waitFor({ timeout: 5000 });
        await p.locator('form[data-form=lancarAirbnbMes] button', { hasText: 'Lançar as linhas preenchidas' }).click();
        await t.esperarTexto('2 ganhos do Airbnb lançados em 11/2026: R$ 2.200,00', 15000);
        const g = await t.app((A, x) => A.E.d.ganhos_airbnb.filter((y) => y.imovel_id === x && y.competencia === '2026-11').map((y) => [y.valor, y.data_recebimento, y.reserva_inicio, y.reserva_fim]).sort(), id);
        t.conferir(JSON.stringify(g) === '[[150000,"2026-11-10","2026-11-03","2026-11-05"],[70000,"2026-11-25",null,null]]', 'duas linhas gravadas, a 1ª com a reserva', JSON.stringify(g));
        t.conferir((await t.texto()).includes('03/11/2026 a 05/11/2026'), 'reserva na lista de lançados', '');
        // a NF do Airbnb fica embaixo dos lançamentos, não na Visão geral (pedido do dono, 07/12)
        const nf = await t.pagina.locator('#nf-airbnb').innerText().catch(() => '');
        t.conferir(nf.includes('NF do Airbnb de 11/2026') && nf.includes('R$ 2.200,00'), 'NF do Airbnb no Airbnb do mês, com a soma', nf.slice(0, 200));
        await t.abrir('#/financeiro?mes=2026-11');
        t.conferir(!(await t.texto()).includes('NF do Airbnb de'), 'Visão geral sem o quadro da NF do Airbnb', '');
      } finally {
        if (t.lugar === 'computador') {
          await t.app(async (A, x) => {
            for (const g of A.E.d.ganhos_airbnb.filter((y) => y.imovel_id === x && y.competencia === '2026-11')) await A.alterar((db) => A.R.excluir(db, 'ganhos_airbnb', g.id, 'kit'));
            if ((A.E.d.imoveis.find((i) => i.id === x) || {}).airbnb_ativo) await A.alterar((db) => A.R.ligarAirbnbDoImovel(db, x, false, 'kit'));
          }, id);
        }
      }
    },
  },
  {
    nome: 'Fechamento: passos de extratos e comprovantes, NF avulsa e Airbnb', rota: '#/fechamento?mes=2026-11', lugares: ['computador', 'celular', 'nuvem'], limite: 30000,
    async acoes(t) {
      await t.abrir('#/fechamento?mes=2026-11');
      const f = await t.texto();
      t.conferir(f.includes('Lançar as NFs avulsas de 11/2026 (se houver)') && f.includes('Lançar as entradas do Airbnb de 11/2026 (se houver)') && f.includes('Gerar a NF do Airbnb e numerar as NFs de 11/2026'),
        'os passos novos na ordem do dono', f.slice(0, 600));
    },
  },
  {
    nome: 'Sistema → Etapas do fechamento: etapa nova da empresa aparece no Fechamento', rota: '#/sistema-fechamento', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      await t.abrir('#/sistema-fechamento');
      const form = t.pagina.locator('form[data-form=etapasFechamento]');
      t.conferir(await form.count() === 1 && (await t.texto()).includes('Etapas do fechamento do mês'), 'página das etapas', (await t.texto()).slice(0, 200));
      if (t.lugar !== 'computador') return;
      try {
        const total = Number(await form.locator('input[name=total]').inputValue());
        await form.locator(`input[name=titulo_${total - 1}]`).fill('Conferir o caixa de {mes}');
        await form.locator('button', { hasText: 'Salvar as etapas' }).click();
        await t.esperarTexto('Etapas do fechamento salvas', 15000);
        await t.abrir('#/fechamento?mes=2026-11');
        t.conferir((await t.texto()).includes('Conferir o caixa de 11/2026'), 'etapa nova no Fechamento', (await t.texto()).slice(0, 400));
      } finally {
        await t.app(async (A) => { if ((A.E.d.etapas_fechamento || []).length) await A.alterar((db) => A.R.salvarEtapasFechamento(db, [], 'kit')); });
      }
    },
  },
];
