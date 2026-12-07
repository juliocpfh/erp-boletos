// Kit de teste: rapidez (pacote de 06/12/2026, melhorias 73 e 76). Sistema: o "Tamanho dos dados" abre só com as contagens e o botão
// "Medir o tamanho"; o botão mostra o tamanho do banco, do histórico e de cada tabela. Painel, Pendências e Fechamento: as etapas
// do fechamento e o calendário agora são guardados por banco (telas/comum.js): ir a outra tela e voltar mostra o mesmo. Nada grava.
export default [
  {
    nome: 'Sistema: tamanho dos dados só no botão "Medir o tamanho"', rota: '#/dados', lugares: ['computador', 'celular', 'nuvem'],
    espera: ['Tamanho dos dados'],
    async acoes(t) {
      const caixa = t.pagina.locator('#tamanho-dados');
      const antes = await caixa.innerText();
      t.conferir(!/\d+(,\d)? (MB|KB)/.test(antes), 'abre sem medir (sem MB/KB)', antes.slice(0, 200));
      t.conferir(/Registros/.test(antes) && /linha\(s\)/.test(antes), 'contagens de registros e do histórico', antes.slice(0, 200));
      t.conferir(await caixa.locator('[data-acao=medirDados]').count() === 1, 'botão "Medir o tamanho"', '');
      await caixa.locator('[data-acao=medirDados]').click();
      await t.pagina.waitForFunction(() => /\d+(,\d)? (MB|KB)/.test(document.querySelector('#tamanho-dados')?.innerText || ''), null, { timeout: 15000 });
      const depois = await t.pagina.locator('#tamanho-dados').innerText();
      t.conferir(/Dados \(sem os anexos\)\s*\d+(,\d)? (MB|KB)/.test(depois), 'tamanho do banco depois do botão', depois.slice(0, 200));
      t.conferir(/Tamanho/.test(depois) && /linha\(s\) · \d+(,\d)? (MB|KB)/.test(depois), 'coluna Tamanho e o tamanho do histórico', depois.slice(0, 300));
      t.conferir(await t.pagina.locator('#tamanho-dados [data-acao=medirDados]').count() === 0, 'o botão some depois de medir', '');
    },
  },
  {
    nome: 'Painel: calendário e etapas do fechamento iguais depois de ir a outra tela e voltar', rota: '#/', lugares: ['computador', 'celular', 'nuvem'],
    espera: ['Painel'],
    async acoes(t) {
      const fechamento = async () => t.pagina.evaluate(() => [...document.querySelectorAll('#app main *')].filter((e) => !e.children.length && /^Fechamento|gerar os boletos de|numerar as NFs/.test(e.textContent || '')).map((e) => e.textContent.trim()).join(' | '));
      const antes = await t.texto();
      const ev1 = await fechamento();
      t.conferir(/gerar os boletos de|Fechamento/.test(antes), 'Painel com o fechamento do mês', antes.slice(0, 200));
      await t.abrir('#/pendencias');
      await t.esperarTexto('Cadastros incompletos');
      const pend = await t.texto();
      t.conferir(/Fechamento|etapa/i.test(pend), 'Pendências com as etapas do fechamento', pend.slice(0, 200));
      await t.abrir('#/');
      await t.esperarTexto('Painel');
      t.conferir(await fechamento() === ev1, 'o mesmo fechamento e calendário ao voltar', '');
      await t.abrir('#/fechamento?mes=2026-11');
      await t.esperarTexto('Fechamento de dezembro de 2026 (referente a novembro de 2026)');
      const f = await t.texto();
      t.conferir(/Gerar os boletos de 11\/2026/.test(f) && /numerar as NFs de 11\/2026/.test(f), 'Fechamento de 11/2026 com as etapas', f.slice(0, 300));
    },
  },
];
