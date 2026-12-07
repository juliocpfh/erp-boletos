// Computador do certificado (pacote 100mil, melhorias 65 e 72, 07/12/2026).
//
// 65. Só o computador que tem o certificado grava nas filas da assinatura digital e da NFS-e. Antes, qualquer crachá de
//     operador (um PC ligado por engano ou invadido) podia devolver "assinado", "nota autorizada" e trocar o certificado que
//     aparece em Empresas. Agora a nuvem guarda a lista dos computadores autorizados (`_computadores.json`, pelo número do
//     aparelho em Aparelhos ligados) e só eles devolvem resultado, buscam o pedido da nota e recebem pendentes.
//     Como um computador entra na lista:
//       - transição (nada parou): enquanto a lista nunca foi usada, tudo funciona como antes, e o primeiro computador que
//         avisa ter certificado (o resumo X-Certificado-Resumo que o programa manda a cada minuto e ao instalar, `informarNuvem`
//         em atualizador-pc/certificado.mjs; ou os CNPJs da fila da NFS-e, X-Certificados) entra sozinho. É o PC do dono,
//         que já assina hoje: ele continua assinando sem ninguém fazer nada;
//       - depois: computador ligado por um Administrador que avisa ter certificado entra sozinho (quem instala o certificado é
//         o administrador); o ligado por outro usuário aparece em Empresas como "diz ter o certificado" e só assina depois
//         que o administrador clica em "Autorizar" (rota da equipe `assinaturas/computadores`, worker.mjs);
//       - "Tirar a autorização" em Empresas tira da lista (ele para de receber pedidos na hora).
// 72. Situação por computador: cada PC grava a sua (`_pc-<aparelho>.json`), em vez de um arquivo só que o último a consultar
//     sobrescrevia (com dois PCs ligados, a caixa do certificado mudava sozinha). O site recebe a do computador autorizado com
//     certificado mais recente (`pc`) e a lista de todos (`computadores`). O `_pc.json` antigo só vale enquanto nenhum PC
//     gravou a sua.
// Tudo em sistema/assinaturas/ do R2 (fora de RAIZES). Nomes com "_" no começo: a lista dos pedidos (assinaturas.mjs) não os lê.

const PASTA = 'sistema/assinaturas';
export const REGISTRO = `${PASTA}/_computadores.json`;
export const PC_ANTIGO = `${PASTA}/_pc.json`;
export const chavePc = (aparelho) => `${PASTA}/_pc-${Number(aparelho)}.json`;
const MAX_AUTORIZADOS = 10;

/** Mensagem do computador que não está na lista (aparece no programa do PC e no registro de Acessos). */
export const NAO_AUTORIZADO = 'Este computador não está autorizado a assinar nem a emitir notas. O administrador autoriza em Sistema → Empresas → Certificado digital.';

const lerJson = async (env, chave) => { const o = await env.DADOS.get(chave); if (!o) return null; try { return JSON.parse(await o.text()); } catch { return null; } };

/** A lista: { iniciado_em, autorizados: [{ aparelho, computador, por, desde, como }] } (vazia antes da transição). */
export async function lerRegistro(env) {
  const r = await lerJson(env, REGISTRO);
  return r && Array.isArray(r.autorizados) ? r : { iniciado_em: null, autorizados: [] };
}
const gravarRegistro = (env, r) => env.DADOS.put(REGISTRO, JSON.stringify(r), { httpMetadata: { contentType: 'application/json' } });

/** O computador avisa ter certificado? (resumo da fila da assinatura, ou CNPJs da fila da NFS-e). */
export const declaraCertificado = ({ resumo, cnpjs } = {}) => !!((resumo && (resumo.certificado || (resumo.outros || []).length)) || (cnpjs && cnpjs.length));

/**
 * Este crachá pode gravar nas filas? `quem`: { email, papel, aparelho } (conferirCracha). `declara`: o pedido de agora avisa
 * ter certificado. Devolve true/false; entra na lista na transição (lista nunca usada) ou se quem ligou é administrador.
 * Ex.: lista nunca usada, PC do dono manda o resumo com o certificado → entra ("primeiro") e devolve true.
 */
export async function podeGravarNasFilas(env, quem, { declara = false, computador = '' } = {}) {
  const aparelho = Number(quem && quem.aparelho);
  const reg = await lerRegistro(env);
  if (Number.isSafeInteger(aparelho) && aparelho > 0 && reg.autorizados.some((a) => a.aparelho === aparelho)) return true;
  const nunca = !reg.iniciado_em;
  if (declara && Number.isSafeInteger(aparelho) && aparelho > 0 && (nunca || quem.papel === 'admin') && reg.autorizados.length < MAX_AUTORIZADOS) {
    const agora = new Date().toISOString();
    reg.autorizados.push({ aparelho, computador: String(computador || '').slice(0, 60), por: quem.email, desde: agora, como: nunca ? 'primeiro' : 'administrador' });
    reg.iniciado_em = reg.iniciado_em || agora;
    await gravarRegistro(env, reg);
    return true;
  }
  return nunca; // antes da transição tudo continua como era (nenhum computador para de assinar)
}

/** O administrador autoriza ou tira um computador: { aparelho, autorizar }. `ligados`: os aparelhos ligados agora (do cofre). */
export async function mudarAutorizacao(env, pedido, email, ligados = []) {
  const aparelho = Number(pedido && pedido.aparelho);
  if (!Number.isSafeInteger(aparelho) || aparelho <= 0) throw Object.assign(new Error('Computador inválido.'), { status: 400 });
  const reg = await lerRegistro(env);
  const agora = new Date().toISOString();
  if (pedido.autorizar === true) {
    const ap = ligados.find((a) => Number(a.id) === aparelho);
    if (!ap) throw Object.assign(new Error('Este computador não está mais ligado ao sistema.'), { status: 404 });
    if (!reg.autorizados.some((a) => a.aparelho === aparelho)) {
      if (reg.autorizados.length >= MAX_AUTORIZADOS) throw Object.assign(new Error('Computadores autorizados demais: tire um antes.'), { status: 409 });
      reg.autorizados.push({ aparelho, computador: String(ap.computador || '').slice(0, 60), por: String(email), desde: agora, como: 'autorizado pelo administrador' });
    }
  } else {
    reg.autorizados = reg.autorizados.filter((a) => a.aparelho !== aparelho);
  }
  reg.iniciado_em = reg.iniciado_em || agora; // tirar o último não volta à transição: o próximo entra pelo administrador
  await gravarRegistro(env, reg);
  return reg;
}

/**
 * Qual situação mostrar (puro). `lista`: a situação de cada PC ({ aparelho, visto_em, computador, por, certificado, outros });
 * `reg`: a lista dos autorizados. Devolve { pc, computadores }: `pc` é a do autorizado com certificado visto por último (sem
 * nenhum, a do autorizado visto por último; sem autorizado, a mais nova, e o certificado de quem não está autorizado não
 * aparece como anexado); `computadores` tem todos, com `autorizado` e `diz_ter_certificado`.
 * Ex.: PC-A autorizado (certificado, visto 10:00) e PC-B não autorizado (certificado falso, visto 10:05) → pc = PC-A.
 */
export function escolherPc(lista, reg) {
  const nunca = !reg.iniciado_em;
  const autorizado = (p) => (p.aparelho == null ? nunca : reg.autorizados.some((a) => a.aparelho === p.aparelho));
  const tem = (p) => !!(p.certificado || (p.outros || []).length);
  const computadores = lista.map((p) => ({ ...p, autorizado: autorizado(p), diz_ter_certificado: tem(p) }))
    .sort((a, b) => String(b.visto_em || '').localeCompare(String(a.visto_em || '')));
  const pc = computadores.find((p) => p.autorizado && tem(p)) || computadores.find((p) => p.autorizado) || null;
  if (pc) return { pc: semMarcas(pc), computadores };
  const novo = computadores[0];
  if (!novo) return { pc: null, computadores };
  // ninguém autorizado: mostra quando o último PC olhou a fila, sem dar o certificado dele por anexado
  return { pc: { ...semMarcas(novo), ...(tem(novo) ? { certificado: null, outros: [] } : {}) }, computadores };
}
const semMarcas = ({ autorizado, diz_ter_certificado, ...p }) => p; // eslint-disable-line no-unused-vars

/** Situação de todos os PCs (o `pc` do site e a lista para Empresas). */
export async function situacaoDosPcs(env) {
  const lista = [];
  let cursor;
  do {
    const r = await env.DADOS.list({ prefix: `${PASTA}/_pc-`, cursor });
    for (const o of r.objects) { const p = await lerJson(env, o.key); if (p) lista.push(p); }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  if (!lista.length) { const antigo = await lerJson(env, PC_ANTIGO); if (antigo) lista.push({ ...antigo, aparelho: null }); }
  const reg = await lerRegistro(env);
  return { ...escolherPc(lista, reg), autorizados: reg.autorizados, iniciado_em: reg.iniciado_em };
}
