// Rascunho dos formulários longos (melhoria 40, 07/12/2026): no celular o Android fecha o aplicativo em segundo plano (ao abrir a
// câmera ou o WhatsApp) e o que estava sendo digitado se perdia. O formulário com `data-rascunho-form="<chave>"` guarda neste
// navegador o que foi digitado, a cada mudança, e ao abrir de novo a mesma tela preenche de volta (com o aviso e "Descartar").
// Sai ao salvar (app.js, envio sem erro), ao desistir ("Sair sem salvar", podeSairDaTela), ao "Sair" do sistema (tem dado pessoal:
// GUARDADOS_DO_LOGIN) e depois de DIAS_RASCUNHO dias. Como o da vistoria (telas/campos.js), que continua com o jeito próprio.
// Campos escondidos, de arquivo e de senha não são guardados (o arquivo escolhido precisa ser escolhido de novo).

export const PREFIXO_RASCUNHO = 'rascunho-form-';
export const DIAS_RASCUNHO = 7;
const DIA_MS = 24 * 60 * 60 * 1000;
const FORA = new Set(['hidden', 'file', 'password', 'submit', 'button', 'reset', 'image']);

/** Chave do rascunho: 'rascunho-form-' + as partes (sem espaço). Ex.: chaveRascunho('fiadores', 'novo', 12) → 'rascunho-form-fiadores-novo-12'. */
export const chaveRascunho = (...partes) => PREFIXO_RASCUNHO + partes.map((p) => String(p ?? '').replace(/[^\w.]/g, '_')).join('-');
export const ehRascunhoForm = (k) => typeof k === 'string' && k.startsWith(PREFIXO_RASCUNHO);

const armazemPadrao = () => globalThis.localStorage;

/** Os campos do formulário que entram no rascunho, em ordem: [{ n, v } | { n, c }] (c = marcado, nas caixas e opções). */
export function valoresDoForm(form) {
  const lista = [];
  for (const el of form.elements || []) {
    if (!el.name || el.disabled || FORA.has(el.type)) continue;
    if (el.type === 'checkbox' || el.type === 'radio') lista.push({ n: el.name, c: !!el.checked });
    else if (el.type === 'select-multiple') lista.push({ n: el.name, v: [...el.options].filter((o) => o.selected).map((o) => o.value) });
    else lista.push({ n: el.name, v: String(el.value ?? '') });
  }
  return lista;
}

/**
 * Põe os valores guardados de volta (pela ordem dos campos de mesmo nome). Só mexe no que é diferente e avisa a tela com o mesmo
 * evento de quem digita (campos que dependem de outro aparecem). Devolve quantos campos mudaram.
 */
export function aplicarNoForm(form, lista) {
  const vistos = {};
  let mudou = 0;
  const campos = [...(form.elements || [])].filter((el) => el.name && !el.disabled && !FORA.has(el.type));
  for (const el of campos) {
    const n = (vistos[el.name] = (vistos[el.name] ?? -1) + 1);
    const g = lista.filter((x) => x.n === el.name)[n];
    if (!g) continue;
    let diferente = false;
    if (el.type === 'checkbox' || el.type === 'radio') { diferente = !!el.checked !== !!g.c; if (diferente) el.checked = !!g.c; }
    else if (el.type === 'select-multiple') {
      const quer = new Set(Array.isArray(g.v) ? g.v : []);
      for (const o of el.options) if (o.selected !== quer.has(o.value)) { o.selected = quer.has(o.value); diferente = true; }
    } else if (typeof g.v === 'string' && el.value !== g.v) {
      // opção que não existe mais na lista (ex.: inquilino que saiu): fica como estava
      if (el.tagName === 'SELECT' && ![...el.options].some((o) => o.value === g.v)) continue;
      el.value = g.v; diferente = true;
    }
    if (!diferente) continue;
    mudou += 1;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio' ? 'change' : 'input', { bubbles: true }));
  }
  return mudou;
}

/**
 * O rascunho guardado (lista de valores) ou null; o vencido (mais de DIAS_RASCUNHO dias) sai do navegador. `antesDe` (ms): só o
 * guardado antes disso (o de agora, desta mesma abertura, fica onde está e não volta).
 */
export function lerRascunhoForm(chave, agora = Date.now(), armazem = armazemPadrao(), antesDe = Infinity) {
  try {
    const r = JSON.parse(armazem.getItem(chave) || 'null');
    if (!r || !Array.isArray(r.valores)) return null;
    if (!(agora - Number(r.em) <= DIAS_RASCUNHO * DIA_MS)) { armazem.removeItem(chave); return null; }
    if (!(Number(r.em) < antesDe)) return null;
    return r.valores;
  } catch { return null; }
}

export function guardarRascunhoForm(form, agora = Date.now(), armazem = armazemPadrao()) {
  const chave = form?.dataset?.rascunhoForm;
  if (!ehRascunhoForm(chave)) return;
  try { armazem.setItem(chave, JSON.stringify({ em: agora, valores: valoresDoForm(form) })); } catch { /* navegador sem espaço: segue sem rascunho */ }
}

export function apagarRascunhoForm(chave, armazem = armazemPadrao()) {
  if (!ehRascunhoForm(chave)) return;
  try { armazem.removeItem(chave); } catch { /* sem armazenamento */ }
}

/** Apaga os rascunhos dos formulários da tela (desistiu: "Sair sem salvar", "Cancelar"). */
export function apagarRascunhosDaTela(raiz = globalThis.document) {
  if (!raiz || typeof raiz.querySelectorAll !== 'function') return;
  for (const f of raiz.querySelectorAll('form[data-rascunho-form]')) apagarRascunhoForm(f.dataset.rascunhoForm);
}

/** Apaga os vencidos (ao abrir o sistema). */
export function limparRascunhosVencidos(agora = Date.now(), armazem = armazemPadrao()) {
  try {
    const chaves = [];
    for (let i = 0; i < armazem.length; i += 1) { const k = armazem.key(i); if (ehRascunhoForm(k)) chaves.push(k); }
    for (const k of chaves) lerRascunhoForm(k, agora, armazem);
  } catch { /* sem armazenamento */ }
}

// o formulário que voltou com erro (redesenhado com o que a pessoa digitou): não é "recuperado", só continua
let pularUmaVez = null;
const INICIO_DA_ABERTURA = Date.now();
export function naoRecuperarUmaVez(chave) { pularUmaVez = chave; }

/**
 * Liga o rascunho nos formulários da tela: preenche o guardado (com o aviso e "Descartar") e guarda a cada mudança.
 * `data-rascunho-apaga="<chave>"` num formulário: enviá-lo apaga aquele rascunho (ex.: "Montar o texto de novo" da notificação).
 */
export function ligarRascunhoForm(raiz) {
  for (const f of raiz.querySelectorAll('form[data-rascunho-apaga]')) f.addEventListener('submit', () => apagarRascunhoForm(f.dataset.rascunhoApaga));
  for (const form of raiz.querySelectorAll('form[data-rascunho-form]')) {
    const chave = form.dataset.rascunhoForm;
    // só se recupera o guardado ANTES desta abertura da página (o aplicativo foi fechado): o formulário desenhado de novo nesta
    // mesma abertura (voltou com erro, ou a tela foi redesenhada por mudança de outro aparelho) não ganha o aviso nem a marca
    const guardado = pularUmaVez === chave ? null : lerRascunhoForm(chave, Date.now(), armazemPadrao(), INICIO_DA_ABERTURA);
    pularUmaVez = null;
    if (guardado && aplicarNoForm(form, guardado)) {
      form.dataset.alterado = '1'; // trocar de tela pergunta "Sair sem salvar?"
      const nota = document.createElement('div');
      nota.className = 'alerta info';
      nota.innerHTML = 'O que você tinha começado a preencher aqui foi recuperado (o aplicativo foi fechado antes de salvar). Fica guardado neste aparelho até salvar. <button type="button" class="link-botao">Descartar e começar de novo</button>';
      nota.querySelector('button').addEventListener('click', () => { apagarRascunhoForm(chave); delete form.dataset.alterado; location.reload(); });
      form.prepend(nota);
    }
    const guardar = () => guardarRascunhoForm(form);
    form.addEventListener('input', guardar);
    form.addEventListener('change', guardar);
  }
}
