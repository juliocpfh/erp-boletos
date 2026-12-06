// Notas fiscais (#/faturas): lista por número, NF externa, renumeração e NFs avulsas.
import { podeUsuario } from '../app.js';
import * as AJ from '../ajuda.js';
import * as C from '../calculos.js';
import { compBr, dataBr, reais } from '../calculos.js';
import { atalhosData, esc } from '../formularios.js';
import * as R from '../regras.js';
import { botao, buscar, d, etiqueta, link, opera } from './comum.js';

// --------------------------------------------------------------------------
// Faturas
// --------------------------------------------------------------------------
function origemTexto(f) {
  if (f.origem_tipo === 'cobranca') {
    const cb = buscar('cobrancas', f.origem_id);
    if (!cb) return 'Aluguel';
    // parcela de acordo: o mês do boleto é interno; a NF cobra a parcela dos meses do acordo
    if (R.ehParcelaAcordo(cb)) return `<a href="#/cobranca/${cb.id}">Acordo${cb.acordo_parcela ? ` ${esc(cb.acordo_parcela)}` : ''}${cb.acordo_referente ? ` (${esc(cb.acordo_referente)})` : ''}</a>`;
    return `<a href="#/cobranca/${cb.id}">Aluguel ${compBr(cb.competencia)}</a>`;
  }
  if (f.origem_tipo === 'avulsa') {
    const a = buscar('avulsas', f.origem_id);
    return `Avulsa${a && a.descricao ? `: ${esc(a.descricao)}` : ''}`;
  }
  return 'Airbnb';
}

function agruparPorNumero(faturas) {
  const grupos = new Map();
  for (const f of faturas) {
    if (!grupos.has(f.numero)) grupos.set(f.numero, []);
    grupos.get(f.numero).push(f);
  }
  return [...grupos.entries()].sort((a, b) => a[0] - b[0]);
}

/** Nome curto da empresa no PDF (ex.: ANK). */
/** "Já emitida fora do sistema": número e data de emissão de uma NF feita antes/fora da plataforma. */
export const formNfExterna = (tipo, id, data) => `<details class="nf-externa"><summary class="link-botao">Já emitida</summary>
  <form data-form="nfExterna" data-tipo="${tipo}" data-id="${id}" class="acoes"><input type="number" name="numero" min="1" placeholder="nº da NF" style="width:110px">
  <input type="date" name="emissao" value="${data}" title="Data de emissão da NF" style="width:150px">${atalhosData()}<button class="pequeno">Registrar</button></form></details>`;

/**
 * Atalho da NFS-e nacional na linha de cada empresa (só NF de boleto): a prévia, ou a situação da nota (nfse.js; aqui sem importar,
 * para a tela das NFs não carregar a montagem da nota). ``campo``: nfse (nota de verdade) ou nfse_teste (teste do governo).
 */
const TEXTO_NFSE = { preparada: 'indo para a fila', na_fila: 'na fila', autorizada: 'autorizada', rejeitada: 'recusada', erro: 'não foi', cancelando: 'cancelando', cancelada: 'cancelada' };
function atalhoNfse(f) {
  if (f.origem_tipo !== 'cobranca') return '';
  const campo = R.regra('nfse_ambiente') === 'producao' ? 'nfse' : 'nfse_teste';
  const n = f[campo];
  const andamento = n && ['preparada', 'na_fila', 'cancelando'].includes(n.situacao);
  const texto = n ? `NFS-e${n.numero ? ` ${n.numero}` : ''}: ${TEXTO_NFSE[n.situacao] || n.situacao}` : (R.regra('nfse_nacional') ? 'NFS-e' : 'Prévia NFS-e');
  return ` <a class="link-botao" href="#/nfse?id=${f.id}"${andamento ? ' data-nfse-pendente' : ''}>${esc(texto)}</a>`;
}

export const siglaEmpresa = (e) => (e.aba_modelo || e.nome.split(/\s+/)[0]).toLocaleUpperCase('pt-BR');

/** Mês sem NF: o próximo passo (empresa, numerar os pagamentos que esperam ou confirmar um pagamento em Boletos). */
function mesSemNf(mes, pend) {
  const titulo = `Nenhuma NF emitida em ${compBr(mes)}.`;
  if (!d().emitentes.length) {
    return AJ.proximoPasso(titulo, 'A NF sai em nome da empresa: o administrador cadastra a empresa primeiro (nome, CNPJ e endereço).',
      [podeUsuario('admin') && ['#/novo/emitentes', 'Cadastrar a empresa']]);
  }
  if (pend.length) return AJ.proximoPasso(titulo, `${pend.length} pagamento(s) esperam o número da NF: marque na caixa "Pagamentos aguardando número", acima, e clique em "Numerar as NFs marcadas".`);
  return AJ.proximoPasso(titulo, 'A NF sai depois que o pagamento do boleto é confirmado. Ex.: o inquilino pagou em 05/11; confirme o pagamento em Boletos e, a partir de 01/12, numere a NF aqui.',
    [opera() && ['#/cobrancas?filtro=abertos', 'Confirmar um pagamento em Boletos']]);
}

export function telaFaturas(mes) {
  const pend = R.pendentesDeFatura(d());
  const ultima = R.ultimaFatura(d());
  const doMes = d().faturas.filter((f) => f.emissao.slice(0, 7) === mes);
  const grupos = agruparPorNumero(doMes);
  const emitidas = grupos.filter(([, fs]) => fs[0].situacao === 'Emitida');
  return `<div class="cabecalho"><h1>NFs emitidas em ${compBr(mes)}</h1>
      <div class="acoes"><a class="botao secundario" href="#/faturas?mes=${C.somarMeses(mes, -1)}">← ${compBr(C.somarMeses(mes, -1))}</a>
      <form data-form="ir" data-ir="faturas" class="acoes"><input type="month" name="mes" value="${esc(mes)}" class="campo-mes"><button class="secundario">Ir</button></form>
      <a class="botao secundario" href="#/faturas?mes=${C.somarMeses(mes, 1)}">${compBr(C.somarMeses(mes, 1))} →</a></div></div>
    <div class="cartao"><h2>Pagamentos aguardando número</h2>
      <p class="suave">Última NF: ${ultima ? `<b>Nº ${R.numeroFatura(ultima.numero)}</b> de ${dataBr(ultima.emissao)}` : 'nenhuma ainda'} · próximo número: <b>${R.numeroFatura(d().proxima_fatura)}</b>. A numeração segue a data contábil (em que o dinheiro entrou), e a data de emissão é essa data. Inquilinos marcados "sem NF" não entram.</p>
      ${caixaAirbnb(pend)}
      ${pend.length ? `<div class="acoes barra-nf"><label class="check-mini"><input type="checkbox" data-marcar-todas="nfp"> marcar todos</label>
        <span class="suave">Vêm marcados os pagamentos dos meses fechados (do dia 1º ao último dia). O mês em andamento fica desmarcado: numere depois da virada.</span></div>
        <table><tr><th></th><th>Pagamento em</th><th>Origem</th><th>Observações na NF</th><th class="n">Valor da NF</th><th></th></tr>
        ${porMes(pend).map(([mes, ps]) => `<tr class="grupo-mes"><th><input type="checkbox" data-marcar-todas="nfp-${mes}" ${R.mesFechado(mes) ? 'checked' : ''} title="Marcar o mês todo"></th>
          <th colspan="5">${compBr(mes)} · ${ps.length} pagamento(s) · ${reais(ps.reduce((t, p) => t + R.baseDaFatura(d(), p.tipo, p.registro).valor, 0))} ${R.mesFechado(mes) ? etiqueta('mês fechado', 'ok') : etiqueta('mês em andamento', 'aviso')}</th></tr>
          ${ps.map((p) => linhaPendente(p, mes, ultima)).join('')}`).join('')}</table>
        <p class="suave">A numeração segue o dia em que o dinheiro entrou na conta, nos marcados. Algum pagamento já teve a NF emitida fora do sistema? Use "Já emitida" na linha: informe o número e a data, e ele sai da fila sem gastar número novo.</p>
        ${opera() ? `<p>${botao('numerar', 'Numerar as NFs marcadas', {}, '')}</p>` : ''}`
      : '<p class="suave">Nenhum pagamento aguardando número.</p>'}</div>
    ${caixaAvulsas()}
    <div class="cartao rolagem">
      ${emitidas.length ? `<div class="acoes barra-nf"><label class="check-mini"><input type="checkbox" data-marcar-todas> selecionar todas</label>
        ${botao('imprimirSelecionadas', 'Imprimir selecionadas')} ${botao('pdfSelecionadas', 'PDF das selecionadas (uma por empresa)')} ${botao('excelSelecionadas', 'Excel das selecionadas')}</div>` : ''}
      <table><tr><th></th><th>Nº</th><th>Emissão</th><th>Cliente</th><th>Origem</th><th>Empresas</th><th class="n">Total</th><th>Situação</th><th></th></tr>
      ${grupos.map(([n, fs]) => { const ok = fs[0].situacao === 'Emitida'; return `<tr class="${ok ? '' : 'cancelada'}"><td>${ok ? `<input type="checkbox" data-nf="${n}">` : ''}</td><td><b>${R.numeroFatura(n)}</b>${fs[0].externa ? `<br>${etiqueta('fora do sistema', 'neutra')}` : ''}</td><td>${dataBr(fs[0].emissao)}</td><td>${esc(fs[0].tomador_nome)}</td><td>${origemTexto(fs[0])}</td>
        <td>${fs.map((f) => `${esc(buscar('emitentes', f.emitente_id).nome)}: ${reais(f.valor)}${ok ? ` ${botao('pdf', `PDF ${esc(siglaEmpresa(buscar('emitentes', f.emitente_id)))}`, { id: f.id }, 'link-botao')}${atalhoNfse(f)}` : ''}`).join('<br>')}</td><td class="n">${reais(fs.reduce((s, f) => s + f.valor, 0))}</td>
        <td>${etiqueta(fs[0].situacao, ok ? 'ok' : 'perigo')}</td>
        <td class="n nw">${ok ? `${link(`#/imprimir/faturas?numero=${n}`, 'Ver')} ${botao('excel', 'Excel', { numero: n })}${opera() ? ` ${botao('cancelarNumero', 'Cancelar a NF', { numero: n }, 'perigo pequeno', `Cancelar a NF nº ${R.numeroFatura(n)}? O pagamento volta para a fila e recebe um número novo. O número ${R.numeroFatura(n)} não será reaproveitado.`)}` : ''}`
          : (podeUsuario('admin') ? botao('apagarCanceladas', '×', { numero: n }, 'x-excluir', `Apagar a NF cancelada nº ${R.numeroFatura(n)} da lista? Fica só o registro no Histórico.`) : '')}</td></tr>`; }).join('')
      || `<tr><td colspan="9">${mesSemNf(mes, pend)}</td></tr>`}</table></div>
    ${emitidas.length ? `<div class="acoes"><a class="botao" target="_blank" rel="noopener" href="#/imprimir/faturas?mes=${esc(mes)}">Imprimir todas as NFs de ${compBr(mes)}</a> ${botao('pdfMes', 'Baixar todas em PDF (ZIP)', { mes })}
      ${[...new Set(doMes.filter((f) => f.situacao === 'Emitida').map((f) => f.emitente_id))].map((id) => buscar('emitentes', id)).filter(Boolean)
    .map((e) => botao('pdfMes', `Todas em PDF ${esc(siglaEmpresa(e))}`, { mes, empresa: e.id })).join(' ')}
      ${botao('excelMes', 'Baixar todas em Excel (ZIP)', { mes })}</div>` : ''}
    ${podeUsuario('admin') && ultima ? caixaRenumerar() : ''}
    <div class="cartao" id="numeracao-nf"><h2>Numeração das NFs</h2>
      <p>Próximo número: <b>${R.numeroFatura(d().proxima_fatura)}</b>. As empresas de um mesmo pagamento recebem o mesmo número.</p>
      ${podeUsuario('admin') ? `<form data-form="proximaFatura" class="acoes"><input type="number" name="numero" min="1" value="${d().proxima_fatura}" style="width:140px"><button class="secundario">Alterar próximo número</button></form>` : ''}</div>`;
}

/** Fila de NF separada por mês do pagamento: [['AAAA-MM', [pendentes]]], do mais antigo ao mais novo. */
function porMes(pend) {
  const m = new Map();
  for (const p of pend) {
    const comp = p.data.slice(0, 7);
    if (!m.has(comp)) m.set(comp, []);
    m.get(comp).push(p);
  }
  return [...m];
}

function linhaPendente(p, mes, ultima) {
  const b = R.baseDaFatura(d(), p.tipo, p.registro);
  const antes = ultima && p.data < ultima.emissao;
  return `<tr class="${antes ? 'fora' : ''}"><td>${opera() ? `<input type="checkbox" data-nfp="${R.chavePendente(p)}" data-nfp-${mes} ${R.mesFechado(mes) ? 'checked' : ''}>` : ''}</td>
    <td>${dataBr(p.data)}${antes ? ` ${etiqueta('anterior à última NF', 'perigo')}` : ''}</td><td>${esc(b.descricao)}</td>
    <td class="suave">${esc(b.observacoes || '')}</td><td class="n">${reais(b.valor)}</td>
    <td class="n">${opera() ? `${link(p.tipo === 'cobranca' ? `#/editar/cobrancas/${p.registro.id}?nf=1` : `#/editar/avulsas/${p.registro.id}`, 'Corrigir')}
      ${formNfExterna(p.tipo, p.registro.id, p.data)}` : ''}</td></tr>`;
}

/** Lembrete do Airbnb antes de numerar: o mês que acabou de fechar e os meses fechados que estão na fila. */
function caixaAirbnb(pend) {
  // quem não usa Airbnb (nenhum imóvel Airbnb e nenhum ganho lançado) não vê o lembrete
  if (!d().imoveis.some((i) => i.tipo === 'airbnb') && !(d().ganhos_airbnb || []).length) return '';
  const hoje = C.hojeIso();
  const meses = [C.somarMeses(C.competenciaDe(hoje), -1), ...pend.map((p) => p.data.slice(0, 7))];
  const lembretes = R.lembretesAirbnb(d(), meses, hoje);
  const gerar = [...new Set(meses)].filter((m) => R.mesFechado(m, hoje)).sort().filter((m) => { const a = R.airbnbDoMes(d(), m); return !a.numerada && a.total && (!a.nf || a.divergente); });
  if (!lembretes.length) return '<p class="suave">Airbnb: entradas lançadas e NF gerada nos meses fechados. ✓</p>';
  return `<div class="alerta aviso"><b>Antes de numerar, lance as entradas do Airbnb.</b><ul>${lembretes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    ${opera() ? gerar.map((m) => botao('gerarNfAirbnb', `Gerar a NF do Airbnb de ${compBr(m)}`, { mes: m }, 'pequeno')).join(' ') : ''}
    ${link(`#/financeiro?mes=${C.somarMeses(C.competenciaDe(hoje), -1)}`, 'Ir ao Financeiro')}</div>`;
}

/** Voltar a última numeração (ciclo) para corrigir, incluir um pagamento esquecido e numerar de novo. Só o administrador (as NFs do ciclo são apagadas). */
function caixaRenumerar() {
  const ciclo = R.ultimoCicloDeNumeracao(d());
  return `<div class="cartao"><h2>Corrigir e numerar de novo</h2>
    <p class="suave">Emitiu NFs com algo errado, ou passou despercebido um pagamento de data intermediária? Volte a última numeração: as NFs daquele ciclo saem da lista, os pagamentos voltam para a fila acima com o que já foi preenchido, você corrige (botão "Corrigir"), inclui o que faltou e clica de novo em "Numerar as NFs marcadas". Os números são reaproveitados, na ordem das datas. Dá para repetir e voltar ciclos anteriores.</p>
    ${ciclo ? `<p>${botao('desfazerUltimaNumeracao', `Voltar a última numeração: nº ${R.numeroFatura(ciclo.de)}${ciclo.ate !== ciclo.de ? ` a ${R.numeroFatura(ciclo.ate)}` : ''} (${ciclo.qtd} NF${ciclo.qtd > 1 ? 's' : ''}, pagamentos de ${dataBr(ciclo.emissoes[0])}${ciclo.emissoes[1] !== ciclo.emissoes[0] ? ` a ${dataBr(ciclo.emissoes[1])}` : ''})`, {}, 'perigo',
      `Voltar a numeração nº ${R.numeroFatura(ciclo.de)} a ${R.numeroFatura(ciclo.ate)}? Essas NFs saem da lista (ficam no Histórico), os pagamentos voltam para a fila e o próximo número volta a ser ${R.numeroFatura(ciclo.de)}.`)}</p>` : '<p class="suave">As NFs atuais foram numeradas antes desta função existir: use a opção abaixo.</p>'}
    <p class="suave">Só uma NF errada? Use "Cancelar" na linha dela: o número fica cancelado e o pagamento recebe um número novo.</p>
    <details><summary class="suave">Outra opção: desfazer a partir de um número (NFs numeradas antes de existir o ciclo, ou mais de um ciclo de uma vez)</summary>
      <form data-form="desfazerNumeracao" class="acoes" style="margin-top:8px"><label for="desfazer_n" style="margin:0">A partir do nº</label><input id="desfazer_n" type="number" name="numero" min="1" value="${ciclo ? ciclo.de : (R.ultimaFatura(d()) || {}).numero || 1}" style="width:120px"><button class="perigo secundario">Desfazer a partir deste número</button></form></details></div>`;
}

function caixaAvulsas() {
  const nfs = R.indiceFaturas(d());
  const pend = d().avulsas.filter((a) => !nfs.nfs('avulsa', a.id).length);
  return `<div class="cartao"><div class="cabecalho"><h2>NFs avulsas</h2>${opera() ? `<div class="acoes">${link('#/novo/avulsas', 'Nova NF avulsa', 'botao')}</div>` : ''}</div>
    <p class="suave">Para recebimentos fora do boleto: uma nota com cliente e imóvel que você escolher. A do Airbnb não se cria aqui: lance os ganhos em cada imóvel (Financeiro) e use "Gerar a NF do Airbnb", que soma o mês numa NF só; depois de gerada, ela aparece nesta lista e pode ser editada (os dados do cliente ficam guardados como padrão se você marcar). Entram na mesma sequência de números dos boletos pagos, pela data do pagamento. Sem imóvel, o valor é dividido igualmente entre as empresas ativas.</p>
    ${pend.length ? `<table><tr><th>Pagamento em</th><th>Cliente</th><th>Descrição</th><th class="n">Valor</th><th></th></tr>
      ${pend.map((a) => `<tr><td>${dataBr(a.data_pagamento)}</td><td>${esc(a.tomador_nome)}</td><td>${esc(a.descricao || '')}</td><td class="n">${reais(a.valor)}</td>
        <td class="n">${opera() ? `${link(`#/editar/avulsas/${a.id}`, 'Editar')} ${botao('excluir', '×', { tabela: 'avulsas', id: a.id }, 'x-excluir', 'Excluir esta NF avulsa?')}` : ''}</td></tr>`).join('')}</table>` : ''}</div>`;
}
