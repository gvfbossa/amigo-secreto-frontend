/* Real Angular production bundle and read-only backend JAR, local HTTPS and same-site origins. */
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const https = require('node:https');
const { spawn, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const artifacts = path.join(root, 'auth-review/validation');
fs.mkdirSync(artifacts, { recursive: true });
const temp = fs.mkdtempSync(path.join(artifacts, 'https-disposable-'));
const productionApi = 'https://api.amigosecreto.bossawebsolutions.com.br/api/v1';
const checks = [];
let java, server, context;
const check = (name, condition) => {
  if (!condition) throw Error(name);
  checks.push(name);
  process.stdout.write('OK: ' + name + '\n');
};
const freePort = () =>
  new Promise((resolve) => {
    const listener = net.createServer();
    listener.listen(0, '127.0.0.1', () => {
      const port = listener.address().port;
      listener.close(() => resolve(port));
    });
  });
const assert = (condition, name) => check(name, condition);
(async () => {
  const apiPort = await freePort(),
    frontPort = await freePort();
  const api = 'https://api.noel.test:' + apiPort,
    front = 'https://front.noel.test:' + frontPort;
  const dist = root + '/dist';
  check(
    'test build contains exact API_BASE marker before local-only substitution',
    fs
      .readdirSync(dist)
      .filter((f) => f.endsWith('.js'))
      .some((f) => fs.readFileSync(dist + '/' + f, 'utf8').includes(productionApi)),
  );
  for (const args of [
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      temp + '/key.pem',
      '-out',
      temp + '/cert.pem',
      '-days',
      '1',
      '-subj',
      '/CN=api.noel.test',
      '-addext',
      'subjectAltName=DNS:api.noel.test,DNS:front.noel.test',
    ],
    [
      'pkcs12',
      '-export',
      '-out',
      temp + '/test.p12',
      '-inkey',
      temp + '/key.pem',
      '-in',
      temp + '/cert.pem',
      '-passout',
      'pass:synthetic-test-tls',
    ],
  ]) {
    if (spawnSync('openssl', args, { stdio: 'ignore' }).status !== 0)
      throw Error('TLS test certificate generation');
  }
  const env = { ...process.env };
  for (const key of [
    'SPRING_PROFILES_ACTIVE',
    'JAVA_TOOL_OPTIONS',
    'DB_URL',
    'DB_USERNAME',
    'DB_PASSWORD',
    'COOKIE_SECURE',
    'CORS_ORIGINS',
    'TRUSTED_PROXY_IPS',
  ])
    delete env[key];
  Object.assign(env, {
    SERVER_SSL_ENABLED: 'true',
    SERVER_SSL_KEY_STORE: temp + '/test.p12',
    SERVER_SSL_KEY_STORE_TYPE: 'PKCS12',
    SERVER_SSL_KEY_STORE_PASSWORD: 'synthetic-test-tls',
  });
  const log = fs.openSync(artifacts + '/backend-https.log', 'w');
  java = spawn(
    'java',
    [
      '-jar',
      path.resolve(root, '../../backend/amigo-secreto/target/amigo-secreto-1.0.0.jar'),
      '--server.port=' + apiPort,
      '--server.address=127.0.0.1',
      '--spring.profiles.active=local',
      '--spring.datasource.url=jdbc:h2:mem:frontend-https-auth',
      '--spring.datasource.username=sa',
      '--spring.datasource.password=',
      '--app.cookie-secure=true',
      '--app.cors-origins=' + front,
    ],
    { cwd: root, env, stdio: ['ignore', log, log] },
  );
  fs.closeSync(log);
  server = https.createServer(
    { key: fs.readFileSync(temp + '/key.pem'), cert: fs.readFileSync(temp + '/cert.pem') },
    (req, res) => {
      let file;
      try {
        const pathname = decodeURIComponent(new URL(req.url, front).pathname);
        file = path.resolve(dist, '.' + pathname);
        if (!file.startsWith(dist + '/') && !file.endsWith('/dist')) throw Error();
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) file = dist + '/index.html';
      const ext = path.extname(file);
      res.setHeader(
        'Content-Type',
        {
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.svg': 'image/svg+xml',
          '.woff2': 'font/woff2',
          '.html': 'text/html',
        }[ext] || 'application/octet-stream',
      );
      res.setHeader('Cache-Control', 'no-store');
      // Runtime test mapping only: no source/environment/build output file is edited.
      res.end(
        ext === '.js'
          ? fs.readFileSync(file, 'utf8').replaceAll(productionApi, api + '/api/v1')
          : fs.readFileSync(file),
      );
    },
  );
  await new Promise((resolve) => server.listen(frontPort, '127.0.0.1', resolve));
  for (let n = 0; n < 180; n++) {
    if (java.exitCode !== null) throw Error('HTTPS backend startup ended');
    const ready = await new Promise((resolve) => {
      const req = https.get(
        {
          hostname: '127.0.0.1',
          port: apiPort,
          path: '/actuator/health',
          rejectUnauthorized: false,
        },
        (res) => {
          res.resume();
          resolve(res.statusCode === 200);
        },
      );
      req.on('error', () => resolve(false));
    });
    if (ready) break;
    if (n === 179) throw Error('HTTPS backend startup timeout');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const options = {
    channel: 'chrome',
    headless: true,
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
    args: [
      '--no-sandbox',
      '--no-proxy-server',
      '--host-resolver-rules=MAP api.noel.test 127.0.0.1, MAP front.noel.test 127.0.0.1',
    ],
  };
  async function open() {
    context = await chromium.launchPersistentContext(temp + '/profile', options);
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return [front, api].includes(url.origin) || ['data:', 'blob:'].includes(url.protocol)
        ? route.continue()
        : route.abort();
    });
    return context.newPage();
  }
  let page = await open();
  await page.goto(front + '/cadastro?returnTo=%2Fcriar-grupo');
  await page.getByLabel(/^Nome(?: \*)?$/).fill('Ana HTTPS');
  await page.getByLabel(/^E-mail(?: \*)?$/).fill('ana-https@example.test');
  await page.getByLabel(/^Senha(?: \*)?$/).fill('Ficticio!2026');
  await page.getByLabel(/^Confirmação de senha(?: \*)?$/).fill('Ficticio!2026');
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await page.getByLabel('Nome do grupo').waitFor();
  check(
    'real HTTPS registration automatically authenticates and returns to intended creation',
    new URL(page.url()).pathname === '/criar-grupo',
  );
  const cookies = await context.cookies(api);
  check(
    'session cookie is Secure HttpOnly host-only Lax with persistent expiration',
    cookies.some(
      (c) =>
        c.name === '__Host-noel-session' &&
        c.httpOnly &&
        c.secure &&
        c.domain === 'api.noel.test' &&
        c.sameSite === 'Lax' &&
        c.expires > Date.now() / 1000,
    ),
  );
  check(
    'frontend JavaScript stores no credentials',
    await page.evaluate(
      () => document.cookie === '' && localStorage.length === 0 && sessionStorage.length === 0,
    ),
  );
  await context.close();
  context = null;
  page = await open();
  await page.goto(front + '/criar-grupo');
  await page.getByLabel('Nome do grupo').waitFor();
  check(
    'full browser close/reopen restores real session through auth/me',
    new URL(page.url()).pathname === '/criar-grupo',
  );
  check(
    'organizer participation is unchecked by default',
    !(await page.getByLabel('Também quero participar').isChecked()),
  );
  await page.getByLabel('Nome do grupo').fill('TESTE HTTPS NOEL');
  await page.getByLabel('Data do encontro').fill('2100-12-25');
  await page.getByLabel('Valor mínimo').fill('50,00');
  await page.getByLabel('Endereço completo').fill('Rua Fictícia, 10');
  await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
  await page.getByRole('heading', { name: 'Seu grupo está pronto!' }).waitFor();
  const invitation = await page.getByLabel('Link público de participação').inputValue(),
    group = new URL(invitation).pathname.split('/').at(-1);
  check(
    'real HTTPS group creation returns public invitation without secret',
    !new URL(invitation).hash && !new URL(invitation).search,
  );
  await page.goto(front + '/grupos/' + group + '/resultado');
  await page.getByRole('alert').filter({ hasText: 'não participa' }).waitFor();
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.locator('#mobile-menu').getByRole('button', { name: 'Sair', exact: true }).waitFor();
  check(
    'organizer without membership cannot read individual result',
    await page.getByRole('button', { name: 'Sair', exact: true }).isVisible(),
  );
  await page.goto(invitation);
  await page.getByRole('button', { name: 'Confirmar minha participação' }).waitFor();
  check(
    'invitation does not auto-enroll authenticated organizer',
    await page.getByLabel('Sugestões de presentes').isVisible(),
  );
  await page.getByRole('button', { name: 'Confirmar minha participação' }).click();
  await page.getByRole('heading', { name: 'Participação confirmada!' }).waitFor();
  await page.goto(front + '/meus-grupos');
  await page.locator('.history-list li').nth(1).waitFor();
  check(
    'account lists show organizer in both categories after explicit participation',
    (await page.locator('.history-list li').count()) === 2,
  );
  await page.route(api + '/api/v1/auth/me', (route) => route.abort());
  await page.reload();
  await page.getByRole('heading', { name: 'Vamos tentar de novo?' }).waitFor();
  check(
    'temporary communication failure does not clear persistent cookie',
    (await context.cookies(api)).some((c) => c.name === '__Host-noel-session'),
  );
  await page.unroute(api + '/api/v1/auth/me');
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await page.locator('.history-list li').nth(1).waitFor();
  check(
    'retry restores session without another login',
    (await page.locator('.history-list li').count()) === 2,
  );
  const denied = await page.evaluate(
    async (base) =>
      (await fetch(base + '/api/v1/auth/logout', { method: 'POST', credentials: 'include' }))
        .status,
    api,
  );
  check('backend rejects browser logout without CSRF', denied === 403);
  check(
    'cross-origin call without credentials cannot authenticate',
    (await page.evaluate(
      async (base) => (await fetch(base + '/api/v1/auth/me', { credentials: 'omit' })).status,
      api,
    )) === 401,
  );
  await page.screenshot({
    path: root + '/auth-review/https-my-groups-390x844.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await page.waitForURL(front + '/');
  await page.goto(front + '/meus-grupos');
  await page.getByRole('heading', { name: 'Entre na sua conta' }).waitFor();
  check(
    'real logout revokes cookie and guards return to login',
    new URL(page.url()).pathname === '/entrar',
  );
  fs.writeFileSync(
    artifacts + '/https-integration-result.json',
    JSON.stringify(
      {
        result: 'PASS',
        browser: 'Chrome',
        checks,
        scope:
          'Full Angular production bundle, local API_BASE substitution in served bytes only, HTTPS distinct same-site .test origins, disposable H2',
      },
      null,
      2,
    ) + '\n',
  );
  process.stdout.write('PASS: ' + checks.length + ' full frontend HTTPS checks\n');
})()
  .catch((error) => {
    process.stderr.write(
      'HTTPS integration failed: ' +
        error.name +
        '; last passed: ' +
        checks.at(-1) +
        '; inspect sanitized artifacts.\n',
    );
    fs.writeFileSync(
      artifacts + '/https-integration-result.json',
      JSON.stringify(
        { result: 'FAIL', checks, lastPassed: checks.at(-1), errorType: error.name },
        null,
        2,
      ) + '\n',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    if (context) await context.close();
    if (server) await new Promise((resolve) => server.close(resolve));
    if (java && java.exitCode === null) {
      java.kill('SIGTERM');
      await new Promise((resolve) => java.once('exit', resolve));
    }
    fs.rmSync(temp, { recursive: true, force: true });
  });
