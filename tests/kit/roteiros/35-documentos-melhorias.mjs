// Kit de teste: pacote 100mil, melhorias 22 a 29 (contratos e documentos).
// - 28: o distrato de Nina, gerado em 13/11/2026 e sem a via assinada, tem o selo "aguardando a assinatura há 12 dias" na página
//   dela e o aviso (alerta "Aditivo aguardando assinatura") com "há 12 dias";
// - 22: "Gerar documento" (distrato de Bruno) com a data da entrega das chaves apagada pergunta antes, com a lista do que sai em
//   branco ("Data da entrega das chaves"); "Voltar e preencher" não gera nada (o banco do kit fica como estava);
// - 23: no cadastro do contrato, multa e juros são obrigatórios (*) e vêm preenchidos (2 e 1);
// - 22: o documento de Nina, com tudo preenchido, não tem a lista "Sai em branco".
export default [
  {
    nome: 'Selo do documento esquecido (Nina, distrato há 12 dias)', rota: (k) => `#/contrato/${k.ids.nina}`, lugares: ['computador', 'celular', 'nuvem', 'pc'],
    espera: ['Termo de rescisão amigável (distrato)', 'aguardando a assinatura há 12 dias', 'Termo de rescisão amigável de 13/11/2026, há 12 dias'],
  },
  {
    nome: 'Distrato de Nina preenchido: sem "Sai em branco"', rota: (k) => `#/imprimir/documento?id=${k.ids.distratoNina}`, lugares: ['computador', 'celular'],
    espera: ['TERMO DE RESCISÃO'], naoEspera: ['Sai em branco'],
  },
  {
    nome: 'Gerar documento: pergunta antes o que sai em branco (Bruno, distrato)', rota: (k) => `#/documento-gerar?contrato=${k.ids.bruno}`, lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      t.conferir((await t.texto()).includes('Qual documento?'), 'a lista dos documentos', (await t.texto()).slice(0, 200));
      await t.pagina.locator('tr', { hasText: 'Termo de rescisão amigável' }).locator('a', { hasText: 'Escolher' }).first().click();
      await t.pagina.waitForSelector('form[data-form=gerarDocumento]', { timeout: 15000 });
      await t.pagina.locator('form[data-form=gerarDocumento] [name=data_saida]').fill('');
      await t.pagina.locator('form[data-form=gerarDocumento] button', { hasText: 'Gerar o documento' }).click();
      const dlg = t.pagina.locator('dialog[open]').last();
      await dlg.waitFor({ timeout: 15000 });
      const txt = await dlg.innerText();
      t.conferir(/falta preencher/i.test(txt) && txt.includes('Data da entrega das chaves'), 'pergunta com "Data da entrega das chaves"', txt.slice(0, 300));
      await dlg.locator('[data-nao]').click();
      await t.pagina.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 15000 });
      t.conferir(/documento-gerar/.test(await t.pagina.evaluate(() => location.hash)), 'continua na tela de gerar (nada foi gerado)', await t.pagina.evaluate(() => location.hash));
    },
  },
  {
    nome: 'Cadastro do contrato: multa e juros obrigatórios, já com 2 e 1 (Bruno)', rota: (k) => `#/editar/contratos/${k.ids.bruno}`, lugares: ['computador', 'celular'],
    espera: ['Multa por atraso (%) *', 'Juros por atraso (% ao mês) *'],
    async acoes(t) {
      const multa = await t.pagina.locator('[name=multa_percentual]').inputValue();
      const juros = await t.pagina.locator('[name=juros_mensal_percentual]').inputValue();
      t.conferir(multa === '2' && juros === '1', 'multa 2 e juros 1', `multa "${multa}", juros "${juros}"`);
    },
  },
];
