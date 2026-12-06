// NFS-e nacional no programa do PC (decisão do dono de 06/12/2026): a cada minuto, junto da assinatura digital, busca na fila da
// nuvem (nuvem/nfse.mjs) os pedidos das empresas cujo certificado está neste computador, confere que é nota de locação da
// empresa do certificado, assina (nfse-windows.mjs), manda à API nacional com o certificado (mTLS) e devolve a resposta do
// governo à nuvem. Nunca assina nada além da DPS de locação (99.03.01) ou do pedido de cancelamento da própria empresa.
// Se a resposta do governo se perder (sem internet no meio), na próxima vez a mesma DPS volta "repetida" e o programa busca a
// nota já emitida pelo identificador da DPS, em vez de emitir outra.
import zlib from 'node:zlib';
import { diaDaqui } from './certificado.mjs';
import { assinarXml, chamarComCertificado } from './nfse-windows.mjs';

/** Endereços da API nacional (Sefin Nacional e ADN) por ambiente. */
export const API = {
  restrita: { sefin: 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional', adn: 'https://adn.producaorestrita.nfse.gov.br' },
  producao: { sefin: 'https://sefin.nfse.gov.br/SefinNacional', adn: 'https://adn.nfse.gov.br' },
};
export const TEMPO_NUVEM = 60000;
const soNumeros = (t) => String(t || '').replace(/\D/g, '');
const gzipB64 = (texto) => zlib.gzipSync(Buffer.from(texto, 'utf8')).toString('base64');
const deGzipB64 = (b64) => zlib.gunzipSync(Buffer.from(String(b64 || ''), 'base64')).toString('utf8');

/** Confere o pedido antes de assinar: a DPS é de locação de imóvel e da empresa do certificado (ou o cancelamento dela). */
export function conferirAntesDeAssinar(p, xml, cert) {
  const cnpj = soNumeros(cert.cnpj);
  if (!cnpj || cnpj !== p.cnpj) throw new Error('o certificado deste computador não é da empresa da nota');
  if (p.tipo === 'emitir') {
    if (!/^<DPS\s[^>]*xmlns="http:\/\/www\.sped\.fazenda\.gov\.br\/nfse"/.test(xml)) throw new Error('o pedido não é uma DPS da NFS-e nacional');
    if (!/<cTribNac>990301<\/cTribNac>/.test(xml)) throw new Error('só a nota de locação de imóvel (99.03.01) é assinada aqui');
    if (!new RegExp(`<prest><CNPJ>${cnpj}</CNPJ>`).test(xml)) throw new Error('a DPS não é da empresa do certificado');
    const amb = /<tpAmb>(\d)<\/tpAmb>/.exec(xml)?.[1];
    if (amb !== (p.ambiente === 'producao' ? '1' : '2')) throw new Error('o ambiente da DPS não confere com o do pedido');
    return 'infDPS';
  }
  if (p.tipo === 'cancelar') {
    if (!/^<pedRegEvento\s[^>]*xmlns="http:\/\/www\.sped\.fazenda\.gov\.br\/nfse"/.test(xml)) throw new Error('o pedido não é um pedido de evento da NFS-e nacional');
    if (!xml.includes(`<chNFSe>${p.chave_acesso}</chNFSe>`)) throw new Error('o cancelamento não é da nota informada');
    if (!new RegExp(`<CNPJAutor>${cnpj}</CNPJAutor>`).test(xml)) throw new Error('o cancelamento não é da empresa do certificado');
    return 'infPedReg';
  }
  throw new Error('tipo de pedido desconhecido');
}

/** Lê a resposta JSON do governo (o corpo pode vir vazio ou em HTML num erro de servidor). */
function lerResposta(r) {
  const texto = r.corpo.toString('utf8');
  try { return JSON.parse(texto); } catch { return { erros: [{ codigo: String(r.status), descricao: `O governo respondeu sem os dados esperados (código ${r.status}).`, complemento: texto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) }] }; }
}

/** Os erros e alertas do governo, num formato só (o governo usa Codigo/Descricao/Complemento, às vezes minúsculas). */
export function mensagensDoGoverno(lista) {
  return (Array.isArray(lista) ? lista : lista ? [lista] : []).map((e) => ({
    codigo: String(e.Codigo ?? e.codigo ?? ''), descricao: String(e.Descricao ?? e.descricao ?? e.mensagem ?? e.Mensagem ?? ''), complemento: String(e.Complemento ?? e.complemento ?? ''),
  }));
}

/** DPS já recebida antes (o governo recusa a repetida): a resposta se perdeu no caminho. */
const ehRepetida = (erros) => erros.some((e) => /E0014|E1268|j[áa] (foi )?(utilizad|registrad|existe)|duplicad/i.test(`${e.codigo} ${e.descricao}`));

/** O número da NFS-e e a data, lidos do XML devolvido pelo governo. */
export function dadosDaNota(xml) {
  return { numero: /<nNFSe>(\d+)<\/nNFSe>/.exec(xml)?.[1] || '', data: /<dhProc>([^<]+)<\/dhProc>/.exec(xml)?.[1] || '' };
}

/**
 * A nota que o governo devolveu para a DPS repetida é mesmo a desta DPS? (mesmo valor e mesmo inquilino) Se não for, o número
 * da DPS já tinha sido usado em outra nota (ex.: o contador se perdeu): não se aproveita a nota, e o site pula o número.
 */
export function mesmaNota(dps, xml) {
  const de = (t, nome) => new RegExp(`<${nome}>([^<]*)</${nome}>`).exec(t)?.[1] || '';
  const toma = (t) => { const m = /<toma>([\s\S]*?)<\/toma>/.exec(t); return m ? (de(m[1], 'CPF') || de(m[1], 'CNPJ')) : ''; };
  return de(dps, 'vServ') !== '' && Number(de(dps, 'vServ')) === Number(de(xml, 'vServ')) && toma(dps) === toma(xml);
}

/** Busca a DANFSe (o PDF da nota); sem ela, a nota continua valendo (o site mostra o link do governo). */
function buscarPdf(cert, api, chave, chamar) {
  try {
    const r = chamar(cert, { url: `${api.adn}/danfse/${chave}`, aceitar: 'application/pdf' });
    return r.status === 200 && r.corpo.subarray(0, 5).toString('latin1') === '%PDF-' ? r.corpo.toString('base64') : '';
  } catch { return ''; }
}

/**
 * Emite: assina a DPS e manda. Devolve o resultado para a nuvem: { ok, chave_acesso, numero, id_dps, data, xml_b64, pdf_b64,
 * alertas } ou { ok: false, erros, alertas }.
 */
export function emitir(p, dps, cert, { assinar = assinarXml, chamar = chamarComCertificado } = {}) {
  const api = API[p.ambiente];
  const assinada = assinar(dps, { pfx: cert.pfx, senha: cert.senha, elemento: 'infDPS' });
  const idDps = /<infDPS[^>]*\sId="(DPS\d{42})"/.exec(assinada)?.[1] || p.id_dps;
  const r = chamar(cert, { metodo: 'POST', url: `${api.sefin}/nfse`, corpo: JSON.stringify({ dpsXmlGZipB64: gzipB64(assinada) }) });
  const d = lerResposta(r);
  const alertas = mensagensDoGoverno(d.alertas);
  if (r.status >= 200 && r.status < 300 && d.chaveAcesso && d.nfseXmlGZipB64) {
    const xml = deGzipB64(d.nfseXmlGZipB64);
    return { ok: true, chave_acesso: String(d.chaveAcesso), id_dps: d.idDps || idDps, ...dadosDaNota(xml), data: d.dataHoraProcessamento || dadosDaNota(xml).data,
      xml_b64: Buffer.from(xml, 'utf8').toString('base64'), pdf_b64: buscarPdf(cert, api, d.chaveAcesso, chamar), alertas };
  }
  const erros = mensagensDoGoverno(d.erros || d.erro);
  // repetida: a nota já existe (a resposta anterior se perdeu); busca pela DPS e devolve a mesma nota
  if (idDps && ehRepetida(erros)) {
    const c = lerResposta(chamar(cert, { url: `${api.sefin}/dps/${idDps}` }));
    const chave = c.chaveAcesso || c.chave_acesso;
    if (chave) {
      const n = lerResposta(chamar(cert, { url: `${api.sefin}/nfse/${chave}` }));
      if (n.nfseXmlGZipB64) {
        const xml = deGzipB64(n.nfseXmlGZipB64);
        if (!mesmaNota(dps, xml)) {
          return { ok: false, numero_usado: true, erros: [{ codigo: 'NUMERO_USADO', descricao: 'O número desta DPS já foi usado em outra nota no governo. O sistema vai usar o próximo número: peça a nota de novo.', complemento: `Nota já existente: ${String(chave)}` }], alertas };
        }
        return { ok: true, chave_acesso: String(chave), id_dps: idDps, ...dadosDaNota(xml), xml_b64: Buffer.from(xml, 'utf8').toString('base64'), pdf_b64: buscarPdf(cert, api, chave, chamar), alertas, ja_existia: true };
      }
    }
  }
  return { ok: false, erros: erros.length ? erros : [{ codigo: String(r.status), descricao: `O governo não aceitou a nota (código ${r.status}).`, complemento: '' }], alertas };
}

/** Cancela: assina o pedido de evento e manda. Devolve { ok, chave_acesso, xml_b64 (o evento), alertas } ou { ok: false, erros }. */
export function cancelar(p, pedido, cert, { assinar = assinarXml, chamar = chamarComCertificado } = {}) {
  const api = API[p.ambiente];
  const assinado = assinar(pedido, { pfx: cert.pfx, senha: cert.senha, elemento: 'infPedReg' });
  const r = chamar(cert, { metodo: 'POST', url: `${api.sefin}/nfse/${p.chave_acesso}/eventos`, corpo: JSON.stringify({ pedidoRegistroEventoXmlGZipB64: gzipB64(assinado) }) });
  const d = lerResposta(r);
  const alertas = mensagensDoGoverno(d.alertas);
  const evento = d.eventoXmlGZipB64 || d.eventoXmlGzipB64;
  if (r.status >= 200 && r.status < 300 && evento) {
    return { ok: true, chave_acesso: p.chave_acesso, xml_b64: Buffer.from(deGzipB64(evento), 'utf8').toString('base64'), data: d.dataHoraProcessamento || '', alertas };
  }
  return { ok: false, erros: mensagensDoGoverno(d.erros || d.erro).concat(r.status >= 300 && !(d.erros || d.erro) ? [{ codigo: String(r.status), descricao: `O governo não aceitou o cancelamento (código ${r.status}).`, complemento: '' }] : []), alertas };
}

/**
 * Uma rodada da fila. ``certs``: lerCertificados (com pfx e senha). Sem certificado, não vai à internet. Devolve
 * { feitos, erros } (erros: textos para o registro do programa).
 */
export async function rodadaNfse(ligacao, certs, { buscar = fetch, versao = '', hoje = diaDaqui(), emitirFn = emitir, cancelarFn = cancelar } = {}) {
  const out = { feitos: 0, erros: [] };
  const porCnpj = new Map(certs.filter((c) => soNumeros(c.cnpj).length === 14).map((c) => [soNumeros(c.cnpj), c]));
  if (!porCnpj.size) return out;
  const base = `${ligacao.site}/api/aparelho/nfse`;
  const cab = { Authorization: `Bearer ${ligacao.cracha}`, ...(versao ? { 'X-Programa-Versao': versao } : {}) };
  const pedir = async (url, op = {}) => {
    const r = await buscar(url, { redirect: 'manual', signal: AbortSignal.timeout(TEMPO_NUVEM), ...op, headers: { ...cab, ...(op.headers || {}) } });
    if (r.status === 401) throw new Error('Este computador não está mais ligado ao sistema: ligue de novo (abra o programa com dois cliques).');
    return r;
  };
  const lista = await pedir(base, { headers: { 'X-Certificados': [...porCnpj.keys()].join(',') } });
  if (!lista.ok) throw new Error(`A nuvem não respondeu à fila da NFS-e (${lista.status}).`);
  const { pendentes = [] } = await lista.json();
  for (const p of pendentes) {
    const cert = porCnpj.get(p.cnpj);
    if (!cert || !API[p.ambiente]) continue;
    try {
      if (cert.validade && cert.validade < hoje) throw new Error(`o certificado de ${cert.nome} venceu em ${cert.validade.split('-').reverse().join('/')}: instale o novo`);
      const x = await pedir(`${base}/${p.id}/pedido.xml`);
      if (x.status === 409) continue; // trocado ou tirado da fila no site
      if (!x.ok) throw new Error(`não consegui baixar o pedido (${x.status})`);
      const xml = await x.text();
      conferirAntesDeAssinar(p, xml, cert);
      let resultado;
      try {
        resultado = p.tipo === 'emitir' ? emitirFn(p, xml, cert) : cancelarFn(p, xml, cert);
      } catch (e) { throw new Error(`não consegui falar com o governo (${String(e.message).replace(/^O Windows não conseguiu usar o certificado \((.*)\)\.$/, '$1')})`); }
      const v = await pedir(`${base}/${p.id}/resultado`, { method: 'PUT', body: JSON.stringify(resultado), headers: { 'Content-Type': 'application/json' } });
      if (v.status === 409) continue;
      if (!v.ok) { const d = await v.json().catch(() => ({})); throw new Error(d.erro || `a nuvem recusou a resposta (${v.status})`); }
      out.feitos += 1;
      if (!resultado.ok) out.erros.push(`${p.titulo}: recusada pelo governo (${resultado.erros.map((e) => e.codigo || e.descricao).join(', ')})`);
    } catch (e) {
      out.erros.push(`${p.titulo}: ${e.message}`);
      try { await pedir(`${base}/${p.id}/erro`, { method: 'POST', body: JSON.stringify({ mensagem: e.message }), headers: { 'Content-Type': 'application/json' } }); } catch { /* sem internet: tenta de novo no próximo minuto */ }
    }
  }
  return out;
}
