import { Observable } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiService } from './api.service';
const id = '12345678-1234-4234-8234-123456789abc';
describe('Contratos de grupo por conta', () => {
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
  it('usa somente os 15 caminhos/métodos de domínio atuais sem autenticação no corpo', () => {
    const event = {
      name: 'Natal',
      eventDate: '2100-12-25',
      description: null,
      location: null,
      address: 'Rua X',
      minGiftAmount: 50,
      maxGiftAmount: 100,
    };
    const operations: readonly (readonly [() => Observable<unknown>, string, string, unknown])[] = [
      [
        () => api.create({ ...event, participate: true, giftSuggestions: 'Livros' }),
        '/groups',
        'POST',
        { ...event, participate: true, giftSuggestions: 'Livros' },
      ],
      [() => api.publicGroup(id), '/groups/' + id, 'GET', null],
      [
        () => api.join(id, { giftSuggestions: null }),
        '/groups/' + id + '/participants',
        'POST',
        { giftSuggestions: null },
      ],
      [() => api.mine(), '/me/groups', 'GET', null],
      [() => api.myParticipation(id), '/groups/' + id + '/participants/me', 'GET', null],
      [
        () => api.updateMyParticipation(id, { giftSuggestions: null }),
        '/groups/' + id + '/participants/me',
        'PUT',
        { giftSuggestions: null },
      ],
      [() => api.adminGroup(id), '/groups/' + id + '/admin', 'GET', null],
      [() => api.update(id, event), '/groups/' + id + '/admin', 'PUT', event],
      [() => api.participants(id), '/groups/' + id + '/admin/participants', 'GET', null],
      [
        () => api.removeParticipant(id, 1),
        '/groups/' + id + '/admin/participants/1',
        'DELETE',
        null,
      ],
      [() => api.restrictions(id), '/groups/' + id + '/admin/restrictions', 'GET', null],
      [
        () => api.addRestriction(id, { sourceId: 1, targetId: 2 }),
        '/groups/' + id + '/admin/restrictions',
        'POST',
        { sourceId: 1, targetId: 2 },
      ],
      [
        () => api.removeRestriction(id, 1),
        '/groups/' + id + '/admin/restrictions/1',
        'DELETE',
        null,
      ],
      [() => api.draw(id), '/groups/' + id + '/admin/draw', 'POST', null],
      [() => api.result(id), '/groups/' + id + '/result', 'GET', null],
    ] as const;
    for (const [call, path, method, body] of operations) {
      call().subscribe();
      const request = http.expectOne('/api/v1' + path);
      expect(request.request.method).toBe(method);
      expect(request.request.body).toEqual(body);
      expect(request.request.params.keys()).toEqual([]);
      expect(JSON.stringify(request.request.body)).not.toContain('giftAmount');
      request.flush(method === 'DELETE' ? null : {});
    }
  });
  it('não repete inscrição ou criação em falha ambígua', () => {
    api.join(id, { giftSuggestions: null }).subscribe({ error: () => undefined });
    http.expectOne('/api/v1/groups/' + id + '/participants').error(new ProgressEvent('error'));
    http.expectNone('/api/v1/groups/' + id + '/participants');
  });
});
