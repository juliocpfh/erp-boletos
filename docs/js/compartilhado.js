// Comprovante recebido pelo "Compartilhar" do celular (melhoria 32, 07/12/2026), a parte sem tela. No Android, o comprovante
// que o inquilino mandou no WhatsApp (ou o do aplicativo do banco) é compartilhado com o aplicativo "Imóveis": o sw.js recebe o
// arquivo (share_target do manifest.webmanifest) e o guarda à parte (cache COMPARTILHADO) até a tela #/comprovante-recebido
// pegá-lo. Aqui: os valores em reais achados no texto do comprovante e os boletos em aberto com esse valor. O sistema só SUGERE
// o boleto; quem escolhe e confirma o pagamento é a pessoa (regra da baixa só por identificador: valor igual não basta).
import * as C from './calculos.js';
import * as R from './regras.js';

/** Nome do cache em que o sw.js deixa o arquivo recebido (o mesmo texto está no sw.js) e a entrada dele. */
export const CACHE_COMPARTILHADO = 'imoveis-compartilhado';
export const ENTRADA_COMPARTILHADO = '__compartilhado';

/**
 * Valores em reais no texto (centavos, sem repetir, do maior para o menor). Pega "R$ 1.234,56", "R$1234,56" e "1.234,56";
 * número sem vírgula de centavos não conta (data, CPF, código de barras). Ex.: 'Valor: R$ 1.350,00 Tarifa R$ 0,00' → [135000].
 */
export function valoresNoTexto(texto) {
  const achados = new Set();
  // sem "olhar para trás" na expressão (o Safari antigo não abre): o caractere antes do número vem no 1º grupo
  for (const m of String(texto || '').matchAll(/(^|[^\d.,])(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?![\d,])/g)) {
    const v = Number(m[2].replace(/\./g, '')) * 100 + Number(m[3]);
    if (v > 0) achados.add(v);
  }
  return [...achados].sort((a, b) => b - a);
}

/**
 * Boletos a cobrar com um dos valores: o de hoje (com multa e juros, se venceu), o até o vencimento (com desconto) ou o cheio.
 * [{ cb, c, imovel, valor, como }] (como: 'hoje' | 'ate_vencimento' | 'cheio'), os que vencem mais perto de hoje primeiro.
 * Ex.: comprovante de R$ 1.350,00 e o boleto de 12/2026 com R$ 1.350,00 até o vencimento → sugerido, como 'ate_vencimento'.
 */
export function boletosPeloValor(d, valores, hoje) {
  const quer = new Set((valores || []).filter((v) => v > 0));
  if (!quer.size) return [];
  const saida = [];
  for (const cb of d.cobrancas || []) {
    if (!R.aCobrar(cb)) continue;
    const c = R.buscar(d, 'contratos', cb.contrato_id);
    if (!c) continue;
    const t = R.totais(cb);
    const opcoes = [['hoje', C.liquidar(cb, hoje).valor_devido], ['ate_vencimento', t.a_pagar_pontual], ['cheio', t.a_pagar_sem_desconto]];
    const achou = opcoes.find(([, v]) => quer.has(v));
    if (!achou) continue;
    saida.push({ cb, c, imovel: R.buscar(d, 'imoveis', c.imovel_id) || null, valor: achou[1], como: achou[0] });
  }
  const distancia = (cb) => Math.abs(new Date(`${cb.vencimento}T12:00:00Z`) - new Date(`${hoje}T12:00:00Z`));
  return saida.sort((a, b) => distancia(a.cb) - distancia(b.cb) || a.cb.id - b.cb.id);
}

/** Nome do comprovante na pasta do inquilino: comprovante-pagamento-<mês>-<data>.<ext>. Ex.: 'comprovante-pagamento-2026-12-2026-12-07.pdf'. */
export function nomeDoComprovante(cb, nomeOriginal, hoje) {
  const m = /\.([a-z0-9]{1,5})$/i.exec(String(nomeOriginal || ''));
  return `comprovante-pagamento-${cb.competencia}-${hoje}${m ? `.${m[1].toLowerCase()}` : ''}`;
}
