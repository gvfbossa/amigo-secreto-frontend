# Operação Noel

MVP de amigo secreto de Natal, com criação de grupos, inscrições por convite, administração por grupo e revelação individual animada. Frontend integrado exclusivamente aos contratos de `FRONTEND_HANDOFF.md` e `openapi.json`, preservados na raiz.

## Stack e pré-requisitos

- Node.js **22.13.1** e npm **10.9.2**, usados nesta entrega. Angular 20 também aceita Node `^20.19.0`, `^22.12.0` ou `>=24`.
- Angular **20**, TypeScript strict, componentes standalone, Router, Reactive Forms, Signals, HttpClient e RxJS.
- Tailwind CSS **4**, Lucide (`@lucide/angular`), fontes Poppins e Playfair Display locais via Fontsource.
- `qrcode` para gerar convites localmente. Não há serviços externos de imagens, fontes ou QR Code.
- Backend existente em **http://127.0.0.1:8080**, iniciado separadamente, por exemplo pela IDE. O helper opcional de integração inicia um JAR já compilado com banco novo em memória e não modifica o repositório do backend.
- Chrome/Chromium para testes. Foi usado o Google Chrome instalado em `/usr/bin/google-chrome`.

## Instalação e execução local

No diretório atual:

```bash
npm ci
npm start
```

Abra **http://127.0.0.1:4200**. Mantenha o backend executando na porta 8080.

O comando `npm start` configura host `127.0.0.1`, porta `4200` e `proxy.conf.json`. O proxy encaminha `/api/**` a `http://127.0.0.1:8080`, sem remover `/api`. A base lógica `/api/v1` fica em `src/app/core/config/product.ts`. Não é preciso habilitar cookies ou configurar CORS para usar esse proxy.

Os links usam a origem atual do navegador. Um link com `127.0.0.1` ou `localhost` funciona na própria máquina; o acesso por outro celular exige uma configuração de rede futura. Não foi realizado deploy ou exposição da máquina na rede.

## Como utilizar

1. Crie um grupo, definindo opcionalmente faixa de presentes, local e endereço. Você pode se inscrever como participante na mesma criação. Guarde a senha administrativa e o link de administração.
2. Copie o convite público ou compartilhe manualmente pelo WhatsApp. O QR Code contém exclusivamente o endereço público.
3. Cada participante entra com nome e sugestões opcionais e guarda seu link secreto. Pode abrir uma mensagem para si no WhatsApp; o telefone é opcional e fica somente em memória.
4. Entre na administração, revise participantes e adicione restrições direcionais, se necessário.
5. Com pelo menos três pessoas, confirme o sorteio definitivo.
6. Avise a turma manualmente. Cada pessoa acessa `/meu-segredo` com sua chave e revela seu próprio resultado.

**Acessos independentes:** o convite é público; o link administrativo identifica o grupo e exige senha; o link individual é pessoal e secreto. O link individual usa `/meu-segredo#CHAVE`, com captura e remoção antecipada do fragmento antes do Router; a API recebe a chave apenas no cabeçalho Bearer. Também é possível entrar manualmente em `/meu-segredo`. Chaves e sessões não são persistidas pelo aplicativo.

## Testes

```bash
npm test
npm run test:watch
npm run test:e2e
```

- `npm test`: testes Jasmine/Karma em Chrome headless; não precisa do backend.
- `npm run test:e2e`: suíte Playwright com cenários de contratos simulados, responsividade e **backend real**. Inicia o frontend se necessário ou reutiliza a porta 4200. Cria um grupo com prefixo `TESTE FRONTEND E2E`, participantes fictícios e sorteio definitivo. Não utiliza grupos existentes. Cada execução integrada cria grupos novos; a API não permite excluir grupos. Utilize exclusivamente uma base de desenvolvimento descartável.
- Os testes de navegador incluem leitura efetiva do QR Code e auditorias Axe de acessibilidade WCAG A/AA. Usam Chrome já instalado, sem baixar outro navegador.
- Caso o Chrome esteja em outro lugar, defina `CHROME_BIN` com o caminho do executável antes do comando. O padrão deste ambiente é `/usr/bin/google-chrome`.
- Evidências locais são geradas em `tests/artifacts/` e `mel-review/`, ignorados pelo Git. Traces, vídeos e screenshots automáticos de falha estão desativados para evitar registrar senhas e chaves. As capturas explícitas contêm somente páginas públicas ou dados fictícios, sem chaves.

## Build de produção

```bash
npm run build
```

Saída em `dist/`, conforme a configuração atual do Angular e do Firebase. A configuração Firebase e os ambientes existentes foram preservados. Este comando não publica a aplicação. O proxy é exclusivo do desenvolvimento.

## Estrutura

```text
src/app/
  core/
    config/          # Marca, base da API, padrões e descarte ao trocar grupo
    guards/          # Proteção administrativa por grupo
    interceptors/    # Authorization restrito à categoria de endpoint
    models/          # DTOs reais da API
    services/        # HTTP, credenciais em memória, clipboard
  features/
    home/            # Landing page
    group/           # Criação e confirmação
    participant/     # Consulta pública, inscrição e acesso privado
    admin/           # Login, evento, participantes, restrições e sorteio
    result/          # Acesso individual, expectativa e revelação
  layouts/           # Cabeçalho, navegação móvel, conteúdo e rodapé
  shared/
    components/      # Botão, card, formulários, modal, feedback, convite, presente
    pipes/           # Data brasileira sem deslocamento de dia
    utils/           # Validações, erros e links
public/themes/christmas/
  noel-agent.svg     # Ilustração original do Noel e da rena
  favicon.svg       # Ícone original de presente
```

## Rotas

| Rota                            | Finalidade                          |
| ------------------------------- | ----------------------------------- |
| `/`                             | Landing page                        |
| `/criar-grupo`                  | Criar grupo e receber convite       |
| `/grupos/:groupId`              | Dados públicos e inscrição          |
| `/meus-grupos`                  | Histórico administrativo local      |
| `/organizador`                  | Login com UUID e senha do grupo     |
| `/grupos/:groupId/admin/entrar` | Login do grupo identificado         |
| `/grupos/:groupId/admin`        | Painel protegido                    |
| `/meu-segredo`                  | Acesso individual com chave privada |
| Demais caminhos                 | Página não encontrada               |

Criação e inscrição exibem suas confirmações na mesma rota, preservando credenciais efêmeras fora do histórico. As funcionalidades carregam sob demanda.

## Segurança e decisões

- Tokens opacos, distintos, exclusivamente em `Authorization: Bearer`. O interceptor reconhece os endpoints privados exatos e não envia tokens a login, inscrições, consulta pública ou origens externas.
- Sessões administrativas ficam apenas em memória, associadas ao grupo e ao `expiresAt`. Recarregar exige novo login. Logout tenta revogar a sessão no backend e sempre limpa a memória local; uma falha de revogação é informada.
- Chaves individuais também ficam só em memória. O `localStorage` guarda exclusivamente UUID e nome dos grupos administrados (`operacao-noel.admin-groups.v1`), sem senhas ou tokens. Não há `sessionStorage`, analytics ou cache offline. A troca de acesso e a saída da área individual descartam o resultado.
- O destinatário só entra no DOM depois de “Revelar”. “Fechar meu segredo” remove o nome e as sugestões da interface. Recarregar exige a chave e inicia com a surpresa oculta. Ocultação visual não substitui a autorização do backend.
- Não há retentativa automática de escritas. Depois de falha administrativa, o estado é consultado novamente; se a confirmação falhar, novas escritas ficam bloqueadas até atualizar os dados.
- Restrições são direcionais. Homônimos são distinguidos por ID nas listas e seleções. O painel não consulta resultados individuais.
- A data é uma data civil. A contagem termina às **00:00 locais** do dia do evento, sem números negativos, e os temporizadores são liberados ao sair da tela.
- A aparência usa variáveis semânticas em `src/styles.css`; marca e textos institucionais ficam em `core/config/product.ts`. Não há seletor de temas. Metadados estáticos do documento ficam em `src/index.html`.

## Limitações conhecidas

O MVP segue as limitações da API: sem recuperação ou troca de senha administrativa, reemissão de chave após o sorteio, exclusão de grupo, edição de participante, reabertura ou novo sorteio. O link secreto ou a chave devem ser guardados pelo participante. O WhatsApp apenas abre uma mensagem; o usuário confirma seu envio. Um organizador que emite uma chave conhece essa chave; não há promessa de sigilo contra quem a reteve.

As ilustrações SVG originais são a versão funcional entregue; futuros mascotes em WebP/SVG podem substituir o arquivo atual. O QR Code usa uma dependência CommonJS pequena carregada sob demanda, explicitamente declarada no build. As fontes funcionam sem conexão externa após servir os assets locais.

As auditorias automatizadas não substituem testes manuais em aparelhos reais e leitores de tela. Consulte o relatório local `RELATORIO_IMPLEMENTACAO_MELHORIAS_FRONTEND.md` e `mel-review/` para resultados e evidências desta etapa; ambos ficam fora dos commits.

## Contratos das melhorias

`minGiftAmount` e `maxGiftAmount` substituem `giftAmount`. São opcionais e independentes, positivos, com até duas casas decimais e teto de R$ 9.999.999.999,99; máximo não pode ser inferior ao mínimo. A edição administrativa reenvia todos os campos opcionais por ser um PUT substitutivo. `address` aceita até 1000 unidades UTF-16, é público para quem possui o convite e gera o link Maps somente no navegador.

Senhas novas exigem oito pontos de código Unicode, maiúscula, minúscula, dígito decimal, pontuação/símbolo e até 72 bytes UTF-8 bem formados. O login não impõe a nova complexidade às senhas legadas. Não existe troca de senha.

Para a suíte integrada, com a porta 8080 livre e o JAR atualizado já compilado no repositório irmão do backend, execute em outro terminal:

```bash
python3 tests/support/start-backend.py
```

O helper aborta se houver outro serviço na porta. Usa H2 novo em memória, escreve logs apenas em `mel-review/validation/` e encerra seu processo Java com Ctrl+C. Nunca o aponte para produção. Para testar somente os cenários simulados, utilize `npm run test:e2e -- improvements.spec.ts mel-responsive.spec.ts responsive.spec.ts`.

A publicação deve ser coordenada com o backend do contrato atualizado: esta versão não envia o antigo campo `giftAmount`. Não há compatibilidade com uma API anterior que ainda exija esse campo. Nenhuma URL de produção, configuração Firebase ou budget foi alterado.
