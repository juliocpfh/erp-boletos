// NFS-e nacional no programa do PC, a parte do Windows (decisão do dono de 06/12/2026: o sistema emite a nota ligado direto ao
// governo, com o certificado A1 de cada empresa guardado só neste computador). Duas coisas, pelo PowerShell/.NET, sem biblioteca:
// - assinarXml: assinatura XML (XMLDSig "enveloped") do elemento com Id (a infDPS da nota, a infPedReg do cancelamento), com a
//   certificado em X509Data, como pede o leiaute nacional (RSA-SHA1, C14N);
// - chamarComCertificado: um pedido HTTPS com o certificado do cliente (mTLS), que é como a API nacional sabe quem é a empresa.
// O .pfx e a senha vão pela entrada padrão (nunca na linha de comando) e tudo volta em base64 (o PowerShell 5.1 usa a página 850).
import { jsonAscii, powershell, PS_CERTIFICADO } from './assinar-pdf.mjs';

export const ASSINATURA = {
  sha256: { metodo: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256', digest: 'http://www.w3.org/2001/04/xmlenc#sha256' },
  sha1: { metodo: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1', digest: 'http://www.w3.org/2000/09/xmldsig#sha1' },
};
const TEMPO_GOVERNO = 90000; // o governo pode demorar; o PowerShell não pode prender o programa para sempre

const pfxB64 = (pfx) => (Buffer.isBuffer(pfx) ? pfx.toString('base64') : pfx);

/**
 * Assina o XML: a Signature entra como último filho do elemento-raiz (irmã do elemento assinado), referência "#Id",
 * transformações enveloped + C14N, o certificado em KeyInfo/X509Data. ``elemento``: nome local do elemento com o Id
 * (ex.: 'infDPS'). ``algoritmo``: 'sha1' (padrão: é o que o manual da NFS-e nacional pede, como na NF-e) ou 'sha256'. Devolve o XML assinado (texto, UTF-8, sem a declaração).
 */
export function assinarXml(xml, { pfx, senha, elemento, algoritmo = 'sha1' }) {
  const alg = ASSINATURA[algoritmo];
  if (!alg) throw new Error(`Algoritmo de assinatura desconhecido: ${algoritmo}`);
  const b64 = powershell(`${PS_CERTIFICADO}
$xml = New-Object System.Xml.XmlDocument; $xml.PreserveWhitespace = $true;
$xml.LoadXml([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($j.xml)));
$alvo = @($xml.GetElementsByTagName($j.elemento, '*') | Where-Object { $_.LocalName -eq $j.elemento })[0];
if (-not $alvo) { $alvo = @($xml.SelectNodes("//*[local-name()='" + $j.elemento + "']"))[0] };
if (-not $alvo) { throw 'elemento a assinar nao encontrado' };
$id = $alvo.GetAttribute('Id'); if (-not $id) { throw 'elemento sem Id' };
$sx = New-Object System.Security.Cryptography.Xml.SignedXml($xml);
$sx.SigningKey = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert);
$sx.SignedInfo.CanonicalizationMethod = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';
$sx.SignedInfo.SignatureMethod = $j.metodo;
$ref = New-Object System.Security.Cryptography.Xml.Reference(('#' + $id));
$ref.AddTransform((New-Object System.Security.Cryptography.Xml.XmlDsigEnvelopedSignatureTransform));
$ref.AddTransform((New-Object System.Security.Cryptography.Xml.XmlDsigC14NTransform));
$ref.DigestMethod = $j.digest;
$sx.AddReference($ref);
$ki = New-Object System.Security.Cryptography.Xml.KeyInfo;
$ki.AddClause((New-Object System.Security.Cryptography.Xml.KeyInfoX509Data($cert)));
$sx.KeyInfo = $ki;
$sx.ComputeSignature();
[void]$alvo.ParentNode.AppendChild($xml.ImportNode($sx.GetXml(), $true));
$conf = New-Object System.Security.Cryptography.Xml.SignedXml($xml);
$conf.LoadXml(@($xml.GetElementsByTagName('Signature', 'http://www.w3.org/2000/09/xmldsig#'))[0]);
if (-not $conf.CheckSignature($cert, $true)) { throw 'a assinatura feita nao confere' };
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($xml.DocumentElement.OuterXml))`,
  jsonAscii({ pfx: pfxB64(pfx), senha, xml: Buffer.from(xml, 'utf8').toString('base64'), elemento, metodo: alg.metodo, digest: alg.digest }));
  return Buffer.from(b64, 'base64').toString('utf8');
}

/**
 * Um pedido HTTPS com o certificado do cliente (TLS 1.2). ``corpo``: Buffer ou texto (JSON) ou null. Devolve { status, tipo,
 * corpo (Buffer) } também nas respostas de erro (4xx/5xx), para quem chamou ler a mensagem do governo; sem resposta (rede, TLS),
 * lança erro. ``aceitar``: o cabeçalho Accept. ``pino``: só nos testes, a impressão digital do certificado de um servidor de teste
 * (sem ela, vale a conferência normal do Windows, a de sempre para o site do governo).
 */
export function chamarComCertificado({ pfx, senha }, { metodo = 'GET', url, corpo = null, tipo = 'application/json', aceitar = 'application/json', pino = '' }) {
  if (!/^https?:\/\//.test(String(url || ''))) throw new Error('Endereço do pedido inválido.');
  const saida = powershell(`${PS_CERTIFICADO}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12;
$req = [System.Net.HttpWebRequest]::Create($j.url); $req.Method = $j.metodo; $req.Timeout = 80000; $req.ReadWriteTimeout = 80000;
$req.Accept = $j.aceitar; $req.UserAgent = 'AdministracaoDeImoveis-PC'; [void]$req.ClientCertificates.Add($cert);
if ($j.pino) { Add-Type -TypeDefinition 'public static class PinoDoTeste { public static string P; public static bool Ok(object s, System.Security.Cryptography.X509Certificates.X509Certificate c, System.Security.Cryptography.X509Certificates.X509Chain ch, System.Net.Security.SslPolicyErrors e) { return c != null && new System.Security.Cryptography.X509Certificates.X509Certificate2(c).Thumbprint == P; } }'; [PinoDoTeste]::P = $j.pino; $req.ServerCertificateValidationCallback = [System.Delegate]::CreateDelegate([System.Net.Security.RemoteCertificateValidationCallback], [PinoDoTeste].GetMethod('Ok')) };
if ($j.corpo) { $b = [Convert]::FromBase64String($j.corpo); $req.ContentType = $j.tipo; $req.ContentLength = $b.Length; $s = $req.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close() };
$resp = $null;
try { $resp = $req.GetResponse() } catch { $ex = $_.Exception; while ($ex -and -not ($ex -is [System.Net.WebException])) { $ex = $ex.InnerException }; if ($ex -and $ex.Response) { $resp = $ex.Response } else { throw } };
$ms = New-Object IO.MemoryStream; $st = $resp.GetResponseStream(); if ($st) { $st.CopyTo($ms) };
$r = [pscustomobject]@{ status = [int]$resp.StatusCode; tipo = [string]$resp.ContentType; corpo = [Convert]::ToBase64String($ms.ToArray()) } | ConvertTo-Json -Compress;
$resp.Close(); [Console]::Out.Write($r)`,
  jsonAscii({ pfx: pfxB64(pfx), senha, url, metodo, tipo, aceitar, pino, corpo: corpo == null ? '' : Buffer.from(corpo).toString('base64') }), { tempo: TEMPO_GOVERNO });
  const r = JSON.parse(saida);
  return { status: r.status, tipo: r.tipo || '', corpo: Buffer.from(r.corpo || '', 'base64') };
}
