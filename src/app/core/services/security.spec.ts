import { TestBed } from '@angular/core/testing';
import {
  provideHttpClient,
  HTTP_INTERCEPTORS,
  withInterceptorsFromDi,
  HttpClient,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  Router,
  provideRouter,
  UrlTree,
} from '@angular/router';
import { CredentialsService } from './credentials.service';
import { ApiInterceptor } from '../interceptors/api.interceptor';
import { AdminGuard } from '../guards/admin.guard';
import { GroupRouteReuseStrategy } from '../config/route-reuse';
const id = '12345678-1234-4234-8234-123456789abc';
const other = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const admin = 'A'.repeat(43);
const participant = 'B'.repeat(43);
describe('Isolamento de credenciais e rotas', () => {
  let credentials: CredentialsService;
  let http: HttpClient;
  let controller: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: ApiInterceptor, multi: true },
      ],
    });
    credentials = TestBed.inject(CredentialsService);
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    credentials.saveAdmin(id, {
      accessToken: admin,
      tokenType: 'Bearer',
      expiresAt: '2100-01-01T00:00:00Z',
    });
    credentials.participantToken.set(participant);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });
  afterEach(() => controller.verify());
  it('associa cada sessão ao grupo e usa a validade efetiva', () => {
    expect(credentials.adminToken(other)).toBeNull();
    expect(credentials.adminToken(id)).toBe(admin);
    credentials.saveAdmin(id, {
      accessToken: admin,
      tokenType: 'Bearer',
      expiresAt: '2000-01-01T00:00:00Z',
    });
    expect(credentials.adminToken(id)).toBeNull();
    expect(credentials.expiredGroup()).toBe(id);
  });
  it('não anexa credenciais a endpoints públicos, login, outra origem ou URL semelhante', () => {
    for (const url of [
      `/api/v1/groups/${id}`,
      `/api/v1/groups/${id}/participants`,
      `/api/v1/groups/${id}/admin/sessions`,
      `https://outside.example/api/v1/me/result`,
      '/api/v1evil/me/result',
      `/api/v1/groups/${id}/admin/unknown`,
    ]) {
      http.get(url).subscribe();
      const req = controller.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBeFalse();
      req.flush({});
    }
  });
  it('envia apenas a credencial administrativa às rotas administrativas autorizadas', () => {
    for (const suffix of [
      '',
      '/participants',
      '/participants/1/token',
      '/restrictions',
      '/draw',
      '/sessions/current',
    ]) {
      const url = `/api/v1/groups/${id}/admin${suffix}`;
      http.get(url).subscribe();
      const req = controller.expectOne(url);
      expect(req.request.headers.get('Authorization')).toBe(`Bearer ${admin}`);
      req.flush({});
    }
  });
  it('envia somente a credencial individual a /me/result', () => {
    http.get('/api/v1/me/result').subscribe();
    const req = controller.expectOne('/api/v1/me/result');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${participant}`);
    req.flush({});
  });
  it('nunca reutiliza o token de um grupo para administrar outro', () => {
    http.get(`/api/v1/groups/${other}/admin`).subscribe();
    const req = controller.expectOne(`/api/v1/groups/${other}/admin`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });
  it('apaga só a sessão administrativa rejeitada e pede login', () => {
    http.get(`/api/v1/groups/${id}/admin`).subscribe({ error: () => undefined });
    controller
      .expectOne(`/api/v1/groups/${id}/admin`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(credentials.adminToken(id)).toBeNull();
    expect(credentials.participantToken()).toBe(participant);
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith([
      '/grupos',
      id,
      'admin',
      'entrar',
    ]);
  });
  it('remove a credencial individual em 401 sem encerrar a sessão do organizador', () => {
    http.get('/api/v1/me/result').subscribe({ error: () => undefined });
    controller
      .expectOne('/api/v1/me/result')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(credentials.participantToken()).toBeNull();
    expect(credentials.adminToken(id)).toBe(admin);
  });
  it('protege o painel e redireciona quando não há sessão do grupo', () => {
    const guard = TestBed.inject(AdminGuard);
    const route = { paramMap: convertToParamMap({ groupId: id }) } as ActivatedRouteSnapshot;
    expect(guard.canActivate(route)).toBeTrue();
    credentials.clearAdmin(id);
    expect(guard.canActivate(route) instanceof UrlTree).toBeTrue();
  });
  it('recria a tela ao trocar o grupo para descartar estado privado anterior', () => {
    const strategy = new GroupRouteReuseStrategy();
    const config = { path: 'grupos/:groupId' };
    const current = {
      routeConfig: config,
      paramMap: convertToParamMap({ groupId: id }),
    } as ActivatedRouteSnapshot;
    const future = {
      routeConfig: config,
      paramMap: convertToParamMap({ groupId: other }),
    } as ActivatedRouteSnapshot;
    expect(strategy.shouldReuseRoute(future, current)).toBeFalse();
    expect(strategy.shouldReuseRoute(current, current)).toBeTrue();
  });
});
