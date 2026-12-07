// Fila da NFS-e nacional (decisão do dono de 06/12/2026: o sistema emite a nota da locação ligado direto ao governo). O site
// monta a nota (docs/js/nfse.js) e põe na fila; o programa do PC, que guarda o certificado A1 de cada empresa
// (atualizador-pc/nfse.mjs), busca, assina, manda ao governo e devolve a resposta; o site grava o resultado na NF.
// Tudo em sistema/nfse/ do R2 (fora de RAIZES: as rotas genéricas de arquivos não chegam):
//   <id>.json (o pedido: tipo, empresa, ambiente, situação, resultado), <id>-pedido.xml (a DPS ou o pedido de cancelamento,
//   sem assinatura), <id>-nfse.xml (a nota autorizada, ou o evento de cancelamento) e <id>-danfse.pdf (o PDF da nota).
// Rotas da equipe (login do Access, worker.mjs): POST /api/nfse (JSON), GET /api/nfse (a fila), GET /api/nfse/<id>/nfse.xml,
// GET /api/nfse/<id>/danfse.pdf (para baixar, com sandbox: o XML vem do PC), DELETE /api/nfse/<id> (só pedido que nunca foi
// buscado pelo PC, ou recusado com certeza).
// Nota em dobro (pacote 100mil, 06/12): o pedido que o PC já buscou pode ter virado nota no governo mesmo sem resposta (tempo
// esgotado, 504, PC desligado no meio). Ele nunca é trocado nem tirado da fila: fica "pendente" e o PC manda a MESMA DPS de novo
// (o governo responde "repetida" e o PC busca a nota já feita). Só sai da espera com resposta certa: a nota, ou a recusa do
// governo (que o PC confere pelo Id da DPS quando houve tentativa sem resposta). `talvez_no_governo` marca essa dúvida.
// Rotas do programa do PC (crachá do aparelho; a 2ª gravação do crachá, depois da fila da assinatura): GET /api/aparelho/nfse
// (cabeçalho X-Certificados: os CNPJs que o PC tem; volta só os pedidos dessas empresas), GET /api/aparelho/nfse/<id>/pedido.xml,
// PUT /api/aparelho/nfse/<id>/resultado (JSON) e POST /api/aparelho/nfse/<id>/erro.
import { lerAteLimite } from './ficha-publica.mjs';
import { opcoesDoPedido, resumosDaFila } from './fila-indice.mjs';

export class ErroNfse extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

const PASTA = 'sistema/nfse';
export const MAX_XML = 200 * 1024; // uma DPS tem poucos KB
export const MAX_PDF = 3 * 1024 * 1024; // a DANFSe tem algumas centenas de KB
export const DIAS_GUARDA = 120; // pedidos encerrados somem da fila depois disso (o XML e o PDF vão para a pasta das NFs)
export const TIPOS = ['emitir', 'cancelar'];
export const AMBIENTES = ['restrita', 'producao'];

const json = (status, dados) => new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const idValido = (id) => { if (!/^[a-z0-9]{8,40}$/.test(String(id || ''))) throw new ErroNfse(404, 'Pedido de NFS-e não encontrado.'); return id; };
const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max);
const novoId = () => `${Date.now().toString(36)}${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36).padStart(2, '0')).join('')}`.slice(0, 24);
const deBase64 = (b) => Uint8Array.from(atob(String(b || '')), (c) => c.charCodeAt(0));
const doTexto = (bytes) => new TextDecoder().decode(bytes);
/** Data e hora de Brasília no formato do governo ("2027-01-06T10:30:00-03:00"; o Brasil não tem horário de verão), igual a docs/js/nfse.js. */
export const horaDeBrasilia = (agora = new Date()) => `${new Date(agora.getTime() - 3 * 3600000).toISOString().slice(0, 19)}-03:00`;
/** Espera antes de tentar de novo um pedido sem resposta certa: 1, 2, 4… até 60 minutos. */
export const esperaDaTentativa = (n) => Math.min(60, 2 ** Math.max(0, n - 1)) * 60000;
/**
 * Pode ser trocado (pedido de novo com dados corrigidos) ou tirado da fila? Só o que com certeza não virou nota: recusado (erro)
 * ou pendente que o PC nunca buscou. O que o PC buscou pode estar no governo: espera a resposta.
 */
export const podeTrocar = (p) => p.situacao === 'erro' || (p.situacao === 'pendente' && !p.enviando_em && !p.talvez_no_governo);
const ESPERE_O_GOVERNO = 'O programa do PC já mandou (ou está mandando) esta nota ao governo e ainda não teve a resposta: espere. Ele confere no governo sozinho a cada tentativa (com o computador ligado), sem fazer outra nota.';
/** Arquivo da fila para o site: só para baixar, sem rodar nada (o XML vem do programa do PC; como os anexos, worker.mjs). */
const arquivoParaBaixar = (corpo, nome) => new Response(corpo, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${nome}"`,
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "sandbox; default-src 'none'" } });

async function lerPedido(env, id) {
  const o = await env.DADOS.get(`${PASTA}/${idValido(id)}.json`);
  if (!o) throw new ErroNfse(404, 'Pedido de NFS-e não encontrado.');
  return JSON.parse(await o.text());
}
/**
 * Resumo do pedido nos metadados do R2 (fila-indice.mjs): o que a lista do PC, o POST e a faxina precisam, sem ler o pedido.
 * `chave_nota`: a nota emitida (emissão feita); `chave_acesso`: a nota a cancelar (cancelamento).
 */
export const resumoDoPedido = (p) => ({ id: p.id, tipo: p.tipo, ambiente: p.ambiente, cnpj: p.cnpj, fatura_id: p.fatura_id, titulo: String(p.titulo || '').slice(0, 120),
  situacao: p.situacao, id_dps: p.id_dps || null, chave_acesso: p.chave_acesso || null, chave_nota: (p.resultado && p.resultado.chave_acesso) || null,
  pedido_em: p.pedido_em, atualizado_em: p.atualizado_em || null, enviando_em: p.enviando_em || null, talvez_no_governo: !!p.talvez_no_governo,
  tentativas: Number(p.tentativas) || 0, tentar_depois_de: p.tentar_depois_de || null, recusada: !!p.recusada });
const gravarPedido = (env, p) => env.DADOS.put(`${PASTA}/${p.id}.json`, JSON.stringify(p), opcoesDoPedido(resumoDoPedido(p)));
const arquivosDo = (id) => [`${PASTA}/${id}.json`, `${PASTA}/${id}-pedido.xml`, `${PASTA}/${id}-nfse.xml`, `${PASTA}/${id}-danfse.pdf`];

async function lerJson(request, max) {
  const corpo = await lerAteLimite(request, max);
  if (!corpo) throw new ErroNfse(413, 'Pedido grande demais.');
  try { return JSON.parse(doTexto(new Uint8Array(corpo))); } catch { throw new ErroNfse(400, 'Pedido inválido.'); }
}

/**
 * Os resumos de todos os pedidos, do mais novo ao mais velho, só pela lista do R2 (sem ler cada pedido: pacote 100mil,
 * melhoria 42); os encerrados há mais de DIAS_GUARDA saem aqui (faxina).
 */
const resumos = (env) => resumosDaFila(env, PASTA, { resumoDe: resumoDoPedido, arquivos: arquivosDo,
  velho: (p) => p.situacao !== 'pendente' && Date.parse(p.atualizado_em || p.pedido_em) < Date.now() - DIAS_GUARDA * 86400000 });
/** Os pedidos inteiros de ``ids`` (os que existem): o site passa a resposta do governo às NFs. */
async function pedidosDe(env, ids) {
  const out = [];
  for (const id of ids) { try { out.push(await lerPedido(env, id)); } catch { /* tirado da fila ou da faxina: o site trata como "não está na fila" */ } }
  return out;
}

/**
 * O pedido do site, conferido. A DPS precisa ser de locação de imóvel (código 99.03.01) e da empresa informada: o programa do PC
 * confere de novo antes de assinar (nunca assina outra coisa com o certificado da empresa).
 */
export function conferirPedido(c) {
  if (!c || typeof c !== 'object') throw new ErroNfse(400, 'Pedido inválido.');
  if (!TIPOS.includes(c.tipo)) throw new ErroNfse(400, 'Tipo de pedido desconhecido.');
  if (!AMBIENTES.includes(c.ambiente)) throw new ErroNfse(400, 'Ambiente desconhecido.');
  const cnpj = String(c.cnpj || '').replace(/\D/g, '');
  if (!/^\d{14}$/.test(cnpj)) throw new ErroNfse(400, 'CNPJ da empresa inválido.');
  if (!Number.isInteger(c.fatura_id) || c.fatura_id < 1) throw new ErroNfse(400, 'NF do pedido inválida.');
  const xml = String(c.xml || '');
  if (!xml || xml.length > MAX_XML) throw new ErroNfse(400, 'XML do pedido vazio ou grande demais.');
  if (c.tipo === 'emitir') {
    if (!/^<DPS\s[^>]*xmlns="http:\/\/www\.sped\.fazenda\.gov\.br\/nfse"/.test(xml)) throw new ErroNfse(400, 'O pedido não é uma DPS da NFS-e nacional.');
    if (!/<cTribNac>990301<\/cTribNac>/.test(xml)) throw new ErroNfse(400, 'Só a nota de locação de imóvel (99.03.01) passa por aqui.');
    if (!new RegExp(`<prest><CNPJ>${cnpj}</CNPJ>`).test(xml)) throw new ErroNfse(400, 'A DPS não é da empresa informada.');
    if (/<Signature[\s>]/.test(xml)) throw new ErroNfse(400, 'A DPS vai sem assinatura: quem assina é o programa do PC.');
  } else {
    if (!/^<pedRegEvento\s[^>]*xmlns="http:\/\/www\.sped\.fazenda\.gov\.br\/nfse"/.test(xml)) throw new ErroNfse(400, 'O pedido não é um pedido de evento da NFS-e nacional.');
    if (!/^[0-9A-Z]{50}$/.test(String(c.chave_acesso || ''))) throw new ErroNfse(400, 'Chave de acesso da NFS-e inválida.');
  }
  // código do pedido dado pelo site (repetir o mesmo POST, quando a resposta se perde, não cria outro pedido)
  const id = c.id == null ? null : String(c.id);
  if (id !== null && !/^[a-z0-9]{8,40}$/.test(id)) throw new ErroNfse(400, 'Código do pedido inválido.');
  return { id, tipo: c.tipo, ambiente: c.ambiente, cnpj, fatura_id: c.fatura_id, xml, titulo: texto(c.titulo, 200) || 'NFS-e',
    chave_acesso: c.tipo === 'cancelar' ? String(c.chave_acesso) : null, id_dps: /^DPS\d{42}$/.test(String(c.id_dps || '')) ? c.id_dps : null };
}

/** Rotas da equipe (``rota``: o que vem depois de /api/nfse). ``exigir(nivel)``: confere o papel; ``conferirGravacao()``. */
export async function atenderEquipeNfse(request, env, rota, email, { exigir, conferirGravacao }) {
  const m = request.method;
  if (rota === '' && m === 'GET') {
    await exigir('consulta');
    const pc = await env.DADOS.get(`${PASTA}/_pc.json`);
    // ?ids=a,b: os pedidos inteiros (com a resposta do governo) só desses; sem ids: o resumo de todos (pacote 100mil, melhoria 42)
    const ids = String(new URL(request.url).searchParams.get('ids') || '').split(',').filter((x) => /^[a-z0-9]{8,40}$/.test(x)).slice(0, 200);
    return json(200, { pedidos: ids.length ? await pedidosDe(env, [...new Set(ids)]) : await resumos(env), pc: pc ? JSON.parse(await pc.text()) : null });
  }
  if (rota === '' && m === 'POST') {
    conferirGravacao(); await exigir('operador');
    const c = conferirPedido(await lerJson(request, MAX_XML * 2));
    const fila = await resumos(env);
    const inteiro = (p) => lerPedido(env, p.id);
    // o mesmo pedido de novo (a resposta do 1º se perdeu no caminho): devolve o que já está guardado, sem outro
    const mesmo = c.id && fila.find((p) => p.id === c.id);
    if (mesmo) {
      if (mesmo.fatura_id !== c.fatura_id || mesmo.tipo !== c.tipo || mesmo.ambiente !== c.ambiente) throw new ErroNfse(409, 'Código de pedido já usado em outro pedido.');
      return json(200, { ok: true, pedido: await inteiro(mesmo), repetido: true });
    }
    // o mesmo número de DPS em outra NF: o governo faria uma só nota (dois aparelhos com o mesmo contador, backup antigo)
    const dpsDeOutra = c.id_dps && fila.find((p) => p.tipo === 'emitir' && p.ambiente === c.ambiente && p.id_dps === c.id_dps && p.fatura_id !== c.fatura_id);
    if (dpsDeOutra) throw new ErroNfse(409, `O número desta DPS já foi usado em outro pedido (${dpsDeOutra.titulo}). Peça a nota de novo: o sistema usa o número seguinte.`);
    // a mesma NF já esperando o PC: troca o pedido (dados corrigidos), sem duplicar; o que o PC já buscou, não (pode ser nota)
    const igual = fila.find((p) => p.fatura_id === c.fatura_id && p.tipo === c.tipo && p.ambiente === c.ambiente && (p.situacao === 'pendente' || p.situacao === 'erro'));
    // já emitida neste ambiente e não cancelada: não sai outra (cancelada, pode emitir de novo); devolve o pedido feito para o
    // site ligar a nota à NF (pedido cuja resposta se perdeu antes de chegar à NF)
    const daNf = (tipo) => fila.filter((p) => p.fatura_id === c.fatura_id && p.ambiente === c.ambiente && p.tipo === tipo && p.situacao === 'feito');
    const canceladas = new Set(daNf('cancelar').map((p) => p.chave_acesso));
    const emitida = c.tipo === 'emitir' && daNf('emitir').find((p) => !canceladas.has(p.chave_nota));
    if (emitida) return json(409, { erro: 'Esta NF já tem a NFS-e emitida neste ambiente: cancele a NFS-e antes de pedir outra.', pedido: await inteiro(emitida) });
    if (c.tipo === 'cancelar' && canceladas.has(c.chave_acesso)) return json(409, { erro: 'Esta NFS-e já foi cancelada.', pedido: await inteiro(daNf('cancelar').find((p) => p.chave_acesso === c.chave_acesso)) });
    if (igual && !podeTrocar(igual)) return json(409, { erro: ESPERE_O_GOVERNO, pedido: await inteiro(igual) });
    const agora = new Date().toISOString();
    const { xml, id: idDoSite, ...dados } = c;
    const p = { id: idDoSite || (igual ? igual.id : novoId()), ...dados, situacao: 'pendente', pedido_em: agora, pedido_por: email, atualizado_em: agora, erro: null, erros: [], resultado: null, tentativas: 0 };
    await env.DADOS.put(`${PASTA}/${p.id}-pedido.xml`, xml, { httpMetadata: { contentType: 'application/xml' } });
    await env.DADOS.delete([`${PASTA}/${p.id}-nfse.xml`, `${PASTA}/${p.id}-danfse.pdf`]);
    await gravarPedido(env, p);
    if (igual && igual.id !== p.id) await env.DADOS.delete(arquivosDo(igual.id)); // o pedido trocado sai (nunca foi ao governo)
    return json(200, { ok: true, pedido: p });
  }
  const arq = rota.match(/^([a-z0-9]+)\/(nfse\.xml|danfse\.pdf)$/);
  if (arq && m === 'GET') {
    await exigir('consulta');
    const p = await lerPedido(env, arq[1]);
    const o = await env.DADOS.get(`${PASTA}/${p.id}-${arq[2]}`);
    if (!o) throw new ErroNfse(404, 'Arquivo não encontrado.');
    return arquivoParaBaixar(o.body, arq[2]);
  }
  const um = rota.match(/^([a-z0-9]+)$/);
  if (um && m === 'GET') { await exigir('consulta'); return json(200, { pedido: await lerPedido(env, um[1]) }); }
  if (um && m === 'DELETE') {
    conferirGravacao(); await exigir('operador');
    const p = await lerPedido(env, um[1]);
    if (p.situacao === 'feito') throw new ErroNfse(409, 'Este pedido já foi atendido pelo governo: não sai da fila (fica o registro).');
    if (!podeTrocar(p)) throw new ErroNfse(409, ESPERE_O_GOVERNO);
    await env.DADOS.delete(arquivosDo(p.id));
    return json(200, { ok: true });
  }
  throw new ErroNfse(404, 'Não encontrado.');
}

/** Os CNPJs que o programa do PC diz ter (cabeçalho X-Certificados: "11222333000181,..."). */
export const cnpjsDoCabecalho = (cab) => String(cab || '').split(',').map((x) => x.trim()).filter((x) => /^\d{14}$/.test(x)).slice(0, 20);

/** Resultado que o programa do PC devolve, conferido. */
export function conferirResultado(r, p) {
  if (!r || typeof r !== 'object') throw new ErroNfse(400, 'Resultado inválido.');
  const ok = r.ok === true;
  const erros = (Array.isArray(r.erros) ? r.erros : []).slice(0, 30).map((e) => ({ codigo: texto(e && e.codigo, 20), descricao: texto(e && e.descricao, 600), complemento: texto(e && e.complemento, 600) }));
  const alertas = (Array.isArray(r.alertas) ? r.alertas : []).slice(0, 30).map((e) => ({ codigo: texto(e && e.codigo, 20), descricao: texto(e && e.descricao, 600) }));
  if (!ok) return { ok, erros: erros.length ? erros : [{ codigo: '', descricao: 'O governo recusou o pedido.', complemento: '' }], alertas, numero_usado: r.numero_usado === true };
  const xmlDoGoverno = (x) => {
    // só a nota (NFSe) ou o evento da NFS-e nacional: XML com página (XHTML) ou script não entra (o site o abriria)
    const raiz = /^\s*(?:<\?xml[^>]*\?>\s*)?<(?:[A-Za-z_][\w.-]*:)?(NFSe|evento)[\s>][^>]*/.exec(x);
    return !!raiz && raiz[1] === (p.tipo === 'emitir' ? 'NFSe' : 'evento') && raiz[0].includes('http://www.sped.fazenda.gov.br/nfse')
      && !/xhtml|<(?:[\w.-]+:)?script[\s>]|javascript:/i.test(x);
  };
  const chave = String(r.chave_acesso || '');
  if (p.tipo === 'emitir' && !/^[0-9A-Z]{50}$/.test(chave)) throw new ErroNfse(400, 'Resultado sem a chave de acesso da NFS-e.');
  if (p.tipo === 'cancelar' && chave !== p.chave_acesso) throw new ErroNfse(400, 'O cancelamento devolvido é de outra NFS-e.');
  const xml = r.xml_b64 ? doTexto(deBase64(r.xml_b64)) : '';
  if (!xml || xml.length > MAX_XML) throw new ErroNfse(400, 'Resultado sem o XML do governo (ou grande demais).');
  if (!xmlDoGoverno(xml)) throw new ErroNfse(400, p.tipo === 'emitir' ? 'O XML devolvido não é uma NFS-e nacional.' : 'O XML devolvido não é um evento da NFS-e nacional.');
  if (p.tipo === 'emitir' && !xml.includes(chave)) throw new ErroNfse(400, 'O XML devolvido não é o da chave informada.');
  const pdf = r.pdf_b64 ? deBase64(r.pdf_b64) : null;
  if (pdf && (pdf.length > MAX_PDF || String.fromCharCode(...pdf.subarray(0, 5)) !== '%PDF-')) throw new ErroNfse(400, 'O PDF devolvido não é um PDF.');
  return {
    ok, erros: [], alertas, xml, pdf,
    resultado: { chave_acesso: chave, numero: texto(r.numero, 20), id_dps: texto(r.id_dps, 60) || p.id_dps || null, data: /^\d{4}-\d{2}-\d{2}T[\d:.+-]+Z?$/.test(String(r.data || '')) ? r.data : null,
      com_pdf: !!pdf, codigo_verificacao: texto(r.codigo_verificacao, 60), ja_existia: r.ja_existia === true },
  };
}

/** Rotas do programa do PC (crachá já conferido; ``email``: de quem ligou o computador). */
export async function atenderAparelhoNfse(request, env, rota, email) {
  const m = request.method;
  if (rota === '' && m === 'GET') {
    const cnpjs = cnpjsDoCabecalho(request.headers.get('X-Certificados'));
    await env.DADOS.put(`${PASTA}/_pc.json`, JSON.stringify({ visto_em: new Date().toISOString(), por: email, cnpjs }), { httpMetadata: { contentType: 'application/json' } });
    const agora = Date.now();
    // do mais velho ao mais novo; o que ficou sem resposta certa espera um pouco antes da tentativa seguinte
    const pendentes = (await resumos(env)).filter((p) => p.situacao === 'pendente' && cnpjs.includes(p.cnpj) && !(Date.parse(p.tentar_depois_de) > agora)).reverse();
    // `talvez`: uma tentativa anterior pode ter virado nota (o PC confere no governo antes de aceitar uma recusa)
    return json(200, { pendentes: pendentes.map(({ id, tipo, ambiente, cnpj, titulo, chave_acesso, id_dps, pedido_em, enviando_em, talvez_no_governo, tentativas }) => ({ id, tipo, ambiente, cnpj, titulo, chave_acesso, id_dps, pedido_em,
      enviando_em: enviando_em || null, talvez: !!(talvez_no_governo || enviando_em), tentativas: tentativas || 0 })) });
  }
  const arq = rota.match(/^([a-z0-9]+)\/pedido\.xml$/);
  if (arq && m === 'GET') {
    const p = await lerPedido(env, arq[1]);
    if (p.situacao !== 'pendente') throw new ErroNfse(409, 'Este pedido não está mais esperando.');
    const o = await env.DADOS.get(`${PASTA}/${p.id}-pedido.xml`);
    if (!o) throw new ErroNfse(404, 'Arquivo não encontrado.');
    let xml = await o.text();
    // hora da emissão (dhEmi) ou do evento (dhEvento) posta aqui, na 1ª vez que o PC busca, pelo relógio da nuvem (acertado): o
    // relógio do celular ou do computador que pediu pode estar adiantado, e o governo recusa a hora depois da dele (E0008). Fica
    // gravada no pedido: as tentativas seguintes mandam a MESMA DPS (o governo responde "repetida"). Pacote 100mil, melhoria 46.
    if (!p.hora_posta) {
      const agora = horaDeBrasilia(new Date(Date.now() - 30000));
      const tag = p.tipo === 'emitir' ? 'dhEmi' : 'dhEvento';
      xml = xml.replace(new RegExp(`<${tag}>[^<]*</${tag}>`), `<${tag}>${agora}</${tag}>`);
      await env.DADOS.put(`${PASTA}/${p.id}-pedido.xml`, xml, { httpMetadata: { contentType: 'application/xml' } });
      p.hora_posta = agora;
    }
    // anota que foi buscado para mandar ao governo: daqui em diante o pedido não é trocado nem tirado da fila (o governo pode
    // ter aceito). Buscado antes sem resposta (o PC caiu no meio): pode já ser nota
    if (p.enviando_em) p.talvez_no_governo = true;
    p.enviando_em = new Date().toISOString();
    await gravarPedido(env, p);
    return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  const volta = rota.match(/^([a-z0-9]+)\/(resultado|erro)$/);
  if (!volta) throw new ErroNfse(404, 'Não encontrado.');
  const p = await lerPedido(env, volta[1]);
  if (p.situacao !== 'pendente') throw new ErroNfse(409, 'Este pedido não está mais esperando (foi trocado ou tirado da fila no site).');
  const agora = new Date().toISOString();
  if (volta[2] === 'erro' && m === 'POST') {
    const c = await lerJson(request, 4096).catch(() => ({}));
    const mensagem = texto(c.mensagem, 400) || 'O programa do PC não conseguiu mandar a nota.';
    // sem resposta certa (falou com o governo e a resposta não veio, ou a nuvem não recebeu a nota), ou erro antes de mandar
    // depois de uma tentativa assim: continua esperando e o PC manda a mesma DPS de novo daqui a pouco
    if (c.incerto === true || p.talvez_no_governo) {
      const tentativas = (Number(p.tentativas) || 0) + 1;
      Object.assign(p, { erro: mensagem, talvez_no_governo: p.talvez_no_governo || c.incerto === true, tentativas, tentar_depois_de: new Date(Date.now() + esperaDaTentativa(tentativas)).toISOString(), atualizado_em: agora, enviando_em: null });
      await gravarPedido(env, p);
      return json(200, { ok: true, esperando: true });
    }
    // erro do PC antes de mandar (certificado vencido, pedido que não confere): nunca foi ao governo; o site mostra e pode pedir de novo
    Object.assign(p, { situacao: 'erro', erro: mensagem, erros: [], recusada: false, numero_usado: false, atualizado_em: agora, enviando_em: null });
    await gravarPedido(env, p);
    return json(200, { ok: true });
  }
  if (volta[2] !== 'resultado' || m !== 'PUT') throw new ErroNfse(405, 'Método não aceito.');
  const r = conferirResultado(await lerJson(request, MAX_PDF * 2), p);
  if (!r.ok) {
    Object.assign(p, { situacao: 'erro', erro: p.tipo === 'cancelar' ? 'O governo recusou o cancelamento: veja os motivos.' : 'O governo recusou a nota: veja os motivos.', erros: r.erros, alertas: r.alertas, recusada: true, numero_usado: r.numero_usado, talvez_no_governo: false, tentar_depois_de: null, atualizado_em: agora, enviando_em: null });
    await gravarPedido(env, p);
    return json(200, { ok: true });
  }
  await env.DADOS.put(`${PASTA}/${p.id}-nfse.xml`, r.xml, { httpMetadata: { contentType: 'application/xml' } });
  if (r.pdf) await env.DADOS.put(`${PASTA}/${p.id}-danfse.pdf`, r.pdf, { httpMetadata: { contentType: 'application/pdf' } });
  Object.assign(p, { situacao: 'feito', erro: null, erros: [], alertas: r.alertas, resultado: r.resultado, feito_em: agora, feito_por: email, talvez_no_governo: false, tentar_depois_de: null, atualizado_em: agora, enviando_em: null });
  await gravarPedido(env, p);
  return json(200, { ok: true });
}
