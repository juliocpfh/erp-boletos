// NFS-e nacional no programa do PC (decisão do dono de 06/12/2026): a cada minuto, junto da assinatura digital, busca na fila da
// nuvem (nuvem/nfse.mjs) os pedidos das empresas cujo certificado está neste computador, confere que é nota de locação da
// empresa do certificado, assina (nfse-windows.mjs), manda à API nacional com o certificado (mTLS) e devolve a resposta do
// governo à nuvem. Nunca assina nada além da DPS de locação (99.03.01) ou do pedido de cancelamento da própria empresa.
// Se a resposta do governo se perder (tempo esgotado, erro 5xx, resposta sem os dados, a nuvem não recebeu o resultado), o pedido
// fica "sem resposta certa" na nuvem (POST /erro com incerto) e o programa manda a MESMA DPS de novo daqui a pouco: o governo
// responde "repetida" e o programa busca a nota já emitida pelo Id da DPS, em vez de emitir outra (pacote 100mil, 06/12). Recusa
// do governo depois de uma tentativa sem resposta só vale se a consulta pelo Id disser que a DPS não virou nota. O mesmo no
// cancelamento: "já cancelada" ou recusa depois de uma tentativa sem resposta → consulta o evento de cancelamento da nota.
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

/** Lê a resposta JSON do governo (o corpo pode vir vazio ou em HTML num erro de servidor: `semDados`). */
function lerResposta(r) {
  const texto = r.corpo.toString('utf8');
  try { const d = JSON.parse(texto); return d && typeof d === 'object' ? d : { semDados: true, erros: [] }; } catch {
    return { semDados: true, erros: [{ codigo: String(r.status), descricao: `O governo respondeu sem os dados esperados (código ${r.status}).`, complemento: texto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) }] };
  }
}

/**
 * Resposta do governo sem certeza (a nota pode ou não ter sido feita): erro de servidor (5xx), resposta sem os dados, ou
 * "deu certo" sem a nota. Recusa certa é só 4xx com os códigos de erro do governo.
 */
const recusaCerta = (r, d) => r.status >= 400 && r.status < 500 && !d.semDados && mensagensDoGoverno(d.erros || d.erro).length > 0;
/** Resultado "sem resposta certa": a nuvem guarda o pedido e o programa tenta de novo com a mesma DPS. */
const semCerteza = (mensagem, alertas = []) => ({ ok: false, incerto: true, mensagem, alertas });
/** Consulta que diz "não existe": 404 do governo (vazio ou JSON); 404 em página HTML é de um balanceador, não do governo. */
const naoAchou = (r) => r.status === 404 && !/^\s*</.test(r.corpo.toString('utf8'));
/** Erro antes de mandar (o pedido não saiu deste computador nesta tentativa). */
function antesDeMandar(e) { const x = e instanceof Error ? e : new Error(String(e)); x.antesDeMandar = true; return x; }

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
 * A nota que o governo devolveu para a DPS repetida é mesmo a desta DPS? A mesma DPS mandada de novo tem tudo igual, até a hora
 * de emissão (dhEmi); a de outra NF que caiu no mesmo número (dois aparelhos, backup antigo) tem outra hora, outro mês ou outro
 * contrato, mesmo com o mesmo inquilino e o mesmo valor. Se não for, o número da DPS já era de outra nota: não se aproveita a
 * nota, e o site pede de novo com o número seguinte.
 */
export function mesmaNota(dps, xml) {
  const de = (t, nome) => new RegExp(`<${nome}(?:\\s[^>]*)?>([^<]*)</${nome}>`).exec(t)?.[1] ?? '';
  const infDps = (t) => /<infDPS[\s>][\s\S]*?<\/infDPS>/.exec(t)?.[0] || '';
  const a = infDps(dps) || dps; const b = infDps(xml) || xml;
  const toma = (t) => { const m = /<toma>([\s\S]*?)<\/toma>/.exec(t); return m ? (de(m[1], 'CPF') || de(m[1], 'CNPJ')) : ''; };
  const id = (t) => /<infDPS[^>]*\sId="([^"]+)"/.exec(t)?.[1] || '';
  const hora = (t) => { const h = de(t, 'dhEmi'); return h ? Date.parse(h) : ''; };
  if (de(a, 'vServ') === '' || Number(de(a, 'vServ')) !== Number(de(b, 'vServ')) || toma(a) !== toma(b)) return false;
  if (id(a) && id(b) && id(a) !== id(b)) return false;
  if (hora(a) !== hora(b)) return false;
  return ['nDPS', 'serie', 'dCompet', 'dVencOrig', 'cIntContrib'].every((t) => de(a, t) === de(b, t));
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
/**
 * A nota feita para esta DPS, se houver (consulta pelo Id da DPS). Devolve { achou: true, resultado } (a nota, ou a recusa
 * NUMERO_USADO se o número era de outra nota), { achou: false } (o governo diz que a DPS não virou nota) ou { incerto: true }.
 */
function notaDaDps(dps, idDps, cert, api, chamar, alertas) {
  let r;
  try { r = chamar(cert, { url: `${api.sefin}/dps/${idDps}` }); } catch { return { incerto: true }; }
  const c = lerResposta(r);
  const chave = c.chaveAcesso || c.chave_acesso;
  if (naoAchou(r)) return { achou: false };
  if (r.status !== 200 || !chave) return { incerto: true };
  let n; let rn;
  try { rn = chamar(cert, { url: `${api.sefin}/nfse/${chave}` }); n = lerResposta(rn); } catch { return { incerto: true }; }
  if (rn.status !== 200 || !n.nfseXmlGZipB64) return { incerto: true };
  const xml = deGzipB64(n.nfseXmlGZipB64);
  if (!mesmaNota(dps, xml)) {
    return { achou: true, resultado: { ok: false, numero_usado: true, erros: [{ codigo: 'NUMERO_USADO', descricao: 'O número desta DPS já foi usado em outra nota no governo. O sistema vai usar o próximo número: peça a nota de novo.', complemento: `Nota já existente: ${String(chave)}` }], alertas } };
  }
  return { achou: true, resultado: { ok: true, chave_acesso: String(chave), id_dps: idDps, ...dadosDaNota(xml), xml_b64: Buffer.from(xml, 'utf8').toString('base64'), pdf_b64: buscarPdf(cert, api, chave, chamar), alertas, ja_existia: true } };
}

/**
 * Emite: assina a DPS e manda. Devolve o resultado para a nuvem: { ok, chave_acesso, numero, id_dps, data, xml_b64, pdf_b64,
 * alertas }, { ok: false, erros, alertas } (recusa certa) ou { ok: false, incerto: true, mensagem } (sem resposta certa: a
 * mesma DPS vai de novo na próxima tentativa). Exceção ao falar com o governo = sem resposta certa (quem chama trata);
 * exceção ao assinar vem com `antesDeMandar`. ``p.talvez``: uma tentativa anterior pode ter virado nota.
 */
export function emitir(p, dps, cert, { assinar = assinarXml, chamar = chamarComCertificado } = {}) {
  const api = API[p.ambiente];
  let assinada;
  try { assinada = assinar(dps, { pfx: cert.pfx, senha: cert.senha, elemento: 'infDPS' }); } catch (e) { throw antesDeMandar(e); }
  const idDps = /<infDPS[^>]*\sId="(DPS\d{42})"/.exec(assinada)?.[1] || p.id_dps;
  const r = chamar(cert, { metodo: 'POST', url: `${api.sefin}/nfse`, corpo: JSON.stringify({ dpsXmlGZipB64: gzipB64(assinada) }) });
  const d = lerResposta(r);
  const alertas = mensagensDoGoverno(d.alertas);
  if (r.status >= 200 && r.status < 300 && d.chaveAcesso && d.nfseXmlGZipB64) {
    const xml = deGzipB64(d.nfseXmlGZipB64);
    return { ok: true, chave_acesso: String(d.chaveAcesso), id_dps: d.idDps || idDps, ...dadosDaNota(xml), data: d.dataHoraProcessamento || dadosDaNota(xml).data,
      xml_b64: Buffer.from(xml, 'utf8').toString('base64'), pdf_b64: buscarPdf(cert, api, d.chaveAcesso, chamar), alertas };
  }
  if (!recusaCerta(r, d)) return semCerteza(`o governo não deu uma resposta certa (código ${r.status}); o programa confere e manda a mesma nota de novo daqui a pouco`, alertas);
  const erros = mensagensDoGoverno(d.erros || d.erro);
  // repetida (a resposta anterior se perdeu), ou recusa depois de uma tentativa sem resposta: busca a nota pelo Id da DPS
  if (idDps && (ehRepetida(erros) || p.talvez)) {
    const x = notaDaDps(dps, idDps, cert, api, chamar, alertas);
    if (x.achou) return x.resultado;
    if (x.incerto || ehRepetida(erros)) return semCerteza('o governo diz que esta DPS já foi recebida, mas a consulta da nota não respondeu; o programa tenta de novo daqui a pouco', alertas);
  }
  return { ok: false, erros, alertas };
}

/** Cancelamento já registrado no governo? (consulta o evento 101101 da nota) { achou, xml } ou { achou: false } ou { incerto }. */
function eventoDeCancelamento(p, cert, api, chamar) {
  let r;
  try { r = chamar(cert, { url: `${api.sefin}/nfse/${p.chave_acesso}/eventos/101101/1` }); } catch { return { incerto: true }; }
  const d = lerResposta(r);
  const evento = d.eventoXmlGZipB64 || d.eventoXmlGzipB64;
  if (r.status === 200 && evento) return { achou: true, xml: deGzipB64(evento), data: d.dataHoraProcessamento || '' };
  if (naoAchou(r)) return { achou: false };
  return { incerto: true };
}

/**
 * Cancela: assina o pedido de evento e manda. Devolve { ok, chave_acesso, xml_b64 (o evento), alertas }, { ok: false, erros }
 * (recusa certa) ou { ok: false, incerto: true, mensagem }. A recusa "já cancelada", ou depois de uma tentativa sem resposta,
 * só vale depois de consultar o evento: se o cancelamento está lá, a resposta é "cancelada".
 */
export function cancelar(p, pedido, cert, { assinar = assinarXml, chamar = chamarComCertificado } = {}) {
  const api = API[p.ambiente];
  let assinado;
  try { assinado = assinar(pedido, { pfx: cert.pfx, senha: cert.senha, elemento: 'infPedReg' }); } catch (e) { throw antesDeMandar(e); }
  const r = chamar(cert, { metodo: 'POST', url: `${api.sefin}/nfse/${p.chave_acesso}/eventos`, corpo: JSON.stringify({ pedidoRegistroEventoXmlGZipB64: gzipB64(assinado) }) });
  const d = lerResposta(r);
  const alertas = mensagensDoGoverno(d.alertas);
  const evento = d.eventoXmlGZipB64 || d.eventoXmlGzipB64;
  if (r.status >= 200 && r.status < 300 && evento) {
    return { ok: true, chave_acesso: p.chave_acesso, xml_b64: Buffer.from(deGzipB64(evento), 'utf8').toString('base64'), data: d.dataHoraProcessamento || '', alertas };
  }
  if (!recusaCerta(r, d)) return semCerteza(`o governo não deu uma resposta certa ao cancelamento (código ${r.status}); o programa confere e tenta de novo daqui a pouco`, alertas);
  const erros = mensagensDoGoverno(d.erros || d.erro);
  const jaCancelada = erros.some((e) => /cancelad|j[áa] (foi )?registrad|evento j[áa]|E0840|E1235/i.test(`${e.codigo} ${e.descricao}`));
  if (jaCancelada || p.talvez) {
    const x = eventoDeCancelamento(p, cert, api, chamar);
    if (x.achou) return { ok: true, chave_acesso: p.chave_acesso, xml_b64: Buffer.from(x.xml, 'utf8').toString('base64'), data: x.data, alertas, ja_existia: true };
    if (x.incerto) return semCerteza('o governo recusou o cancelamento, mas a consulta do cancelamento não respondeu; o programa tenta de novo daqui a pouco', alertas);
  }
  return { ok: false, erros, alertas };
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
    // `incerto`: depois de mandar ao governo, sem resposta certa (a nota pode ter sido feita): a nuvem guarda o pedido e a mesma
    // DPS vai de novo; antes de mandar (certificado vencido, pedido que não confere), o erro é certo
    let incerto = false;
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
      } catch (e) {
        if (e && e.antesDeMandar) throw e;
        incerto = true;
        throw new Error(`não consegui falar com o governo (${String(e.message).replace(/^O Windows não conseguiu usar o certificado \((.*)\)\.$/, '$1')}); o programa confere e manda a mesma nota de novo daqui a pouco`);
      }
      if (resultado && resultado.incerto) { incerto = true; throw new Error(resultado.mensagem || 'o governo não deu uma resposta certa'); }
      // daqui em diante o governo respondeu: se a nuvem não receber, nunca é "erro" (a próxima tentativa acha a nota pela DPS)
      incerto = true;
      const v = await pedir(`${base}/${p.id}/resultado`, { method: 'PUT', body: JSON.stringify(resultado), headers: { 'Content-Type': 'application/json' } });
      if (v.status === 409) continue;
      if (!v.ok) { const d = await v.json().catch(() => ({})); throw new Error(d.erro || `a nuvem recusou a resposta (${v.status})`); }
      out.feitos += 1;
      if (!resultado.ok) out.erros.push(`${p.titulo}: recusada pelo governo (${resultado.erros.map((e) => e.codigo || e.descricao).join(', ')})`);
    } catch (e) {
      out.erros.push(`${p.titulo}: ${e.message}`);
      try { await pedir(`${base}/${p.id}/erro`, { method: 'POST', body: JSON.stringify({ mensagem: e.message, incerto }), headers: { 'Content-Type': 'application/json' } }); } catch { /* sem internet: o pedido continua na fila e a nuvem marca a dúvida quando o PC buscar de novo */ }
    }
  }
  return out;
}
