// Etapa 4 da nuvem: leva a pasta dos dados de hoje (OneDrive) para a nuvem e confere tudo.
// 1) anexos (arquivos/ e modelos/), 4 ao mesmo tempo, pulando o que já subiu com o mesmo tamanho (dá para repetir se cair no meio);
// 2) o banco (imoveis-dados.json) de uma vez; 3) conferência: cada tabela e cada arquivo da nuvem contra a pasta.
// A pasta do computador não é alterada. Os backups da pasta não vão (a nuvem faz os seus).
import { ARQUIVO_BANCO, PASTA_ARQUIVOS, PASTA_MODELOS, lerBanco, lerConteudo } from './armazenamento.js';
import { canon, RAIZ_DO_SERVIDOR } from './nuvem.js';
import { codificar } from './pasta-nuvem.js';

/** Quantos arquivos vão ao mesmo tempo (um por um demorava muito na internet de casa). */
export const SIMULTANEOS = 4;

/** Todos os arquivos de uma pasta (com as subpastas): [{ partes, handle, tamanho }]. */
async function percorrer(dir, partes, lista) {
  for await (const [nome, h] of dir.entries()) {
    if (h.kind === 'directory') await percorrer(h, [...partes, nome], lista);
    else lista.push({ partes: [...partes, nome], handle: h, tamanho: (await h.getFile()).size });
  }
  return lista;
}

/**
 * O que a nuvem já tem: caminho da pasta → Map(nome → tamanho), numa ida por pasta principal (`lista-tudo`, em partes se for
 * grande; AnexosNuvem.arvore), em vez de uma `lista/` por pasta (centenas na pasta de verdade). Pasta que não aparece: vazia.
 */
async function naNuvem(anexos) {
  const tudo = new Map();
  for (const raiz of [PASTA_ARQUIVOS, PASTA_MODELOS]) {
    for (const [chave, l] of await anexos.arvore([raiz])) tudo.set(chave, l.arquivos);
  }
  return (partes) => tudo.get(partes.join('/')) || new Map();
}

const caiu = (e) => !e.status || e.status === 401 || e.status >= 500;

/**
 * Roda `fn(item)` para cada item com `n` trabalhadores ao mesmo tempo. Se `fn` lançar, ninguém pega item novo:
 * espera os que estão em andamento terminarem e só então lança o primeiro erro.
 */
async function emFila(itens, n, fn) {
  let i = 0; let erro = null;
  const trabalhador = async () => {
    while (!erro && i < itens.length) {
      const item = itens[i]; i += 1;
      try { await fn(item); } catch (e) { erro ||= e; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, trabalhador));
  if (erro) throw erro;
}

/**
 * Leva a pasta para a nuvem. `pasta`: a pasta dos dados (FileSystemDirectoryHandle). `anexos`: AnexosNuvem. `sinc`: Sincronia.
 * `aoAndar({ fase, feitos, total, bytes, totalBytes, nome })` mostra o andamento. Devolve o relatório da conferência.
 */
export async function levarParaNuvem(pasta, { anexos, sinc, aoAndar = () => {}, substituir = false, email = null }) {
  // como em "Voltar para este dia": as mudanças deste aparelho ainda na fila se perderiam caladas (mutirão 3000, item 25)
  if (substituir && sinc.pendentesQtd?.()) throw Object.assign(new Error(`Ainda há ${sinc.pendentesQtd()} mudança(s) deste aparelho esperando para ir à nuvem. Espere enviar (ou conecte à internet) antes de substituir os dados.`), { esperado: true });
  const dados = await lerBanco(pasta);
  if (!dados) throw Object.assign(new Error(`A pasta escolhida não tem o arquivo ${ARQUIVO_BANCO}. Escolha a pasta dos dados de sempre.`), { esperado: true });
  // a lista de usuários vai junto: sem um administrador ativo com o e-mail com que a pessoa entrou pela internet, ninguém
  // entraria depois (mutirão 19/11, nuvem-003). A nuvem confere de novo; aqui para antes de subir os anexos
  const quem = String(email || '').trim().toLowerCase();
  if (quem && !(dados.usuarios || []).some((u) => u && u.ativo !== false && !u.pendente && u.papel === 'admin' && [u.login, u.email].some((v) => String(v || '').trim().toLowerCase() === quem))) {
    const admins = (dados.usuarios || []).filter((u) => u && u.ativo !== false && u.papel === 'admin').map((u) => `${u.login}${u.email ? ` (${u.email})` : ', sem e-mail'}`);
    throw Object.assign(new Error(`Na pasta, nenhum administrador ativo tem o login ou o "E-mail de acesso" ${email} (o e-mail com que você entrou pela internet)${admins.length ? `: lá ${admins.length === 1 ? 'o administrador é' : 'os administradores são'} ${admins.join('; ')}` : ''}. Abra a pasta no computador, preencha o e-mail de acesso do seu usuário em Usuários e tente de novo. Nada foi enviado.`), { esperado: true });
  }
  const arquivos = [];
  for (const raiz of [PASTA_ARQUIVOS, PASTA_MODELOS]) {
    let dir;
    try { dir = await pasta.getDirectoryHandle(raiz); } catch { continue; }
    await percorrer(dir, [raiz], arquivos);
  }
  const total = arquivos.length; const totalBytes = arquivos.reduce((s, a) => s + a.tamanho, 0);
  let feitos = 0; let bytes = 0; let pulados = 0;
  const recusados = [];
  // arquivo com o mesmo nome e outro tamanho na nuvem (ex.: contrato assinado trocado lá): o da pasta grava por cima, porque é
  // para ele que o banco da pasta aponta, mas a versão da nuvem fica 30 dias na lixeira (worker) e entra no relatório (item 24)
  const trocados = [];
  let jaTem;
  try { jaTem = await naNuvem(anexos); } catch (e) {
    if (caiu(e)) throw Object.assign(new Error('A internet caiu ao ver o que já está na nuvem. Clique de novo: o que já subiu é pulado.'), { esperado: true });
    throw e;
  }
  await emFila(arquivos, SIMULTANEOS, async (a) => {
    const caminho = a.partes.join('/');
    aoAndar({ fase: 'anexos', feitos, total, bytes, totalBytes, nome: caminho });
    try {
      const naNuvemTamanho = jaTem(a.partes.slice(0, -1)).get(a.partes.at(-1));
      if (naNuvemTamanho === a.tamanho) pulados += 1; // já subiu (passagem repetida)
      else {
        await anexos.pedir('PUT', codificar(a.partes), { corpo: await lerConteudo(a.handle) });
        if (naNuvemTamanho !== undefined) trocados.push(caminho);
      }
    } catch (e) {
      if (caiu(e)) throw Object.assign(new Error(`A internet caiu no arquivo ${caminho}. Clique de novo: o que já subiu é pulado.`), { esperado: true });
      recusados.push({ caminho, motivo: e.message });
    }
    feitos += 1; bytes += a.tamanho;
    aoAndar({ fase: 'anexos', feitos, total, bytes, totalBytes, nome: caminho });
  });
  recusados.sort((x, y) => x.caminho.localeCompare(y.caminho));
  trocados.sort();
  aoAndar({ fase: 'dados', feitos, total, bytes, totalBytes, nome: ARQUIVO_BANCO });
  await sinc.importar(dados, { substituir });
  aoAndar({ fase: 'conferencia', feitos, total, bytes, totalBytes, nome: '' });
  return { ...(await conferir(dados, arquivos, { anexos, sinc })), total, totalBytes, pulados, recusados, trocados };
}

/**
 * Número da próxima NF e da DPS da NFS-e: a nuvem fica com o maior entre o de hoje e o da pasta (decisão do dono de 07/12/2026,
 * nuvem/cofre.mjs `importar`). Maior na nuvem não é diferença.
 */
function numeroQueNaoVolta(k, daPasta, daNuvem) {
  if (k === 'proxima_fatura') return Number(daNuvem) >= (Number(daPasta) || 0);
  if (k === 'nfse_numeros') return Object.entries(daPasta || {}).every(([c, v]) => Number((daNuvem || {})[c]) >= Number(v));
  return false;
}

/** Confere a nuvem contra a pasta: cada tabela e campo do banco, e cada arquivo (nome e tamanho). */
export async function conferir(dados, arquivos, { anexos, sinc }) {
  await sinc.baixarTudo();
  const nuvem = sinc.atual();
  const diferencas = [];
  for (const k of new Set([...Object.keys(dados), ...Object.keys(nuvem)])) {
    if (RAIZ_DO_SERVIDOR.includes(k) && k !== 'historico') continue;
    if (numeroQueNaoVolta(k, dados[k], nuvem[k])) continue;
    if (canon(dados[k]) !== canon(nuvem[k])) diferencas.push(k);
  }
  // só os nomes e tamanhos (uma ida por pasta principal), sem baixar os arquivos
  const jaTem = await naNuvem(anexos);
  const faltando = arquivos.filter((a) => jaTem(a.partes.slice(0, -1)).get(a.partes.at(-1)) !== a.tamanho).map((a) => a.partes.join('/'));
  faltando.sort();
  const registros = Object.values(dados).filter((v) => Array.isArray(v)).reduce((s, v) => s + v.length, 0);
  return { ok: !diferencas.length && !faltando.length, diferencas, faltando, registros };
}
