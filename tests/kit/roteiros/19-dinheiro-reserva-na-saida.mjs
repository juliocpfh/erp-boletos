// Kit de teste: pacote de 06/12/2026, lote 2 (dinheiro). Olga entrou em 10/11/2026 com reserva de R$ 2.000,00 e sai hoje (25/11):
// o boleto 11/2026 (16/30 = R$ 960,00) ficou quitado pela reserva e sobram R$ 1.040,00, que vêm em "Créditos" no cálculo final (A2);
// o boleto 12/2026, feito à mão no banco antes da saída, não tem nenhum dia ocupado: fica fora dos débitos, com o aviso (A5).
// Só confere: não grava nada (o banco do kit fica igual).

export default [
  {
    nome: 'Cálculo final com a reserva que sobrou (Olga)', rota: (k) => `#/novo/encerramentos?contrato=${k.ids.olga}`,
    espera: ['Saída e cálculo final - Olga Reserva Teste', 'Saída em 25/11/2026', 'Crédito do inquilino: R$ 1.040,00 (reserva não usada)',
      'o boleto de 12/2026 não tem nenhum dia ocupado e fica fora dos débitos'],
    async acoes(t) {
      const creditos = await t.pagina.locator('#app main [name="creditos_descricao"]').inputValue();
      t.conferir(creditos.includes('Reserva não usada (dada em 05/11/2026): R$ 1.040,00'), 'a linha da reserva nos créditos', creditos);
      const debitos = await t.pagina.locator('#app main [name="debitos_descricao"]').inputValue();
      t.conferir(!debitos.includes('12/2026'), 'o boleto de 12/2026 fora dos débitos', debitos);
    },
    lugares: ['computador', 'celular', 'nuvem', 'pc'],
  },
  {
    nome: 'Página de Olga: aviso da reserva que sobrou', rota: (k) => `#/contrato/${k.ids.olga}`, lugares: ['computador', 'celular'],
    espera: ['Reserva não usada de R$ 1.040,00', 'crédito de Olga Reserva Teste'],
  },
];
