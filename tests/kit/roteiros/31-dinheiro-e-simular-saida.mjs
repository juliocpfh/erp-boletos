// Kit de teste: pacote 100mil, melhorias 9, 10 e 14 (07/12/2026). Só confere: nada é gravado (o banco do kit fica igual).
// - Inquilinos → "Dinheiro a devolver": Gabriel (saldo do cálculo final R$ 3.400,00 ainda não devolvido), Olga (reserva que sobrou,
//   R$ 1.040,00), Helena (saiu hoje, caução sem o cálculo final) e a reserva de Júlia; a mesma caixa na página do Gabriel.
// - Simular a saída de Ana em 15/01/2027 com aviso em 15/12/2026: aluguel de 01/2027 15/30 dias, multa antecipada, caução.
// - Regras do sistema: a regra nova "Dias sem atendimento nos bancos" aparece vazia (nenhum).

export default [
  {
    nome: 'Inquilinos: aba Dinheiro a devolver', rota: '#/dinheiro-inquilinos', lugares: ['computador', 'celular', 'nuvem', 'pc'],
    espera: ['Dinheiro a devolver', 'Gabriel Saída Teste', 'Saldo do cálculo final da saída a devolver: R$ 3.400,00',
      'Reserva ainda não usada: R$ 1.040,00 (entra como crédito no cálculo final)', 'Caução depositada, ainda sem o cálculo final: R$ 5.400,00'],
    async acoes(t) {
      const texto = await t.pagina.locator('#app main').innerText();
      t.conferir(!texto.includes('Ana Caução Teste'), 'a caução de quem continua no imóvel não entra', '');
    },
  },
  {
    nome: 'Página do Gabriel: dinheiro do inquilino com a empresa', rota: (k) => `#/contrato/${k.ids.gabriel}`, lugares: ['computador', 'celular'],
    espera: ['Dinheiro do inquilino com a empresa: R$ 3.400,00', 'Ver de todos os inquilinos'],
  },
  {
    nome: 'Simular a saída de Ana (15/01/2027, aviso em 15/12/2026)', rota: (k) => `#/simular-saida?contrato=${k.ids.ana}&data=2027-01-15&aviso=2026-12-15`,
    lugares: ['computador', 'celular', 'nuvem', 'pc'],
    espera: ['Simular a saída', 'Aluguel 01/2027 (15/30 dias): R$ 908,50', 'Multa pela saída antecipada: R$ 4.955,92', 'O inquilino ainda paga',
      'Aluguel 12/2026: R$ 1.808,50 (vence 10/01/2027, antes da saída: ele paga normalmente)'],
  },
  {
    nome: 'Simular a saída: outra data pelo formulário', rota: (k) => `#/simular-saida?contrato=${k.ids.ana}`, lugares: ['computador'],
    espera: ['Simular a saída', 'Se sair em'],
    async acoes(t) {
      await t.pagina.locator('#app main form[data-ir="simular-saida"] input[name=data]').fill('2026-12-20');
      await t.pagina.locator('#app main form[data-ir="simular-saida"] button').click();
      await t.pagina.waitForFunction(() => location.hash.includes('data=2026-12-20'), null, { timeout: 15000 });
      await t.pagina.waitForFunction(() => document.querySelector('#app main')?.innerText.includes('Se sair em 20/12/2026'), null, { timeout: 15000 });
      const texto = await t.pagina.locator('#app main').innerText();
      t.conferir(texto.includes('Aluguel 12/2026 (20/30 dias): R$ 1.208,50'), 'o formulário refaz a simulação com a data nova', texto.slice(0, 300));
    },
  },
  {
    nome: 'Página de Ana: botão Simular a saída', rota: (k) => `#/contrato/${k.ids.ana}`, lugares: ['computador'],
    espera: ['Simular a saída', 'Informar data de saída'],
  },
  {
    nome: 'Regras do sistema: dias sem atendimento nos bancos (vazio)', rota: '#/regras', lugares: ['computador'],
    espera: ['Regras do sistema'],
    async acoes(t) {
      const campo = t.pagina.locator('#app main [name="r_feriados_bancarios"]');
      t.conferir((await campo.count()) === 1, 'o campo da regra nova está na tela', String(await campo.count()));
      t.conferir((await campo.inputValue()) === '', 'começa vazio (comportamento de sempre)', await campo.inputValue());
    },
  },
];
