# Operação Noel

Frontend Angular standalone para amigo secreto: **uma conta por pessoa**, com e-mail/senha, para organizar e participar de vários grupos. A mesma conta consulta apenas seus próprios resultados. Identidade natalina, Noel/rena, fontes, paleta, presente dourado e responsividade foram preservados.

## Execução local

Node 22.13.1/npm 10.9.2, Angular 20.3, TypeScript strict, Tailwind 4, RxJS/Signals, Lucide, fontes locais e QR Code local. Nenhuma dependência nova foi adicionada nesta refatoração.

```bash
npm ci
npm start
```

Desenvolvimento em `http://127.0.0.1:4200`, proxy existente `/api/**` para `http://127.0.0.1:8080`. Iniciar separadamente backend atual com H2 **novo e descartável**; não abrir a V1 nova contra bancos anteriores. Não reutilizar base/servidor de produção. Configurações de ambiente/proxy/Firebase e budgets permanecem intactos.

API_BASE de produção continua `https://api.amigosecreto.bossawebsolutions.com.br/api/v1`. **Não publicar no web.app**: cookies SameSite=Lax exigem frontend HTTPS no mesmo site da API, sob `bossawebsolutions.com.br`. Nome do domínio personalizado será definido/configurado depois de aprovação. CORS precisa da origem HTTPS exata; não usar cookies de terceiros, Bearer ou armazenamento de credenciais como contorno.

## Bloqueio de integração identificado

A versão atual do backend remove o cookie CSRF em respostas autenticadas, inclusive `GET /auth/me`, e invalida o token que a SPA deve manter em memória. Operações administrativas consecutivas falham com `403 CSRF_INVALID`. Há reprodução isolada, sem o Angular/proxy, em `tests/support/diagnose-backend-csrf.py`; resultado sanitizado em `auth-review/validation/backend-csrf-contract-result.json`. Nenhum controle foi desligado, nenhuma escrita foi repetida automaticamente e nenhum arquivo do backend foi alterado. **A aprovação integrada/publicação depende de corrigir esse defeito no backend em tarefa autorizada.** Consultar o relatório de autenticação do frontend para resultados efetivos e reprodução.

O OpenAPI copiado também declara indevidamente parâmetro query `token` em GET `/auth/csrf`; código/HTTP real aceitam a chamada sem query, como documentado no handoff. O cliente não envia query de autenticação. O arquivo foi preservado como exportação recebida; a divergência foi registrada para avaliação do backend.

## Fluxos e rotas

| Rota | Uso |
| --- | --- |
| `/` | Home pública, explicação do fluxo por conta |
| `/entrar` | Login global, e-mail/senha |
| `/cadastro` | Nome/e-mail/senha/confirmação; autentica automaticamente |
| `/meus-grupos` | Grupos que organizo e grupos dos quais participo, fonte exclusiva no backend |
| `/criar-grupo` | Criação autenticada, participação opcional desmarcada por padrão |
| `/grupos/:groupId` | Convite público; login/cadastro retornam aqui, sem inscrever automaticamente |
| `/grupos/:groupId/admin` | Administração pelo proprietário, autorização efetiva no backend |
| `/grupos/:groupId/resultado` | Resultado da própria participação, fechado por padrão |
| demais | Página não encontrada, sem compatibilidade com acessos antigos |

Cadastro/login aceitam somente destinos internos conhecidos em returnTo; IDs validados e URLs externas/queries/fragmentos/codificações suspeitas recusados. Guard espera a verificação da sessão; conteúdo protegido só é criado quando autenticado. Falha temporária apresenta tentativa de reconexão, preservando identidade conhecida e cookie, sem fingir logout. 401 limpa estado privado; 403 de permissão/participação não faz logout. Logout só é informado como concluído após revogação confirmada.

O convite público usa `/grupos/UUID`, nunca participationPath da API como URL HTML. Link/QR/WhatsApp convencional contêm somente esse convite. Sem telefone, senha por grupo, chave individual, segredo em fragmento, reemissão, adição manual sem conta ou histórico administrativo local. Somente a chave legada `operacao-noel.admin-groups.v1` é removida no início; outros dados do navegador não são apagados.

## Sessão, cookies e CSRF

AuthService centraliza inicialização via GET `/auth/me`, cadastro/login/logout e estado reativo: unchecked/authenticated/anonymous/unavailable. Identidade/expiração ficam em memória; conta é revalidada ao voltar à janela. Sessão real é cookie **HttpOnly**, host-only, Secure/Lax em produção, expiração absoluta até 30 dias. Sem JWT, refresh ou renovação artificial. Browser gerencia persistência; aplicativo não lê cookies nem armazena senhas, sessão, CSRF ou resultados em localStorage/sessionStorage/IndexedDB/URL.

ApiInterceptor verifica origem, porta e rotas exatas da API configurada, sem prefixos ingênuos, e usa withCredentials somente nelas. Authorization e headers de segurança não acompanham destinos externos ou semelhantes. ApiSecurityService obtém GET `/auth/csrf` com credentials, guarda somente token mascarado em memória e o envia por X-CSRF-TOKEN em mutações. Bootstrap concorrente compartilhado; mutações serializadas, inclusive renovação após login/cadastro/logout. Escritas pendentes de uma identidade anterior são recusadas após transição, e leituras antigas não apagam sessão nova nem entregam dados privados da conta anterior.

CSRF_INVALID invalida o token e tenta renovar uma vez, **sem repetir POST/PUT/DELETE**. Não há loops ou retentativa automática de escrita em rede/5xx. Chamadas têm timeout; resposta perdida exige conferir estado antes de tentar novamente. Sem logs de senha/cookie/CSRF ou cache offline/service worker. Respostas privadas não devem ser cacheadas por infraestrutura futura.

## Regras preservadas

Valores mínimo/máximo opcionais independentes, positivos até 9999999999.99 e duas casas; igualdade permitida e máximo ≥ mínimo. Vazio não vira zero, precisão inválida não é arredondada. Formatação BR centralizada. Endereço opcional independente do local, até 1000 UTF-16; Maps codificado exclusivamente no frontend, nova aba com noopener/noreferrer. PUT substitui opcionais: reenviar os que devem permanecer.

Senha de cadastro: oito pontos de código Unicode, maiúscula/minúscula/dígito/pontuação ou símbolo, Unicode bem formado e até 72 bytes UTF-8. Confirmação exata; nenhum trim/normalização/truncamento. Checklist dinâmico, mostrar/ocultar, colagem e gerenciadores permitidos. Login não reaplica complexidade. E-mail não é apresentado como verificado. Sem recuperação/troca de senha ou confirmação de e-mail.

Participação exige confirmação explícita, só envia sugestões e usa a conta da sessão. Organizador participante é inscrito na mesma criação; não há segunda chamada. Grupo OPEN aceita até 200; sorteio exige 3, é definitivo, respeita restrições direcionais e impossibilidade sem gravação parcial. Após DRAWN, composição/restrições/sorteio congelam, evento permanece editável. Administração não consulta pares/resultados de terceiros. Revelação própria segue oculta até a ação do usuário; fechar/sair/expirar sessão remove dados da interface.

## Testes e build

```bash
npm test
npm run test:e2e
npm run build -- --configuration production
```

Unitários Jasmine/Karma/Chrome; E2E Playwright/Chrome instalado e Axe. O comando E2E inicia stack próprio na porta **4300**, backend JAR somente leitura em porta aleatória e H2 novo em memória. Não reutiliza nem encerra serviços existentes, inclusive backend da IDE/servidor 4200. Exige JAR já compilado em `../../backend/amigo-secreto/target/amigo-secreto-1.0.0.jar`; não modifica o backend. Proxy temporário fica em auth-review e é removido; CORS autoriza apenas a origem HTTP de teste no processo descartável. Processos próprios encerram ao terminar.

A suíte completa mantém ativo o teste de integração que expõe o defeito descrito acima; não foi marcado como ignorado nem suas assertions foram removidas. Cenários de contrato simulado e testes reais são reportados separadamente. Mocks não representam aprovação da integração.

Validação adicional do **frontend completo** com HTTPS e origens distintas do mesmo site:

```bash
node tests/support/https-integration.cjs
python3 tests/support/diagnose-backend-csrf.py
```

O harness HTTPS usa dist já compilado, certificado/perfil temporários, origens reservadas front.noel.test/api.noel.test e backend com Secure=true/CORS exato. Substitui API_BASE **somente nos bytes servidos em memória**, sem editar environment/dist, e impede chamadas à produção. Não configura DNS/Firebase/Nginx. Usa apenas Chrome/Playwright/OpenSSL já disponíveis. O diagnóstico separado registra somente status/código e atributos de cookies, sem valores.

Build de produção gera `dist/`, sem publicação. Firebase Hosting, projeto, diretório/rewrite, ambientes e budgets foram preservados. Testes/reporters não geram traces/vídeos/screenshots automáticos de falha; capturas explícitas têm dados fictícios e nenhum segredo.

## Organização e evidências

core: DTOs, AuthService/SessionStateService, ApiSecurityService, interceptor, guard e validação de destino; features: auth/home/group/participant/admin/result; layouts: navegação e conteúdo autenticado; shared: campos, erros, convite, presente, Maps/faixas/datas e modais. Angular standalone/DI por construtor, sem biblioteca adicional de estado.

Matriz responsiva mantém 320×568, 360×640, 390×844, 412×915, 430×932, 768×1024, 1024×768, 1280×720, 1440×900, 1920×1080, 390×700 e 360×560. Estados novos, vazios, erros, formulários e modais exercitados com screenshots, overflow, erros JS e Axe. Interações existentes de teclado/foco e revelação foram preservadas/adaptadas.

Relatório local: `RELATORIO_REFACTOR_AUTENTICACAO_FRONTEND.md`. Evidências: `auth-review/`, `tests/artifacts/`, relatórios anteriores `responsive-review/` e `mel-review/`; todos ignorados pelo Git. Consultar resultados efetivos, limitações e checklist no relatório. Auditoria automatizada não substitui Safari/iPhone/Android físicos, teclado virtual e leitores de tela.

Publicação futura: corrigir bloqueio do backend, repetir a suíte integrada completa, aprovar o frontend, configurar domínio HTTPS mesmo site e CORS exato, preparar base nova conforme procedimento do backend e publicar versões coordenadas. Nada foi publicado ou alterado na infraestrutura nesta tarefa.
