# NFS-e nacional da locação (feito em 06/12/2026, desligado)

Decisão do dono de 06/12/2026: o sistema emite a nota fiscal nacional (NFS-e, obrigatória para a locação desde 01/01/2027,
código 99.03.01) **ligado direto ao governo**, pela API nacional, com o certificado A1 de cada empresa guardado no programa do PC.
Pedido do dono: "pode fazer as 3 etapas, deixando ainda no sistema não ativado. Só para quando sair de fato".

**Tudo vem desligado:** a regra `nfse_nacional` (Sistema → Regras do sistema → Nota fiscal nacional) começa em "Não". Desligada,
só existe a **prévia** da nota (tela de NFs → "Prévia NFS-e" na linha de cada empresa): nada vai ao governo.

## Como funciona

1. **Site** (`docs/js/nfse.js`, sem tela): monta a DPS (o XML que o governo transforma em nota, leiaute da NT 009 v1.01) a partir
   da NF do sistema: uma NFS-e por NF de cada empresa. Confere o que falta nos cadastros e diz onde corrigir. Estima a CBS e o IBS
   pelas regras (o governo é quem calcula de verdade e devolve na nota).
2. **Tela** (`docs/js/telas/nfse.js`, `#/nfse?id=<NF>` e `#/nfse`): prévia, "Emitir a NFS-e", "Tirar da fila", "Cancelar a
   NFS-e" (motivo e explicação de 15 letras ou mais), baixar o XML e o PDF. Ao abrir a tela de NFs com nota na fila, a resposta
   do governo passa sozinha para a NF (`conferirRespostas`).
3. **Nuvem** (`nuvem/nfse.mjs`, rotas `/api/nfse` da equipe e `/api/aparelho/nfse` do programa do PC): fila em `sistema/nfse/`
   do R2. Confere que é nota de locação da empresa informada, sem assinatura. Não deixa trocar nem tirar da fila o pedido que o
   PC já buscou (pode já ser nota), nem emitir de novo a NF com nota que não foi cancelada, nem o mesmo número de DPS em duas
   NFs. O XML devolvido pelo PC só entra se for uma NFS-e (ou evento) da NFS-e nacional e é servido só para baixar (sandbox).
4. **Programa do PC** (`atualizador-pc/nfse.mjs` e `nfse-windows.mjs`): a cada minuto, junto da assinatura de PDFs, busca os
   pedidos das empresas cujo certificado está no computador, confere de novo, assina (XMLDSig RSA-SHA1, C14N, só o certificado
   em X509Data, como pede o manual), manda com o certificado (mTLS, TLS 1.2) e devolve a resposta. Se a resposta se perder,
   na próxima vez a DPS volta "repetida" (E0014/E1268) e o programa busca a nota já feita, mas só a aproveita se for a mesma
   (mesma hora de emissão, mês, vencimento, contrato, valor e inquilino); senão avisa que o número já foi usado e o site usa o próximo.
5. **Vários certificados no PC** (`certificado.mjs`): o primeiro instalado assina os recibos (o principal); o de outro CNPJ
   fica em `certificados/<cnpj>.json`, só para a nota. Remover pede o CNPJ. A situação de todos aparece em Empresas.

## Nunca duas notas do mesmo aluguel (pacote 100mil, 06/12)

Antes de ligar, a revisão achou caminhos em que a mesma NF virava duas NFS-e. Ficou assim:

- **Resposta perdida** (tempo esgotado, erro 5xx do governo, resposta sem os dados, "repetida" sem conseguir consultar a nota,
  a nuvem não recebeu o resultado, PC desligado no meio): o pedido **não** vira erro. Fica na fila "a confirmar no governo" e o
  programa do PC manda a **mesma DPS** (mesmo número e Id) de novo, esperando 1, 2, 4… até 60 minutos entre as tentativas. O
  governo responde "repetida" e o programa busca a nota já feita. A tela mostra "NFS-e a confirmar no governo" e não deixa
  pedir outra nem tirar da fila.
- **Recusa depois de uma tentativa sem resposta:** antes de aceitar, o programa consulta a nota pelo Id da DPS; se ela existe,
  vale a nota.
- **Cancelamento perdido:** o mesmo. Na volta, se o governo disser "já cancelada", o programa consulta o evento de cancelamento
  da nota e a NF fica cancelada.
- **Pedido cuja resposta da nuvem se perdeu:** o código do pedido é dado pelo site e gravado na NF antes de mandar; repetir não
  cria outro e a tela acha o pedido pelo código. Se a nuvem já tiver outro pedido da NF (nota feita, cancelamento feito, pedido
  que o PC está mandando), a NF passa a acompanhá-lo.
- **Dois aparelhos ao mesmo tempo:** `nfse_numeros` é contador na nuvem (como o número da NF): o número sai dentro da gravação e,
  se outro aparelho usou o número, a gravação é refeita com o seguinte. Ninguém (nem o administrador) faz o número voltar.
- **"Voltar para este dia":** o número da DPS fica o maior entre hoje e o backup (o governo não aceita número repetido). O número
  da NF interna (`proxima_fatura`) também fica o maior (decisão do dono de 07/12/2026), e a janela avisa antes de confirmar
  (`R.avisoNumeroNfNaVolta`: "O número da próxima NF continua 0121: números de NF nunca voltam, mesmo voltando o sistema para
  05/12/2026."). O "Substituir…" pela pasta também (decisão do dono de 07/12/2026): os dois números ficam o maior entre hoje e
  a pasta, a janela avisa ("…mesmo trocando os dados da nuvem pelos da pasta.") e a conferência de depois não acusa a diferença
  (`numeroQueNaoVolta`, `migracao.js`).

Testes: `tests/nfse-dobro.test.mjs` (governo de mentira, fila e rodada do PC de verdade).

## Onde fica cada coisa na NF

- `faturas.nfse` (nota de verdade) e `faturas.nfse_teste` (ambiente de teste do governo): `situacao` (`preparada`, `na_fila`,
  `autorizada`, `rejeitada`, `erro`, `cancelando`, `cancelada`), número e série da DPS, `pedido_id` (dado pelo site antes de
  mandar), chave, número da nota, impostos do governo, arquivos guardados; `tentativa_erro`/`tentar_de_novo_em` (sem resposta
  certa, o PC tenta de novo) e `aviso_fila` (a nuvem não confirmou o pedido).
- Na fila (`sistema/nfse/<id>.json`): `enviando_em` (o PC buscou), `talvez_no_governo` (uma tentativa pode ter virado nota),
  `tentativas` e `tentar_depois_de`.
- NFS-e de verdade mandada ou autorizada trava cancelar, desfazer ou renumerar a NF (`R.nfseVale`): cancele a NFS-e antes.
- Número da DPS: `nfse_numeros` na raiz do banco (empresa, ambiente e série), contador na nuvem (`CONTADORES` em `nuvem/cofre.mjs`
  e `docs/js/nuvem.js`). Nunca volta, nem com a NF apagada nem com "Voltar para este dia". Cada pedido novo gasta um número novo
  (o governo aceita números pulados); a repetição do mesmo pedido usa o mesmo.
- Arquivos da nota de verdade: o XML (dentro de um .zip, porque o sistema não guarda .xml solto) e o PDF ficam na pasta do
  contador da empresa, no mês do pagamento. O PDF é feito pelo sistema (a API do PDF do governo está suspensa); se um dia o
  governo devolver o PDF, o sistema usa o dele.

## Decisões técnicas (podem mudar com o contador)

- **Data da competência** = dia do pagamento (o imposto nasce no recebimento, LC 214, art. 254, III).
- **Valor**: o da NF de cada empresa (`vServ`), com `pCopropriedade` = a parte da empresa e `vTotOper` = o aluguel inteiro.
- **Endereço do inquilino** não vai (o governo recusa se não for igual ao da Receita).
- **Tributação**: residencial de empresa fora do Simples = CST 210 / 210003 com o redutor social (regra `nfse_redutor_social`,
  R$ 600,00, ajuste tipo 04); o resto = CST 200 / 200027 (redução de 70%, regra `nfse_reducao_locacao`). A revisão de 06/12 viu
  que o Anexo VIII da NFS-e só traz 200027 para o 99.03.01: a classificação do residencial com redutor ficou na regra
  `nfse_classificacao_residencial` (padrão 210003, como antes; trocar para 200027 é só mudar a regra). **Espera o contador e as
  notas de teste** (emitir as duas e ficar com a que o governo calcular certo: base = aluguel − R$ 600,00).
- **Série da DPS**: 1 a 49999 (faixa do "aplicativo próprio"; 50000 em diante o governo recusa, E0010). Fora disso a prévia avisa.
- **Nome do inquilino**: até 150 letras (o leiaute corta aí).
- **CNPJ alfanumérico** (Receita, desde julho de 2026): a NFS-e aceita o do inquilino (`cnpjAlfanumericoValido`, maiúsculas sem
  máscara). **Falta o cadastro**: `cnpjValido` e a máscara de `formularios.js` ainda só guardam números, então hoje não dá para
  digitar um inquilino assim. Mexer nisso é no sistema todo (cadastros, máscaras, buscas por CPF/CNPJ): fica para quando aparecer
  o primeiro.
- **Fica de fora por enquanto**: NF avulsa e do Airbnb, empresa do Simples (o governo libera em 24/12/2026).

## Campos novos dos cadastros

- **Empresas → Nota fiscal nacional:** código IBGE do município (vem sozinho ao consultar o CNPJ), inscrição municipal, regime
  (Simples ou não), série da DPS.
- **Imóvel:** CIB (cadastro imobiliário brasileiro, 8 letras ou números) e código IBGE do município (vem sozinho ao digitar o CEP;
  para os imóveis antigos, botão "Completar os códigos IBGE pelo CEP" na prévia).

## Para ligar (quando a nota começar de verdade)

1. Colocar os certificados das duas empresas no programa do PC (Sistema → Empresas → certificado). O da ANK vence em 02/01/2027.
2. Preencher os campos novos das empresas e conferir a prévia de algumas NFs.
3. Ligar a regra `nfse_nacional` com o ambiente "teste do governo" (`nfse_ambiente` = restrita) e emitir 2 ou 3 notas de teste.
4. Com as respostas do contador (abaixo) acertadas, trocar o ambiente para "nota de verdade".

## Perguntas ao contador (16/12)

- O IPTU, o condomínio e o seguro cobrados no boleto entram na base da nota? (hoje: o valor da NF do sistema, que já segue a regra
  da NF de hoje).
- A data da nota é a do pagamento ou a do mês do aluguel?
- O redutor social de R$ 600,00 vale por imóvel (e por sublote, nos 3 sobrados)? As empresas estão fora do Simples?
- O desconto de pontualidade: a nota sai pelo valor pago (hoje) ou pelo cheio com desconto?

## Testes

`tests/nfse.test.mjs` (montagem, número, cancelamento, leitura da nota), `tests/nfse-pc.test.mjs` (programa do PC com tudo
falso), `tests/nfse-dobro.test.mjs` (nota em dobro, número repetido, cancelamento perdido, formatos), a fila em `tests/nuvem.test.mjs`, kit `tests/kit/roteiros/17-nfse-previa.mjs` e `18-nfse-fila.mjs`. A assinatura e o
mTLS foram testados à mão no Windows em 06/12 (assinatura conferida pelo .NET; mTLS contra um servidor de teste com certificadora
própria). Falta o teste real no ambiente do governo, que depende do certificado.
