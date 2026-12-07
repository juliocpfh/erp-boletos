// Tela #/comprovante-recebido (melhoria 32, 07/12/2026): o comprovante compartilhado com o aplicativo pelo celular (WhatsApp,
// aplicativo do banco → Compartilhar → "Imóveis"; o sw.js guarda o arquivo, compartilhado.js tem as contas). Mostra o arquivo,
// os valores achados no texto do PDF e os boletos em aberto com esse valor. A pessoa escolhe o boleto ("É este"): o arquivo vai
// para a pasta do inquilino (salvarArquivo, que barra página e script) e fica ligado ao boleto, e a página do boleto abre no
// pagamento para a pessoa conferir e confirmar. Nada é registrado sozinho (regra da baixa só por identificador).
import { alterar, aviso, baixar, ir, login, mostrar } from '../app.js';
import * as S from '../armazenamento.js';
import * as C from '../calculos.js';
import { dataBr, reais } from '../calculos.js';
import { boletosPeloValor, CACHE_COMPARTILHADO, ENTRADA_COMPARTILHADO, nomeDoComprovante, valoresNoTexto } from '../compartilhado.js';
import { esc } from '../formularios.js';
import * as R from '../regras.js';
import { botao, buscar, d, memoria, opera, pastaDoEscopo } from './comum.js';

const COMO = { hoje: 'valor de hoje', ate_vencimento: 'valor até o vencimento', cheio: 'valor cheio do boleto' };

const entrada = () => new URL(ENTRADA_COMPARTILHADO, document.baseURI).href;

/** O arquivo recebido ({ arquivo: File }) ou null (nada recebido, ou navegador sem cache). */
async function lerRecebido() {
  try {
    if (!globalThis.caches) return null;
    const r = await (await caches.open(CACHE_COMPARTILHADO)).match(entrada());
    if (!r) return null;
    const nome = S.limparNome(decodeURIComponent(r.headers.get('X-Nome') || 'comprovante')) || 'comprovante';
    return { arquivo: new File([await r.blob()], nome, { type: r.headers.get('Content-Type') || '' }) };
  } catch { return null; }
}

async function esquecerRecebido() {
  try { if (globalThis.caches) await (await caches.open(CACHE_COMPARTILHADO)).delete(entrada()); } catch { /* nada guardado */ }
  memoria.comprovanteRecebido = null;
}

/** Texto das páginas do PDF (para achar o valor); '' na foto ou se o leitor de PDF não abrir (sem internet na 1ª vez). */
async function textoDoPdf(arquivo) {
  if (!/pdf$/i.test(arquivo.type) && !/\.pdf$/i.test(arquivo.name)) return '';
  try {
    const { carregarPdfJs } = await import('../visualizador.js');
    const lib = await carregarPdfJs();
    const doc = await lib.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()), isEvalSupported: false }).promise;
    const partes = [];
    for (let i = 1; i <= Math.min(doc.numPages, 3); i += 1) partes.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(' '));
    return partes.join('\n');
  } catch { return ''; }
}

export async function telaComprovanteRecebido(q = {}) {
  if (!opera()) return '<h1>Comprovante recebido</h1><div class="alerta aviso">Seu usuário só consulta: peça a quem registra os pagamentos.</div>';
  // o guardado manda: outro arquivo compartilhado troca o da memória; apagado (usado, descartado, Sair) some também daqui
  const r = await lerRecebido();
  const mesmo = (a, b) => a && b && a.name === b.name && a.size === b.size;
  if (!r) memoria.comprovanteRecebido = null;
  else if (!memoria.comprovanteRecebido || !mesmo(memoria.comprovanteRecebido.arquivo, r.arquivo)) memoria.comprovanteRecebido = { ...r, valores: valoresNoTexto(await textoDoPdf(r.arquivo)) };
  const rec = memoria.comprovanteRecebido;
  if (!rec) {
    return `<h1>Comprovante recebido</h1><div class="alerta info">Nenhum arquivo recebido. No celular (Android), segure o comprovante no WhatsApp ou no aplicativo do banco,
      toque em <b>Compartilhar</b> e escolha <b>Imóveis</b>: ele chega aqui para você escolher o boleto.</div><p><a href="#/">← Painel</a></p>`;
  }
  const hoje = C.hojeIso();
  let digitado = 0;
  try { digitado = q.valor ? C.centavos(String(q.valor)) : 0; } catch { digitado = 0; }
  const valores = digitado ? [digitado] : rec.valores;
  const sugeridos = boletosPeloValor(d(), valores, hoje);
  const linha = (x) => `<li class="item-hoje"><b>${esc(x.c.inquilino_nome)}</b> · ${esc(x.imovel ? x.imovel.nome : 'sem imóvel')}<br>
    Boleto de ${C.compBr(x.cb.competencia)}, vence ${dataBr(x.cb.vencimento)}: <b>${reais(x.valor)}</b> <span class="suave">(${COMO[x.como]})</span><br>
    <span class="acoes">${botao('usarComprovanteRecebido', 'É este: anexar e abrir o pagamento', { id: x.cb.id }, 'mini')} <a class="botao secundario mini" href="#/cobranca/${x.cb.id}">Ver o boleto</a></span></li>`;
  const achados = rec.valores.length ? `Valores achados no comprovante: <b>${rec.valores.slice(0, 6).map((v) => reais(v)).join(', ')}</b>.` : 'Não achei o valor no arquivo (foto, ou PDF sem texto): digite o valor abaixo.';
  return `<h1>Comprovante recebido</h1>
    <div class="cartao"><p>📎 <b>${esc(rec.arquivo.name)}</b> <span class="suave">(${Math.max(1, Math.round(rec.arquivo.size / 1024))} KB)</span> ${botao('verComprovanteRecebido', 'Abrir para conferir', {}, 'secundario mini')}</p>
      <p>${achados}</p>
      <form data-form="ir" data-ir="comprovante-recebido" class="acoes"><label for="cr_valor">Procurar pelo valor</label> <input id="cr_valor" name="valor" inputmode="decimal" placeholder="1.350,00" value="${digitado ? esc(C.reais(digitado, false)) : ''}" style="width:130px"><button class="secundario pequeno">Procurar</button></form>
      <p class="suave">O sistema só sugere pelo valor: confira o nome de quem pagou no comprovante antes de escolher. Depois de escolher, o arquivo fica anexado ao boleto e a página do boleto abre no pagamento, para você conferir e confirmar.</p></div>
    <div class="cartao"><h2>Boletos em aberto com ${digitado ? `o valor ${reais(digitado)}` : 'esse valor'}</h2>
      ${sugeridos.length ? `<ul class="lista-hoje">${sugeridos.slice(0, 20).map(linha).join('')}</ul>` : `<p class="suave">Nenhum boleto em aberto com ${valores.length ? 'esse valor' : 'valor achado'}. Procure pelo valor acima ou abra o boleto em <a href="#/cobrancas?filtro=abertos">Boletos</a>.</p>`}</div>
    <p class="acoes">${botao('descartarComprovanteRecebido', 'Descartar este arquivo', {}, 'secundario', 'Descartar o arquivo recebido? Ele sai deste aparelho (o original continua no WhatsApp ou no banco).')}</p>`;
}

export const ACOES_COMPARTILHADO = {
  async verComprovanteRecebido() {
    const rec = memoria.comprovanteRecebido;
    if (!rec) throw new C.ErroUsuario('O arquivo recebido não está mais aqui. Compartilhe de novo.');
    const tipo = S.tipoParaAbrir(rec.arquivo.name);
    if (!tipo) throw new C.ErroUsuario('Este tipo de arquivo não abre aqui: só PDF e fotos.');
    const V = await import('../visualizador.js');
    if (V.usarVisualizador()) return V.visualizar(rec.arquivo, rec.arquivo.name, tipo, baixar);
    window.open(URL.createObjectURL(new Blob([rec.arquivo], { type: tipo })), '_blank', 'noopener');
  },

  async usarComprovanteRecebido({ id }) {
    const rec = memoria.comprovanteRecebido;
    if (!rec) throw new C.ErroUsuario('O arquivo recebido não está mais aqui. Compartilhe de novo.');
    const cb = buscar('cobrancas', Number(id));
    if (!cb || !R.aCobrar(cb)) throw new C.ErroUsuario('Este boleto já foi pago ou não se cobra mais (talvez por outra pessoa). Escolha outro.');
    // salvarArquivo barra página e script (nomeAnexavel) e compacta a foto: o nome devolvido é o que vale
    const nome = await S.salvarArquivo(await pastaDoEscopo('contrato', cb.contrato_id), new File([rec.arquivo], nomeDoComprovante(cb, rec.arquivo.name, C.hojeIso()), { type: rec.arquivo.type }));
    await alterar((db) => R.anexarComprovantePagamento(db, cb.id, nome, login()));
    await esquecerRecebido();
    aviso('Comprovante anexado ao boleto. Confira e confirme o pagamento.', 'ok');
    ir(`#/cobranca/${cb.id}?ir=pagamento`);
  },

  async descartarComprovanteRecebido() {
    await esquecerRecebido();
    aviso('Arquivo descartado.', 'ok');
    await mostrar();
  },
};
