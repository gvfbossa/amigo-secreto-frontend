import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { ApiService } from '../../core/services/api.service';
import { AdminHistoryService } from '../../core/services/admin-history.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { Group } from '../../core/models/api.models';
describe('Reconciliação do sorteio administrativo', () => {
  const group: Group = {
    id: 'grupo',
    name: 'Grupo fictício',
    organizerName: 'QA',
    description: null,
    eventDate: '2100-12-25',
    location: null,
    minGiftAmount: null,
    maxGiftAmount: null,
    address: null,
    status: 'OPEN',
    createdAt: '2026-01-01T00:00:00Z',
    drawnAt: null,
    participantCount: 3,
  };
  let api: jasmine.SpyObj<ApiService>;
  let component: DashboardComponent;
  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', [
      'draw',
      'adminGroup',
      'participants',
      'restrictions',
    ]);
    api.adminGroup.and.returnValue(of(group));
    api.participants.and.returnValue(of([]));
    api.restrictions.and.returnValue(of([]));
    const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    const route = {
      snapshot: { paramMap: convertToParamMap({ groupId: group.id }) },
    } as ActivatedRoute;
    component = new DashboardComponent(
      api,
      new CredentialsService(),
      router,
      route,
      new AdminHistoryService(),
    );
    component.group.set(group);
    component.open('draw');
  });
  afterEach(() => component.ngOnDestroy());
  it('envia uma única solicitação enquanto o sorteio está pendente', async () => {
    const response = new Subject<Group>();
    api.draw.and.returnValue(response);
    const pending = component.confirm();
    expect(component.busy()).toBeTrue();
    await component.confirm();
    expect(api.draw).toHaveBeenCalledTimes(1);
    response.next({ ...group, status: 'DRAWN' });
    response.complete();
    await pending;
    expect(component.busy()).toBeFalse();
  });
  it('consulta o estado após resposta perdida e fecha a confirmação se o servidor já sorteou', async () => {
    api.draw.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    api.adminGroup.and.returnValue(of({ ...group, status: 'DRAWN' }));
    await component.confirm();
    expect(component.group()?.status).toBe('DRAWN');
    expect(component.dialog()).toBeNull();
    expect(component.error()).toContain('confirmado no servidor');
    expect(api.draw).toHaveBeenCalledTimes(1);
  });
  it('bloqueia novas mutações se não conseguir confirmar o estado da operação', async () => {
    api.draw.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    api.adminGroup.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await component.confirm();
    expect(component.stale()).toBeTrue();
    await component.confirm();
    expect(api.draw).toHaveBeenCalledTimes(1);
  });
});
