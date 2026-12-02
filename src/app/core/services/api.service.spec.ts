import { Observable } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiService } from './api.service';
import { errorMessage } from '../../shared/utils/errors';
import { HttpErrorResponse } from '@angular/common/http';
import { participantForm } from '../../shared/utils/forms';
describe('Contratos HTTP', () => {
  let api: ApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('usa os 16 endpoints reais e não envia corpo nas operações sem DTO', () => {
    const id = '12345678-1234-4234-8234-123456789abc';
    const base = `/api/v1/groups/${id}`;
    const input = {
      name: 'Teste',
      organizerName: 'Ana',
      eventDate: '2100-12-25',
      minGiftAmount: 50,
      maxGiftAmount: 100,
      address: null,
      description: null,
      location: null,
    };
    const p = { name: 'Lia', giftSuggestions: null };
    const operations: {
      call: () => Observable<unknown>;
      url: string;
      method: string;
      body: unknown;
    }[] = [
      {
        call: () => api.create({ ...input, adminPassword: '1234567890' }),
        url: '/api/v1/groups',
        method: 'POST',
        body: { ...input, adminPassword: '1234567890' },
      },
      { call: () => api.publicGroup(id), url: base, method: 'GET', body: null },
      { call: () => api.join(id, p), url: base + '/participants', method: 'POST', body: p },
      {
        call: () => api.login(id, ' senha12345 '),
        url: base + '/admin/sessions',
        method: 'POST',
        body: { password: ' senha12345 ' },
      },
      { call: () => api.adminGroup(id), url: base + '/admin', method: 'GET', body: null },
      { call: () => api.update(id, input), url: base + '/admin', method: 'PUT', body: input },
      {
        call: () => api.logout(id),
        url: base + '/admin/sessions/current',
        method: 'DELETE',
        body: null,
      },
      {
        call: () => api.participants(id),
        url: base + '/admin/participants',
        method: 'GET',
        body: null,
      },
      {
        call: () => api.addParticipant(id, p),
        url: base + '/admin/participants',
        method: 'POST',
        body: p,
      },
      {
        call: () => api.removeParticipant(id, 1),
        url: base + '/admin/participants/1',
        method: 'DELETE',
        body: null,
      },
      {
        call: () => api.rotate(id, 1),
        url: base + '/admin/participants/1/token',
        method: 'POST',
        body: null,
      },
      {
        call: () => api.restrictions(id),
        url: base + '/admin/restrictions',
        method: 'GET',
        body: null,
      },
      {
        call: () => api.addRestriction(id, { sourceId: 1, targetId: 2 }),
        url: base + '/admin/restrictions',
        method: 'POST',
        body: { sourceId: 1, targetId: 2 },
      },
      {
        call: () => api.removeRestriction(id, 1),
        url: base + '/admin/restrictions/1',
        method: 'DELETE',
        body: null,
      },
      { call: () => api.draw(id), url: base + '/admin/draw', method: 'POST', body: null },
      { call: () => api.result(), url: '/api/v1/me/result', method: 'GET', body: null },
    ];
    for (const operation of operations) {
      operation.call().subscribe();
      const request = http.expectOne(operation.url);
      expect(request.request.method).toBe(operation.method);
      expect(request.request.body).toEqual(operation.body);
      expect(request.request.params.keys()).toEqual([]);
      request.flush(operation.method === 'DELETE' ? null : {});
    }
  });
  it('não repete automaticamente um cadastro quando a rede falha', () => {
    api.join('grupo', { name: 'Ana', giftSuggestions: null }).subscribe({ error: () => undefined });
    http.expectOne('/api/v1/groups/grupo/participants').error(new ProgressEvent('error'));
    http.expectNone('/api/v1/groups/grupo/participants');
  });
  it('associa erros de validação aos campos sem expor o corpo bruto', () => {
    const form = participantForm();
    const error = new HttpErrorResponse({
      status: 400,
      error: { code: 'VALIDATION_ERROR', errors: [{ field: 'name', message: 'Confira o nome.' }] },
    });
    expect(errorMessage(error, form)).toContain('campos');
    expect(form.controls.name.getError('server')).toBe('Confira o nome.');
  });
  it('trata indisponibilidade e erros internos sem detalhes técnicos', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('conectar');
    expect(
      errorMessage(
        new HttpErrorResponse({ status: 500, error: { message: 'SQL stack trace segredo' } }),
      ),
    ).not.toContain('SQL');
  });
  it('orienta revisão em sorteios impossíveis e espera em limite de tentativas', () => {
    expect(
      errorMessage(new HttpErrorResponse({ status: 409, error: { code: 'IMPOSSIBLE_DRAW' } })),
    ).toContain('Revise as restrições');
    expect(
      errorMessage(new HttpErrorResponse({ status: 429, error: { code: 'RATE_LIMITED' } })),
    ).toContain('Aguarde');
  });
});
