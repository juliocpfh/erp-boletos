// Kit de teste: Backups da nuvem (pacote melhorias 100mil, 07/12/2026). Duas substituições dos dados no mesmo dia (como dois
// "Voltar para este dia" seguidos) guardam DUAS cópias "antes da substituição", cada uma com a hora; antes, a 2ª gravava por
// cima da 1ª e o que foi lançado naquele dia se perdia. As substituições trocam os dados pelos mesmos (nada muda no banco do kit).
export default [
  {
    nome: 'Backups da nuvem: duas voltas no mesmo dia guardam duas cópias com a hora', rota: '#/backups-nuvem', lugares: ['nuvem'], limite: 90000,
    async acoes(t) {
      await t.app(async (A) => {
        for (let i = 0; i < 2; i += 1) {
          const d = await A.E.nuvem.api('GET', 'tudo');
          A.E.d = await A.E.nuvem.importar(d, { substituir: true, manterUsuarios: true });
        }
      });
      // a tela já estava aberta (lista vista há segundos): ao abrir de novo, a lista vem da nuvem, com as cópias novas
      await t.abrir('#/');
      await t.abrir('#/backups-nuvem');
      await t.esperarTexto('cópia feita logo antes de substituir os dados');
      const linhas = await t.pagina.locator('tr', { hasText: 'cópia feita logo antes de substituir' }).allInnerTexts();
      t.conferir(linhas.length >= 2, 'duas cópias "antes da substituição"', `${linhas.length} cópia(s): ${linhas.join(' | ').slice(0, 300)}`);
      t.conferir(linhas.every((l) => /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(l)), 'cada cópia com o dia e a hora', linhas.join(' | ').slice(0, 300));
      const nomes = await t.pagina.locator('tr', { hasText: 'cópia feita logo antes de substituir' }).locator('[data-acao=baixarBackupNuvem]').evaluateAll((bs) => bs.map((b) => b.dataset.nome));
      t.conferir(new Set(nomes).size === nomes.length && nomes.every((n) => /-\d{2}h\d{2}m\d{2}-antes-da-substituicao\./.test(n)), 'nomes diferentes, com a hora', nomes.join(', '));
    },
    espera: ['Backups da nuvem', 'Voltar para este dia'],
  },
];
