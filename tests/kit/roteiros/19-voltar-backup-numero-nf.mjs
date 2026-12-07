// Kit de teste: "Voltar para este dia" (backups da nuvem) não faz o número da NF voltar (decisão do dono de 07/12/2026). A tela
// dos backups abre e o aviso da janela traz o número da próxima NF de hoje. A volta em si é conferida em tests/nfse-dobro.test.mjs
// (o kit não tem backup diário na nuvem local, e voltar apagaria os dados do kit).
export default [
  {
    nome: 'Backups da nuvem: aviso de que o número da NF não volta', rota: '#/backups-nuvem', lugares: ['nuvem'],
    async acoes(t) {
      await t.esperarTexto('Backups da nuvem');
      const r = await t.pagina.evaluate(async () => {
        const A = await import('/js/app.js');
        return { aviso: A.R.avisoNumeroNfNaVolta(A.E.d, '2026-12-05'), proxima: A.E.d.proxima_fatura };
      });
      t.conferir(Number.isInteger(r.proxima) && r.aviso === `O número da próxima NF continua ${String(r.proxima).padStart(4, '0')}: números de NF nunca voltam, mesmo voltando o sistema para 05/12/2026.`,
        'o aviso traz o número da próxima NF de hoje', JSON.stringify(r));
    },
  },
];
