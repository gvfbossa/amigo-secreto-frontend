import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { ResultComponent } from './result.component';
import { ApiService } from '../../core/services/api.service';
import { CredentialsService } from '../../core/services/credentials.service';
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
  it('descarta resposta antiga ao trocar o acesso sem apagar a credencial nova', async () => {
    const oldResponse = new Subject<IndividualResult>();
    const newResponse = new Subject<IndividualResult>();
    api.result.and.returnValues(oldResponse, newResponse);
    credentials.participantToken.set('A'.repeat(43));
    const fixture = TestBed.createComponent(ResultComponent);
    fixture.detectChanges();
    fixture.componentInstance.changeAccess();
    fixture.componentInstance.key.setValue('B'.repeat(43));
    const submission = fixture.componentInstance.submit();
    oldResponse.next({
      status: 'DRAWN',
      event: group,
      recipient: { name: 'Resultado anterior', giftSuggestions: null },
    });
    oldResponse.error(new Error('Falha antiga'));
    await Promise.resolve();
    expect(credentials.participantToken()).toBe('B'.repeat(43));
    expect(fixture.componentInstance.result()).toBeNull();
    newResponse.next({ status: 'OPEN', event: { ...group, status: 'OPEN' }, recipient: null });
    newResponse.complete();
    await submission;
    expect(fixture.componentInstance.result()?.status).toBe('OPEN');
    expect(fixture.componentInstance.error()).toBe('');
    fixture.destroy();
  });
  let api: jasmine.SpyObj<ApiService>;
  let credentials: CredentialsService;
  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['result']);
    TestBed.configureTestingModule({
      imports: [ResultComponent],
      providers: [provideRouter([]), { provide: ApiService, useValue: api }],
    });
    credentials = TestBed.inject(CredentialsService);
  });
  it('começa fechada, revela somente por ação e oculta novamente sem deixar o nome no DOM', async () => {
    const r: IndividualResult = {
      status: 'DRAWN',
      event: group,
      recipient: { name: 'Pessoa fictícia sorteada', giftSuggestions: 'Livros' },
    };
    api.result.and.returnValue(of(r));
    credentials.participantToken.set('B'.repeat(43));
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
    credentials.participantToken.set('B'.repeat(43));
    const f = TestBed.createComponent(ResultComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('ainda não foi realizado');
    expect(f.nativeElement.textContent).not.toContain('Revelar meu amigo secreto');
    f.destroy();
  });
  it('limpa resultado e credencial ao falhar ou trocar de acesso', async () => {
    api.result.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    credentials.participantToken.set('B'.repeat(43));
    const f = TestBed.createComponent(ResultComponent);
    f.detectChanges();
    await f.whenStable();
    expect(f.componentInstance.result()).toBeNull();
    expect(credentials.participantToken()).toBeNull();
    expect(f.componentInstance.revealed()).toBeFalse();
    f.destroy();
  });
});
