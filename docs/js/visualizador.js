// Visualizador de anexos no celular: PDF (pdf.js, docs/vendor/pdf.min.js) e fotos numa janela por cima da tela, sem baixar.
// No celular o navegador não mostra o PDF aberto pelo sistema (ele baixa); aqui cada página vira uma imagem na própria tela.
// O arquivo nunca roda como página: o PDF é desenhado pelo pdf.js (sem scripts do PDF) e a foto entra só como <img>.

const PDFJS = 'vendor/pdf.min.js';
const PDFJS_TRABALHO = 'vendor/pdf.worker.min.js';
/** Tamanhos dos botões − e + (1 = a largura da tela). */
export const TAMANHOS = [1, 1.5, 2, 3];
/** Pixels da imagem de uma página, no máximo (≈ 4 MP: 16 MB de memória; o iPhone deixava páginas em branco acima disso). */
const PIXELS_POR_PAGINA = 4000000;
/** Próximo tamanho ao tocar em + (passo 1) ou − (passo -1). Ex.: 1 → + → 1,5; 1 → − → 1 (não diminui além da tela). */
export function proximoTamanho(atual, passo) {
  const i = Math.max(0, TAMANHOS.indexOf(atual));
  return TAMANHOS[Math.min(TAMANHOS.length - 1, Math.max(0, i + passo))];
}

let carregando = null;
/** Carrega o pdf.js (também para a impressão da pasta física, telas/arquivo-impresso.js). */
export function carregarPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  carregando = carregando || new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = PDFJS;
    s.onload = () => (window.pdfjsLib ? ok(window.pdfjsLib) : erro(new Error('pdf.js não carregou')));
    s.onerror = () => { carregando = null; erro(new Error('Não consegui carregar o leitor de PDF.')); };
    document.head.appendChild(s);
  });
  return carregando.then((lib) => { lib.GlobalWorkerOptions.workerSrc = PDFJS_TRABALHO; return lib; });
}

/** Abre no celular? (tela estreita ou toque): aí o anexo abre no visualizador em vez de aba nova. */
export function usarVisualizador() {
  if (location.protocol === 'file:') return false; // versão sem internet: não tem o pdf.js
  return !!window.matchMedia?.('(max-width: 760px), (hover: none) and (pointer: coarse)').matches;
}

/**
 * Fecha a janela. ``voltar``: tira do histórico a entrada que a abertura pôs (botão Fechar e Esc); o Voltar do aparelho
 * já tirou, e quando a página mudou por baixo (``fecharSemVoltar``, chamado por ``mostrar``) não se mexe no histórico.
 */
function fechar(janela, urls, voltar = true) {
  if (janela.fechada) return;
  janela.fechada = true;
  janela.limpar?.(); // PDF: solta as imagens das páginas e o documento (no iPhone, a memória não voltava ao fechar)
  janela.remove();
  urls.forEach((u) => URL.revokeObjectURL(u));
  document.body.classList.remove('com-visualizador');
  document.removeEventListener('keydown', janela.teclado);
  window.removeEventListener('popstate', janela.aoVoltar);
  if (janela.aoGirar) window.removeEventListener('resize', janela.aoGirar);
  // a entrada tem o mesmo endereço da página: voltar por ela não muda o endereço (não há hashchange, a tela não é redesenhada)
  if (voltar && janela.marca && history.state && history.state.visualizador === janela.marca) history.back();
}

/**
 * Mostra o arquivo. `tipo`: 'application/pdf' ou 'image/…' (de tipoParaAbrir). `baixar(blob, nome)`: botão Baixar.
 * Devolve uma promessa que termina quando o arquivo estiver desenhado (ou com erro, já mostrado na janela).
 */
export async function visualizar(blob, nome, tipo, baixar) {
  const urls = [];
  const janela = document.createElement('div');
  janela.className = 'visualizador nao-imprimir';
  janela.setAttribute('role', 'dialog');
  janela.setAttribute('aria-modal', 'true');
  janela.innerHTML = `<div class="vis-topo"><span class="vis-nome"></span><span class="vis-zoom" hidden><button type="button" class="botao secundario pequeno" data-vis="menos" aria-label="Diminuir" title="Diminuir">−</button><span class="vis-tamanho">100%</span><button type="button" class="botao secundario pequeno" data-vis="mais" aria-label="Aumentar" title="Aumentar">+</button></span><button type="button" class="botao secundario pequeno" data-vis="baixar">Baixar</button><button type="button" class="botao pequeno" data-vis="fechar" aria-label="Fechar">✕ Fechar</button></div><div class="vis-corpo"><p class="vis-aviso">Abrindo…</p></div>`;
  janela.querySelector('.vis-nome').textContent = nome;
  janela.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-vis]');
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (b.dataset.vis === 'fechar') fechar(janela, urls);
    else if (b.dataset.vis === 'mais' || b.dataset.vis === 'menos') janela.mudarTamanho?.(b.dataset.vis === 'mais' ? 1 : -1);
    else baixar(blob, nome);
  });
  janela.teclado = (ev) => { if (ev.key === 'Escape') fechar(janela, urls); };
  document.addEventListener('keydown', janela.teclado);
  // Voltar do aparelho fecha o anexo (antes saía da página, ou do aplicativo): a abertura põe uma entrada no histórico,
  // com o mesmo endereço, e o Voltar só a consome
  document.querySelector('.visualizador')?.fecharSemVoltar?.(); // outro anexo ainda aberto: um de cada vez
  janela.aoVoltar = () => fechar(janela, urls, false);
  janela.fecharSemVoltar = janela.aoVoltar;
  try {
    const marca = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (history.state && history.state.visualizador) history.replaceState({ visualizador: marca }, ''); // sobrou de um anexo fechado sem voltar
    else history.pushState({ visualizador: marca }, '');
    janela.marca = marca;
    window.addEventListener('popstate', janela.aoVoltar);
  } catch { /* navegador que não deixa mexer no histórico: fecha só pelo botão */ }
  document.body.appendChild(janela);
  document.body.classList.add('com-visualizador');
  const corpo = janela.querySelector('.vis-corpo');
  try {
    if (tipo.startsWith('image/')) {
      const u = URL.createObjectURL(new Blob([blob], { type: tipo }));
      urls.push(u);
      const img = document.createElement('img');
      img.alt = nome; img.src = u;
      corpo.replaceChildren(img);
      return;
    }
    const lib = await carregarPdfJs();
    const pdf = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
    corpo.replaceChildren();
    const nitidez = Math.min(window.devicePixelRatio || 1, 2);
    // Aumentar e diminuir (botões − e +, 07/12/2026): a página é desenhada de novo no tamanho novo, com a letra nítida (a "pinça"
    // ampliava a imagem já desenhada, com a letra borrada). Ex.: matrícula com letra pequena → "+" duas vezes = 200%.
    let zoom = 1;
    // a largura que cabe no aparelho (sem mínimo: com 320 px numa tela de 320, o CSS encolhia só a largura e a folha esticava)
    const larguraDaTela = () => Math.max(100, corpo.clientWidth - 16);
    let larguraMedida = larguraDaTela();
    // Primeiro reserva o lugar de TODAS as páginas (tamanho certo, em branco), para a tela não pular ao rolar. Depois desenha só
    // as que estão perto da tela, uma de cada vez, e solta a imagem das que ficaram longe (iphone-014, decisão do dono de
    // 21/11/2026): antes desenhava todas de uma vez (cerca de 3 MB por página no iPhone) e um PDF comprido ficava com páginas
    // em branco por falta de memória.
    const paginas = [];
    // largura fixa e a proporção da folha: o tamanho não muda quando o desenho termina nem quando a imagem é solta, e ao girar o
    // celular (deitado → em pé) a folha diminui inteira, sem esticar (06/12/2026: com a altura em px, o CSS só diminuía a largura).
    // Ampliada, a imagem de cada página tem no máximo PIXELS_POR_PAGINA (a nitidez cai um pouco antes de faltar memória no iPhone).
    const medir = (pg) => {
      const base = pg.pagina.getViewport({ scale: 1 });
      const escala = (larguraMedida * zoom) / base.width;
      const w = Math.floor(base.width * escala); const h = Math.floor(base.height * escala);
      const nit = Math.max(1, Math.min(nitidez, Math.sqrt(PIXELS_POR_PAGINA / Math.max(1, w * h))));
      pg.vista = pg.pagina.getViewport({ scale: escala * nit });
      pg.caixa.style.width = `${w}px`;
      if (window.CSS?.supports?.('aspect-ratio', '1 / 1')) pg.caixa.style.aspectRatio = `${w} / ${h}`;
      else pg.caixa.style.height = `${h}px`;
    };
    for (let n = 1; n <= pdf.numPages; n += 1) {
      if (!janela.isConnected) { pdf.destroy?.(); return; } // fechou no meio
      const pagina = await pdf.getPage(n);
      const caixa = document.createElement('div');
      caixa.className = 'vis-pagina';
      const pg = { pagina, vista: null, caixa, tela: null, tarefa: null, perto: false };
      medir(pg);
      corpo.appendChild(caixa);
      paginas.push(pg);
    }
    let fila = Promise.resolve();
    const soltar = (pg) => {
      if (pg.tarefa) { try { pg.tarefa.cancel(); } catch { /* já terminou */ } pg.tarefa = null; }
      if (!pg.tela) return;
      pg.tela.width = 0; pg.tela.height = 0; // devolve a memória da imagem já (o Safari demora a soltar o canvas removido)
      pg.tela.remove();
      pg.tela = null;
    };
    const desenhar = async (pg) => {
      if (pg.tela || !pg.perto || !janela.isConnected) return;
      const tela = document.createElement('canvas');
      tela.width = Math.floor(pg.vista.width); tela.height = Math.floor(pg.vista.height);
      pg.caixa.appendChild(tela);
      pg.tela = tela;
      pg.tarefa = pg.pagina.render({ canvasContext: tela.getContext('2d'), viewport: pg.vista });
      try { await pg.tarefa.promise; } catch { /* cancelada: a página saiu de perto */ } finally { pg.tarefa = null; }
    };
    const pedir = (pg) => { fila = fila.then(() => desenhar(pg)); };
    janela.limpar = () => { observador && observador.disconnect(); paginas.forEach(soltar); pdf.destroy?.(); };
    // sem IntersectionObserver (navegador antigo): desenha todas, como antes
    const observador = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entradas) => {
      for (const ent of entradas) {
        const pg = paginas.find((x) => x.caixa === ent.target);
        if (!pg) continue;
        pg.perto = ent.isIntersecting;
        if (pg.perto) pedir(pg); else soltar(pg);
      }
    }, { root: corpo, rootMargin: '150% 0px' }) : null;
    if (observador) paginas.forEach((pg) => observador.observe(pg.caixa));
    else paginas.forEach((pg) => { pg.perto = true; pedir(pg); });
    // tamanho novo (botões − e +) ou celular girado: mede todas as páginas de novo e redesenha as que estão perto, mantendo o
    // mesmo ponto do documento no meio da tela
    const redesenhar = () => {
      if (!janela.isConnected) return;
      const alturaAntes = corpo.scrollHeight || 1; const meioY = corpo.scrollTop + corpo.clientHeight / 2;
      const larguraAntes = corpo.scrollWidth || 1; const meioX = corpo.scrollLeft + corpo.clientWidth / 2;
      larguraMedida = larguraDaTela();
      corpo.classList.toggle('ampliado', zoom > 1);
      paginas.forEach((pg) => { soltar(pg); medir(pg); });
      corpo.scrollTop = Math.max(0, (meioY * corpo.scrollHeight) / alturaAntes - corpo.clientHeight / 2);
      corpo.scrollLeft = Math.max(0, (meioX * corpo.scrollWidth) / larguraAntes - corpo.clientWidth / 2);
      paginas.forEach((pg) => { if (pg.perto) pedir(pg); });
    };
    const botoesTamanho = janela.querySelector('.vis-zoom');
    const mostrarTamanho = () => {
      botoesTamanho.querySelector('.vis-tamanho').textContent = `${Math.round(zoom * 100)}%`;
      botoesTamanho.querySelector('[data-vis=menos]').disabled = zoom <= TAMANHOS[0];
      botoesTamanho.querySelector('[data-vis=mais]').disabled = zoom >= TAMANHOS.at(-1);
    };
    botoesTamanho.hidden = false;
    mostrarTamanho();
    janela.mudarTamanho = (passo) => {
      const novo = proximoTamanho(zoom, passo);
      if (novo === zoom) return;
      zoom = novo;
      mostrarTamanho();
      redesenhar();
    };
    let girando = null;
    janela.aoGirar = () => {
      clearTimeout(girando);
      girando = setTimeout(() => { if (Math.abs(larguraDaTela() - larguraMedida) > 40) redesenhar(); }, 250);
    };
    window.addEventListener('resize', janela.aoGirar);
    await fila;
  } catch (e) {
    const p = document.createElement('p');
    p.className = 'vis-aviso';
    p.textContent = `Não consegui mostrar o arquivo (${e.message}). Use o botão Baixar.`;
    corpo.replaceChildren(p);
  }
}
