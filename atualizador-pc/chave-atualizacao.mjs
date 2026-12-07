// Parte PÚBLICA da chave que assina o aviso de versão nova do programa do PC (melhoria 59, 07/12/2026). O programa instalado
// só troca de versão se o programa-pc.json vier assinado pela parte privada, que fica SÓ no segredo PROGRAMA_PC_CHAVE do GitHub
// Actions (programa-pc.yml): quem invadisse a conta do GitHub e trocasse o .exe e o aviso na release não teria a assinatura.
// Vazia = ainda não ligada: o programa se atualiza como antes (só pelo SHA-256 do aviso). Quem preenche é
// `node tools/chave-programa-pc.mjs` (o dono roda uma vez; passo a passo no próprio script). Nunca ponha a parte privada aqui.
export const CHAVE_PUBLICA_ATUALIZACAO = '';
