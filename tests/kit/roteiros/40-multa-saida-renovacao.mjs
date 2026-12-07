// Kit de teste: multa da saída antecipada depois de renovação com prazo (decisão do dono de 07/12/2026, regra
// multa_saida_base_renovacao). Paulo: 6 meses de 01/01/2026 a 01/07/2026, renovado até 01/07/2027, sai em 25/11/2026 →
// R$ 6.000,00 × 218/365 dias = R$ 3.583,56, contados do prazo da renovação; aviso do fiador (Súmula 214). Não grava.

const LINHA = 'Multa pela saída antecipada: R$ 3.583,56 (3 aluguéis de R$ 2.000,00, proporcional aos 218 de 365 dias que faltavam para 01/07/2027, prazo da renovação, de 01/07/2026 a 01/07/2027)';

export default [
  {
    nome: 'Cálculo final: multa da saída pelo prazo da renovação (Paulo)', rota: (k) => `#/novo/encerramentos?contrato=${k.ids.paulo}`,
    espera: ['Saída e cálculo final - Paulo Renovação Teste', 'Multa sugerida pela saída', 'contados do prazo da renovação, de 01/07/2026 a 01/07/2027',
      'Incluída nos débitos', 'precisa ter a assinatura do fiador', 'Súmula 214', 'inquilino (pessoa física) foi transferido pelo empregador'],
    async acoes(t) {
      const desc = t.pagina.locator('#app main form [name="debitos_descricao"]');
      await t.clicar('Usar R$ 3.583,56');
      await t.esperarTexto('Incluída nos débitos');
      const texto = await desc.inputValue();
      t.conferir(texto.includes(LINHA), 'a linha da multa com o prazo da renovação na descrição', texto);
    },
  },
  { nome: 'Regras do sistema: base da multa depois da renovação', rota: '#/regras',
    // o título da regra sai em maiúsculas na tela (CSS): confere a explicação
    espera: ['Vale só para o contrato renovado com nova data de término', 'A troca de titular não é renovação'] },
];
