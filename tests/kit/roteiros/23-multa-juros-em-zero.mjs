// Kit de teste: contrato com multa ou juros gravados em 0% (decisão do dono de 07/12/2026: até essa data o campo em branco era
// gravado como 0; os gravados não mudam sozinhos, vão às Pendências para conferir). Helena tem multa 0 e juros 0: em Pendências →
// Cadastros incompletos, a linha dela mostra "multa e juros em 0%" com a explicação e o "Completar dados" para a edição do contrato;
// Justificar ("combinado sem multa") tira o item da linha e Desfazer o devolve (o banco do kit fica como estava).
const ITEM = 'multa e juros em 0%';
const linhaHelena = (t) => t.pagina.locator('#app main tr', { hasText: 'Helena Cálculo Teste' }).filter({ has: t.pagina.locator('[data-acao=justificarPendencia]') });

export default [
  {
    nome: 'Pendências: multa e juros em 0% (Helena), justificar e desfazer', rota: '#/pendencias', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    espera: ['Cadastros incompletos', 'Até 07/12/2026 o campo em branco era gravado como 0'],
    async acoes(t) {
      const linha = await linhaHelena(t).innerText();
      t.conferir(linha.includes(ITEM) && linha.includes('se foi combinado sem, use Justificar'), 'Helena com a multa e os juros em 0% e a explicação', linha.slice(0, 300));
      const editar = await linhaHelena(t).locator(`a[href="#/editar/contratos/${t.ids.helena}"]`).count();
      t.conferir(editar === 1, 'link para editar o contrato de Helena', String(editar));
      await linhaHelena(t).locator('[data-acao=justificarPendencia]').click();
      const dlg = t.pagina.locator('dialog[open]').last();
      await dlg.locator(`input[name=item][value="${ITEM}"]`).check();
      await dlg.locator('[name=texto]').fill('Combinado sem multa com o proprietário');
      await dlg.locator('[name=responsavel]').fill('Diretoria Teste');
      await dlg.locator('button[value="sim"]').click();
      await t.pagina.waitForSelector('#justificadas', { timeout: 15000 });
      await t.pagina.evaluate(() => { const x = document.querySelector('#justificadas details'); if (x) x.open = true; });
      const just = await t.pagina.locator('#justificadas').innerText();
      t.conferir(just.includes(ITEM) && just.includes('Combinado sem multa com o proprietário'), 'justificada com o motivo', just.slice(0, 300));
      t.conferir(!(await linhaHelena(t).innerText()).includes(ITEM), 'o item saiu da linha de Helena', (await linhaHelena(t).innerText()).slice(0, 200));
      await t.pagina.locator('#justificadas [data-acao=desfazerJustificativa]').first().click();
      await t.pagina.locator('dialog[open]').last().locator('button[value="sim"]').click();
      await t.pagina.waitForFunction(() => !document.querySelector('#justificadas'), null, { timeout: 15000 });
      t.conferir((await linhaHelena(t).innerText()).includes(ITEM), 'Desfazer devolve o item', '');
    },
  },
];
