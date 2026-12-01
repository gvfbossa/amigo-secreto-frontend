# Operação Noel

MVP de amigo secreto de Natal, com criação de grupos, inscrições por convite, administração por grupo e revelação individual animada. Frontend integrado exclusivamente aos contratos de `FRONTEND_HANDOFF.md` e `openapi.json`, preservados na raiz.

## Stack e pré-requisitos

- Node.js **22.13.1** e npm **10.9.2**, usados nesta entrega. Angular 20 também aceita Node `^20.19.0`, `^22.12.0` ou `>=24`.
- Angular **20**, TypeScript strict, componentes standalone, Router, Reactive Forms, Signals, HttpClient e RxJS.
- Tailwind CSS **4**, Lucide (`@lucide/angular`), fontes Poppins e Playfair Display locais via Fontsource.
- `qrcode` para gerar convites localmente. Não há serviços externos de imagens, fontes ou QR Code.
- Backend existente em **http://127.0.0.1:8080**, iniciado separadamente, por exemplo pela IDE. Este projeto não inicia nem altera o backend.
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

1. Crie um grupo e guarde a senha administrativa e o endereço da administração.
2. Copie o convite público ou compartilhe manualmente pelo WhatsApp. O QR Code contém exclusivamente o endereço público.
3. Cada participante entra com nome e sugestões opcionais e **guarda seu endereço de acesso e sua chave privada**.
4. Entre na administração, revise participantes e adicione restrições direcionais, se necessário.
5. Com pelo menos três pessoas, confirme o sorteio definitivo.
6. Avise a turma manualmente. Cada pessoa acessa `/meu-segredo` com sua chave e revela seu próprio resultado.

**Credenciais separadas da URL:** o handoff do backend proíbe tokens em path, query string e fragmento. Por isso, o endereço individual é `/meu-segredo` e a chave é informada separadamente. “Copiar acesso privado” copia ambos em texto, sem criar uma URL com credencial. O acesso direto após a inscrição usa somente memória.

## Testes

```bash
npm test
npm run test:watch
npm run test:e2e
```

- `npm test`: testes Jasmine/Karma em Chrome headless; não precisa do backend.
- `npm run test:e2e`: Playwright com **backend real**. Inicia o frontend se necessário ou reutiliza a porta 4200. Cria um grupo com prefixo `TESTE FRONTEND E2E`, participantes fictícios e sorteio definitivo. Não utiliza grupos existentes. Cada execução cria um grupo novo; a API não permite excluir grupos.
- Os testes de navegador incluem leitura efetiva do QR Code e auditorias Axe de acessibilidade WCAG A/AA. Usam Chrome já instalado, sem baixar outro navegador.
- Caso o Chrome esteja em outro lugar, defina `CHROME_BIN` com o caminho do executável antes do comando. O padrão deste ambiente é `/usr/bin/google-chrome`.
- Evidências locais são geradas em `tests/artifacts/`, ignorado pelo Git. Traces, vídeos e screenshots automáticos de falha estão desativados para evitar registrar senhas e chaves. As capturas explícitas contêm somente páginas públicas ou dados fictícios, sem chaves.

## Build de produção

```bash
npm run build
```

Saída em `dist/operacao-noel/browser/`. Não há deploy, Docker ou configuração de infraestrutura de produção. O proxy é do servidor de desenvolvimento; um futuro ambiente de hospedagem precisará encaminhar a API e servir `index.html` nas rotas Angular.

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
| `/organizador`                  | Login com UUID e senha do grupo     |
| `/grupos/:groupId/admin/entrar` | Login do grupo identificado         |
| `/grupos/:groupId/admin`        | Painel protegido                    |
| `/meu-segredo`                  | Acesso individual com chave privada |
| Demais caminhos                 | Página não encontrada               |

Criação e inscrição exibem suas confirmações na mesma rota, preservando credenciais efêmeras fora do histórico. As funcionalidades carregam sob demanda.

## Segurança e decisões

- Tokens opacos, distintos, exclusivamente em `Authorization: Bearer`. O interceptor reconhece os endpoints privados exatos e não envia tokens a login, inscrições, consulta pública ou origens externas.
- Sessões administrativas ficam apenas em memória, associadas ao grupo e ao `expiresAt`. Recarregar exige novo login. Logout tenta revogar a sessão no backend e sempre limpa a memória local; uma falha de revogação é informada.
- Chaves individuais também ficam só em memória; não há `localStorage`, `sessionStorage`, analytics ou cache offline. A troca de acesso e a saída da área individual descartam o resultado.
- O destinatário só entra no DOM depois de “Revelar”. “Fechar meu segredo” remove o nome e as sugestões da interface. Recarregar exige a chave e inicia com a surpresa oculta. Ocultação visual não substitui a autorização do backend.
- Não há retentativa automática de escritas. Depois de falha administrativa, o estado é consultado novamente; se a confirmação falhar, novas escritas ficam bloqueadas até atualizar os dados.
- Restrições são direcionais. Homônimos são distinguidos por ID nas listas e seleções. O painel não consulta resultados individuais.
- A data é uma data civil. A contagem termina às **00:00 locais** do dia do evento, sem números negativos, e os temporizadores são liberados ao sair da tela.
- A aparência usa variáveis semânticas em `src/styles.css`; marca e textos institucionais ficam em `core/config/product.ts`. Não há seletor de temas. Metadados estáticos do documento ficam em `src/index.html`.

## Limitações conhecidas

O MVP segue as limitações da API: sem recuperação ou troca de senha administrativa, reemissão de chave após o sorteio, exclusão de grupo, edição de participante, reabertura ou novo sorteio. A chave deve ser guardada pelo participante. Um organizador que emite uma chave conhece essa chave; não há promessa de sigilo contra quem a reteve.

As ilustrações SVG originais são a versão funcional entregue; futuros mascotes em WebP/SVG podem substituir o arquivo atual. O QR Code usa uma dependência CommonJS pequena carregada sob demanda, explicitamente declarada no build. As fontes funcionam sem conexão externa após servir os assets locais.

As auditorias automatizadas não substituem testes manuais em aparelhos reais e leitores de tela. Consulte `RELATORIO_IMPLEMENTACAO_FRONTEND.md` para resultados, evidências e recomendações.
