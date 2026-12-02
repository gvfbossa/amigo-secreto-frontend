import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { SessionStateService } from '../../core/services/session-state.service';
import { ResultComponent } from './result.component';
import { ApiService } from '../../core/services/api.service';
import { Group, IndividualResult } from '../../core/models/api.models';
const group: Group = {
  id: 'grupo',
  name: 'Teste de interface',
  organizerName: 'Organizador fictício',
  description: null,
  eventDate: '2100-12-25',
  location: null,
  minGiftAmount: 50,
  maxGiftAmount: 100,
  address: null,
  status: 'DRAWN',
  createdAt: '2026-01-01T00:00:00Z',
  drawnAt: '2026-01-01T01:00:00Z',
  participantCount: 3,
};
describe('Área individual', () => {
  let api: jasmine.SpyObj<ApiService>;
  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['result', 'myParticipation']);
    api.myParticipation.and.returnValue(
      of({ id: 1, name: 'Ana', giftSuggestions: null, createdAt: group.createdAt }),
    );
    const state = new SessionStateService();
    state.accept({
      user: { id: 'user', name: 'Ana', email: 'ana@example.test', createdAt: group.createdAt },
      expiresAt: '2100-01-01T00:00:00Z',
    });
    TestBed.configureTestingModule({
      imports: [ResultComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { state } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ groupId: group.id }) } },
        },
      ],
    });
  });
  it('começa fechada, revela somente por ação e oculta novamente sem deixar o nome no DOM', async () => {
    const r: IndividualResult = {
      status: 'DRAWN',
      event: group,
      recipient: { name: 'Pessoa fictícia sorteada', giftSuggestions: 'Livros' },
    };
    api.result.and.returnValue(of(r));
    const f = TestBed.createComponent(ResultComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain('Pessoa fictícia sorteada');
    f.componentInstance.reveal();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Pessoa fictícia sorteada');
    expect(f.nativeElement.querySelector('.gift-open')).not.toBeNull();
    f.componentInstance.revealed.set(false);
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain('Pessoa fictícia sorteada');
    await f.componentInstance.load();
    f.detectChanges();
    expect(f.componentInstance.revealed()).toBeFalse();
    f.destroy();
  });
  it('trata OPEN com recipient null como espera normal', async () => {
    api.result.and.returnValue(
      of({ status: 'OPEN', event: { ...group, status: 'OPEN' }, recipient: null }),
    );
    const f = TestBed.createComponent(ResultComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('ainda não foi realizado');
    expect(f.nativeElement.textContent).not.toContain('Revelar meu amigo secreto');
    f.destroy();
  });
  it('limpa resultado ao falhar ou sair da tela', async () => {
    api.result.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    const f = TestBed.createComponent(ResultComponent);
    f.detectChanges();
    await f.whenStable();
    expect(f.componentInstance.result()).toBeNull();
    expect(f.componentInstance.revealed()).toBeFalse();
    f.destroy();
  });
});
