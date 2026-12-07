// Kit de teste: melhorias das telas do Pacote 100mil (07/12/2026). Ressarcimentos: "Conferido: sem taxa" para o prédio inteiro
// (Otávio e Quitéria a conferir em 10/2026; em 11/2026 os dois ainda devem 10/2026, então não há botão do prédio); Pendências
// com os botões dos alertas; Imóvel com o percentual que falta para 100%; Inquilinos com a caixa dos inativos; busca do topo com
// um resultado só abre direto. Os passos do fim gravam (no computador): o prédio conferido, a conta de água com o "usar R$ …"
// e o modelo de mensagem salvo que aparece na hora.
export default [
  {
    nome: 'Ressarcimentos 11/2026: sem botão do prédio (Otávio e Quitéria devem 10/2026 antes)', rota: '#/ressarcimentos?mes=2026-11', lugares: ['computador'],
    async acoes(t) {
      await t.esperarTexto('Quitéria Condomínio Teste');
      const n = await t.pagina.locator('[data-acao=condominioConferidoPredio]').count();
      t.conferir(n === 0, 'sem "Conferido: sem taxa" do prédio quando só 1 pode conferir', `${n} botão(ões)`);
    },
  },
  {
    nome: 'Pendências: alertas com "Adiar 7 dias", "Já estou cuidando" e "Desligar"', rota: '#/pendencias', lugares: ['computador', 'celular'],
    async acoes(t) {
      await t.esperarTexto('Alertas');
      const [adiar, cuidando] = await t.pagina.evaluate(() => [document.querySelectorAll('#alertas [data-acao=adiarAlerta][data-modo=adiado]').length,
        document.querySelectorAll('#alertas [data-acao=adiarAlerta][data-modo=cuidando]').length]);
      t.conferir(adiar > 0 && adiar === cuidando, 'cada alerta com "Adiar" e "Já estou cuidando"', `${adiar} adiar, ${cuidando} cuidando`);
      const texto = await t.texto();
      t.conferir(!texto.includes('use os botões dele no Painel'), 'sem mandar voltar ao Painel', 'ainda manda ao Painel');
    },
  },
  {
    nome: 'Imóvel: percentual da empresa da NF com o que falta (já 100%: vem 100 para alterar)', rota: (k) => `#/imovel/${k.ids.imovelQuiteria}`, lugares: ['computador'],
    async acoes(t) {
      const v = await t.pagina.locator('form[data-form=participacao] [name=percentual]').inputValue();
      t.conferir(v === '100', 'percentual 100 (nunca mais o 50 fixo)', v);
    },
  },
  {
    nome: 'Inquilinos: caixa "Inativos e histórico" com o número no título', rota: '#/inquilinos', lugares: ['computador', 'celular'],
    async acoes(t) {
      const n = await t.pagina.locator('details#inativos summary').count();
      t.conferir(n === 1, 'caixa dos inativos que abre e fecha', `${n} caixa(s)`);
    },
  },
  {
    nome: 'Busca do topo: "Quitéria" tem um resultado só e abre direto a página dela', rota: '#/', lugares: ['computador'],
    async acoes(t) {
      await t.preencher('.busca-topo input[name=q]', 'Quitéria');
      await t.pagina.locator('.busca-topo input[name=q]').press('Enter');
      await t.esperarTexto('aberto direto');
      t.conferir(t.pagina.url().endsWith(`#/contrato/${t.ids.quiteria}`), 'abriu a página da Quitéria', t.pagina.url());
      await t.pagina.goBack();
      await t.esperarTexto('Busca');
      t.conferir(/#\/buscar\?q=/.test(t.pagina.url()), 'o "voltar" mostra a busca', t.pagina.url());
    },
  },
  // ---- daqui para baixo grava (só no computador)
  {
    nome: 'Ressarcimentos 10/2026: "Conferido: sem taxa" para o prédio (Otávio e Quitéria)', rota: '#/ressarcimentos?mes=2026-10', lugares: ['computador'],
    async acoes(t) {
      const botao = t.pagina.locator('[data-acao=condominioConferidoPredio]');
      const texto = await botao.first().innerText().catch(() => '');
      t.conferir(/sem taxa para 2 inquilinos/.test(texto), 'botão do prédio para 2 inquilinos', texto || 'sem o botão');
      await botao.first().click();
      await t.esperarTexto('Quitéria Condomínio Teste');
      await t.clicar('dialog[open] button[value="sim"]');
      await t.esperarTexto('2 inquilinos marcados como conferido');
      const a = await t.pagina.locator('tr', { hasText: 'Otávio Condomínio Teste' }).first().innerText();
      t.conferir(/conferido até 10\/2026/.test(a), 'Otávio conferido até 10/2026', a);
    },
  },
  {
    nome: 'Contas do imóvel: "usar R$ 187,40" põe o último valor no campo', rota: (k) => `#/contas/${k.ids.imovelQuiteria}?comp=2026-10`, lugares: ['computador'],
    async acoes(t) {
      await t.preencher('[name=valor_0]', '187,40');
      await t.clicar('form[data-form=lancarContas] button:not([type])');
      await t.esperarTexto('1 conta(s) lançada(s)');
      await t.abrir(`#/contas/${t.ids.imovelQuiteria}?comp=2026-11`);
      await t.clicar('[data-acao=usarValorConta][data-n="0"]');
      const v = await t.pagina.locator('[name=valor_0]').inputValue();
      t.conferir(v === '187,40', 'campo da água com 187,40', v);
    },
  },
  {
    nome: 'Nova mensagem: modelo salvo aparece na hora em "Começar de um modelo"', rota: '#/comunicacoes?ver=escrever', lugares: ['computador'], limite: 60000,
    async acoes(t) {
      await t.esperarTexto('Nova mensagem aos inquilinos');
      await t.clicar('[data-salvar-modelo]');
      await t.preencher('dialog[open] [name=nome]', 'Modelo do kit');
      await t.clicar('dialog[open] button[value="sim"]');
      await t.esperarTexto('Modelo "Modelo do kit" salvo');
      const escolhido = await t.pagina.locator('[data-modelo-mensagem] option:checked').innerText();
      t.conferir(escolhido === 'Modelo do kit (salvo)', 'o modelo salvo já está na lista e escolhido', escolhido);
    },
  },
];
