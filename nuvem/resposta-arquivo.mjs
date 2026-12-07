// Resposta de arquivo, num lugar só (pacote 100mil, melhoria 67, 07/12/2026): todo arquivo que a nuvem devolve (anexos,
// filas da assinatura e da NFS-e, PDF da ficha, versão PC, ícone) sai com os mesmos cabeçalhos de proteção:
//   - Content-Security-Policy "sandbox": se o arquivo for aberto como página (XML com XHTML, HTML disfarçado), nenhum script
//     roda com o login de quem abriu;
//   - X-Content-Type-Options "nosniff": o navegador não adivinha outro tipo;
//   - Content-Disposition: "attachment" (só baixa) por padrão; "inline" só quando pedido (`abrir`: PDF e imagens dos anexos,
//     que o sistema mostra na tela; a sandbox continua valendo);
//   - Cache-Control "no-store" por padrão (documentos pessoais).
// tests/seguranca-nuvem.test.mjs barra `new Response(` com corpo de arquivo fora deste módulo (rota nova que devolva arquivo
// passa por aqui).

export const CSP_ARQUIVO = "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'";

/** Nome para o cabeçalho, sem aspas nem barra (o nome completo, com acento, vai no filename*). */
const nomeSimples = (nome) => String(nome || 'arquivo').replace(/[^\w .-]/g, '_').slice(0, 150) || 'arquivo';

/**
 * Resposta com o arquivo. `corpo`: o body do R2, bytes ou texto (null no HEAD e no 304). Opções: `tipo` (Content-Type; padrão
 * application/octet-stream), `nome`, `abrir` (inline), `cache`, `status` e `extras` (ETag, Content-Length, HSTS…).
 * Ex.: respostaDeArquivo(obj.body, { tipo: 'application/pdf', nome: 'recibo.pdf' }) → baixa "recibo.pdf", com sandbox.
 */
export function respostaDeArquivo(corpo, { tipo = 'application/octet-stream', nome = '', abrir = false, cache = 'no-store', status = 200, extras = {} } = {}) {
  const disposicao = `${abrir ? 'inline' : 'attachment'}; filename="${nomeSimples(nome)}"${nome ? `; filename*=UTF-8''${encodeURIComponent(String(nome))}` : ''}`;
  return new Response(corpo, {
    status,
    headers: {
      'Content-Type': tipo, 'Content-Disposition': disposicao, 'Cache-Control': cache,
      ...extras,
      // por último: nada de fora troca a proteção
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': CSP_ARQUIVO,
    },
  });
}
