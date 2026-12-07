// Kit de teste: termo aditivo de troca de garantia (pacote de 06/12/2026, lote 5). Antes, gerado sem a troca registrada, o termo
// saía com a garantia de hoje ("caução nova" num termo de caução por fiador) e sem o fiador; agora a tela avisa e não gera até
// a troca ser registrada na página do inquilino. Ana (caução, sem troca de garantia): o aviso aparece e "Gerar o documento"
// é recusado com o que fazer (nada é gravado). O modelo padrão do termo é o 7º de MODELOS_PADRAO (id -7).
export default [
  {
    nome: 'Termo de troca de garantia sem a troca registrada (Ana)', rota: (k) => `#/documento-gerar?modelo=-7&contrato=${k.ids.ana}`,
    espera: ['Termo aditivo de troca de garantia', 'Este contrato ainda não tem troca de garantia registrada'],
    async acoes(t) {
      await t.clicar('Gerar o documento');
      await t.esperarTexto('Registre antes a troca na página do inquilino');
      t.conferir((await t.pagina.evaluate(() => location.hash)).startsWith('#/documento-gerar'), 'continua na tela de gerar (nada gravado)', await t.pagina.evaluate(() => location.hash));
    },
  },
];
