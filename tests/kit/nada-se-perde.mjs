// Conferência "nada se perde" (pacote de 06/12/2026, melhoria 82; frente 1, item 5): o dinheiro de cada contrato fecha. Para cada
// contrato do banco: todo boleto tem um destino (pago, em acordo, descontado da garantia, quitado pela reserva, carência ou a cobrar)
// e o registro a que ele aponta existe; a reserva nunca é usada mais de uma vez e, depois da saída, o que sobrou aparece como
// crédito; o ressarcimento do condomínio que entra num boleto ou passa ao seguinte fecha centavo a centavo e, depois da saída, a
// sobra vira crédito; cada acordo soma nas parcelas o total combinado; o cálculo final bate com a conta da garantia. Usado pelo
// teste tests/nada-se-perde.test.mjs (banco do kit) e pode rodar em qualquer banco (ex.: o banco grande de tools/medir-rapidez.mjs).
import * as C from '../../docs/js/calculos.js';
import * as R from '../../docs/js/regras.js';

/** Problemas encontrados no banco ``d`` (lista de textos; vazia = tudo fecha). ``hoje``: o dia do banco (o do kit é fixo). */
export function conferirNadaSePerde(d, hoje = C.hojeIso()) {
  const erros = [];
  const nome = (c) => `${c.inquilino_nome} (contrato nº ${c.id})`;
  const existe = (t, id) => !!(d[t] || []).find((x) => x.id === Number(id));
  for (const c of d.contratos) {
    const boletos = R.boletosDoContrato(d, c.id).filter((cb) => cb.contrato_id === c.id);
    // 1. todo boleto tem um destino, e o registro a que ele aponta existe
    for (const cb of boletos) {
      const qual = `${nome(c)}: boleto ${C.compBr(cb.competencia)} nº ${cb.id}`;
      if (cb.data_pagamento) {
        if (!(Number.isSafeInteger(cb.valor_pago) && cb.valor_pago >= 0)) erros.push(`${qual}: pago sem o valor recebido (${cb.valor_pago})`);
      } else if (R.emAcordo(cb)) {
        const a = (d.acordos || []).find((x) => x.id === cb.acordo_id);
        if (!a || a.desfeito_em) erros.push(`${qual}: "Em acordo" sem acordo ativo (acordo nº ${cb.acordo_id})`);
      } else if (cb.quitado_saida) {
        const e = (d.encerramentos || []).find((x) => x.id === cb.quitado_saida);
        if (!e || e.contrato_id !== c.id) erros.push(`${qual}: descontado da garantia num cálculo final que não existe (nº ${cb.quitado_saida})`);
      } else if (cb.quitado_devolucao) {
        if (!existe('devolucoes_garantia', cb.quitado_devolucao)) erros.push(`${qual}: descontado numa devolução da garantia que não existe (nº ${cb.quitado_devolucao})`);
      } else if (!R.cobertoPelaReserva(cb) && cb.situacao !== 'Carência' && !R.aCobrar(cb)) {
        erros.push(`${qual}: sem destino (situação "${cb.situacao}")`);
      }
      if (cb.acordo_parcela_de) {
        const a = (d.acordos || []).find((x) => x.id === cb.acordo_parcela_de);
        if (!a) erros.push(`${qual}: parcela de um acordo que não existe (nº ${cb.acordo_parcela_de})`);
      }
      if (cb.saldo_saida_de && !existe('encerramentos', cb.saldo_saida_de)) erros.push(`${qual}: boleto do saldo de um cálculo final que não existe`);
      if ((cb.reserva_utilizada || 0) < 0 || (cb.ressarcimento || 0) < 0) erros.push(`${qual}: reserva ou ressarcimento negativo`);
    }
    // 2. reserva: nunca usada mais do que existe; depois da saída (ou da troca), o que sobrou aparece como crédito
    const reserva = c.reserva_valor || 0;
    const usada = boletos.reduce((s, cb) => s + (cb.reserva_utilizada || 0), 0) + (c.reserva_abatida_valor || 0) + (c.reserva_usada_anterior || 0)
      + R.reservaAcertadaNaTroca(d, c);
    if (usada > reserva) erros.push(`${nome(c)}: reserva de ${C.reais(reserva)} usada ${C.reais(usada)} (mais do que existe)`);
    const saiu = c.data_saida && c.data_saida <= hoje;
    const saldoReserva = R.saldoReserva(d, c);
    if (saldoReserva > 0 && saiu && R.competenciaReserva(c) && R.boletoDoMes(d, c.id, C.competenciaDe(c.data_saida))) {
      const credito = R.creditosDaSaida(d, c).itens.find((x) => x.reserva);
      if (!credito || credito.valor !== saldoReserva) erros.push(`${nome(c)}: saiu com ${C.reais(saldoReserva)} de reserva que não aparece como crédito`);
      // com o cálculo final feito, a reserva que sobrou já tem de estar nele (crédito) ou devolvida à parte
      else if (R.encerramentoDo(d, c.id)) erros.push(`${nome(c)}: cálculo final feito sem os ${C.reais(saldoReserva)} de reserva que sobraram`);
    }
    // 3. ressarcimento do condomínio: em cada boleto que pode mudar, o do mês + o que veio do anterior = o abatido + o que passa adiante
    for (const cb of boletos.filter((x) => !R.ehBoletoAvulso(x) && !R.boletoTravado(x))) {
      const proprio = R.ressarcimentosNoBoleto(d, c.id, cb.competencia).valor;
      const entra = proprio + (cb.ressarcimento_sobra_entrou || 0);
      const sai = (cb.ressarcimento || 0) + (cb.ressarcimento_sobra || 0);
      if (entra !== sai) erros.push(`${nome(c)}: boleto ${C.compBr(cb.competencia)}: ressarcimento de ${C.reais(entra)} (do mês e do anterior) mas abate ${C.reais(cb.ressarcimento || 0)} e passa ${C.reais(cb.ressarcimento_sobra || 0)}`);
    }
    const sobra = R.sobraDeRessarcimento(d, c);
    if (sobra.valor > 0 && sobra.credito && !R.creditosDaSaida(d, c).itens.some((x) => x.sobra && x.valor === sobra.valor)) {
      erros.push(`${nome(c)}: sobra de ressarcimento de ${C.reais(sobra.valor)} sem boleto e fora dos créditos`);
    }
    // 4. cálculo final: o saldo gravado é a conta da garantia com os débitos e créditos gravados
    for (const e of (d.encerramentos || []).filter((x) => x.contrato_id === c.id)) {
      const conta = R.calcularEncerramento(e.garantia_valor, e.indice_percentual, e.debitos, e.fci_credito, e.fci_danos, e.creditos);
      if (conta.saldo !== e.saldo) erros.push(`${nome(c)}: cálculo final nº ${e.id} com saldo ${C.reais(e.saldo)}, a conta dá ${C.reais(conta.saldo)}`);
    }
  }
  // 5. acordo ativo: as parcelas somam o total do acordo
  for (const a of (d.acordos || []).filter((x) => !x.desfeito_em)) {
    const parcelas = d.cobrancas.filter((cb) => cb.acordo_parcela_de === a.id);
    const soma = parcelas.reduce((s, cb) => s + R.totais(cb).total_sem_desconto, 0);
    if (!parcelas.length) erros.push(`Acordo nº ${a.id}: sem parcelas`);
    else if (soma !== a.valor_total) erros.push(`Acordo nº ${a.id}: parcelas somam ${C.reais(soma)}, o acordo é de ${C.reais(a.valor_total)}`);
  }
  return erros;
}
