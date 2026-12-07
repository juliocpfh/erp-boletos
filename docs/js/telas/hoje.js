// Tela "Hoje" (#/hoje, melhoria 33, 07/12/2026): o dia para quem está na rua com o celular. Quem vence hoje e quem atrasou, cada
// um com o lembrete pronto (e-mail, WhatsApp ou copiar), a vistoria de saída e a entrega das chaves marcadas para hoje, com
// "Abrir no mapa" e "Ligar". As contas ficam em hoje.js.
import * as C from '../calculos.js';
import { dataBr, reais } from '../calculos.js';
import { esc } from '../formularios.js';
import { agendaDoDia, linkDoMapa, telefoneParaLigar } from '../hoje.js';
import * as R from '../regras.js';
import { botao, d, endereco, opera } from './comum.js';

const MAX_ATRASADOS = 30; // a lista inteira fica em Boletos (filtro "Vencidos")

function contatos(c, imovel) {
  const tel = telefoneParaLigar(c.inquilino_telefone);
  const mapa = imovel ? linkDoMapa(endereco(imovel, ', ')) : '';
  return `${tel ? `<a class="botao secundario mini" href="tel:${esc(tel)}">📞 Ligar</a>` : ''}${mapa ? ` <a class="botao secundario mini" target="_blank" rel="noopener noreferrer" href="${esc(mapa)}">🗺 Abrir no mapa</a>` : ''}`;
}

function linhaBoleto(x, hoje) {
  const nomeBoleto = R.ehBoletoAvulso(x.cb) ? 'boleto avulso' : `aluguel de ${C.compBr(x.cb.competencia)}`;
  const quando = x.dias ? `venceu ${dataBr(x.cb.vencimento)}, ${C.plural(x.dias, 'dia')} de atraso` : 'vence hoje';
  const lembrar = opera() ? botao('lembrete', C.vencido(x.cb.vencimento, hoje) ? 'Cobrar (texto pronto)' : 'Lembrar (texto pronto)', { id: x.cb.id }, 'secundario mini') : '';
  return `<li class="item-hoje"><a href="#/cobranca/${x.cb.id}"><b>${esc(x.c.inquilino_nome)}</b></a> · ${esc(x.imovel ? x.imovel.nome : 'sem imóvel')}<br>
    <b>${reais(x.valor)}</b> <span class="suave">${esc(nomeBoleto)}, ${quando}</span><br><span class="acoes">${lembrar} ${contatos(x.c, x.imovel)}</span></li>`;
}

export function telaHoje() {
  const hoje = C.hojeIso();
  const a = agendaDoDia(d(), hoje);
  const lista = (itens) => `<ul class="lista-hoje">${itens.join('')}</ul>`;
  const visita = (x, titulo) => `<li class="item-hoje">${titulo}: <a href="#/contrato/${x.c.id}?ir=saida"><b>${esc(x.c.inquilino_nome)}</b></a> · ${esc(x.imovel ? x.imovel.nome : 'sem imóvel')}
    ${x.imovel ? `<br><span class="suave">${esc(endereco(x.imovel))}</span>` : ''}<br><span class="acoes">${contatos(x.c, x.imovel)}</span></li>`;
  const compromissos = [
    ...a.vistorias.map((x) => visita(x, `${x.hora ? `<b>${esc(x.hora)}</b> · ` : ''}Vistoria de saída`)),
    ...a.saidas.map((x) => visita(x, 'Saída do inquilino (entrega das chaves)')),
  ];
  const atrasados = a.atrasados.slice(0, MAX_ATRASADOS);
  return `<p class="suave"><a href="#/">← Painel</a></p><h1>Hoje, ${dataBr(hoje)}</h1>
    <div class="cartao"><h2>Vence hoje: ${C.plural(a.venceHoje.length, 'boleto')}${a.venceHoje.length ? ` (${reais(a.total_hoje)})` : ''}</h2>
      ${a.venceHoje.length ? lista(a.venceHoje.map((x) => linhaBoleto(x, hoje))) : '<p class="suave">Nenhum boleto vence hoje.</p>'}</div>
    <div class="cartao"><h2>Compromissos de hoje</h2>
      ${compromissos.length ? lista(compromissos) : '<p class="suave">Nenhuma vistoria de saída nem entrega de chaves marcada para hoje.</p>'}</div>
    <div class="cartao"><h2>Em atraso: ${C.plural(a.atrasados.length, 'boleto')}${a.atrasados.length ? ` (${reais(a.total_atrasado)} com multa e juros de hoje)` : ''}</h2>
      ${a.atrasados.length ? lista(atrasados.map((x) => linhaBoleto(x, hoje))) : '<p class="suave">Nenhum boleto em atraso.</p>'}
      ${a.atrasados.length > MAX_ATRASADOS ? `<p class="suave">Mostrando os ${MAX_ATRASADOS} mais recentes. <a href="#/cobrancas?filtro=vencidos">Ver todos em Boletos</a></p>` : ''}</div>`;
}
