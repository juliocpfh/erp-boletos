// Financeiro: visão geral do mês (extratos), resultado bruto e líquido por imóvel (custos e Airbnb lançados ali), impostos, inadimplência, onde está a caução e contas pagas por nós.
import { podeUsuario } from '../app.js';
import * as C from '../calculos.js';
import * as Z from '../conciliacao.js';
import { compBr, dataBr, hojeIso, pct, reais } from '../calculos.js';
import * as F from '../formularios.js';
import { esc } from '../formularios.js';
import * as P from '../poupanca.js';
import * as R from '../regras.js';
import { caixaPagarPeloBanco, sugestaoDe } from './banco.js';
import { linkComprovante } from './cadastros.js';
import { botao, buscar, d, etiqueta, link, naoEncontrado, opera, ordenar, taxasDaPoupanca } from './comum.js';

/** Acordos em andamento (com boleto ainda em aberto): o que falta pagar de cada um. */
function caixaAcordos(hoje) {
  const ativos = (d().acordos || []).filter((a) => !a.desfeito_em).map((a) => ({ a, parcelas: R.parcelasDoAcordo(d(), a) }))
    .filter((x) => x.parcelas.some((cb) => !cb.data_pagamento)).sort((x, y) => y.a.data.localeCompare(x.a.data));
  if (!ativos.length) return '';
  return `<div class="cartao rolagem"><h2>Acordos em andamento</h2><table><tr><th>Inquilino</th><th>Acordo</th><th>Boletos</th><th>Termo assinado</th><th class="n">Falta pagar</th></tr>
    ${ativos.map(({ a, parcelas }) => { const c = buscar('contratos', a.contrato_id) || {}; const abertos = parcelas.filter((cb) => !cb.data_pagamento);
      return `<tr><td><a href="#/contrato/${c.id}">${esc(c.inquilino_nome || '')}</a></td><td>${dataBr(a.data)} · ${esc(a.referente)}<br><span class="suave">total ${reais(a.valor_total)} em ${a.parcelas}</span></td>
        <td>${parcelas.map((cb) => `<a href="#/cobranca/${cb.id}">${esc(cb.acordo_parcela || 'boleto')}</a> ${dataBr(cb.vencimento)} ${cb.data_pagamento ? etiqueta('pago', 'ok') : C.vencido(cb.vencimento, hoje) ? etiqueta('vencido', 'perigo') : ''}`).join('<br>')}</td>
        <td>${a.termo_assinado ? etiqueta('anexado', 'ok') : etiqueta('falta', 'aviso')} ${parcelas[0] ? `<a href="#/cobranca/${parcelas[0].id}">${a.termo_assinado ? 'ver' : 'anexar'}</a>` : ''}</td>
        <td class="n">${reais(abertos.reduce((s, cb) => s + R.totais(cb).a_pagar_sem_desconto, 0))}</td></tr>`; }).join('')}</table></div>`;
}

/** Inadimplência por tempo de atraso (R.faixasDeAtraso): boletos, inquilinos, valor do boleto e valor de hoje em cada faixa. */
function caixaFaixasAtraso(r) {
  if (!r.devedores.length) return '';
  const faixas = R.faixasDeAtraso(r.devedores);
  return `<div class="cartao rolagem"><h2>Por tempo de atraso</h2><table class="compacta"><tr><th>Atraso</th><th class="n">Boletos</th><th class="n">Inquilinos</th><th class="n">Em aberto</th><th class="n">Hoje, com multa e juros</th></tr>
    ${faixas.map((f) => `<tr class="${f.boletos ? '' : 'suave'}"><td>${f.ate > 90 && f.boletos ? `<b>${esc(f.nome)}</b>` : esc(f.nome)}</td><td class="n">${f.boletos}</td><td class="n">${f.inquilinos}</td><td class="n">${reais(f.valor)}</td><td class="n">${f.boletos ? `<b>${reais(f.valorHoje)}</b>` : reais(0)}</td></tr>`).join('')}
    <tr class="total"><td>Total</td><td class="n">${faixas.reduce((s, f) => s + f.boletos, 0)}</td><td class="n">${r.devedores.length}</td><td class="n">${reais(r.total)}</td><td class="n">${reais(r.totalHoje)}</td></tr></table>
    <p class="suave">Cada boleto vencido entra na faixa dos seus dias de atraso (contados desde o vencimento): um inquilino com dois boletos atrasados pode aparecer em duas faixas, por isso o total de inquilinos pode ser menor que a soma. "Hoje" é o valor se pagar hoje, com multa e juros.</p></div>`;
}

/** Inadimplência: quem está devendo, há quantos dias, quanto hoje; e quem costuma atrasar. */
export function telaInadimplencia() {
  const hoje = C.hojeIso();
  const r = R.inadimplencia(d(), hoje);
  const imovelDe = (c) => (buscar('imoveis', c.imovel_id) || {}).nome || '';
  return `${topoFinanceiro('inadimplencia')}<div class="cabecalho"><h2>Inadimplência</h2><div>${link('#/cobrancas', 'Ver boletos')}</div></div>
    <div class="numeros">
      <div class="cartao"><div class="grande">${r.devedores.length}</div>inquilino(s) em atraso</div>
      <div class="cartao"><div class="grande">${r.devedores.reduce((s, x) => s + x.boletos.length, 0)}</div>boleto(s) vencido(s)</div>
      <div class="cartao"><div class="grande">${reais(r.total)}</div>em aberto (valor do boleto)</div>
      <div class="cartao"><div class="grande">${reais(r.totalHoje)}</div>hoje, com multa e juros</div></div>
    ${caixaFaixasAtraso(r)}
    <div class="cartao rolagem"><h2>Em atraso agora</h2><table><tr><th>Imóvel / inquilino</th><th>Boletos vencidos</th><th class="n">Dias (mais antigo)</th><th class="n">Em aberto</th><th class="n">Hoje, com multa e juros</th><th>Próximo passo</th></tr>
      ${r.devedores.map((x) => `<tr class="${x.diasMax >= R.regra('dias_vermelho', x.contrato) ? 'fora' : ''}"><td><a href="#/contrato/${x.contrato.id}"><b>${esc(imovelDe(x.contrato))}</b></a><br>${esc(x.contrato.inquilino_nome)}${x.contrato.inquilino_telefone ? `<br><span class="suave">${esc(x.contrato.inquilino_telefone)}</span>` : ''}${R.geraNf(x.contrato) ? '' : `<br>${etiqueta('boleto de controle', 'controle')}`}</td>
        <td>${x.boletos.map((b) => `<a href="#/cobranca/${b.cobranca.id}">${R.ehParcelaAcordo(b.cobranca) ? esc(`acordo ${b.cobranca.acordo_parcela || ''}`.trim()) : compBr(b.cobranca.competencia)}</a> <span class="suave">venceu ${dataBr(b.cobranca.vencimento)} · ${b.dias} dia(s)</span> ${botao('segundaVia', '2ª via', { id: b.cobranca.id }, 'secundario mini')}`).join('<br>')}</td>
        <td class="n"><b>${x.diasMax}</b></td><td class="n">${reais(x.total)}</td><td class="n"><b>${reais(x.totalHoje)}</b></td>
        <td>${esc(x.passo)}${opera() ? `<br>${botao('lembrete', 'Cobrar', { id: x.boletos[0].cobranca.id }, 'secundario pequeno')} ${x.boletos.some((b) => !R.ehComplementoCaucao(b.cobranca)) ? botao('fazerAcordo', 'Fazer acordo', { contrato: x.contrato.id }, 'secundario pequeno') : ''}` : ''}</td></tr>`).join('')
      || '<tr><td colspan="6" class="suave">Nenhum boleto vencido em aberto. 🎉</td></tr>'}</table>
      <p class="suave">A partir de ${R.regra('dias_vermelho')} dias de atraso em vermelho${R.especiaisDiferentes(d(), 'dias_vermelho').map((x) => ` (na regra especial "${esc(x.nome)}": ${x.valor} dias)`).join('')}. "Hoje" é o que o banco cobraria se pagasse hoje (sem desconto, com multa e juros). Quem está aqui também aparece nos Alertas do Painel. Próximo passo (só aviso, nada é enviado sozinho): ${R.reguaCobranca().reverse().map((p) => `${p.dias} dia(s) de atraso: ${p.passo.toLocaleLowerCase('pt-BR')}`).join('; ')}. "Fazer acordo": os boletos vencidos viram boletos novos e saem desta lista; se um boleto do acordo atrasar, o inquilino volta. Contrato encerrado (inativo ou com a saída registrada) não entra: o que ficou devendo vai no cálculo final da saída e nos boletos em aberto.</p></div>
    ${caixaAcordos(hoje)}
    <div class="cartao rolagem"><h2>Quem costuma atrasar (últimos 12 meses)</h2><table><tr><th>Imóvel / inquilino</th><th class="n">Pagos com atraso</th><th class="n">Atraso médio</th><th class="n">Maior atraso</th></tr>
      ${r.historico.map((x) => `<tr><td><a href="#/contrato/${x.contrato.id}"><b>${esc(imovelDe(x.contrato))}</b></a><br>${esc(x.contrato.inquilino_nome)}</td>
        <td class="n">${x.atrasados} de ${x.pagos}</td><td class="n">${x.mediaDias} dia(s)</td><td class="n">${x.maiorAtraso} dia(s)</td></tr>`).join('')
      || '<tr><td colspan="4" class="suave">Ninguém pagou com atraso nos últimos 12 meses.</td></tr>'}</table>
      <p class="suave">Conta os boletos pagos depois do vencimento (quem marcou "pagou em dia" não conta).</p></div>`;
}

/** Contas que nós pagamos num imóvel: lançar o mês de uma vez e ver os lançamentos. */
/** Mês sugerido para lançar contas: o atual, ou o mais recente (até 2 meses atrás) que tenha conta nossa. */
function mesComContas(imovelId) {
  const atual = C.competenciaDe(C.hojeIso());
  for (let k = 0; k <= R.regra('meses_depois_de_alugar'); k += 1) {
    const m = C.somarMeses(atual, -k);
    if (R.contasPermitidas(d(), imovelId, m).tipos.length) return m;
  }
  return atual;
}

/** Quantos lançamentos as listas mostram de saída (os mais recentes); o resto aparece em "Ver todos". */
const LIMITE_CONTAS = 60;
const LIMITE_QUADRO = 12;
/** Aviso no pé da lista cortada: "Mostrando os 60 mais recentes de 72 · Ver todos". */
const maisAntigos = (total, mostrados, href) => (total > mostrados ? `<p class="suave" data-mais-antigos>Mostrando os ${mostrados} mais recentes de ${total}. ${link(href, 'Ver todos (também os mais antigos)', '')}</p>` : '');
/**
 * "×" de excluir a conta paga por nós: só na lançada à mão. A que veio do extrato mostra "extrato" e a paga pelo sistema via C6,
 * "pelo banco" (excluir as duas é recusado: o destino se desfaz na tela Banco). Mesma regra no quadro "+ custo" e em "Contas pagas por nós".
 */
// conta paga pelo banco (2026-11-20): só o administrador corrige o lançamento (valor, mês, imóvel); o pagamento no banco fica
const corrigirBanco = (x) => (x.pagamento_banco_id && podeUsuario('admin') ? `<br>${botao('corrigirContaBanco', 'Corrigir', { id: x.id }, 'secundario mini')}` : '');
const excluirDespesa = (x) => (x.movimentacao_id ? `<span class="suave">extrato</span>${corrigirBanco(x)}` : x.pagamento_banco_id ? `<span class="suave">pelo banco</span>${corrigirBanco(x)}`
  : opera() ? botao('excluir', '×', { tabela: 'despesas', id: x.id }, 'x-excluir', `Excluir ${x.tipo} de ${compBr(x.competencia)} (${reais(x.valor)})?`) : '');

/** Coluna "Banco" dos lançamentos: movimentação do extrato ligada à conta (com o comprovante) ou "sem extrato". */
function bancoDaDespesa(x) {
  const m = (d().movimentacoes_banco || []).find((y) => y.despesa_id === x.id || (x.movimentacao_id && y.id === x.movimentacao_id));
  const peloBanco = x.pagamento_banco_id || (d().pagamentos_banco || []).some((p) => p.despesa_id === x.id && p.situacao === 'pago');
  if (!m) return `${peloBanco ? etiqueta('pelo banco', 'info') : `<a class="suave" href="#/banco?imovel=${x.imovel_id}">sem extrato</a>`}`;
  const nome = m.comprovante || m.comprovante_contador;
  return `${peloBanco ? `${etiqueta('pelo banco', 'info')} ` : ''}<a href="#/banco?conta=${esc(m.conta_id)}&mes=${String(m.data).slice(0, 7)}">${dataBr(m.data)}</a>${nome ? `<br><span class="suave" title="${esc(nome)}">📎 comprovante</span>` : `<br>${etiqueta('sem comprovante', 'aviso')}`}`;
}

export function telaContas(rota) {
  const i = buscar('imoveis', rota.partes[1]);
  // sem o número do imóvel (#/contas): escolher o imóvel numa lista, em vez de "Imóvel não encontrado"
  if (!i && !rota.partes[1]) {
    return `<p class="suave"><a href="#/resultados">← Financeiro</a></p><h1>Contas do imóvel</h1><div class="cartao"><p>Escolha o imóvel para lançar ou ver as contas:</p>
      <ul>${ordenar(d().imoveis, 'nome').map((x) => `<li><a href="#/contas/${x.id}">${esc(x.nome)}</a></li>`).join('') || '<li class="suave">Nenhum imóvel cadastrado.</li>'}</ul></div>`;
  }
  if (!i) return naoEncontrado('Imóvel não encontrado', '#/imoveis', 'Ver os imóveis');
  const comp = C.competenciaValida(rota.q.comp, mesComContas(i.id));
  const ultimos = R.ultimosValores(d(), i.id);
  const permitidas = R.contasPermitidas(d(), i.id, comp);
  const doMes = R.despesasDo(d(), i.id).filter((x) => x.competencia === comp);
  const hoje = C.hojeIso();
  // os 60 mais recentes; "Ver todos" (todos=1) mostra o resto (conta antiga lançada errada precisa ser achada para excluir)
  const todas = R.despesasDo(d(), i.id);
  const lista = rota.q.todos === '1' ? todas : todas.slice(0, LIMITE_CONTAS);
  const linha = (tipo, n) => {
    const u = ultimos[tipo];
    const ja = doMes.filter((x) => x.tipo === tipo).reduce((t, x) => t + x.valor, 0);
    const doInquilino = permitidas.motivo !== 'vago' && permitidas.motivo !== 'alugou' && !permitidas.tipos.includes(tipo);
    return `<tr><td><b>${esc(tipo)}</b><input type="hidden" name="tipo_${n}" value="${esc(tipo)}">${doInquilino ? '<br><span class="suave">pelo contrato, do inquilino</span>' : ''}</td>
      <td><input name="valor_${n}" data-dinheiro inputmode="decimal" placeholder="0,00"${u ? ` data-ultimo="${F.dinheiroTexto(u.valor)}"` : ''} style="width:130px"></td>
      <td><input type="date" name="venc_${n}" style="width:auto"></td>
      <td class="nw"><input type="date" name="data_${n}" data-copia-vencimento="venc_${n}" tabindex="-1" style="width:auto" title="Copia o vencimento; clique para mudar se pagou em outro dia" aria-label="Pago em"></td>
      <td><input name="obs_${n}" placeholder="${tipo === 'Outra' ? 'qual conta? (ex.: taxa de lixo)' : 'opcional'}"></td>
      <td class="suave nw">${u ? `último: ${reais(u.valor)} (${compBr(u.competencia)})${u.valor ? ` ${botao('usarValorConta', `usar ${reais(u.valor)}`, { n }, 'secundario mini')}` : ''}` : ''}${ja ? `<br><b>já lançado neste mês: ${reais(ja)}</b>` : ''}</td></tr>`;
  };
  return `<p class="suave"><a href="#/resultados">← Financeiro</a> · <a href="#/imovel/${i.id}">${esc(i.nome)}</a></p>
    <h1>Contas pagas por nós · ${esc(i.nome)}</h1>
    <div class="alerta ${permitidas.motivo === 'alugou' ? 'aviso' : 'info'}">${{
    vago: `<b>Imóvel vago em ${compBr(comp)}:</b> as contas são nossas.`,
    alugou: `<b>Alugado há pouco</b> (entrada de ${esc(permitidas.contrato ? permitidas.contrato.inquilino_nome : '')} em ${permitidas.contrato ? dataBr(permitidas.contrato.data_entrada) : ''}): até ${R.regra('meses_depois_de_alugar')} meses depois de alugar, dá para lançar as contas do período vago que chegam atrasadas.`,
    incluso: `<b>Pelo contrato do inquilino</b>, estas contas estão incluídas no aluguel e são nossas: ${esc(permitidas.tipos.join(', '))}.`,
    inquilino: `<b>Em ${compBr(comp)}, pelo contrato, o inquilino paga as contas.</b> Lance aqui só o que for nosso (ex.: débito antigo, troca de titular).`,
  }[permitidas.motivo]}
      O IPTU pago por nós é lançado na caixa do IPTU do imóvel (já abate dos resultados).</div>
    <form class="cartao" data-form="lancarContas">
      <input type="hidden" name="imovel" value="${i.id}">
      <div class="acoes" style="margin-bottom:10px"><label style="margin:0" for="contas-mes">Mês de referência</label><input type="hidden" name="competencia" value="${esc(comp)}">
        <input type="month" id="contas-mes" value="${esc(comp)}" style="width:auto" class="campo-mes" data-sem-aviso>${botao('irMesContas', 'Ir', { imovel: i.id }, 'secundario pequeno')}
        <button type="button" class="secundario pequeno" data-acao="repetirContas">Repetir os últimos valores</button></div>
      <div class="rolagem"><table class="responsiva"><tr><th>Conta</th><th>Valor pago</th><th>Vencimento</th><th>Pago em</th><th>Observação</th><th></th></tr>
        ${R.tiposDespesa(d()).map(linha).join('')}</table></div>
      <p class="suave">Preencha só as contas pagas. Verificou e não há conta no mês? Informe 0,00 e escreva na observação (ex.: "verificado, sem conta em aberto"): fica registrado e conta como lançado no fechamento. Entram nos Resultados pela data do pagamento. "Pago em" copia o vencimento (vencimento depois de hoje: hoje); clique nele para mudar se pagou em outro dia. "Repetir os últimos valores" copia o último valor de cada conta (bom para condomínio e valores fixos).</p>
      <div class="acoes"><button>Lançar</button></div></form>
    ${caixaPagarPeloBanco(i, comp)}
    <div class="cartao"><h2>Lançamentos</h2><div class="rolagem"><table class="responsiva"><tr><th>Mês</th><th>Conta</th><th class="n">Valor</th><th>Vencimento</th><th>Pago em</th><th>Observação</th><th>Banco</th><th></th></tr>
      ${lista.map((x) => `<tr><td>${compBr(x.competencia)}</td><td>${esc(x.tipo)}</td><td class="n">${reais(x.valor)}</td><td>${x.vencimento ? dataBr(x.vencimento) : '-'}</td><td>${dataBr(x.data_pagamento)}</td><td>${esc(x.observacoes || '')}</td><td>${bancoDaDespesa(x)}</td>
        <td class="n">${excluirDespesa(x)}</td></tr>`).join('')
      || '<tr><td colspan="8" class="suave">Nenhuma conta lançada.</td></tr>'}</table></div>
      ${maisAntigos(todas.length, lista.length, `#/contas/${i.id}?comp=${comp}&todos=1`)}
      <p class="suave">Coluna "Banco": a movimentação do extrato ligada a esta conta e o comprovante guardado (tela Banco). "pelo banco" = paga pelo sistema via C6.</p></div>`;
}

/** Abas da página Financeiro. */
const ABAS_FINANCEIRO = [['financeiro', '#/financeiro', 'Visão geral'], ['gestao', '#/gestao', 'Gestão'], ['resultados', '#/resultados', 'Resultado bruto'], ['liquido', '#/liquido', 'Resultado líquido'],
  ['impostos', '#/impostos', 'Impostos'], ['inadimplencia', '#/inadimplencia', 'Inadimplência'], ['garantias', '#/garantias', 'Caução'], ['airbnb', '#/airbnb', 'Airbnb do mês']];
/** Título "Financeiro" e as abas; a aba do navegador leva o nome da aba aberta (ex.: "Financeiro · Impostos · Imóveis"). */
const topoFinanceiro = (atual) => {
  const aba = ABAS_FINANCEIRO.find(([k]) => k === atual);
  return `<h1${aba ? ` data-titulo="Financeiro · ${aba[2]}"` : ''}>Financeiro</h1>${abasFinanceiro(atual)}`;
};
export const abasFinanceiro = (atual) => `<div class="abas">${ABAS_FINANCEIRO
  .map(([k, h, t]) => `<a href="${h}" class="${k === atual ? 'ativo' : ''}">${t}</a>`).join('')}</div>`;

/**
 * Impostos: guia esperada por empresa no mês, pelo faturamento das NFs emitidas (PIS/COFINS mensal; IRPJ e CSLL
 * trimestrais, acumulando mês a mês). O contador faz o cálculo oficial: o valor dele fica ao lado.
 */
export function telaImpostos(comp) {
  const lista = R.impostosDoMes(d(), comp);
  const tri = R.trimestreDe(comp);
  const nTri = Number(tri.slice(-1));
  const meses = R.mesesDoTrimestre(comp);
  const nomeMes = (m) => compBr(m);
  // total do contador no mês: a guia trimestral só entra no último mês do trimestre (mesma conta da guia esperada)
  const contadorNoMes = (guias) => guias.filter((g) => g.contador && (g.mensal || meses[2] === comp));
  const guiaLinha = (e, g) => {
    // IRPJ/CSLL: o valor do contador é do trimestre inteiro; nos dois primeiros meses a guia esperada é parcial, então não se compara
    const parcial = !g.mensal && meses[2] !== comp;
    const dif = g.contador && !parcial ? g.contador.valor - g.aPagar : null;
    return `<tr><td><b>${esc(g.imposto)}</b><br><span class="suave">${g.mensal ? `guia mensal de ${compBr(comp)}` : `guia do ${nTri}º trimestre (${nomeMes(meses[0])} a ${nomeMes(meses[2])})`}</span></td>
      <td class="n">${reais(g.base)}${g.redutor ? `<br><span class="suave">faturamento menos ${reais(g.redutor)} de redutor social</span>` : ''}${g.mensal ? '' : `<br><span class="suave">${meses.filter((m) => m <= comp).length} de 3 meses</span>`}</td>
      <td class="n">${pct(g.aliquota)}</td>
      <td class="n"><b>${reais(g.esperado)}</b>${g.mensal ? '' : `<br>${etiqueta(meses[2] === comp ? 'guia completa' : 'parcial: acumula até ' + compBr(meses[2]), meses[2] === comp ? 'ok' : 'info')}`}
        ${g.adicional ? `<br><span class="suave">inclui adicional de ${reais(g.adicional)} (10% do lucro presumido acima de R$ 60.000,00)</span>` : ''}
        ${g.lc224 ? `<br><span class="suave">LC 224: presunção de 35,2% sobre ${reais(Math.abs(g.lc224))} ${g.lc224 > 0 ? 'acima do limite' : '(acerto do ano: devolve)'}</span>` : ''}
        <br><span class="suave">vence até ${dataBr(g.vencimento)}</span>
        ${g.transportado ? `<br><span class="suave">+ ${reais(g.transportado)} de guia(s) anterior(es) abaixo de R$ 10,00</span><br>a pagar: <b>${reais(g.aPagar)}</b>` : ''}
        ${g.abaixoDoMinimo ? `<br>${etiqueta('abaixo de R$ 10,00: não se paga; passa para a próxima guia', 'aviso')}` : ''}
        ${!g.mensal && meses[2] === comp && g.esperado >= 200000 ? '<br><span class="suave">pode pagar em até 3 cotas (mín. R$ 1.000,00 cada; 2ª e 3ª com juros)</span>' : ''}</td>
      <td class="nw">${opera() ? `<form data-form="guiaImposto" class="acoes" data-emitente="${e.id}" data-imposto="${esc(g.imposto)}" data-periodo="${g.periodo}">
        <input name="valor" inputmode="decimal" data-dinheiro placeholder="valor do contador" value="${g.contador ? reais(g.contador.valor, false) : ''}" style="width:150px"><button class="secundario pequeno">Salvar</button></form>`
    : (g.contador ? reais(g.contador.valor) : '-')}</td>
      <td class="n">${dif === null ? `<span class="suave">${parcial && g.contador ? `compara em ${compBr(meses[2])}` : '-'}</span>` : dif === 0 ? etiqueta('igual', 'ok') : `<span class="${Math.abs(dif) > 100 ? 'texto-aviso' : 'suave'}">${dif > 0 ? '+' : '-'} ${reais(Math.abs(dif))}</span>`}</td></tr>`;
  };
  return `${topoFinanceiro('impostos')}
    <div class="cabecalho"><h2>Impostos de ${compBr(comp)}</h2>
      <div class="acoes"><a class="botao secundario" href="#/impostos?mes=${C.somarMeses(comp, -1)}">← ${compBr(C.somarMeses(comp, -1))}</a>
      <form data-form="ir" data-ir="impostos" class="acoes"><input type="month" name="mes" value="${esc(comp)}" class="campo-mes"><button class="secundario">Ir</button></form>
      <a class="botao secundario" href="#/impostos?mes=${C.somarMeses(comp, 1)}">${compBr(C.somarMeses(comp, 1))} →</a></div></div>
    <p class="suave">Guia esperada, calculada pelo faturamento das NFs emitidas (data de emissão; NFs canceladas não entram). Atualiza sozinha a cada NF emitida.
      ${comp >= R.INICIO_CBS
    ? `CBS/IBS (${pct(R.aliquotaCbsIbs())}, desde ${compBr(R.INICIO_CBS)} no lugar do PIS/COFINS): na locação, 30% da alíquota cheia (CBS e IBS em Sistema → Regras → Nota fiscal nacional); o aluguel residencial tira da base o redutor social (${reais(Number(R.regra('nfse_redutor_social')) || 0)} por imóvel no mês, na parte de cada empresa); guia mensal, vence no último dia útil do mês seguinte (pagando tudo até essa data não há recolhimento por estimativa; o contador confirma).`
    : `PIS/COFINS (${pct(3.65)}): guia mensal, vence no dia 25 do mês seguinte (a CBS/IBS entra no lugar em ${compBr(R.INICIO_CBS)}, data adiada pelo STF em 21/12/2026).`} IRPJ (${pct(4.8)}) e CSLL (${pct(2.88)}): 15% e 9% sobre o lucro presumido (32% do faturamento), guia trimestral (1º trimestre: NFs de janeiro a março; 2º: abril a junho; 3º: julho a setembro; 4º: outubro a dezembro), acumulando mês a mês até a guia completa no último mês do trimestre; vence no último dia útil do mês seguinte ao trimestre.
      IRPJ tem adicional de 10% sobre o lucro presumido acima de R$ 60.000,00 no trimestre (faturamento acima de R$ 187.500,00). Desde 2026 (LC 224/2025), a presunção é de 35,2% na parte do faturamento do ano acima de R$ 5 milhões, controlada por trimestre (R$ 1.250.000,00; IRPJ desde janeiro e CSLL desde abril de 2026). Vencimentos em fim de semana ou feriado nacional vêm para o dia útil anterior. Guia abaixo de R$ 10,00 não se paga: o valor passa para a guia seguinte do mesmo imposto até somar R$ 10,00 (Lei 9.430/96, art. 68).
      O contador faz o cálculo oficial: informe o valor da guia dele ao lado para comparar.</p>
    ${lista.map((x) => `<div class="cartao rolagem"><div class="cabecalho"><h2>${esc(x.empresa.nome)}</h2>
        <span>Faturamento de NF em ${compBr(comp)}: <b>${reais(x.faturamento.valor)}</b> <span class="suave">(${x.faturamento.notas} NF(s))</span></span></div>
      <p class="suave">${nTri}º trimestre até agora: ${x.porMes.map((m) => `${compBr(m.mes)} ${reais(m.valor)}`).join(' + ')} = <b>${reais(x.trimestre)}</b></p>
      <table><tr><th>Imposto</th><th class="n">Base (faturamento)</th><th class="n">Alíquota</th><th class="n">Guia esperada</th><th>Valor do contador</th><th class="n">Diferença</th></tr>
        ${x.guias.map((g) => guiaLinha(x.empresa, g)).join('')}
        <tr class="total"><td colspan="3">Total a pagar no mês${meses[2] === comp ? '' : ' (IRPJ e CSLL ainda parciais)'}</td><td class="n">${reais(x.guias.reduce((t, g) => t + (g.abaixoDoMinimo ? 0 : g.aPagar), 0))}</td>
          <td>${contadorNoMes(x.guias).length ? reais(contadorNoMes(x.guias).reduce((t, g) => t + g.contador.valor, 0)) : ''}</td><td></td></tr></table></div>`).join('')
      || '<div class="cartao"><p class="suave">Nenhuma empresa cadastrada. Cadastre em Sistema → Empresas.</p></div>'}`;
}

/** Período da tela (de/até do endereço; padrão: últimos 12 meses) e os atalhos de período para a rota ``base``. */
function periodo(q, base) {
  const hoje = C.hojeIso();
  // as datas vêm do endereço (#/resultados?de=…&ate=…): só valem no formato AAAA-MM-DD
  let ate = C.dataValida(q.ate, hoje);
  let de = C.dataValida(q.de, C.somarDias(C.somarMesesData(ate, -12), 1));
  // "De" depois de "até" (ex.: de 01/12/2026 até 01/01/2026) zerava tudo sem dizer: as duas trocam de lugar, com aviso
  const trocadas = de > ate;
  if (trocadas) [de, ate] = [ate, de];
  const ano = Number(hoje.slice(0, 4));
  const atalhos = [
    ['Últimos 12 meses', C.somarDias(C.somarMesesData(hoje, -12), 1), hoje],
    ['Este ano', `${ano}-01-01`, hoje],
    ['Ano passado', `${ano - 1}-01-01`, `${ano - 1}-12-31`],
    ['Últimos 5 anos', C.somarDias(C.somarAnos(hoje, -5), 1), hoje],
  ].map(([t, a, b]) => link(`#/${base}?de=${a}&ate=${b}`, t, a === de && b === ate ? 'botao pequeno' : 'botao secundario pequeno')).join(' ');
  const form = `<form class="cartao acoes" data-form="ir" data-ir="${base === 'liquido' ? 'liquido' : 'resultados'}"><label style="margin:0">De</label><input type="date" name="de" value="${esc(de)}" style="width:160px"><label style="margin:0">até</label><input type="date" name="ate" value="${esc(ate)}" style="width:160px"><button class="secundario">Ver</button>
      ${atalhos} ${botao('excelResultados', 'Exportar Excel', { de, ate }, 'pequeno')}</form>
    ${trocadas ? `<div class="alerta aviso" id="periodo-trocado">A data inicial era depois da final: mostrando de ${dataBr(de)} até ${dataBr(ate)}.</div>` : ''}`;
  return { de, ate, form };
}

const pctTxt = (v) => (v === null ? '<span class="suave">informe o valor do imóvel</span>' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}%`);
// custo negativo é sobra (ex.: IPTU pago à vista com desconto e devolvido pelo inquilino pelo valor parcelado)
const menos = (v) => (v > 0 ? `- ${reais(v)}` : v < 0 ? `+ ${reais(-v)}` : '<span class="suave">-</span>');

/** Quadro para lançar um custo (conta paga por nós) num imóvel, com os últimos lançamentos. */
function painelCusto(i, voltar) {
  const s = R.situacaoCustos(d(), i.id);
  const hoje = C.hojeIso();
  const todas = R.despesasDo(d(), i.id);
  const lista = todas.slice(0, LIMITE_QUADRO);
  // mesmos nomes e a mesma ordem da tela "Contas pagas por nós" (Conta, Mês da conta, Valor pago, Vencimento, Pago em, Observação)
  return `<div class="cartao" id="lancar"><div class="cabecalho"><h2>Conta paga por nós · ${esc(i.nome)}</h2>${link(voltar, 'Fechar')}</div>
    ${s.rotulo ? `<p>${etiqueta(s.rotulo, s.classe)}</p>` : '<p class="suave">Pelo contrato, o inquilino paga as contas: lance aqui só o que for nosso (ex.: débito antigo, troca de titular).</p>'}
    ${opera() ? `<form data-form="lancarCusto" class="grade-lancar"><input type="hidden" name="imovel" value="${i.id}">
      <div><label>Conta<select name="tipo" data-escolhe-reforma>${R.tiposDespesa(d()).map((t) => `<option>${esc(t)}</option>`).join('')}<option value="${R.REFORMA_NO_CUSTO}">Reforma / investimento</option></select></label>${F.editorLista({ lista: 'contas', opcoes: R.tiposDespesa(d()) }, { semTab: true, ajuda: 'Inclua, troque o nome (✎) ou tire (×) uma conta. Tirar não apaga o que já foi lançado; trocar o nome muda também as já lançadas.' })}</div>
      <label>Mês de referência<input type="month" name="competencia" value="${C.competenciaDe(hoje)}"></label>
      <label>Valor pago<input name="valor" data-dinheiro inputmode="decimal" placeholder="0,00"></label>
      <label>Vencimento<input type="date" name="vencimento"></label>
      <label>Pago em<input type="date" name="data_pagamento" data-copia-vencimento="vencimento" tabindex="-1" title="Copia o vencimento; clique para mudar se pagou em outro dia"></label>
      <label>Observação<input name="observacoes" placeholder="opcional (reforma: o que foi feito)"></label>
      <div class="alerta info" data-so-reforma hidden style="grid-column:1/-1;margin:0"><b>Custo de reforma / investimento:</b> vai para as Reformas do imóvel (abate do lucro, não das contas do mês). Escreva na observação o que foi feito (ex.: pintura da sala).
        <label style="margin-top:6px">Nota fiscal ou recibo (opcional)<input type="file" name="nota_reforma" accept="${F.ACEITA_DOCUMENTOS}"></label>
        <span class="suave">Fica na pasta "Reformas" do imóvel (caixa "Notas e recibos das reformas"), com a data e o que foi feito no nome.</span></div>
      <div><button>Lançar</button></div></form>` : ''}
    <div class="rolagem"><table class="responsiva compacta"><tr><th>Mês</th><th>Conta</th><th class="n">Valor</th><th>Vencimento</th><th>Pago em</th><th>Observação</th><th></th></tr>
      ${lista.map((x) => `<tr><td>${compBr(x.competencia)}</td><td>${esc(x.tipo)}</td><td class="n">${reais(x.valor)}</td><td>${x.vencimento ? dataBr(x.vencimento) : '<span class="suave">-</span>'}</td><td>${dataBr(x.data_pagamento)}</td><td>${esc(x.observacoes || '')}</td>
        <td class="n">${excluirDespesa(x)}</td></tr>`).join('')
      || '<tr><td colspan="7" class="suave">Nenhuma conta lançada.</td></tr>'}</table></div>
    ${maisAntigos(todas.length, lista.length, `#/contas/${i.id}?todos=1`)}
    <p class="suave">Entra nos resultados pela data do pagamento. "Pago em" copia o vencimento (vencimento depois de hoje: hoje; sem vencimento: hoje): clique nele só quando pagou em outro dia. O Tab vai do vencimento direto para a observação. Vindo do extrato do banco, o custo já chega lançado (Financeiro → Visão geral → destino "Conta do imóvel"). <a href="#/contas/${i.id}">Lançar o mês inteiro de uma vez</a>.
      "Reforma / investimento" (no fim da caixa Conta) vai para as reformas do imóvel, com a observação como "o que foi feito" e a data do "Pago em"; fornecedor e nota, em ${link(`#/imovel/${i.id}?ir=reformas`, 'Reformas do imóvel')}.</p></div>`;
}

/**
 * Airbnb do mês (#/airbnb?mes=, pedido do dono, 07/12/2026): todos os imóveis com a chave "Airbnb" ligada numa lista, um valor
 * para cada um, e um clique lança tudo. Ex.: 11/2026, recebido em 05/12: Casa 9 R$ 3.200,00 + Apto 12 R$ 2.150,00.
 */
export function telaAirbnbMes(q) {
  const hoje = hojeIso();
  const mes = C.competenciaValida(q.mes, C.competenciaDe(hoje));
  const linhas = R.linhasAirbnbDoMes(d(), mes);
  const m = R.airbnbDoMes(d(), mes);
  const sem = R.entradasAirbnbSemDestino(d(), mes);
  const fechada = !!m.numerada;
  const vagosSemChave = ordenar(d().imoveis, 'nome').filter((i) => !i.airbnb_ativo && R.vagoNoMes(d(), i.id, C.competenciaDe(hoje)));
  // linhas de lançamento (07/12/2026): uma por recebimento, com o imóvel, o dia em que entrou, as datas da reserva, o valor e a
  // observação; preencher o valor da última abre a próxima (ligarLinhasAirbnb). Só imóveis com a chave e vagos no mês.
  const podeLancar = linhas.filter((x) => x.vago);
  const linhaNova = (n) => `<tr data-linha-air="${n}">
      <td>${podeLancar.length === 1 ? `<input type="hidden" name="imovel_${n}" value="${podeLancar[0].imovel.id}"><b>${esc(podeLancar[0].imovel.nome)}</b>`
    : `<select name="imovel_${n}" aria-label="Imóvel">${podeLancar.map((x) => `<option value="${x.imovel.id}">${esc(x.imovel.nome)}</option>`).join('')}</select>`}</td>
      <td><input type="date" name="recebido_${n}" value="${hoje}" max="${hoje}" style="width:auto" aria-label="Recebido em"></td>
      <td><input name="valor_${n}" data-dinheiro inputmode="decimal" placeholder="0,00" style="width:120px" aria-label="Valor recebido"></td>
      <td class="nw"><input type="date" name="de_${n}" tabindex="-1" style="width:auto" aria-label="Entrada da reserva"> a <input type="date" name="ate_${n}" tabindex="-1" style="width:auto" aria-label="Saída da reserva"></td>
      <td><input name="obs_${n}" placeholder="ex.: hóspede, plataforma" aria-label="Observação"></td></tr>`;
  const resumo = (x) => `<tr><td><a href="#/imovel/${x.imovel.id}"><b>${esc(x.imovel.nome)}</b></a>${x.vago ? '' : ` <span class="suave">(não estava vago em ${compBr(mes)})</span>`}</td>
      <td class="n nw">${x.lancado ? reais(x.lancado) : '<span class="suave">-</span>'}</td><td class="n">${x.ganhos.length || '-'}</td></tr>`;
  const lancados = m.ganhos.slice().sort((a, b) => String(b.data_recebimento).localeCompare(String(a.data_recebimento)) || b.id - a.id);
  return `${topoFinanceiro('airbnb')}
    <div class="cabecalho"><h2>Airbnb de ${compBr(mes)} <span class="suave">(mês de referência)</span></h2>
      <div class="acoes">${link(`#/airbnb?mes=${C.somarMeses(mes, -1)}`, `← ${compBr(C.somarMeses(mes, -1))}`, 'botao secundario')}
      ${link(`#/airbnb?mes=${C.somarMeses(mes, 1)}`, `${compBr(C.somarMeses(mes, 1))} →`, 'botao secundario')}</div></div>
    ${sem.length ? `<div class="alerta aviso">${C.plural(sem.length, 'entrada')} do Airbnb no extrato de ${compBr(mes)} sem destino (${reais(sem.reduce((t, x) => t + x.valor, 0))}). Se o dinheiro já está no extrato, dê o destino lá (divide entre os imóveis e não lança duas vezes): ${link(`#/banco?mes=${mes}`, 'abrir o extrato')}.</div>` : ''}
    ${fechada ? `<div class="alerta info">A NF do Airbnb de ${compBr(mes)} já foi numerada (nº ${esc(R.numeroFatura(m.numerada))}): lance no mês seguinte.</div>` : ''}
    <div class="cartao">${linhas.length ? `${opera() && !fechada && podeLancar.length ? `<form data-form="lancarAirbnbMes" data-linhas-air><input type="hidden" name="mes" value="${mes}">
      <div class="rolagem"><table class="compacta"><tr><th>Imóvel</th><th>Recebido em</th><th>Valor recebido</th><th>Reserva (entrada a saída)<br><span class="suave">clique para preencher</span></th><th>Observação</th></tr>
      ${linhaNova(0)}</table></div>
      <template data-modelo-air>${linhaNova('__N__')}</template>
      <p><button>Lançar as linhas preenchidas</button> <span class="suave">Preencheu o valor, abre a próxima linha.</span></p></form>` : ''}
      <div class="rolagem"><table class="compacta"><tr><th>Imóvel</th><th class="n">Lançado em ${compBr(mes)}</th><th class="n">Lançamentos</th></tr>
      ${linhas.map(resumo).join('')}
      <tr class="total"><td>Total do mês</td><td class="n nw">${reais(m.total)}</td><td class="n">${m.ganhos.length || ''}</td></tr></table></div>`
    : `<p>Nenhum imóvel aparece aqui ainda. Na página de um imóvel vago, ligue a chave <b>"Aparece no Airbnb do mês"</b>.</p>`}
      ${vagosSemChave.length && opera() ? `<p class="suave">Vagos sem a chave: ${vagosSemChave.map((i) => `${esc(i.nome)} ${botao('alternarAirbnb', 'pôr aqui', { id: i.id, ligar: '1' }, 'link-botao')}`).join(' · ')}</p>` : ''}
      <p class="suave">Linha em branco não é lançada. O valor vale para o mês de referência acima (${compBr(mes)}); a NF do Airbnb sai uma só por mês, com a soma de todos os imóveis (no fim desta página, depois da virada do mês).</p></div>
    <div class="cartao"><h2>Lançados em ${compBr(mes)}</h2><div class="rolagem"><table class="responsiva compacta"><tr><th>Imóvel</th><th>Recebido em</th><th>Reserva</th><th class="n">Valor</th><th>Observação</th><th></th></tr>
      ${lancados.map((g) => `<tr><td>${esc((buscar('imoveis', g.imovel_id) || {}).nome || '?')}</td><td>${dataBr(g.data_recebimento)}</td><td>${esc(R.textoReservaAirbnb(g)) || '<span class="suave">-</span>'}</td><td class="n">${reais(g.valor)}</td><td>${esc(g.observacoes || '')}</td>
        <td class="n">${opera() && !g.movimentacao_id && !fechada ? botao('excluir', '×', { tabela: 'ganhos_airbnb', id: g.id }, 'x-excluir', `Excluir o ganho do Airbnb de ${dataBr(g.data_recebimento)} (${reais(g.valor)})?`) : g.movimentacao_id ? '<span class="suave">extrato</span>' : ''}</td></tr>`).join('')
      || '<tr><td colspan="6" class="suave">Nenhum ganho lançado neste mês.</td></tr>'}</table></div></div>
    ${cartaoNfAirbnb(mes, m, C.competenciaDe(hoje))}`;
}

/** NF do Airbnb do mês (uma só, sem imóvel, com a soma dos ganhos), embaixo dos lançamentos (pedido do dono, 07/12/2026: saiu da Visão geral). */
function cartaoNfAirbnb(mes, air, atual) {
  return `<div class="cartao" id="nf-airbnb"><div class="cabecalho"><h2>NF do Airbnb de ${compBr(mes)}</h2>${air.numerada ? etiqueta(`NF nº ${R.numeroFatura(air.numerada)}`, 'ok') : air.nf ? etiqueta(air.divergente ? 'soma mudou: gere de novo' : 'aguardando número', air.divergente ? 'aviso' : 'info') : air.total ? etiqueta(mes < atual ? 'a gerar' : 'depois da virada do mês', mes < atual ? 'aviso' : 'info') : ''}</div>
      ${air.total ? `<p>Uma NF só, sem imóvel, com a soma dos ganhos: <b>${reais(air.total)}</b> = ${air.porImovel.map((x) => `${esc(x.imovel.nome)} ${reais(x.valor)}`).join(' + ')}.</p>` : `<p class="suave">Nenhum ganho do Airbnb lançado com referência a ${compBr(mes)}.</p>`}
      ${air.nf && air.nf.valor !== air.total ? `<p class="texto-aviso">A NF está com ${reais(air.nf.valor)}, mas os ganhos somam ${reais(air.total)}.</p>` : ''}
      ${opera() && !air.numerada && (air.total || air.nf) && mes < atual && (!air.nf || air.divergente) ? botao('gerarNfAirbnb', air.nf ? 'Acertar a NF do Airbnb' : 'Gerar a NF do Airbnb', { mes }, 'pequeno') : ''}
      ${air.nf && !air.numerada ? ` ${link(`#/faturas?mes=${mes}`, 'Numerar na tela NF')}` : ''}
      <p class="suave">Gerada depois da virada do mês, com os dados padrão do Airbnb; entra na numeração das NFs do fechamento.</p></div>`;
}

/** Airbnb do mês: preencher o valor da última linha abre a próxima (o imóvel e o "recebido em" vêm da linha de cima). */
export function ligarLinhasAirbnb(raiz) {
  const form = raiz.querySelector('form[data-linhas-air]');
  if (!form) return;
  const tabela = form.querySelector('table');
  const modelo = form.querySelector('template[data-modelo-air]');
  form.addEventListener('input', (ev) => {
    const tr = ev.target.closest('tr[data-linha-air]');
    if (!tr || !ev.target.name || !ev.target.name.startsWith('valor_') || !ev.target.value.trim()) return;
    const todas = [...tabela.querySelectorAll('tr[data-linha-air]')];
    if (tr !== todas.at(-1)) return;
    const n = Number(tr.dataset.linhaAir) + 1;
    tabela.insertAdjacentHTML('beforeend', modelo.innerHTML.replaceAll('__N__', String(n)));
    const nova = tabela.querySelector(`tr[data-linha-air="${n}"]`);
    for (const k of ['imovel', 'recebido']) {
      const de = tr.querySelector(`[name^="${k}_"]`);
      const para = nova.querySelector(`[name^="${k}_"]`);
      if (de && para && para.type !== 'hidden') para.value = de.value;
    }
  });
}

/** Quadro para lançar um ganho do Airbnb num imóvel vago, com os últimos lançamentos. */
function painelAirbnb(i, voltar, todosAirbnb = false) {
  const hoje = C.hojeIso();
  const todos = R.ganhosAirbnbDo(d(), i.id);
  const lista = todosAirbnb ? todos : todos.slice(0, LIMITE_QUADRO);
  return `<div class="cartao" id="lancar"><div class="cabecalho"><h2>Ganho do Airbnb · ${esc(i.nome)}</h2>${link(voltar, 'Fechar')}</div>
    ${opera() ? `<form data-form="lancarAirbnb" class="grade-lancar"><input type="hidden" name="imovel" value="${i.id}">
      <label>Recebido em<input type="date" name="data_recebimento" value="${hoje}">${F.atalhosData()}</label>
      <label>Mês de referência<input type="month" name="competencia" value="${C.competenciaDe(hoje)}"></label>
      <label>Valor recebido<input name="valor" data-dinheiro inputmode="decimal" placeholder="0,00"></label>
      <label>Observação<input name="observacoes" placeholder="ex.: reserva 2 noites"></label>
      <div><button>Lançar</button></div></form>` : ''}
    <div class="rolagem"><table class="responsiva compacta"><tr><th>Recebido em</th><th>Mês</th><th class="n">Valor</th><th>Observação</th><th></th></tr>
      ${lista.map((g) => `<tr><td>${dataBr(g.data_recebimento)}</td><td>${compBr(g.competencia)}</td><td class="n">${reais(g.valor)}</td><td>${esc(g.observacoes || '')}</td>
        <td class="n">${opera() && !g.movimentacao_id ? botao('excluir', '×', { tabela: 'ganhos_airbnb', id: g.id }, 'x-excluir', `Excluir o ganho do Airbnb de ${dataBr(g.data_recebimento)} (${reais(g.valor)})?`) : g.movimentacao_id ? '<span class="suave">extrato</span>' : ''}</td></tr>`).join('')
      || '<tr><td colspan="5" class="suave">Nenhum ganho lançado.</td></tr>'}</table></div>
    ${maisAntigos(todos.length, lista.length, `${voltar}&airbnb=${i.id}&todos=1&ir=lancar`)}
    <p class="suave">A NF do Airbnb é uma só por mês, sem imóvel, com a soma dos ganhos de todos os imóveis (gerada em Financeiro → Airbnb do mês depois da virada do mês). Estes lançamentos são o nosso controle de quanto entrou em cada imóvel.</p></div>`;
}

/** Resultado bruto por imóvel: aluguel, Airbnb, IPTU e custos (lançados aqui mesmo). */
export function telaResultados(q) {
  const { de, ate, form } = periodo(q, 'resultados');
  // imóveis só com boleto de controle vão para o fim, sem posição no ranking
  const lista = R.resultadosFinanceiros(d(), de, ate).sort((a, b) => a.controle - b.controle);
  const tot = (k) => lista.filter((x) => !x.controle).reduce((s, x) => s + x[k], 0);
  const maior = Math.max(0, ...lista.map((x) => x.retornoAnual || 0));
  const aqui = `#/resultados?de=${de}&ate=${ate}`;
  const situacoes = new Map(lista.map((x) => [x.imovel.id, R.situacaoCustos(d(), x.imovel.id)]));
  const painelI = q.custo ? buscar('imoveis', q.custo) : q.airbnb ? buscar('imoveis', q.airbnb) : null;
  const painel = painelI ? (q.custo ? painelCusto(painelI, aqui) : painelAirbnb(painelI, aqui, q.todos === '1')) : '';
  const totalBase = tot('base');
  return `${topoFinanceiro('resultados')}${form}
    <div class="numeros">
      <div class="cartao"><div class="grande">${reais(tot('receita'))}</div>receita (aluguel ${reais(tot('aluguel') + tot('avulsas'))} + Airbnb ${reais(tot('airbnb'))})</div>
      <div class="cartao"><div class="grande">- ${reais(tot('iptu') + tot('contas'))}</div>IPTU ${reais(tot('iptu'))} + custos ${reais(tot('contas'))}</div>
      <div class="cartao"><div class="grande">${reais(tot('resultado'))}</div>resultado bruto${totalBase ? ` · ${pctTxt((tot('resultado') * 12 / (lista[0] ? lista[0].meses : 12) / totalBase) * 100)} ao ano` : ''}</div></div>
    ${painel}
    <div class="cartao rolagem"><table class="compacta responsiva tabela-resultados"><tr><th>#</th><th>Imóvel</th><th class="n" title="Valor do imóvel + reformas até a data">Imóvel + reformas</th><th class="n" title="Aluguel recebido (valor das NFs) + NFs avulsas do imóvel">Aluguel</th><th class="n" title="Ganhos do Airbnb lançados no imóvel (só imóvel vago)">Airbnb</th><th class="n" title="IPTU pago pelo proprietário">IPTU</th><th class="n" title="Contas pagas por nós (água, luz, gás, condomínio, internet, outra)">Custos</th><th class="n">Resultado</th><th class="n">Retorno ao ano</th></tr>
      ${lista.map((x, n) => {
    const s = situacoes.get(x.imovel.id);
    return `<tr class="${x.controle ? 'linha-controle' : ''}"><td>${x.retornoAnual !== null && !x.controle ? n + 1 : ''}</td>
        <td class="col-imovel"><a href="#/imovel/${x.imovel.id}" title="${x.mesesPagos} pagamento(s) no período"><b>${esc(x.imovel.nome)}</b></a>${x.controle ? ` ${etiqueta('controle: não conta', 'controle')}` : ''}${s.rotulo ? `<br>${etiqueta(s.rotulo, s.classe)}` : ''}</td>
        <td class="n nw">${x.base ? reais(x.base) : '<span class="suave">-</span>'}${x.reformasPeriodo ? `<br><span class="suave">reformas ${reais(x.reformasPeriodo)}</span>` : ''}</td>
        <td class="n nw">${x.aluguel + x.avulsas ? reais(x.aluguel + x.avulsas) : '<span class="suave">-</span>'}${x.avulsas ? `<br><span class="suave">avulsas ${reais(x.avulsas)}</span>` : ''}</td>
        <td class="n nw">${x.airbnb ? `<a href="${aqui}&airbnb=${x.imovel.id}&ir=lancar">${reais(x.airbnb)}</a>` : '<span class="suave">-</span>'}${opera() && s.airbnb ? `<br>${link(`${aqui}&airbnb=${x.imovel.id}&ir=lancar`, '+ Airbnb', 'link-botao')}` : ''}</td>
        <td class="n nw">${menos(x.iptu)}</td>
        <td class="n nw">${x.contas ? `<a href="${aqui}&custo=${x.imovel.id}&ir=lancar">- ${reais(x.contas)}</a>` : '<span class="suave">-</span>'}${opera() ? `<br>${link(`${aqui}&custo=${x.imovel.id}&ir=lancar`, '+ custo', `link-botao${s.motivo === 'alugou' || s.motivo === 'vago' ? ' destaque-contas' : ''}`)}` : ''}</td>
        <td class="n nw"><b>${reais(x.resultado)}</b></td><td class="n nw"><b>${pctTxt(x.retornoAnual)}</b>${x.retornoAnual ? `<div class="barra"><span style="width:${Math.max(2, (x.retornoAnual / maior) * 100).toFixed(0)}%"></span></div>` : ''}</td></tr>`;
  }).join('') || '<tr><td colspan="9" class="suave">Nenhum imóvel.</td></tr>'}
      <tr class="total"><td></td><td>Total</td><td class="n nw">${reais(totalBase)}</td><td class="n nw">${reais(tot('aluguel') + tot('avulsas'))}</td><td class="n nw">${reais(tot('airbnb'))}</td><td class="n nw">${menos(tot('iptu'))}</td><td class="n nw">${menos(tot('contas'))}</td><td class="n nw">${reais(tot('resultado'))}</td>
        <td class="n nw">${totalBase ? pctTxt((tot('resultado') * 12 / (lista[0] ? lista[0].meses : 12) / totalBase) * 100) : '-'}</td></tr></table>
    <p class="suave">Aluguel = valor da NF de cada boleto pago no período (sem IPTU, seguro e tarifa, que são repasses) + NFs avulsas do imóvel; boletos de controle não entram. Airbnb = ganhos lançados em cada imóvel vago ("+ Airbnb" ou pelo extrato do banco). Custos = contas pagas por nós ("+ custo", em qualquer imóvel), pela data do pagamento. Retorno ao ano = resultado convertido para 12 meses ÷ (valor do imóvel + reformas até a data). Impostos e reformas: aba Resultado líquido.</p></div>`;
}

/** Resultado líquido por imóvel: resultado bruto − impostos = líquido; reformas à parte, abatidas no fim (lucro depois das reformas). */
export function telaLiquido(q) {
  const { de, ate, form } = periodo(q, 'liquido');
  const lista = R.resultadosFinanceiros(d(), de, ate).filter((x) => !x.controle).sort((a, b) => (b.retornoLiquido ?? -Infinity) - (a.retornoLiquido ?? -Infinity));
  const tot = (k) => lista.reduce((s, x) => s + x[k], 0);
  const meses = lista[0] ? lista[0].meses : 12;
  const est = tot('impostosEstimados');
  return `${topoFinanceiro('liquido')}${form}
    <div class="numeros">
      <div class="cartao"><div class="grande">${reais(tot('resultado'))}</div>resultado bruto (receita − IPTU − custos)</div>
      <div class="cartao"><div class="grande">- ${reais(tot('impostos'))}</div>impostos ${est ? etiqueta(est === tot('impostos') ? 'estimados' : `${reais(est)} estimados`, 'aviso') : etiqueta('confirmados pelo contador', 'ok')}</div>
      <div class="cartao"><div class="grande">${reais(tot('liquido'))}</div>líquido${tot('base') ? ` · ${pctTxt((tot('liquido') * 12 / meses / tot('base')) * 100)} ao ano` : ''}</div>
      <div class="cartao"><div class="grande">${reais(tot('lucro'))}</div>lucro depois das reformas (${reais(tot('reformasPeriodo'))})</div></div>
    <div class="cartao rolagem"><table class="compacta responsiva tabela-resultados"><tr><th>Imóvel</th><th class="n">Receita</th><th class="n">IPTU</th><th class="n">Custos</th><th class="n" title="Rateados pela NF de cada recebimento (Airbnb: pelos ganhos do imóvel)">Impostos</th><th class="n">Líquido</th><th class="n">Retorno líquido ao ano</th><th class="n col-reforma" title="Reformas pagas no período: separadas, abatem só no fim">Reformas</th><th class="n">Lucro depois das reformas</th></tr>
      ${lista.map((x) => `<tr><td class="col-imovel"><a href="#/imovel/${x.imovel.id}"><b>${esc(x.imovel.nome)}</b></a></td>
        <td class="n nw">${reais(x.receita)}${x.airbnb ? `<br><span class="suave">Airbnb ${reais(x.airbnb)}</span>` : ''}</td>
        <td class="n nw">${menos(x.iptu)}</td><td class="n nw">${menos(x.contas)}</td>
        <td class="n nw">${menos(x.impostos)}${x.impostosEstimados ? `<br><span class="suave">${x.impostosEstimados === x.impostos ? 'estimado' : `${reais(x.impostosEstimados)} estimado`}</span>` : ''}</td>
        <td class="n nw"><b>${reais(x.liquido)}</b></td><td class="n nw">${pctTxt(x.retornoLiquido)}</td>
        <td class="n nw col-reforma">${x.reformasPeriodo ? etiqueta(`- ${reais(x.reformasPeriodo)}`, 'aviso') : '<span class="suave">-</span>'}</td>
        <td class="n nw"><b>${reais(x.lucro)}</b></td></tr>`).join('') || '<tr><td colspan="9" class="suave">Nenhum imóvel.</td></tr>'}
      <tr class="total"><td>Total</td><td class="n nw">${reais(tot('receita'))}</td><td class="n nw">${menos(tot('iptu'))}</td><td class="n nw">${menos(tot('contas'))}</td><td class="n nw">${menos(tot('impostos'))}</td><td class="n nw">${reais(tot('liquido'))}</td>
        <td class="n nw">${tot('base') ? pctTxt((tot('liquido') * 12 / meses / tot('base')) * 100) : '-'}</td><td class="n nw col-reforma">${menos(tot('reformasPeriodo'))}</td><td class="n nw">${reais(tot('lucro'))}</td></tr></table>
    <p class="suave">Líquido = receita − IPTU − custos − impostos. Impostos: o valor de cada NF × a parte do faturamento da empresa que foi para PIS/COFINS (CBS/IBS desde ${compBr(R.INICIO_CBS)}), IRPJ e CSLL no mês da NF (pela guia do contador, quando informada em Impostos; senão a esperada); recebimento ainda sem NF: estimado pelas alíquotas do mês do pagamento (${pct(R.aliquotaImpostos(C.somarMeses(R.INICIO_CBS, -1)))} até ${compBr(C.somarMeses(R.INICIO_CBS, -1))}; ${pct(R.aliquotaImpostos(R.INICIO_CBS))} desde ${compBr(R.INICIO_CBS)}, sem o redutor social). A NF do Airbnb (uma só no mês) é dividida pelos ganhos lançados em cada imóvel. "Estimado" vira confirmado sozinho quando as três guias do mês (PIS/COFINS ou CBS/IBS do mês, IRPJ e CSLL do trimestre) têm o valor do contador. Reformas ficam à parte e só abatem no fim: no lucro presumido o imposto é sobre o faturamento, então a reforma não diminui o imposto. Boletos de controle não entram.</p></div>`;
}

/** Visão geral do mês: dinheiro que entrou e saiu nos extratos, o que falta dar destino, impostos e o líquido do mês (a NF do Airbnb fica no Airbnb do mês). */
export function telaFinanceiro(q) {
  const hoje = C.hojeIso();
  const atual = C.competenciaDe(hoje);
  const mes = C.competenciaValida(q.mes, atual);
  const [ini, fim] = C.limitesCompetencia(mes);
  const movs = (d().movimentacoes_banco || []).filter((m) => String(m.data).slice(0, 7) === mes);
  const conta = (m) => !['transferencia', 'ignorar'].includes(m.classificacao);
  const entradas = movs.filter((m) => m.tipo === 'entrada' && conta(m)).reduce((t, m) => t + m.valor, 0);
  const saidas = movs.filter((m) => m.tipo === 'saida' && conta(m)).reduce((t, m) => t + m.valor, 0);
  const semDestino = movs.filter((m) => !m.classificacao).sort(C.maisAntigoPrimeiro);
  const res = R.resultadosFinanceiros(d(), ini, fim).filter((x) => !x.controle);
  const tot = (k) => res.reduce((s, x) => s + x[k], 0);
  const impostos = R.impostosDoMes(d(), mes);
  const nomeConta = (id) => R.apelidoDaConta(d(), id); // as do C6 e as de outros bancos (ex.: "itau" → "Itaú")
  // a mesma sugestão da tela Banco (``sugestaoDe``): conta de outro banco (só arquivo) e Pix sem identificação só avisam
  // "vincular manualmente", sem "Usar sugestão" (decisão de 17/11/2026)
  const sugestao = (m) => { try { return sugestaoDe(m); } catch { return null; } };
  const textoSugestao = (s) => (!s ? '' : s.manual ? 'pode ser o pagamento de um boleto: vincular manualmente'
    : !s.classificacao ? '' : s.semIdentificacao ? s.motivo || 'sem identificação: vincular manualmente' : `parece: ${Z.CLASSIFICACOES[s.classificacao] || s.classificacao}`);
  const usaSugestao = (s) => !!(s && s.classificacao && !s.manual && !s.semIdentificacao && !s.soAviso);
  return `${topoFinanceiro('financeiro')}
    <div class="cabecalho"><h2>Movimento de ${compBr(mes)}</h2>
      <div class="acoes"><a class="botao secundario" href="#/financeiro?mes=${C.somarMeses(mes, -1)}">← ${compBr(C.somarMeses(mes, -1))}</a>
      <form data-form="ir" data-ir="financeiro" class="acoes"><input type="month" name="mes" value="${esc(mes)}" class="campo-mes"><button class="secundario">Ir</button></form>
      ${mes < atual ? `<a class="botao secundario" href="#/financeiro?mes=${C.somarMeses(mes, 1)}">${compBr(C.somarMeses(mes, 1))} →</a>` : ''}</div></div>
    <div class="numeros">
      <div class="cartao"><div class="grande">${reais(entradas)}</div>entradas nos extratos<br><span class="suave">sem as transferências entre as nossas contas e sem as ignoradas</span></div>
      <div class="cartao"><div class="grande">${reais(saidas)}</div>saídas nos extratos<br><span class="suave">sem as transferências entre as nossas contas e sem as ignoradas</span></div>
      <div class="cartao"><div class="grande">${reais(tot('liquido'))}</div>líquido do mês ${tot('impostosEstimados') ? etiqueta('estimado', 'aviso') : ''}</div>
      <div class="cartao"><div class="grande">${semDestino.length}</div>${semDestino.length === 1 ? 'movimentação' : 'movimentações'} sem destino</div></div>
    <div class="cartao"><h2>Movimentações do extrato sem destino</h2>
      ${semDestino.length ? `<div class="rolagem"><table class="responsiva compacta"><tr><th>Data</th><th>Conta</th><th>Descrição no extrato</th><th class="n">Valor</th><th>Destino</th></tr>
        ${semDestino.map((m) => { const s = sugestao(m); return `<tr><td class="nw">${dataBr(m.data)}<br><span class="suave">${m.tipo === 'entrada' ? 'entrada' : 'saída'}</span></td><td>${esc(nomeConta(m.conta_id))}</td><td>${esc(m.titulo || '')} ${esc(m.descricao || '')}</td>
          <td class="n nw ${m.tipo === 'saida' ? 'texto-aviso' : ''}">${m.tipo === 'saida' ? '- ' : ''}${reais(m.valor)}</td>
          <td>${textoSugestao(s) ? `<span class="${s.manual || s.semIdentificacao ? 'texto-aviso' : 'suave'}">${esc(textoSugestao(s))}</span><br>` : ''}${opera() ? `${usaSugestao(s) ? `${botao('usarSugestao', 'Usar sugestão', { id: m.id })} ` : ''}${botao('darDestino', 'Dar destino', { id: m.id })}` : ''}</td></tr>`; }).join('')}</table></div>`
    : `<p class="suave">${movs.length ? 'Todas as movimentações do mês têm destino. ✓' : `Nenhuma movimentação do banco em ${compBr(mes)} (busque o extrato na tela <a href="#/banco?mes=${mes}">Banco</a>).`}</p>`}
      <p class="suave">Cada destino lança no lugar certo: aluguel no boleto, Airbnb dividido entre os imóveis vagos, conta do imóvel nos custos, reforma no imóvel, IPTU na parcela, imposto na guia. Tudo aparece nos resultados. Extrato completo e comprovantes: <a href="#/banco?mes=${mes}">tela Banco</a>.</p></div>
    <div class="cartao"><div class="cabecalho"><h2>Impostos de ${compBr(mes)}</h2>${link(`#/impostos?mes=${mes}`, 'Ver as guias')}</div>
      ${impostos.map((x) => { const confirmadas = x.guias.filter((g) => g.contador).length; return `<p><b>${esc(x.empresa.nome)}</b>: guia esperada ${reais(x.guias.reduce((t, g) => t + (g.abaixoDoMinimo ? 0 : g.aPagar), 0))} ${confirmadas === x.guias.length ? etiqueta('confirmada pelo contador', 'ok') : etiqueta(confirmadas ? `${confirmadas} de ${x.guias.length} guias do contador` : 'estimada', 'aviso')}</p>`; }).join('') || '<p class="suave">Nenhuma empresa cadastrada.</p>'}
      <p class="suave">Os resultados usam a estimativa até você informar o valor da guia do contador em Impostos; aí se corrigem sozinhos.</p></div>
    <div class="cartao"><h2>Resultado de ${compBr(mes)}</h2>
      <table class="compacta"><tr><td>Receita (aluguel ${reais(tot('aluguel') + tot('avulsas'))} + Airbnb ${reais(tot('airbnb'))})</td><td class="n nw">${reais(tot('receita'))}</td></tr>
        <tr><td>IPTU</td><td class="n nw">${menos(tot('iptu'))}</td></tr><tr><td>Custos</td><td class="n nw">${menos(tot('contas'))}</td></tr>
        <tr><td>Impostos${tot('impostosEstimados') ? ' (estimado)' : ''}</td><td class="n nw">${menos(tot('impostos'))}</td></tr>
        <tr class="total"><td>Líquido</td><td class="n nw">${reais(tot('liquido'))}</td></tr>
        <tr><td>Reformas (à parte)</td><td class="n nw">${menos(tot('reformasPeriodo'))}</td></tr>
        <tr class="total"><td>Lucro depois das reformas</td><td class="n nw">${reais(tot('lucro'))}</td></tr></table>
      <p class="suave">Pelo dia em que o dinheiro entrou ou saiu. Por imóvel: abas Resultado bruto e Resultado líquido.</p></div>`;
}

// --------------------------------------------------------------------------
// Caução e depósito de garantia (aba do Financeiro; antes ficava em Empresas)
// --------------------------------------------------------------------------
/** Datas e valores dos depósitos da garantia do inquilino (o 1º é o depósito; os seguintes, complementos e correções). */
const datasDosDepositos = (movimentos) => movimentos.map((m, i) => `<span class="nw">${m.data ? dataBr(m.data) : 'sem data'} ${reais(m.valor)}${i ? ' <span class="suave">(complemento)</span>' : ''}</span>`).join('<br>') || '<span class="suave">sem depósito</span>';
const linkInquilino = (c) => `<a href="#/contrato/${c.id}?ir=garantia">${esc(c.inquilino_nome)}</a>`;

/**
 * Aba Caução do Financeiro: onde está aplicada cada caução, correção da caução e depósito de garantia, por empresa (ou outra pessoa),
 * quanto tem em cada uma, de quem é e as datas (R.garantiasPorEmpresa). A coluna "Corrigido hoje" chega depois do desenho:
 * a poupança é buscada no Banco Central (ligarGarantiasCorrigidas), com os meses completos até hoje.
 */
const BUSCANDO = '<span class="suave">buscando…</span>';
const corrigida = (alvo) => `<span data-corrigido="${alvo}">${BUSCANDO}</span>`;
function caixaGarantiasPorEmpresa() {
  const g = R.garantiasPorEmpresa(d());
  if (!g.lugares.length && !g.semAplicar.length) return '<div class="cartao"><p class="suave">Nenhuma caução ou depósito de garantia com a empresa.</p></div>';
  const resumo = g.lugares.map((l, i) => `<b>${esc(l.nome)}</b> ${reais(l.total)} (corrigido ${corrigida(`l${i}`)})`).join(' · ');
  return `<div class="cartao" id="garantias-por-empresa" data-garantias-corrigidas><h2>Onde está a caução e o depósito de garantia</h2>
    <p>Depositado: <b>${reais(g.aplicado)}</b> · corrigido hoje pela poupança: <b>${corrigida('aplicado')}</b>${g.total > g.aplicado ? ` · falta aplicar <b>${reais(g.total - g.aplicado)}</b> (corrigido ${corrigida('faltaAplicar')})` : ''}.</p>
    ${resumo ? `<p class="suave">${resumo}</p>` : ''}
    <p class="suave" data-corrigido="aviso"></p>
    ${g.lugares.map((l, i) => `<h3>${esc(l.nome)}${l.pessoa ? ` ${etiqueta('outra pessoa', 'info')}` : ''} · ${reais(l.total)} <span class="suave">(${new Set(l.itens.map((x) => x.contrato.id)).size} inquilino(s))</span></h3>
      <div class="rolagem"><table class="compacta"><tr><th>Inquilino</th><th>Imóvel</th><th>Garantia</th><th>Aplicado em</th><th class="n">Valor aplicado</th><th class="n">Corrigido hoje</th><th>Depósitos do inquilino</th><th></th></tr>
      ${l.itens.map((x, j) => `<tr><td>${linkInquilino(x.contrato)}</td><td>${esc(x.imovel ? x.imovel.nome : '-')}</td><td>${esc(x.tipo)}</td><td class="nw">${x.data ? dataBr(x.data) : '-'}</td>
        <td class="n">${reais(x.valor)}</td><td class="n">${corrigida(`l${i}-${j}`)}</td><td>${datasDosDepositos(x.movimentos)}</td><td>${linkComprovante(x.contrato.id, x.comprovante)}${x.observacoes ? ` <span class="suave">${esc(x.observacoes)}</span>` : ''}</td></tr>`).join('')}
      <tr class="total"><td colspan="4">Total em ${esc(l.nome)}</td><td class="n">${reais(l.total)}</td><td class="n">${corrigida(`l${i}`)}</td><td colspan="2"></td></tr></table></div>`).join('')}
    ${g.semAplicar.length ? `<h3>Ainda não aplicado ${etiqueta(`${g.semAplicar.length} inquilino(s)`, 'aviso')}</h3>
      <div class="rolagem"><table class="compacta"><tr><th>Inquilino</th><th>Imóvel</th><th>Garantia</th><th class="n">Valor</th><th class="n">Aplicado</th><th class="n">Falta aplicar</th><th class="n">Falta corrigida hoje</th><th>Depósitos do inquilino</th></tr>
      ${g.semAplicar.map((x, j) => `<tr><td>${linkInquilino(x.contrato)}</td><td>${esc(x.imovel ? x.imovel.nome : '-')}</td><td>${esc(x.tipo)}</td><td class="n">${reais(x.total)}</td><td class="n">${reais(x.aplicado)}</td><td class="n"><b>${reais(x.falta)}</b></td><td class="n">${corrigida(`s${j}`)}</td><td>${datasDosDepositos(x.movimentos)}</td></tr>`).join('')}</table></div>` : ''}
    <p class="suave">Mostra só as garantias que ainda estão com a empresa (as devolvidas na saída ou na troca de titular saem daqui). "Corrigido hoje" é uma base: a poupança do Banco Central rende pelo aniversário de cada depósito e só nos meses completos (o mês que ainda não fechou não rende: esses dias ficam sem rendimento); na aplicação, a correção é dividida na proporção do valor aplicado. O valor certo da devolução é calculado no dia, no cálculo final ou na devolução. Para registrar ou mudar uma aplicação, abra o inquilino (Garantia → "Onde o valor foi aplicado").</p></div>`;
}

/** Preenche a coluna "Corrigido hoje" da aba Caução com a poupança do Banco Central (sem internet: avisa e deixa em branco). */
export async function ligarGarantiasCorrigidas(raiz) {
  const caixa = raiz.querySelector('[data-garantias-corrigidas]');
  if (!caixa) return;
  const preencher = (alvo, html) => { for (const el of caixa.querySelectorAll(`[data-corrigido="${alvo}"]`)) el.innerHTML = html; };
  const g = R.garantiasPorEmpresa(d());
  try {
    const r = await P.garantiasCorrigidasHoje(g, hojeIso(), fetch, taxasDaPoupanca());
    if (!caixa.isConnected) return;
    r.lugares.forEach((l, i) => { preencher(`l${i}`, reais(l.corrigido)); l.itens.forEach((v, j) => preencher(`l${i}-${j}`, reais(v))); });
    r.semAplicar.forEach((v, j) => preencher(`s${j}`, reais(v)));
    preencher('aplicado', reais(r.aplicado));
    preencher('faltaAplicar', reais(r.faltaAplicar));
    preencher('aviso', r.falta.length ? `O Banco Central ainda não tem a taxa de ${r.falta.length} período(s) (${r.falta.slice(0, 3).map(dataBr).join(', ')}${r.falta.length > 3 ? '…' : ''}): esses meses ficaram sem rendimento.` : '');
  } catch (e) {
    if (!caixa.isConnected) return;
    for (const el of caixa.querySelectorAll('[data-corrigido]')) el.innerHTML = '<span class="suave">-</span>';
    preencher('aviso', `${esc(e.message)} O corrigido aparece quando abrir de novo com internet.`);
  }
}

export const telaGarantias = () => `${topoFinanceiro('garantias')}${caixaGarantiasPorEmpresa()}`;
