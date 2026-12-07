// Assina o aviso de versão nova do programa do PC (programa-pc.json) com a chave privada do segredo PROGRAMA_PC_CHAVE do GitHub
// Actions (melhoria 59, 07/12/2026). Usado por tools/gerar-exe.mjs; a conferência fica em atualizador-pc/se-atualizar.mjs.
// A chave privada vem só da variável de ambiente (nunca de um arquivo do repositório). Regras, para nunca deixar os PCs presos:
// - sem chave pública no programa (atualizador-pc/chave-atualizacao.mjs vazia): o aviso sai como antes (assina se houver o segredo);
// - com chave pública e sem o segredo: no GitHub, para a geração (um aviso sem assinatura seria recusado por todos os PCs);
//   no computador, só avisa (o .exe local não é publicado);
// - segredo que não é o par da chave pública: para sempre (os PCs recusariam a assinatura).
import crypto from 'node:crypto';
import { CHAVE_PUBLICA_ATUALIZACAO } from '../atualizador-pc/chave-atualizacao.mjs';
import { assinaturaConfere, textoAssinado } from '../atualizador-pc/se-atualizar.mjs';

/** Chave privada do texto do segredo: PEM (como o script de gerar grava) ou só o base64 do PKCS#8. */
function lerPrivada(texto) {
  const t = String(texto || '').trim();
  if (t.includes('BEGIN')) return crypto.createPrivateKey(t);
  return crypto.createPrivateKey({ key: Buffer.from(t, 'base64'), format: 'der', type: 'pkcs8' });
}

/**
 * Prepara quem assina (confere tudo antes de gerar o .exe). Devolve (aviso) → assinatura em base64, ou '' (sem assinar).
 * Lança com o motivo quando a publicação deixaria os PCs sem conseguir se atualizar.
 */
export function assinadorDoAviso({ privada = process.env.PROGRAMA_PC_CHAVE, publica = CHAVE_PUBLICA_ATUALIZACAO, noGitHub = !!process.env.GITHUB_ACTIONS, avisar = console.warn } = {}) {
  if (!String(privada || '').trim()) {
    if (!publica) return () => '';
    if (noGitHub) throw new Error('O programa tem a chave pública da atualização, mas falta o segredo PROGRAMA_PC_CHAVE no GitHub: sem ele, os computadores recusariam a versão nova. Cadastre o segredo (tools/chave-programa-pc.mjs explica) e rode de novo.');
    avisar('Aviso: sem PROGRAMA_PC_CHAVE, o programa-pc.json sai sem assinatura (serve só neste computador; o GitHub assina o publicado).');
    return () => '';
  }
  let chave;
  try { chave = lerPrivada(privada); } catch { throw new Error('O segredo PROGRAMA_PC_CHAVE não é uma chave privada legível.'); }
  if (chave.asymmetricKeyType !== 'ed25519') throw new Error('O segredo PROGRAMA_PC_CHAVE precisa ser uma chave Ed25519 (a que tools/chave-programa-pc.mjs gera).');
  const assinar = (aviso) => crypto.sign(null, Buffer.from(textoAssinado(aviso)), chave).toString('base64');
  if (publica) {
    const prova = { versao: '2000-01-01 prova', sha256: '0'.repeat(64), tamanho: 1 };
    if (!assinaturaConfere({ ...prova, assinatura: assinar(prova) }, publica)) {
      throw new Error('O segredo PROGRAMA_PC_CHAVE não é o par da chave pública que está no programa (atualizador-pc/chave-atualizacao.mjs): os computadores recusariam a versão nova.');
    }
  }
  return assinar;
}
