// Kit de teste: pedido do dono de 21/12/2026. Comunicado "Boas festas e novos contatos da empresa (e-mail e WhatsApp)": uma
// mensagem só com o Natal, o cartão no e-mail, o e-mail e o WhatsApp novos e o link para confirmar. Só na nuvem (comunicado
// pede a nuvem). Fica no fim: grava (um comunicado novo).

// PNG de 1 × 1 ponto (fictício)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

export default [
  {
    nome: 'Modelo de boas festas com os contatos novos na lista', rota: '#/comunicacoes?ver=modelos', lugares: ['computador', 'nuvem'],
    espera: ['Boas festas e novos contatos da empresa (e-mail e WhatsApp)', 'feliz Natal'],
  },
  {
    nome: 'Comunicado de boas festas com cartão e WhatsApp novo', rota: '#/comunicacoes?ver=novo&tema=natal', lugares: ['nuvem'], limite: 90000,
    async acoes(t) {
      const p = t.pagina;
      await t.esperarTexto('WhatsApp novo da empresa');
      await t.esperarTexto('Imagem no e-mail (opcional)');
      await p.locator('[data-imagem-arquivo]').setInputFiles({ name: 'cartao-natal.png', mimeType: 'image/png', buffer: PNG });
      await p.locator('[data-imagem-previa]:not([hidden])').waitFor({ timeout: 10000 });
      await t.preencher('[name=telefone_empresa]', '(41) 99999-0000');
      await t.preencher('[name=email_empresa]', 'administracao@exemplo.com.br');
      await t.clicar('form[data-form=criarComunicado] button:not([type])');
      await t.esperarTexto('Comunicado criado. Confira a prévia e envie.');
      await t.esperarTexto('Boas festas, novos contatos da administração');
      t.conferir(await p.locator('[data-imagem-do-comunicado] img').count() === 1, 'cartão na página do comunicado', '');
      const gravado = await t.app((A) => { const c = (A.E.d.comunicados || []).filter((x) => x.modelo === 'natal').pop(); return c ? String(c.imagem || '').slice(0, 23) : ''; });
      t.conferir(gravado === 'data:image/jpeg;base64,', 'cartão gravado no comunicado', gravado);
      await t.clicar('[data-acao=previaComunicado]');
      await p.locator('dialog[open] [data-previa-email]').waitFor({ timeout: 10000 });
      const html = await p.locator('dialog[open] [data-previa-email]').innerHTML();
      t.conferir(/src="data:image\/jpeg/.test(html || ''), 'cartão dentro da prévia do e-mail', '');
      t.conferir(/feliz Natal/.test(html || '') && /WhatsApp: \(41\) 99999-0000/.test(html || ''), 'Natal e WhatsApp novo no e-mail', '');
      const texto = await p.locator('dialog[open]').innerText();
      t.conferir(/Recebi os contatos novos da administração/.test(texto), 'frase do aceite fala dos contatos novos', '');
      await t.clicar('dialog[open] button[value=sim]');
      // a nuvem aceita o e-mail com a logo e o cartão (Gmail simulado)
      await t.clicar('[data-acao=emailTodosComunicado]');
      await t.esperarTexto('Enviar o e-mail com o link para');
      await t.clicar('dialog[open] button[value=sim]');
      await t.esperarTexto('e-mail(s) ', 60000);
    },
  },
];
