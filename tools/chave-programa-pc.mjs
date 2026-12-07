// Liga a assinatura da atualização do programa do PC (melhoria 59, 07/12/2026). O dono roda UMA vez, no computador dele:
//   node tools/chave-programa-pc.mjs
// 1) gera um par de chaves Ed25519;
// 2) grava a parte PRIVADA num arquivo FORA do repositório (padrão: Documentos\chave-programa-pc-PRIVADA.pem; outro lugar:
//    --arquivo "<caminho>"), que nunca vai para o Git nem para o chat;
// 3) cadastra a privada como segredo PROGRAMA_PC_CHAVE do GitHub Actions (pelo `gh`, já logado neste computador);
// 4) só depois que o segredo entrou, põe a parte PÚBLICA em atualizador-pc/chave-atualizacao.mjs (essa vai no programa: PR).
// Se o `gh` não estiver logado, o passo 3 fica para fazer à mão (o script mostra como) e o 4 se faz depois com
//   node tools/chave-programa-pc.mjs --da-privada "<arquivo da privada>"
// Ordem importa: com a pública no programa e sem o segredo, o GitHub para a geração (tools/assinar-aviso-programa.mjs) e os
// PCs continuam na versão que têm (nada quebra). Trocar a chave depois de ligada NÃO é por aqui: os PCs instalados só conhecem
// a pública antiga e recusariam a versão assinada pela nova (seria preciso antes uma versão que aceite as duas).
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARQ_PUBLICA = path.join(RAIZ, 'atualizador-pc', 'chave-atualizacao.mjs');
const SEGREDO = 'PROGRAMA_PC_CHAVE';
const RE_CONSTANTE = /export const CHAVE_PUBLICA_ATUALIZACAO = '([A-Za-z0-9+/=]*)';/;

const args = process.argv.slice(2);
const valor = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : ''; };

/** Grava a parte pública (base64 do SPKI) no arquivo do programa. */
export function gravarPublica(publicaB64, arquivo = ARQ_PUBLICA) {
  const texto = fs.readFileSync(arquivo, 'utf8');
  if (!RE_CONSTANTE.test(texto)) throw new Error(`não achei a linha da chave em ${arquivo}`);
  fs.writeFileSync(arquivo, texto.replace(RE_CONSTANTE, `export const CHAVE_PUBLICA_ATUALIZACAO = '${publicaB64}';`));
}

/** A parte pública (base64 do SPKI) de uma chave privada em PEM. */
export const publicaDe = (pem) => crypto.createPublicKey(crypto.createPrivateKey(pem)).export({ format: 'der', type: 'spki' }).toString('base64');

function main() {
  const atual = (RE_CONSTANTE.exec(fs.readFileSync(ARQ_PUBLICA, 'utf8')) || [])[1] || '';
  if (args.includes('--da-privada')) {
    const pem = fs.readFileSync(valor('--da-privada'), 'utf8');
    gravarPublica(publicaDe(pem));
    console.log(`Pronto: a parte pública foi gravada em ${path.relative(RAIZ, ARQ_PUBLICA)}. Peça a PR com esse arquivo.`);
    return;
  }
  if (atual) {
    console.error('A assinatura da atualização já está ligada (há chave pública no programa). Trocar a chave exige antes uma versão do programa que aceite as duas: peça ajuda.');
    process.exit(1);
  }
  const destino = path.resolve(valor('--arquivo') || path.join(os.homedir(), 'Documents', 'chave-programa-pc-PRIVADA.pem'));
  if (destino.toLowerCase().startsWith(RAIZ.toLowerCase() + path.sep)) { console.error('A chave privada não pode ficar dentro da pasta do repositório.'); process.exit(1); }
  if (fs.existsSync(destino)) { console.error(`Já existe ${destino}: não vou gravar por cima. Use --arquivo com outro caminho.`); process.exit(1); }
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, pem, { mode: 0o600, flag: 'wx' });
  console.log(`1) Chave privada gravada em ${destino} (guarde num lugar seguro, fora do OneDrive compartilhado; nunca mande por e-mail ou chat).`);
  const gh = spawnSync('gh', ['secret', 'set', SEGREDO], { cwd: RAIZ, input: pem, encoding: 'utf8', shell: process.platform === 'win32' });
  if (gh.status !== 0) {
    console.log(`2) Não consegui cadastrar o segredo pelo gh (${String(gh.stderr || gh.error?.message || '').trim().slice(0, 200)}).`);
    console.log(`   Faça à mão: GitHub → repositório → Settings → Secrets and variables → Actions → New repository secret,`);
    console.log(`   nome ${SEGREDO}, valor = o conteúdo inteiro do arquivo acima. Depois rode:`);
    console.log(`   node tools/chave-programa-pc.mjs --da-privada "${destino}"`);
    return;
  }
  console.log(`2) Segredo ${SEGREDO} cadastrado no GitHub Actions.`);
  gravarPublica(publicKey.export({ format: 'der', type: 'spki' }).toString('base64'));
  console.log(`3) Parte pública gravada em ${path.relative(RAIZ, ARQ_PUBLICA)}. Peça a PR com esse arquivo: a partir da versão com ela, o programa só se atualiza com o aviso assinado.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
