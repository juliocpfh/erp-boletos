// Dinheiro dos inquilinos com a empresa e simulação da saída (pacote 100mil, melhorias 9 e 10, 07/12/2026). Contas em acerto-saida.js.
// #/dinheiro-inquilinos: aba de Inquilinos com tudo o que a empresa deve aos inquilinos (reserva, créditos, pago a mais, garantia).
// #/simular-saida?contrato=&data=&aviso=&sem=1: "se sair em 15/01/2027, quanto devolve?", sem gravar nada.
import * as AS from '../acerto-saida.js';
import * as C from '../calculos.js';
import { dataBr, reais } from '../calculos.js';
import { esc } from '../formularios.js';
import * as R from '../regras.js';
import { buscar, d, link, naoEncontrado } from './comum.js';
import { abasInquilinos } from './comunicacoes.js';

/** Caixa da página do inquilino com o dinheiro dele que está com a empresa (some quando não há nada). */
export function caixaDinheiroParado(c) {
  const x = AS.dinheiroDoInquilino(d(), c);
  if (!x.total) return '';
  return `<div class="cartao" id="dinheiro-parado"><h2>Dinheiro do inquilino com a empresa: ${reais(x.total)}</h2>
    <ul>${x.itens.map((i) => `<li>${esc(i.texto)}${i.cobranca_id ? ` ${link(`#/cobranca/${i.cobranca_id}`, 'ver o boleto', '')}` : ''}</li>`).join('')}</ul>
    <p class="suave">Tudo o que é do inquilino e ainda não voltou para ele. ${link('#/dinheiro-inquilinos', 'Ver de todos os inquilinos', '')}</p></div>`;
}

/** Aba "Dinheiro a devolver" de Inquilinos: cada inquilino com o que a empresa deve a ele, do maior para o menor. */
export function telaDinheiroInquilinos() {
  const lista = AS.dinheiroDosInquilinos(d());
  const total = lista.reduce((t, x) => t + x.total, 0);
  const nomes = { reserva: 'Reserva', credito: 'Ressarcimento', sobra: 'Ressarcimento', a_mais: 'Pago a mais', garantia: 'Garantia' };
  return `<div class="cabecalho"><h1>Inquilinos</h1></div>${abasInquilinos('dinheiro')}
    <p class="suave">Dinheiro dos inquilinos que está com a empresa: reserva ainda não usada, ressarcimentos do condomínio sem boleto onde abater, boletos pagos a mais e garantia a devolver depois da saída. A garantia de quem continua no imóvel não entra.</p>
    <div class="alerta ${lista.length ? 'info' : 'ok'}">${lista.length ? `<b>${reais(total)}</b> de ${C.plural(lista.length, 'inquilino', 'inquilinos')}.` : 'Nenhum dinheiro de inquilino parado na empresa.'}</div>
    ${lista.length ? `<div class="cartao rolagem"><table><tr><th>Inquilino</th><th>O que é</th><th class="n">Total</th></tr>
      ${lista.map((x) => `<tr><td><a href="#/contrato/${x.contrato.id}?ir=dinheiro-parado">${esc(x.contrato.inquilino_nome)}</a>${x.contrato.ativo === false ? ' <span class="suave">(saiu)</span>' : ''}</td>
        <td>${x.itens.map((i) => `<div><b>${esc(nomes[i.tipo] || '')}:</b> ${esc(i.texto)}</div>`).join('')}</td><td class="n"><b>${reais(x.total)}</b></td></tr>`).join('')}</table></div>` : ''}`;
}

/** Simulação da saída (#/simular-saida): o formulário das datas e, com a data, a conta. */
export function telaSimularSaida(q) {
  const c = buscar('contratos', Number(q.contrato));
  if (!c) return naoEncontrado('Inquilino não encontrado', '#/inquilinos', 'Voltar aos inquilinos');
  const hoje = C.hojeIso();
  const sem = q.sem === '1';
  const form = `<form data-form="ir" data-ir="simular-saida" class="cartao formulario"><input type="hidden" name="contrato" value="${c.id}">
      <div><label>Se sair em</label><input type="date" name="data" value="${esc(q.data || '')}" required></div>
      <div><label>Avisa por escrito em</label><input type="date" name="aviso" value="${esc(q.aviso || (sem ? '' : hoje))}"><div class="ajuda">Em branco: hoje.</div></div>
      <div><label class="check"><input type="checkbox" name="sem" value="1"${sem ? ' checked' : ''}> Sai sem avisar por escrito</label></div>
      <div><button>Simular</button></div></form>`;
  const topo = `<p class="suave"><a href="#/contrato/${c.id}">← ${esc(c.inquilino_nome)}</a></p><h1>Simular a saída</h1>
    <p class="suave">Conta de quanto fica o acerto se o inquilino sair na data escolhida, para responder na hora. Nada é gravado: para valer, use "Informar data de saída" na página do inquilino.</p>${form}`;
  if (!q.data) return topo;
  let s;
  try { s = AS.simularSaida(d(), c, q.data, { aviso: q.aviso || null, semAviso: sem, hoje }); } catch (e) {
    if (!(e instanceof C.ErroUsuario)) throw e;
    return `${topo}<div class="alerta erro">${esc(e.message)}</div>`;
  }
  const linhas = (l) => l.map((x) => `<tr><td>${esc(x.texto)}</td><td class="n">${reais(x.valor)}</td></tr>`).join('');
  const resultado = s.saldo >= 0 ? `Devolve <b>${reais(s.saldo)}</b> ao inquilino` : `O inquilino ainda paga <b>${reais(-s.saldo)}</b>`;
  return `${topo}
    <div class="alerta ${s.saldo >= 0 ? 'ok' : 'aviso'}">Se sair em <b>${dataBr(s.data)}</b>${s.semAviso ? ' sem avisar por escrito' : ` (aviso em ${dataBr(s.aviso)})`}: ${resultado}${s.garantia ? ', mais o rendimento da poupança da caução até a saída' : ''}. Reparos da vistoria de saída ainda não entram.</div>
    <div class="cartao rolagem"><table>
      ${s.garantia ? `<tr><td>${R.temCaucao(c) ? 'Caução' : 'Garantia'} depositada (sem o rendimento)</td><td class="n">${reais(s.garantia)}</td></tr>` : '<tr><td>Sem garantia em dinheiro</td><td class="n">-</td></tr>'}
      ${s.fci ? `<tr><td>FCI (fundo de conservação): paga os reparos, o resto volta</td><td class="n">${reais(s.fci)}</td></tr>` : ''}
      ${s.creditos.length ? `<tr><th colspan="2">(+) Créditos do inquilino</th></tr>${linhas(s.creditos)}` : ''}
      <tr><th colspan="2">(-) Sai da garantia</th></tr>${linhas(s.debitos) || '<tr><td class="suave">Nada</td><td class="n">-</td></tr>'}
      <tr><td><b>${s.saldo >= 0 ? '= Devolve' : '= O inquilino paga'}</b></td><td class="n"><b>${reais(Math.abs(s.saldo))}</b></td></tr></table></div>
    ${s.aPagar.length ? `<div class="cartao"><h2>Boletos que ele paga normalmente até a saída</h2><ul>${s.aPagar.map((x) => `<li>${esc(x.texto)}</li>`).join('')}</ul></div>` : ''}
    ${s.avisos.length ? `<div class="alerta info">${s.avisos.map(esc).join('<br>')}</div>` : ''}`;
}
