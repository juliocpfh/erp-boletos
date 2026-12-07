// Kit de teste: páginas públicas dos links de contatos e do termo da reserva (pacote de segurança, 06/12/2026: vencido, a página
// recebe só a situação). Só na nuvem. Cria os dois links pela API da equipe e abre cada página numa aba nova, no prazo: o
// formulário com o imóvel e o termo continua aparecendo (o caso vencido, sem e-mail nem imóvel, fica em
// tests/links-publicos-vencidos.test.mjs: a nuvem local não muda o relógio das páginas públicas).
const CONTATOS = {
  empresas: ['ANK Administradora Ltda'], cnpjs: ['11.222.333/0001-81'], cidade: 'São Paulo/SP', logo: '', titulo: 'Novo e-mail da administração (kit)',
  nome: 'Joana Link Teste', tipo: 'inquilino', imovel: 'Rua do Kit, 19, apto 1', desde: '03/2025', email: 'joana@exemplo.com.br', telefone: '(11) 99999-0000',
  whatsapp: true, prazo: '2099-11-28', aviso: 'Nossos e-mails saem de administracao@exemplo.com.br.', ciencia: 'Li e concordo.',
  email_empresa: 'administracao@exemplo.com.br', telefone_empresa: '(11) 3333-0000',
};
const ACEITE = {
  empresa: 'ANK Administradora Ltda', cnpj: '11.222.333/0001-81', logo: '', nome: 'Joana Link Teste', imovel: 'Rua do Kit, 19, apto 1', email: 'joana@exemplo.com.br',
  reserva_valor: 80000, reserva: 'R$ 800,00', termo: 'TERMO DE ACEITE DA RESERVA (kit)\n\nTexto do termo do kit.', aviso: 'Leia antes de pagar.',
  condicoes: { retencao_pct: 100, dias_arrependimento: 0, dias_uteis_documentos: 7, documentos_corridos: true, dias_validade: 7, dias_uteis_devolucao: 2 },
  deposito: 'Banco Exemplo, ag 0001, conta 12345-6', email_empresa: 'administracao@exemplo.com.br', telefone_empresa: '(11) 3333-0000',
};

export default [
  {
    nome: 'Links públicos de contatos e do termo: a página abre no prazo', rota: '#/', lugares: ['nuvem'], limite: 60000,
    async acoes(t) {
      const urls = await t.pagina.evaluate(async ([contatos, aceite]) => {
        const pedir = async (caminho, corpo) => {
          const r = await fetch(`api/${caminho}`, { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'application/json', 'X-Sistema': 'imoveis' } });
          return r.ok ? (await r.json()).url : `erro ${r.status} ${await r.text()}`;
        };
        return { contatos: await pedir('contatos/link', { comunicado_id: 919, destino: 'c919', contexto: contatos }), aceite: await pedir('aceite-reserva/link', { ficha_id: 919, contexto: aceite }) };
      }, [CONTATOS, ACEITE]);
      t.conferir(/#[A-Za-z0-9_-]{43}$/.test(urls.contatos) && /#[A-Za-z0-9_-]{43}$/.test(urls.aceite), 'os dois links foram criados', JSON.stringify(urls).slice(0, 200));
      const abrir = async (url, esperado) => {
        const p = await t.pagina.context().newPage();
        try {
          await p.goto(url, { timeout: 20000 });
          const ok = await p.getByText(esperado).first().waitFor({ timeout: 15000 }).then(() => true, () => false);
          t.conferir(ok, `página pública mostra "${esperado}"`, (await p.locator('body').innerText().catch(() => '')).slice(0, 200));
        } finally { await p.close().catch(() => {}); }
      };
      if (/#/.test(urls.contatos)) await abrir(urls.contatos, 'Rua do Kit, 19, apto 1');
      if (/#/.test(urls.aceite)) await abrir(urls.aceite, 'Texto do termo do kit.');
    },
  },
];
