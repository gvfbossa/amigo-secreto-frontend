import { TestBed } from '@angular/core/testing';
import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiInterceptor } from '../interceptors/api.interceptor';
import { API_URL, trustedApiPath } from '../config/api-target';
import { AuthService } from './auth.service';
import { ApiService } from './api.service';
import { SessionStateService } from './session-state.service';
const id = '12345678-1234-4234-8234-123456789abc';
const original = {
  user: { id, name: 'Ana', email: 'ana@example.test', createdAt: '2026-12-02T12:00:00Z' },
  expiresAt: '2100-01-01T00:00:00Z',
};
async function settle() {
  for (let i = 0; i < 12; i++) await Promise.resolve();
}
describe('Perfil e participação própria com segurança existente', () => {
  let backend: HttpTestingController,
    auth: AuthService,
    state: SessionStateService,
    api: ApiService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api/v1' },
        { provide: HTTP_INTERCEPTORS, useClass: ApiInterceptor, multi: true },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    state = TestBed.inject(SessionStateService);
    api = TestBed.inject(ApiService);
    state.accept(original);
  });
  afterEach(() => backend.verify());
  function bootstrap() {
    const r = backend.expectOne('/api/v1/auth/csrf');
    expect(r.request.withCredentials).toBeTrue();
    r.flush({ headerName: 'X-CSRF-TOKEN', token: 'masked' });
  }
  it('permite somente a origem, porta, UUID e caminho exatos de participação', () => {
    const base = 'https://api.example/api/v1',
      own = '/groups/' + id + '/participants/me';
    expect(trustedApiPath('https://api.example/api/v1' + own, base, 'https://front.example')).toBe(
      own,
    );
    for (const url of [
      'https://api.example.evil/api/v1' + own,
      'https://api.example:444/api/v1' + own,
      'https://api.example/api/v1/groups/invalid/participants/me',
      'https://api.example/api/v1' + own + '/extra',
      'https://api.example/api/v1' + own + '?userId=x',
      'https://api.example/api/v1' + own + '#token',
      'https://api.example/api/v1/groups/' + id + '/participants/%6de',
    ])
      expect(trustedApiPath(url, base, 'https://front.example')).toBeNull();
  });
  it('atualiza identidade e expiresAt sem login, rotação CSRF ou perda de sessão; ignora GET anterior', async () => {
    const old = auth.restore();
    const pendingRead = backend.expectOne('/api/v1/auth/me');
    const updated = {
      ...original,
      user: { ...original.user, name: 'Ana Nova', email: 'nova@example.test' },
      expiresAt: '2100-02-01T00:00:00Z',
    };
    const saved = auth.updateProfile({ name: updated.user.name, email: updated.user.email });
    await settle();
    bootstrap();
    await settle();
    const put = backend.expectOne('/api/v1/auth/me');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ name: 'Ana Nova', email: 'nova@example.test' });
    expect(put.request.withCredentials).toBeTrue();
    expect(put.request.headers.get('X-CSRF-TOKEN')).toBe('masked');
    put.flush(updated);
    await saved;
    pendingRead.flush(original);
    await old;
    expect(state.status()).toBe('authenticated');
    expect(state.identity()).toEqual(updated);
    api.updateMyParticipation(id, { giftSuggestions: null }).subscribe();
    await settle();
    const next = backend.expectOne('/api/v1/groups/' + id + '/participants/me');
    expect(next.request.withCredentials).toBeTrue();
    expect(next.request.headers.get('X-CSRF-TOKEN')).toBe('masked');
    expect(next.request.headers.has('Authorization')).toBeFalse();
    next.flush({});
    backend.expectNone('/api/v1/auth/csrf');
  });
  it('não substitui dados locais quando e-mail está indisponível e não repete a escrita', async () => {
    let code = '';
    const save = auth
      .updateProfile({ name: 'Outra', email: 'used@example.test' })
      .catch((e: HttpErrorResponse) => {
        code = e.error.code;
      });
    await settle();
    bootstrap();
    await settle();
    backend
      .expectOne('/api/v1/auth/me')
      .flush({ code: 'EMAIL_UNAVAILABLE' }, { status: 409, statusText: 'Conflict' });
    await save;
    expect(code).toBe('EMAIL_UNAVAILABLE');
    expect(state.identity()).toEqual(original);
    backend.expectNone('/api/v1/auth/me');
  });
  it('não restaura identidade após expiração durante uma atualização pendente', async () => {
    let code = '';
    const save = auth
      .updateProfile({ name: 'Nova', email: 'nova@example.test' })
      .catch((e: HttpErrorResponse) => {
        code = e.error.code;
      });
    await settle();
    bootstrap();
    await settle();
    const put = backend.expectOne('/api/v1/auth/me');
    state.anonymous();
    put.flush(original);
    await save;
    expect(code).toBe('SESSION_CHANGED');
    expect(state.status()).toBe('anonymous');
    expect(state.user()).toBeNull();
  });
  it('GET próprio envia cookies sem expor Authorization ou token CSRF', () => {
    api.myParticipation(id).subscribe();
    const get = backend.expectOne('/api/v1/groups/' + id + '/participants/me');
    expect(get.request.method).toBe('GET');
    expect(get.request.withCredentials).toBeTrue();
    expect(get.request.headers.has('X-CSRF-TOKEN')).toBeFalse();
    expect(get.request.headers.has('Authorization')).toBeFalse();
    get.flush({});
  });
});
