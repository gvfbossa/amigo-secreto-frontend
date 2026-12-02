import { TestBed } from '@angular/core/testing';
import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { ApiInterceptor } from '../interceptors/api.interceptor';
import { API_URL, trustedApiPath } from '../config/api-target';
import { ApiSecurityService } from './api-security.service';
import { AuthService } from './auth.service';
import { SessionStateService } from './session-state.service';
import { GroupRouteReuseStrategy } from '../config/route-reuse';
import { convertToParamMap } from '@angular/router';
import { AuthGuard } from '../guards/auth.guard';
import { safeReturnTo } from '../../shared/utils/navigation';
import { errorMessage } from '../../shared/utils/errors';
const id = '12345678-1234-4234-8234-123456789abc';
const identity = {
  user: { id, name: 'Ana', email: 'ana@example.test', createdAt: '2026-12-02T00:00:00Z' },
  expiresAt: '2100-01-01T00:00:00Z',
};
async function settle(): Promise<void> {
  for (let i = 0; i < 12; i++) await Promise.resolve();
}
describe('Sessão HttpOnly e CSRF', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;
  let state: SessionStateService;
  let security: ApiSecurityService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api/v1' },
        { provide: HTTP_INTERCEPTORS, useClass: ApiInterceptor, multi: true },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    state = TestBed.inject(SessionStateService);
    security = TestBed.inject(ApiSecurityService);
  });
  afterEach(() => backend.verify());
  function csrf(token = 'masked-csrf'): void {
    const request = backend.expectOne('/api/v1/auth/csrf');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.params.keys()).toEqual([]);
    request.flush({ headerName: 'X-CSRF-TOKEN', token });
  }
  it('começa sem verificar e restaura identidade com uma única consulta concorrente', async () => {
    expect(state.status()).toBe('unchecked');
    const a = auth.ensure(),
      b = auth.ensure();
    const request = backend.expectOne('/api/v1/auth/me');
    expect(request.request.withCredentials).toBeTrue();
    request.flush(identity);
    await Promise.all([a, b]);
    expect(state.status()).toBe('authenticated');
    expect(state.user()?.name).toBe('Ana');
  });
  it('distingue 401 de falha temporária e preserva identidade em erro de comunicação', async () => {
    state.accept(identity);
    let promise = auth.restore();
    backend.expectOne('/api/v1/auth/me').flush({}, { status: 503, statusText: 'Unavailable' });
    await promise;
    expect(state.status()).toBe('unavailable');
    expect(state.user()?.id).toBe(id);
    promise = auth.restore();
    backend
      .expectOne('/api/v1/auth/me')
      .flush({ code: 'UNAUTHORIZED' }, { status: 401, statusText: 'Unauthorized' });
    await promise;
    expect(state.status()).toBe('anonymous');
    expect(state.user()).toBeNull();
  });
  it('não envia cookies ou headers de segurança para destinos parecidos ou externos', () => {
    for (const url of [
      'https://api.example.evil/api/v1/auth/me',
      '//evil.example/api/v1/auth/me',
      '/api/v1evil/auth/me',
      '/api/v1/groups/' + id + '/admin/unknown',
      '/api/v1/auth/me?token=x',
      '/api/v1/%61uth/me',
      '/api/v1/groups/' + id + '/admin/sessions',
    ]) {
      http
        .get(url, {
          withCredentials: true,
          headers: { Authorization: 'Bearer obsolete', 'X-CSRF-TOKEN': 'never-send' },
        })
        .subscribe();
      const request = backend.expectOne(url);
      expect(request.request.withCredentials).toBeFalse();
      expect(request.request.headers.has('Authorization')).toBeFalse();
      expect(request.request.headers.has('X-CSRF-TOKEN')).toBeFalse();
      request.flush({});
    }
  });
  it('compara origens e rotas reais, sem prefixos ingênuos, também para URL absoluta', () => {
    expect(
      trustedApiPath(
        'https://api.example/api/v1/auth/me',
        'https://api.example/api/v1',
        'https://front.example',
      ),
    ).toBe('/auth/me');
    for (const url of [
      'https://api.example.evil/api/v1/auth/me',
      'https://api.example@evil.example/api/v1/auth/me',
      'https://api.example:444/api/v1/auth/me',
      'https://api.example/api/v10/auth/me',
      'https://api.example/api/v1/auth/me#x',
      'https://api.example/api/v1/auth/me?x=y',
    ])
      expect(trustedApiPath(url, 'https://api.example/api/v1', 'https://front.example')).toBeNull();
  });
  it('deduplica o bootstrap e serializa mutações concorrentes com token somente em memória', async () => {
    const seen: unknown[] = [];
    http.post('/api/v1/groups', {}).subscribe((v) => seen.push(v));
    http.post('/api/v1/groups', {}).subscribe((v) => seen.push(v));
    await settle();
    csrf();
    await settle();
    let request = backend.expectOne('/api/v1/groups');
    expect(request.request.headers.get('X-CSRF-TOKEN')).toBe('masked-csrf');
    request.flush({ id: 1 });
    await settle();
    request = backend.expectOne('/api/v1/groups');
    request.flush({ id: 2 });
    await settle();
    expect(seen.length).toBe(2);
    backend.expectNone('/api/v1/auth/csrf');
  });
  it('cadastro autentica automaticamente, renova CSRF e cancela escrita da identidade anterior', async () => {
    const signup = auth.register({
      name: 'Ana',
      email: 'ana@example.test',
      password: 'Senha!2026',
      passwordConfirmation: 'Senha!2026',
    });
    let code = '';
    http
      .post('/api/v1/groups', {})
      .subscribe({ error: (error: HttpErrorResponse) => (code = error.error.code) });
    await settle();
    csrf('before');
    await settle();
    const request = backend.expectOne('/api/v1/auth/register');
    expect(request.request.body.password).toBe('Senha!2026');
    request.flush(identity);
    await settle();
    csrf('after');
    await signup;
    await settle();
    expect(state.user()?.name).toBe('Ana');
    expect(code).toBe('SESSION_CHANGED');
    backend.expectNone('/api/v1/groups');
    http.post('/api/v1/groups', {}).subscribe();
    await settle();
    const current = backend.expectOne('/api/v1/groups');
    expect(current.request.headers.get('X-CSRF-TOKEN')).toBe('after');
    current.flush({});
    await settle();
  });
  it('logout revoga, limpa identidade e renova proteção sem persistir credenciais', async () => {
    state.accept(identity);
    const done = auth.logout();
    await settle();
    csrf();
    await settle();
    const request = backend.expectOne('/api/v1/auth/logout');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush(null);
    await settle();
    csrf('fresh');
    await done;
    expect(state.status()).toBe('anonymous');
    expect(state.user()).toBeNull();
  });
  it('login inválido é erro de credenciais, 403 não encerra sessão e CSRF_INVALID não repete POST', async () => {
    state.accept(identity);
    const login = auth
      .login({ email: 'ana@example.test', password: 'Wrong!2026' })
      .catch((error) => error);
    await settle();
    csrf();
    await settle();
    backend
      .expectOne('/api/v1/auth/login')
      .flush({ code: 'INVALID_CREDENTIALS' }, { status: 401, statusText: 'Unauthorized' });
    await login;
    expect(state.status()).toBe('authenticated');
    for (const code of ['FORBIDDEN', 'NOT_PARTICIPATING']) {
      http.get('/api/v1/groups/' + id + '/result').subscribe({ error: () => undefined });
      backend
        .expectOne('/api/v1/groups/' + id + '/result')
        .flush({ code }, { status: 403, statusText: 'Forbidden' });
      expect(state.status()).toBe('authenticated');
    }
    let failure = '';
    http
      .post('/api/v1/groups', {})
      .subscribe({ error: (error: HttpErrorResponse) => (failure = error.error.code) });
    await settle();
    backend
      .expectOne('/api/v1/groups')
      .flush({ code: 'CSRF_INVALID' }, { status: 403, statusText: 'Forbidden' });
    await settle();
    csrf('new');
    await settle();
    expect(failure).toBe('CSRF_INVALID');
    backend.expectNone('/api/v1/groups');
    expect(state.status()).toBe('authenticated');
  });
  it('resposta antiga 401 não invalida sessão que acabou de mudar', async () => {
    const old = auth.restore();
    state.accept(identity);
    backend
      .expectOne('/api/v1/auth/me')
      .flush({ code: 'UNAUTHORIZED' }, { status: 401, statusText: 'Unauthorized' });
    await old;
    expect(state.status()).toBe('authenticated');
  });
  it('não entrega leitura privada de uma identidade anterior', () => {
    state.accept(identity);
    let code = '';
    http
      .get('/api/v1/me/groups')
      .subscribe({ error: (error: HttpErrorResponse) => (code = error.error.code) });
    state.anonymous();
    backend.expectOne('/api/v1/me/groups').flush({ administered: [], participating: [] });
    expect(code).toBe('SESSION_CHANGED');
  });
  it('cancelamento de requisição enfileirada não cria registro depois da navegação', async () => {
    const subscription = http.post('/api/v1/groups', {}).subscribe();
    subscription.unsubscribe();
    await settle();
    backend.expectNone('/api/v1/auth/csrf');
    backend.expectNone('/api/v1/groups');
  });
  it('guard espera sessão, preserva destino e não redireciona falha de rede para login', async () => {
    const guard = TestBed.inject(AuthGuard);
    let result = guard.canActivateChild(
      {} as ActivatedRouteSnapshot,
      { url: '/criar-grupo' } as RouterStateSnapshot,
    );
    backend
      .expectOne('/api/v1/auth/me')
      .flush({ code: 'UNAUTHORIZED' }, { status: 401, statusText: 'Unauthorized' });
    expect((await result) instanceof UrlTree).toBeTrue();
    state.status.set('unchecked');
    result = guard.canActivateChild(
      {} as ActivatedRouteSnapshot,
      { url: '/criar-grupo' } as RouterStateSnapshot,
    );
    backend.expectOne('/api/v1/auth/me').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(await result).toBeTrue();
    expect(state.status()).toBe('unavailable');
  });
  it('remove somente o histórico legado, tratando storage bloqueado', () => {
    expect(() => {
      spyOn(Storage.prototype, 'removeItem').and.throwError('blocked');
      new AuthService(http, '/api/v1', state).ngOnDestroy();
    }).not.toThrow();
  });
});
describe('Destinos e erros seguros', () => {
  it('aceita só rotas internas conhecidas e rejeita redirects externos ou codificados', () => {
    for (const path of [
      '/criar-grupo',
      '/meus-grupos',
      '/grupos/' + id,
      '/grupos/' + id + '/admin',
      '/grupos/' + id + '/resultado',
    ])
      expect(safeReturnTo(path)).toBe(path);
    for (const path of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/%2f%2fevil.example',
      '/grupos/invalid',
      '/entrar',
      '/meus-grupos?x=1',
      '/grupos/' + id + '#secret',
    ])
      expect(safeReturnTo(path)).toBe('/meus-grupos');
  });
  it('diferencia códigos e não exibe detalhes internos', () => {
    for (const code of [
      'INVALID_CREDENTIALS',
      'CSRF_INVALID',
      'FORBIDDEN',
      'NOT_PARTICIPATING',
      'EMAIL_UNAVAILABLE',
      'ALREADY_PARTICIPATING',
      'RATE_LIMITED',
    ])
      expect(
        errorMessage(
          new HttpErrorResponse({
            status: code === 'INVALID_CREDENTIALS' ? 401 : 403,
            error: { code },
          }),
        ),
      ).not.toContain('SQL');
    expect(
      errorMessage(
        new HttpErrorResponse({ status: 500, error: { message: 'SQL password secret' } }),
      ),
    ).not.toContain('SQL');
  });
});

describe('Descarte ao trocar grupo', () => {
  it('recria a tela privada em mudança do UUID e preserva a mesma rota/mesmo grupo', () => {
    const strategy = new GroupRouteReuseStrategy(),
      config = { path: 'grupos/:groupId' };
    const current = {
      routeConfig: config,
      paramMap: convertToParamMap({ groupId: id }),
    } as ActivatedRouteSnapshot;
    const future = {
      routeConfig: config,
      paramMap: convertToParamMap({ groupId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }),
    } as ActivatedRouteSnapshot;
    expect(strategy.shouldReuseRoute(future, current)).toBeFalse();
    expect(strategy.shouldReuseRoute(current, current)).toBeTrue();
  });
});
