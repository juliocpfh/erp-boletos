// Kit de teste: pedidos do dono de 21/12/2026. (1) Financeiro → Impostos: desde 03/2027 (adiado pelo STF em 21/12/2026; era
// 01/2027) a guia CBS/IBS (3,15%) entra no lugar do PIS/COFINS; janeiro e fevereiro continuam com o PIS/COFINS. (2) Mensagens aos inquilinos: "Imagem no e-mail" (cartão de Natal) é
// reduzida pela tela, aparece na escolha, na prévia do e-mail e na página da mensagem. Fica no fim: grava (uma mensagem nova).

// PNG de 1 × 1 ponto (fictício)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

export default [
  {
    nome: 'Impostos de 01/2027: ainda PIS/COFINS (CBS adiada para 03/2027)', rota: '#/impostos?mes=2027-01',
    espera: ['PIS/COFINS', 'IRPJ', 'CSLL', 'entra no lugar em 03/2027'],
  },
  {
    nome: 'Impostos de 02/2027: ainda PIS/COFINS', rota: '#/impostos?mes=2027-02',
    espera: ['PIS/COFINS', 'guia mensal, vence no dia 25'],
  },
  {
    nome: 'Resultado por imóvel: 11,33% até 02/2027 e 10,83% desde 03/2027', rota: '#/liquido',
    espera: ['até 02/2027', 'desde 03/2027'],
  },
  {
    nome: 'Impostos de 03/2027: CBS/IBS de 3,15% no lugar do PIS/COFINS', rota: '#/impostos?mes=2027-03', limite: 30000,
    async acoes(t) {
      await t.esperarTexto('CBS/IBS');
      const texto = await t.pagina.locator('main, body').first().innerText();
      t.conferir(/3,15\s*%/.test(texto), 'alíquota 3,15%', texto.slice(0, 300));
      t.conferir(/redutor social/.test(texto), 'explica o redutor social', '');
      t.conferir(!/<td><b>PIS\/COFINS/.test(await t.pagina.content()), 'sem a linha do PIS/COFINS', '');
    },
  },
  {
    nome: 'Mensagem de boas festas com imagem no e-mail', rota: '#/comunicacoes?ver=escrever&tema=festas', lugares: ['computador', 'celular', 'nuvem'], limite: 90000,
    async acoes(t) {
      const p = t.pagina;
      await t.esperarTexto('Imagem no e-mail (opcional)');
      t.conferir(await p.locator('[data-imagem-previa]').isHidden(), 'sem imagem no começo', '');
      await p.locator('[data-imagem-arquivo]').setInputFiles({ name: 'cartao-natal.png', mimeType: 'image/png', buffer: PNG });
      await p.locator('[data-imagem-previa]:not([hidden])').waitFor({ timeout: 10000 });
      const valor = await p.locator('[name=imagem]').inputValue();
      t.conferir(valor.startsWith('data:image/jpeg;base64,'), 'imagem reduzida em JPEG', valor.slice(0, 40));
      // tirar e pôr de novo
      await t.clicar('[data-imagem-tirar]');
      t.conferir(await p.locator('[name=imagem]').inputValue() === '', '"Tirar a imagem" limpa', '');
      await p.locator('[data-imagem-arquivo]').setInputFiles({ name: 'cartao-natal.png', mimeType: 'image/png', buffer: PNG });
      await p.locator('[data-imagem-previa]:not([hidden])').waitFor({ timeout: 10000 });
      await t.preencher('[name=telefone_empresa]', '(41) 3333-0000');
      await t.preencher('[name=email_empresa]', 'administracao@exemplo.com.br');
      await t.preencher('[name=titulo]', 'Kit boas festas com imagem');
      await t.clicar('[data-marcar=inquilino]');
      await t.clicar('[data-previa-mensagem]');
      await p.locator('dialog[open] [data-previa-email]').waitFor({ timeout: 10000 });
      const src = await p.locator('dialog[open] [data-previa-email] img[alt=""]').first().getAttribute('src').catch(() => '');
      t.conferir(String(src).startsWith('data:image/jpeg'), 'imagem dentro da prévia do e-mail', String(src).slice(0, 40));
      await t.clicar('dialog[open] button[value=sim]');
      await t.clicar('form[data-mensagem-form] button:not([type])');
      await t.esperarTexto('Mensagem pronta. Confira e envie.');
      await t.esperarTexto('Kit boas festas com imagem');
      t.conferir(await p.locator('[data-imagem-da-mensagem] img').count() === 1, 'imagem na página da mensagem', '');
      const gravada = await t.app((A) => { const m = A.E.d.mensagens.filter((x) => x.titulo === 'Kit boas festas com imagem').pop(); return m ? String(m.imagem || '').slice(0, 23) : ''; });
      t.conferir(gravada === 'data:image/jpeg;base64,', 'imagem gravada na mensagem', gravada);
      if (t.lugar === 'nuvem') {
        // a nuvem aceita o e-mail com a logo e a imagem (Gmail simulado)
        await t.clicar('[data-acao=emailTodosMensagem]');
        await t.esperarTexto('Enviar o e-mail para');
        await t.clicar('dialog[open] button[value=sim]');
        await t.esperarTexto('E-mail enviado', 30000);
      }
    },
  },
];
