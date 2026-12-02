import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminGroupsComponent } from './groups.component';
import { AdminHistoryService, ADMIN_HISTORY_KEY } from '../../core/services/admin-history.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { ApiService } from '../../core/services/api.service';
import { Group } from '../../core/models/api.models';
const id = '12345678-1234-4234-8234-123456789abc';
const group: Group = {
  id,
  name: 'Nome atual',
  organizerName: 'Ana',
  description: null,
  eventDate: '2100-12-25',
  location: null,
  address: null,
  minGiftAmount: null,
  maxGiftAmount: null,
  status: 'OPEN',
  createdAt: '2026-12-02T12:00:00Z',
  drawnAt: null,
  participantCount: 0,
};
describe('MEL — voltar à administração', () => {
  let history: AdminHistoryService,
    credentials: CredentialsService,
    api: jasmine.SpyObj<ApiService>,
    router: jasmine.SpyObj<Router>,
    component: AdminGroupsComponent;
  beforeEach(() => {
    localStorage.removeItem(ADMIN_HISTORY_KEY);
    history = new AdminHistoryService();
    history.remember({ id, name: 'Nome anterior' });
    credentials = new CredentialsService();
    api = jasmine.createSpyObj<ApiService>('ApiService', ['adminGroup', 'publicGroup']);
    api.adminGroup.and.returnValue(of(group));
    api.publicGroup.and.returnValue(of(group));
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    component = new AdminGroupsComponent(history, credentials, api, router);
  });
  afterEach(() => localStorage.removeItem(ADMIN_HISTORY_KEY));
  it('confere sessão válida no servidor e atualiza nome', async () => {
    credentials.saveAdmin(id, {
      accessToken: 'A'.repeat(43),
      tokenType: 'Bearer',
      expiresAt: '2100-01-01T00:00:00Z',
    });
    await component.open(id);
    expect(api.adminGroup).toHaveBeenCalledWith(id);
    expect(router.navigate).toHaveBeenCalledWith(['/grupos', id, 'admin']);
    expect(history.groups()[0].name).toBe('Nome atual');
  });
  it('sem sessão ou expirada encaminha ao login, sem listar grupos', async () => {
    credentials.saveAdmin(id, {
      accessToken: 'A'.repeat(43),
      tokenType: 'Bearer',
      expiresAt: '2000-01-01T00:00:00Z',
    });
    await component.open(id);
    expect(api.publicGroup).toHaveBeenCalledWith(id);
    expect(api.adminGroup).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/grupos', id, 'admin', 'entrar']);
  });
  it('404 e falhas temporárias não removem o histórico', async () => {
    for (const status of [404, 0, 500]) {
      api.publicGroup.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      await component.open(id);
      expect(history.groups()).toHaveSize(1);
      expect(component.error()).not.toBe('');
    }
  });
  it('recusa identificadores inválidos sem chamadas e remove somente localmente', async () => {
    component.identifier.setValue('inválido');
    await component.openOther();
    expect(component.invalidId()).toBeTrue();
    expect(api.publicGroup).not.toHaveBeenCalled();
    history.forget(id);
    expect(history.groups()).toEqual([]);
    expect(api.adminGroup).not.toHaveBeenCalled();
  });
});
