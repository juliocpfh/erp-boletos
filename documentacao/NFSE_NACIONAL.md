# NFS-e nacional da locação (feito em 06/12/2026, desligado)

Decisão do dono de 06/12/2026: o sistema emite a nota fiscal nacional (NFS-e, obrigatória para a locação desde 01/01/2027,
código 99.03.01) **ligado direto ao governo**, pela API nacional, com o certificado A1 de cada empresa guardado no programa do PC.
Pedido do dono: "pode fazer as 3 etapas, deixando ainda no sistema não ativado. Só para quando sair de fato".

**Tudo vem desligado:** a regra `nfse_nacional` (Sistema → Regras do sistema → Nota fiscal nacional) começa em "Não". Desligada,
só existe a **prévia** da nota (tela de NFs → "Prévia NFS-e" na linha de cada empresa): nada vai ao governo.

## Como funciona

1. **Site** (`docs/js/nfse.js`, sem tela): monta a DPS (o XML que o governo transforma em nota, leiaute da NT 009 v1.02) a partir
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

## Melhorias de 07/12/2026 (pacote 100mil, 41 a 55)

- **Aviso do programa do PC** (41): na tela da nota e na lista, "O programa do PC não aparece desde 06/01/2027 18:12" (mais de
  10 minutos sem olhar a fila) e "não tem o certificado da JCK" (pelo `pc` que a fila guarda: `N.avisosDoPc`).
- **Filas sem ler cada pedido** (42 e frente 5, B1): o resumo de cada pedido vai nos metadados do próprio arquivo no R2
  (`nuvem/fila-indice.mjs`); a consulta do PC a cada minuto é uma listagem só, sem leitura. Vale para a NFS-e e a assinatura.
  `GET /api/nfse` devolve os resumos; `GET /api/nfse?ids=a,b` devolve os pedidos inteiros (o site usa ao conferir as respostas).
- **Pagamento antes de 01/01/2027** (43): a nota de verdade não sai (`N.INICIO_NFSE_NACIONAL`); no teste do governo só avisa.
- **Emitir as NFS-e do mês** (44): `#/nfse?mes=2027-01` lista as NFs pagas no mês prontas e as que ficam de fora (com o motivo);
  um botão e uma confirmação para todas (`N.nfsDoMes`, ação `emitirNfseDoMes`).
- **Alertas no Painel** (45, tipo "NFS-e nacional", só com a emissão ligada): NF paga sem NFS-e há mais de 2 dias, NFS-e
  recusada/não foi, NFS-e a confirmar no governo (`R.alertasNfse`).
- **Hora da emissão** (46): posta pela nuvem na 1ª vez que o PC busca o pedido (relógio da Cloudflare, acertado), e guardada no
  pedido: as tentativas seguintes mandam a mesma DPS. Um celular com o relógio adiantado não faz mais o governo recusar (E0008).
  O mesmo para a hora do cancelamento (`dhEvento`).
- **Conferência do leiaute** (47): `tests/nfse-leiaute.test.mjs` confere a DPS (4 casos) e o cancelamento com o quadro do
  leiaute (ordem, quantas vezes, tamanho e formato), transcrito do AnexoVI v1.04.02 e da NT 009 v1.02. Os XSD oficiais não estão
  no repositório (validar XSD em Node pede biblioteca nova). **A conferência achou um erro:** dentro de `cServ`, a descrição
  (`xDescServ`) ia depois do `cNBS` e do `cIntContrib`; a ordem do esquema é cTribNac, cTribMun, xDescServ, cNBS, cAtvSN,
  cIntContrib (corrigido; o governo recusaria toda nota pela ordem). Conferir no 1º teste real.
- **Versão do leiaute** (48): `VERSAO_DPS` em `nfse.js` (hoje "1.01", ainda a da NT 009 v1.02). Recusa E0001/E1260 mostra na
  tela "o governo recusou a versão do modelo da nota: o sistema precisa ser atualizado".
- **Rua e número separados** (49): imóvel com "Rua para a nota nacional" e "Número para a nota nacional" (`nfse_rua`,
  `nfse_numero`). O `normalizar` preenche a partir do endereço quando o número vem depois de vírgula ("Av. Sete de Setembro,
  1.500 - fundos" → "Av. Sete de Setembro" e "1500"; o "fundos" vai no complemento); o endereço fica como estava. Sem número
  claro ("Rua XV de Novembro 1200"), a prévia pede para conferir.
- **Dígito do CIB** (50): pela regra publicada pela Receita (manual de importação da DOI, item 4): base 32 de Crockford sem
  I, L, O e U; só números, módulo 11 com pesos 8 a 2; com letra, pesos 4, 3, 9, 5, 7, 1, 8 e resto da divisão por 31. Ex.:
  A3N8Z4F-Y. Aceita minúsculas e o hífen (`N.cibValido`, `N.cibNormalizado`).
- **Contador pelo CNPJ** (51): `nfse_numeros` passa a ter a chave `<CNPJ>:<ambiente>:<série>`; os contadores antigos (pelo
  número interno da empresa) continuam contando no "maior número".
- **E-mail da nota ao inquilino** (52): botão "Enviar a NFS-e por e-mail" na nota de verdade autorizada (modelo `nfse_envio`,
  com o PDF da pasta do contador e o link de consulta); a NF do sistema mostra "NFS-e nacional nº … · chave de acesso …".
- **Fechamento do mês para o contador** (53): na página das NFS-e do mês, "Baixar ANK (.zip)": os XML das notas autorizadas e
  canceladas e a planilha (CSV) com a base, a CBS e o IBS do governo ao lado da estimativa.
- **Número dado pela nuvem** (55): não foi refeito. O número da DPS já é um contador da nuvem desde o lote de correção de
  06/12 (`CONTADORES` em `nuvem/cofre.mjs`): o aparelho só grava o número se ninguém usou antes (senão a nuvem recusa e ele refaz
  com o seguinte), a fila recusa o mesmo Id de DPS em duas NFs, e "Voltar para este dia" não faz o número voltar.

## Roteiro do 1º teste real (54: no dia em que o certificado estiver no PC)

No ambiente de **teste do governo** (regra `nfse_ambiente` = restrita; nada vale como nota). Antes: certificado instalado em
Sistema → Empresas, programa do PC ligado (a tela da nota não pode mostrar o aviso "não aparece desde…"), regra `nfse_nacional`
ligada. Para cada caso, anote a resposta (número, chave, base, CBS e IBS que o governo calculou, ou o código da recusa).

1. **Residencial 100% de uma empresa**, aluguel de R$ 2.000,00, sem CIB (vai o endereço). Esperado: autorizada; base R$ 1.400,00
   (aluguel − R$ 600,00 do redutor social); conferir se o governo aceitou o `cClassTrib` 210003. Se recusar (E0958) ou a base
   vier R$ 1.400,00 × 30% duas vezes, trocar a regra `nfse_classificacao_residencial` para 200027 e repetir.
2. **Comercial dividido 60/40** entre ANK e JCK (duas NFs do mesmo pagamento). Esperado: duas notas, `pCopropriedade` 60,00 e
   40,00, `vTotOper` igual ao aluguel inteiro, sem redutor.
3. **Nome com "&"** (ex.: inquilino "Maria & Filhos Ltda", ou observação com "&"). Esperado: autorizada e o nome igual na nota
   (o "&" vai escapado no XML).
4. **Cancelamento** da nota do caso 1 (motivo "Erro na emissão" e uma explicação de 15 letras ou mais). Esperado: "cancelada" na
   NF; o XML do evento na fila.
5. **A mesma DPS duas vezes**: com uma nota na fila, desligar a internet do PC logo depois de ele buscar o pedido (ou tirar o
   cabo durante o envio), religar e esperar a nova tentativa. Esperado: o governo responde "repetida" (E0014) e a NF fica com a
   mesma nota (mesma chave), sem uma segunda nota. Conferir no site do governo que só existe uma nota para esse número de DPS.

Depois dos 5: baixar o fechamento do mês (.zip) e levar ao contador com as perguntas abaixo. Só então trocar o ambiente para
"nota de verdade".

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
- **Imóvel:** CIB (cadastro imobiliário brasileiro, 7 letras ou números e o dígito, conferido), rua e número para a nota, e código IBGE do município (vem sozinho ao digitar o CEP;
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
falso), `tests/nfse-dobro.test.mjs` (nota em dobro, número repetido, cancelamento perdido, formatos), `tests/nfse-melhorias.test.mjs`
(melhorias de 07/12), `tests/nfse-leiaute.test.mjs` (conferência com o leiaute), a fila em `tests/nuvem.test.mjs`, kit
`tests/kit/roteiros/17-nfse-previa.mjs`, `18-nfse-fila.mjs` e `33-nfse-melhorias.mjs`. A assinatura e o
mTLS foram testados à mão no Windows em 06/12 (assinatura conferida pelo .NET; mTLS contra um servidor de teste com certificadora
própria). Falta o teste real no ambiente do governo, que depende do certificado.
