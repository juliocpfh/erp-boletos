// Conferência da assinatura digital no site antes de mandar ao inquilino (pacote 100mil, melhoria 66): docs/js/conferir-assinatura.js.
// A assinatura de verdade é feita pelo programa do PC (atualizador-pc/assinar-pdf.mjs, PowerShell): só no Windows, com
// certificados de TESTE criados na memória (nunca o da empresa). As recusas que não precisam de assinatura rodam em qualquer sistema.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import * as A from '../atualizador-pc/assinar-pdf.mjs';
import { aceitarAssinatura, conferirPdfAssinado } from '../docs/js/conferir-assinatura.js';

function pdfDeTeste() {
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 595.28 841.89] >>',
    '<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources << >> >>',
    '<< /Length 0 >>\nstream\n\nendstream',
  ];
  let s = '%PDF-1.3\n';
  const off = [];
  objs.forEach((o, i) => { off.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = s.length;
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => `${String(o).padStart(10, '0')} 00000 n `).join('\n')}\ntrailer\n<< /Size ${objs.length + 1} /Root 1 0 R /ID [<aa> <aa>] >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(s, 'latin1');
}

/** Certificado de teste emitido por uma certificadora de TESTE (as duas na memória): o .pfx (base64) com a cadeia junto. */
function certificadoDeTeste(senha, cn = 'ANK TESTE LTDA:11222333000181') {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$X = 'System.Security.Cryptography.X509Certificates';
$rsaAc = [System.Security.Cryptography.RSA]::Create(2048);
$reqAc = New-Object "$X.CertificateRequest"('CN=AC TESTE DO SISTEMA, O=ICP-Brasil', $rsaAc, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1);
$reqAc.CertificateExtensions.Add((New-Object "$X.X509BasicConstraintsExtension"($true, $false, 0, $true)));
$ac = $reqAc.CreateSelfSigned([DateTimeOffset]::Now.AddDays(-2), [DateTimeOffset]::Now.AddYears(2));
$rsa = [System.Security.Cryptography.RSA]::Create(2048);
$req = New-Object "$X.CertificateRequest"('CN=${cn}, O=ICP-Brasil', $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1);
$c = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::CopyWithPrivateKey($req.Create($ac, [DateTimeOffset]::Now.AddDays(-1), [DateTimeOffset]::Now.AddYears(1), [byte[]](1,2,3,4,5,6,7,8)), $rsa);
$col = New-Object "$X.X509Certificate2Collection"; [void]$col.Add($c); [void]$col.Add((New-Object "$X.X509Certificate2"(,$ac.RawData)));
[Convert]::ToBase64String($col.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, '${senha}'))`], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
}

test('sem assinatura, com a assinatura de mentira do ataque (só as palavras) ou com algo depois dela: recusa e diz por quê', async () => {
  const original = pdfDeTeste();
  assert.match((await conferirPdfAssinado(original)).motivo, /não tem assinatura/);
  // o ataque da busca de 06/12 (A1): o original + um pedaço com "/ByteRange [" e "adbe.pkcs7.detached", sem assinatura de verdade
  const falso = Buffer.concat([original, Buffer.from('9 0 obj << /Type /Sig /SubFilter /adbe.pkcs7.detached /ByteRange [0 1 2 3] /Contents <00> >>\n%%EOF\n', 'latin1')]);
  const r = await conferirPdfAssinado(falso);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /não cobre o arquivo inteiro/);
  const t = original.length;
  const comEspaco = Buffer.concat([original, Buffer.from(`9 0 obj << /ByteRange [0 ${t} ${t + 6} 13] /Contents <3000>`, 'latin1')]);
  const fim = Buffer.from('>>\n%%EOF\n', 'latin1');
  const montado = Buffer.concat([comEspaco, fim]);
  assert.equal((await conferirPdfAssinado(montado)).ok, false, 'espaço da assinatura com lixo');
  assert.match(aceitarAssinatura(r).motivo, /não tem uma assinatura digital válida/);
});

test('regra do sistema: CNPJ do cadastro e certificado confirmado pelo administrador', () => {
  const r = { ok: true, nome: 'ANK TESTE LTDA', cnpj: '11222333000181', impressao: 'aa'.repeat(32), validade: '2027-01-02' };
  assert.deepEqual(aceitarAssinatura(r, { cnpjs: ['11.222.333/0001-81'] }), { ok: true, motivo: '', novo: true }, 'nenhum confirmado: passa e pede a confirmação');
  assert.equal(aceitarAssinatura(r, { cnpjs: ['11.222.333/0001-81'], certificados: [{ cnpj: '11.222.333/0001-81', impressao: 'aa'.repeat(32) }] }).novo, false);
  const outro = aceitarAssinatura(r, { cnpjs: ['11.222.333/0001-81'], certificados: [{ cnpj: '11.222.333/0001-81', impressao: 'bb'.repeat(32) }] });
  assert.equal(outro.ok, false);
  assert.match(outro.motivo, /ainda não confirmou \(válido até 02\/01\/2027\).*Sistema → Empresas/);
  assert.match(aceitarAssinatura({ ...r, cnpj: '99999999000191' }, { cnpjs: ['11.222.333/0001-81'] }).motivo, /não é de uma empresa do cadastro/);
});

const noWindows = process.platform === 'win32';

test('Windows: o PDF assinado pelo programa do PC confere; mexer num byte, acrescentar depois ou outro certificado não passa', { skip: !noWindows && 'só no Windows' }, async () => {
  const senha = 'senha-de-teste-789';
  const pfx = certificadoDeTeste(senha);
  const dados = A.dadosDoCertificado(pfx, senha);
  const assinado = A.assinarPdf(pdfDeTeste(), { pfx, senha, dados, selo: { documento: 'Recibo de teste' }, quando: new Date() });
  const r = await conferirPdfAssinado(assinado);
  assert.equal(r.ok, true, r.motivo);
  assert.equal(r.cnpj, '11222333000181');
  assert.equal(r.nome, 'ANK TESTE LTDA');
  assert.equal(r.emissor, 'AC TESTE DO SISTEMA');
  assert.match(r.impressao, /^[0-9a-f]{64}$/);
  assert.deepEqual(aceitarAssinatura(r, { cnpjs: ['11.222.333/0001-81'], certificados: [{ cnpj: '11.222.333/0001-81', impressao: r.impressao }] }), { ok: true, motivo: '', novo: false });
  // valor trocado dentro do documento assinado
  const texto = assinado.toString('latin1');
  const i = texto.indexOf('(ANK TESTE LTDA) Tj');
  const mexido = Buffer.from(assinado); mexido[i + 1] = 'X'.charCodeAt(0);
  assert.match((await conferirPdfAssinado(mexido)).motivo, /mudado depois de assinado/);
  // atualização incremental depois da assinatura (o ataque que troca "R$ 1.500" por "R$ 9.999" numa página)
  const depois = Buffer.concat([assinado, Buffer.from('3 0 obj << /Type /Page >> endobj\n%%EOF\n', 'latin1')]);
  assert.match((await conferirPdfAssinado(depois)).motivo, /não cobre o arquivo inteiro/);
  // outro certificado com o mesmo CNPJ (feito em casa): assinatura válida, mas não é o confirmado
  const pfx2 = certificadoDeTeste(senha);
  const r2 = await conferirPdfAssinado(A.assinarPdf(pdfDeTeste(), { pfx: pfx2, senha, dados: A.dadosDoCertificado(pfx2, senha), quando: new Date() }));
  assert.equal(r2.ok, true);
  assert.notEqual(r2.impressao, r.impressao);
  assert.equal(aceitarAssinatura(r2, { cnpjs: ['11222333000181'], certificados: [{ cnpj: '11222333000181', impressao: r.impressao }] }).ok, false);
  // a validade é conferida na hora da assinatura (que vem dentro dela): mandar de novo daqui a 3 anos, com o certificado já
  // vencido, continua valendo (o documento foi assinado quando ele valia)
  assert.equal((await conferirPdfAssinado(assinado, { quando: Date.now() + 3 * 365 * 86400000 })).ok, true);
});
