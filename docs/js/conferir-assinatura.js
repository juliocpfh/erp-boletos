// Conferência da assinatura digital antes de mandar o PDF ao inquilino (pacote 100mil, melhoria 66, 07/12/2026). O Worker não
// consegue conferir a assinatura (CMS) no tempo dele; o site confere aqui, com o WebCrypto do navegador, sem biblioteca:
//   1. o /ByteRange cobre o arquivo inteiro, menos o espaço da assinatura (nada foi acrescentado depois de assinar);
//   2. a assinatura (CMS, adbe.pkcs7.detached) é matematicamente válida: o resumo SHA-256 do arquivo bate com o assinado e a
//      chave do certificado que vem dentro confere a assinatura;
//   3. o certificado é de uma empresa do cadastro (CNPJ) e estava na validade quando assinou;
//   4. o certificado é o que o administrador confirmou em Empresas (`certificados_assinatura` na raiz, pela impressão digital
//      SHA-256): um certificado feito em casa com o mesmo CNPJ não passa. Sem nenhum confirmado para o CNPJ, passa pelos três
//      primeiros e a caixa do certificado pede a confirmação.
// Puro (sem tela nem banco): roda no navegador e no Node (tests/conferir-assinatura.test.mjs).

const OID = {
  signedData: '1.2.840.113549.1.7.2', messageDigest: '1.2.840.113549.1.9.4', signingTime: '1.2.840.113549.1.9.5',
  cn: '2.5.4.3', cnpjIcp: '2.16.76.1.3.3',
};
const HASHES = { '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512' };
// rsaEncryption e sha256/384/512WithRSAEncryption (PKCS#1 v1.5, o que o programa do PC usa)
const ASSINATURAS_RSA = ['1.2.840.113549.1.1.1', '1.2.840.113549.1.1.11', '1.2.840.113549.1.1.12', '1.2.840.113549.1.1.13'];

class ErroDer extends Error {}

/** Um elemento DER em `pos`: { tag, ini (começo do conteúdo), fim, cab (começo do elemento) }. */
function ler(b, pos, limite = b.length) {
  if (pos + 2 > limite) throw new ErroDer('fim inesperado');
  const tag = b[pos]; let len = b[pos + 1]; let p = pos + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 4) throw new ErroDer('tamanho inválido');
    len = 0;
    for (let i = 0; i < n; i += 1) len = len * 256 + b[p + i];
    p += n;
  }
  if (p + len > limite) throw new ErroDer('elemento maior que o arquivo');
  return { tag, ini: p, fim: p + len, cab: pos };
}
const filhos = (b, no) => { const out = []; let p = no.ini; while (p < no.fim) { const f = ler(b, p, no.fim); out.push(f); p = f.fim; } return out; };
const bytesDe = (b, no) => b.subarray(no.cab, no.fim);
const conteudo = (b, no) => b.subarray(no.ini, no.fim);
function oid(b, no) {
  const v = conteudo(b, no);
  const partes = [Math.floor(v[0] / 40), v[0] % 40];
  let n = 0;
  for (let i = 1; i < v.length; i += 1) { n = n * 128 + (v[i] & 0x7f); if (!(v[i] & 0x80)) { partes.push(n); n = 0; } }
  return partes.join('.');
}
const latin1 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return s; };
const utf8 = (u8) => new TextDecoder().decode(u8);
const hex = (u8) => [...u8].map((x) => x.toString(16).padStart(2, '0')).join('');
const iguais = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const resumo = async (alg, dados) => new Uint8Array(await globalThis.crypto.subtle.digest(alg, dados));

/** UTCTime (AAMMDDhhmmssZ) ou GeneralizedTime (AAAAMMDDhhmmssZ) → ms. */
function tempo(b, no) {
  const t = latin1(conteudo(b, no));
  const m = no.tag === 0x17 ? /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?Z$/.exec(t) : /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?(?:\.\d+)?Z$/.exec(t);
  if (!m) throw new ErroDer('data do certificado inválida');
  const ano = no.tag === 0x17 ? (Number(m[1]) < 50 ? 2000 : 1900) + Number(m[1]) : Number(m[1]);
  return Date.UTC(ano, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
}

/** O CN de um Name (SEQUENCE de SET de SEQUENCE { OID, valor }). */
function nomeComum(b, nome) {
  for (const rdn of filhos(b, nome)) for (const at of filhos(b, rdn)) {
    const [o, v] = filhos(b, at);
    if (o && v && oid(b, o) === OID.cn) return v.tag === 0x1e ? latin1(conteudo(b, v)).replace(/\0/g, '') : utf8(conteudo(b, v));
  }
  return '';
}

/** O que interessa de um certificado X.509 (DER). */
function lerCertificado(b, no) {
  const [tbs] = filhos(b, no);
  const campos = filhos(b, tbs);
  let i = 0;
  if (campos[0].tag === 0xa0) i = 1; // versão
  const serial = campos[i]; const emissor = campos[i + 2]; const validade = campos[i + 3]; const sujeito = campos[i + 4]; const spki = campos[i + 5];
  const [antes, depois] = filhos(b, validade);
  const cn = nomeComum(b, sujeito);
  // CNPJ: no CN do e-CNPJ ("RAZAO SOCIAL:11222333000181") ou no campo da ICP-Brasil (OID 2.16.76.1.3.3) do nome alternativo
  let cnpj = (/:(\d{14})\s*$/.exec(cn) || [])[1] || '';
  if (!cnpj) {
    const der = latin1(bytesDe(b, tbs));
    const marca = '\x06\x05\x60\x4c\x01\x03\x03';
    const k = der.indexOf(marca);
    if (k >= 0) cnpj = (/(\d{14})/.exec(der.slice(k + marca.length, k + marca.length + 40)) || [])[1] || '';
  }
  return {
    der: bytesDe(b, no), serial: conteudo(b, serial), emissorDer: bytesDe(b, emissor), emissor: nomeComum(b, emissor),
    nome: cn.replace(/:\d{14}\s*$/, '').trim(), cnpj, desde: tempo(b, antes), ate: tempo(b, depois), spki: bytesDe(b, spki),
  };
}

/** Lê a última assinatura do PDF: { cobertos (os bytes assinados), cms } ou lança com o motivo. */
function assinaturaDoPdf(pdf) {
  const texto = latin1(pdf);
  const todos = [...texto.matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g)];
  if (!todos.length) throw new ErroDer('o PDF não tem assinatura digital');
  const [a, b, c, d] = todos.at(-1).slice(1).map(Number);
  if (a !== 0 || b <= 0 || c <= b || c + d !== pdf.length) throw new ErroDer('a assinatura não cobre o arquivo inteiro (algo foi acrescentado depois de assinar)');
  if (texto[b] !== '<' || texto[c - 1] !== '>' || !/^[0-9a-fA-F]*$/.test(texto.slice(b + 1, c - 1))) throw new ErroDer('o espaço da assinatura no PDF não está no formato esperado');
  const h = texto.slice(b + 1, c - 1);
  const cms = new Uint8Array(h.length / 2);
  for (let i = 0; i < cms.length; i += 1) cms[i] = parseInt(h.substr(i * 2, 2), 16);
  const cobertos = new Uint8Array(b + d);
  cobertos.set(pdf.subarray(0, b), 0); cobertos.set(pdf.subarray(c, c + d), b);
  return { cobertos, cms };
}

/**
 * Confere a assinatura do PDF (bytes). `quando`: ms em que foi assinado (sem o horário dentro da assinatura; ex.: assinado_em da
 * fila). Devolve { ok: true, nome, cnpj, impressao (SHA-256 do certificado, hex), validade ('AAAA-MM-DD'), emissor } ou
 * { ok: false, motivo }. Nunca lança.
 */
export async function conferirPdfAssinado(pdf, { quando = Date.now() } = {}) {
  try {
    const bytes = pdf instanceof Uint8Array ? pdf : new Uint8Array(pdf);
    const { cobertos, cms } = assinaturaDoPdf(bytes);
    const raiz = ler(cms, 0);
    const [tipo, envelope] = filhos(cms, raiz);
    if (!tipo || oid(cms, tipo) !== OID.signedData || !envelope) throw new ErroDer('a assinatura não é do tipo esperado (CMS)');
    const sd = filhos(cms, filhos(cms, envelope)[0]);
    const certs = sd.filter((x) => x.tag === 0xa0).flatMap((x) => filhos(cms, x)).filter((x) => x.tag === 0x30).map((x) => lerCertificado(cms, x));
    const infos = filhos(cms, sd.at(-1));
    if (sd.at(-1).tag !== 0x31 || infos.length !== 1) throw new ErroDer('a assinatura precisa ter um só assinante');
    const si = filhos(cms, infos[0]);
    // sid (emissor + número de série), digestAlgorithm, [0] signedAttrs, signatureAlgorithm, signature
    const emissorSerial = si[1].tag === 0x30 ? filhos(cms, si[1]) : null; // sem ele (identificador da chave): o 1º certificado
    const alg = HASHES[oid(cms, filhos(cms, si[2])[0])];
    if (!alg) throw new ErroDer('o resumo da assinatura não é SHA-256/384/512');
    const atributos = si[3];
    if (!atributos || atributos.tag !== 0xa0) throw new ErroDer('a assinatura não tem os atributos assinados');
    const algAss = oid(cms, filhos(cms, si[4])[0]);
    if (!ASSINATURAS_RSA.includes(algAss)) throw new ErroDer('tipo de assinatura que o sistema não confere (só RSA)');
    const valor = conteudo(cms, si[5]);
    let digest = null; let assinadoEm = null;
    for (const at of filhos(cms, atributos)) {
      const [o, conj] = filhos(cms, at);
      const v = filhos(cms, conj)[0];
      if (oid(cms, o) === OID.messageDigest) digest = conteudo(cms, v);
      if (oid(cms, o) === OID.signingTime) assinadoEm = tempo(cms, v);
    }
    if (!digest) throw new ErroDer('a assinatura não tem o resumo do documento');
    if (!iguais(await resumo(alg, cobertos), digest)) throw new ErroDer('o documento foi mudado depois de assinado (o resumo não confere)');
    const cert = emissorSerial
      ? certs.find((c) => iguais(c.emissorDer, bytesDe(cms, emissorSerial[0])) && iguais(c.serial, conteudo(cms, emissorSerial[1])))
      : certs[0];
    if (!cert) throw new ErroDer('o certificado de quem assinou não veio junto');
    const assinados = new Uint8Array(bytesDe(cms, atributos)); assinados[0] = 0x31; // a assinatura é do SET OF (tag trocada)
    const chave = await globalThis.crypto.subtle.importKey('spki', cert.spki, { name: 'RSASSA-PKCS1-v1_5', hash: alg }, false, ['verify']);
    if (!(await globalThis.crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, valor, assinados))) throw new ErroDer('a assinatura não confere com o certificado (assinatura falsa ou estragada)');
    const em = assinadoEm || quando;
    if (em < cert.desde - 300000 || em > cert.ate) throw new ErroDer(`o certificado não estava na validade quando assinou (válido até ${new Date(cert.ate).toISOString().slice(0, 10).split('-').reverse().join('/')})`);
    return { ok: true, nome: cert.nome, cnpj: cert.cnpj, impressao: hex(await resumo('SHA-256', cert.der)), validade: new Date(cert.ate).toISOString().slice(0, 10), emissor: cert.emissor };
  } catch (e) {
    return { ok: false, motivo: e instanceof ErroDer ? e.message : `não deu para ler a assinatura (${e.message})` };
  }
}

const soNumeros = (v) => String(v || '').replace(/\D/g, '');

/**
 * A regra do sistema sobre o resultado da conferência (puro). `cnpjs`: das empresas do cadastro; `certificados`: os confirmados
 * pelo administrador ([{ cnpj, impressao }]). Devolve { ok, motivo, novo } (novo: certificado válido ainda não confirmado).
 * Ex.: assinatura válida, CNPJ da ANK, impressão diferente da confirmada → { ok: false, motivo: 'certificado novo…' }.
 */
export function aceitarAssinatura(r, { cnpjs = [], certificados = [] } = {}) {
  if (!r || !r.ok) return { ok: false, motivo: `O PDF devolvido pelo PC não tem uma assinatura digital válida: ${r ? r.motivo : 'sem conferência'}.` };
  const daEmpresa = cnpjs.map(soNumeros).filter(Boolean);
  if (daEmpresa.length && !daEmpresa.includes(soNumeros(r.cnpj))) return { ok: false, motivo: `O PDF foi assinado com um certificado que não é de uma empresa do cadastro (${r.nome}${r.cnpj ? `, CNPJ ${r.cnpj}` : ''}).` };
  const doCnpj = certificados.filter((c) => soNumeros(c.cnpj) === soNumeros(r.cnpj));
  if (doCnpj.length && !doCnpj.some((c) => c.impressao === r.impressao)) {
    return { ok: false, novo: true, motivo: `O PDF foi assinado com um certificado de ${r.nome} que o administrador ainda não confirmou (válido até ${r.validade.split('-').reverse().join('/')}). Se é o certificado novo da empresa, o administrador confirma em Sistema → Empresas → Certificado digital.` };
  }
  return { ok: true, motivo: '', novo: !doCnpj.length };
}
