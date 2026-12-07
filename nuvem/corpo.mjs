// Leitura do corpo dos pedidos, num lugar só (pacote 100mil, melhoria 69, 07/12/2026): todo módulo da nuvem lê o corpo por
// aqui, aos pedaços e com limite. Um pedido grande demais para de ser lido na hora, mesmo sem o Content-Length ou com ele
// mentindo (antes, contatos e termo da reserva liam tudo e só depois conferiam o tamanho: 40 MB sem Content-Length iam inteiros
// para a memória do Worker, que tem 128 MB). tests/seguranca-nuvem.test.mjs barra ler o corpo inteiro direto do pedido
// (text, json, arrayBuffer, formData, blob) em nuvem/*.mjs (fora o cofre, que só recebe do próprio Worker).

/**
 * Corpo do pedido lido aos pedaços, contando os bytes: passou do máximo, para de ler na hora (o Content-Length pode faltar
 * ou mentir). Devolve o ArrayBuffer, ou null se passou. Com o tamanho declarado, a memória é reservada uma vez só.
 */
export async function lerAteLimite(request, maximo) {
  const declarado = Number(request.headers.get('Content-Length') || 0);
  if (declarado > maximo) return null;
  if (!request.body) return new ArrayBuffer(0);
  const leitor = request.body.getReader();
  let alvo = declarado > 0 ? new Uint8Array(declarado) : null; // caminho comum: tudo cabe aqui
  const partes = []; let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    if (total + value.byteLength > maximo) { try { await leitor.cancel(); } catch { /* já fechado */ } return null; }
    if (alvo && total + value.byteLength <= alvo.byteLength) alvo.set(value, total);
    else {
      if (alvo) { partes.push(alvo.slice(0, total)); alvo = null; } // veio mais do que o declarado: junta no fim
      partes.push(value);
    }
    total += value.byteLength;
  }
  if (alvo) return total === alvo.byteLength ? alvo.buffer : alvo.slice(0, total).buffer;
  const junto = new Uint8Array(total); let pos = 0;
  for (const p of partes) { junto.set(p, pos); pos += p.byteLength; }
  return junto.buffer;
}

/**
 * JSON do corpo, com limite. `erro(status, mensagem)` monta o erro de cada módulo (ErroFicha, ErroContatos…). Corpo vazio = {}
 * quando `vazio` é verdadeiro (o padrão), senão "Pedido inválido.".
 * Ex.: lerJsonLimitado(request, 8 * 1024, (s, m) => new ErroContatos(s, m)).
 */
export async function lerJsonLimitado(request, maximo, erro, { vazio = true, grande = 'Pedido grande demais.' } = {}) {
  const corpo = await lerAteLimite(request, maximo);
  if (!corpo) throw erro(413, grande);
  const t = new TextDecoder().decode(corpo);
  if (!t && vazio) return {};
  try { return JSON.parse(t); } catch { throw erro(400, 'Pedido inválido.'); }
}
