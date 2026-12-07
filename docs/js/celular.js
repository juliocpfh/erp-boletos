// Celular e aplicativo instalado (pacote melhorias 100mil, 07/12/2026): número no ícone (boletos vencidos sem baixa), aviso de
// versão nova com o aplicativo aberto, links de ligar e de abrir no mapa. Funções puras aqui (tests/celular.test.mjs); a ligação
// com a tela (eventos, barra de botões no pé) fica em app.js.
import * as C from './calculos.js';
import * as R from './regras.js';
import { esc } from './formularios.js';

/**
 * Boletos vencidos e ainda sem baixa: o mesmo do filtro "Boletos vencidos e não pagos" de Boletos (``aCobrar`` e ``C.vencido``,
 * que já dá até o próximo dia útil quando o vencimento cai em fim de semana). Ex.: 4 boletos atrasados → o ícone mostra "4".
 */
export function boletosVencidosSemBaixa(d, hoje) {
  const contratos = new Set((d?.contratos || []).map((c) => c.id));
  return (d?.cobrancas || []).filter((cb) => contratos.has(cb.contrato_id) && R.aCobrar(cb) && C.vencido(cb.vencimento, hoje)).length;
}

/**
 * Põe o número no ícone do aplicativo instalado (Android; iPhone 16.4+ com o aviso ligado). 0 tira o número. Navegador sem
 * o recurso: não faz nada. Devolve se mandou (só manda quando o número muda).
 */
let numeroNoIcone = null;
export function marcarIcone(n, nav = globalThis.navigator) {
  if (!nav || typeof nav.setAppBadge !== 'function') return false;
  const valor = Number.isInteger(n) && n > 0 ? n : 0;
  if (valor === numeroNoIcone) return false;
  numeroNoIcone = valor;
  try {
    const p = valor ? nav.setAppBadge(valor) : (nav.clearAppBadge ? nav.clearAppBadge() : nav.setAppBadge(0));
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch { /* sem permissão: só não mostra */ }
  return true;
}

/** Conferência da versão publicada com o aplicativo aberto: no máximo uma vez por hora, ao voltar ao aplicativo. */
export const INTERVALO_VERSAO = 60 * 60 * 1000;
/** Os arquivos de uma publicação têm datas que variam alguns segundos (como ``FOLGA_DATA`` do sw.js). */
export const FOLGA_VERSAO = 60 * 1000;
export const horaDeConferirVersao = (ultima, agora) => !ultima || agora - ultima >= INTERVALO_VERSAO;

/**
 * A versão publicada (cabeçalho Last-Modified do index.html) é mais nova que a em uso (``document.lastModified``)? Devolve a
 * data da publicada, ou null. Ex.: em uso 07/12 18h, publicada 08/12 22h → a de 08/12; diferença de 30 s → null.
 */
export function versaoMaisNova(emUso, ultimaModificacao) {
  const usada = new Date(emUso); const publicada = new Date(ultimaModificacao || '');
  if (Number.isNaN(usada.getTime()) || Number.isNaN(publicada.getTime())) return null;
  return publicada.getTime() - usada.getTime() > FOLGA_VERSAO ? publicada : null;
}

/** Texto da faixa: "Versão nova de 08/12 pronta: tocar para atualizar". */
export function textoVersaoNova(publicada) {
  const dia = C.dataDeBrasilia(publicada);
  return `Versão nova de ${dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}` : 'hoje'} pronta: tocar para atualizar`;
}

/**
 * Telefone que liga ao tocar (``tel:+55…``). Sem número que dê para ligar (menos de 8 dígitos), só o texto.
 * Ex.: "(41) 98888-0000" → <a href="tel:+5541988880000">(41) 98888-0000</a>.
 */
export function linkTelefone(tel, nome = '') {
  const texto = String(tel || '').trim();
  const n = texto.replace(/\D/g, '');
  if (n.length < 8) return esc(texto || '-');
  const numero = n.length <= 11 ? `55${n}` : n;
  return `<a class="tel-link" href="tel:+${numero}" title="${esc(`Ligar${nome ? ` para ${nome}` : ''}`)}">${esc(texto)}</a>`;
}

/** Endereço do mapa (Google Maps, abre o aplicativo de mapas no celular) para o texto do endereço; vazio → ''. */
export function enderecoDoMapa(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim();
  return t ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t)}` : '';
}

/** Texto do endereço como link que abre no mapa (aba nova). Ex.: "Rua X, 123 · Centro" → toca e abre no Google Maps. */
export function linkMapa(texto, paraOMapa = texto) {
  const url = enderecoDoMapa(paraOMapa);
  if (!url) return esc(texto || '');
  return `<a class="mapa-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Abrir no mapa">${esc(texto)}</a>`;
}
