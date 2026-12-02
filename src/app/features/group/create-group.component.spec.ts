import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { CreateGroupComponent } from './create-group.component';
import { ApiService } from '../../core/services/api.service';
import { AdminHistoryService, ADMIN_HISTORY_KEY } from '../../core/services/admin-history.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { CreatedGroup, Group } from '../../core/models/api.models';
const id = '12345678-1234-4234-8234-123456789abc';
const group: Group = {
  id,
  name: 'Natal',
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
const created: CreatedGroup = {
  group,
  participationPath: '/api/v1/groups/' + id + '/participants',
  adminLoginPath: '/api/v1/groups/' + id + '/admin/sessions',
  organizerParticipant: null,
};
describe('MEL — criação e organizador participante', () => {
  let api: jasmine.SpyObj<ApiService>;
  beforeEach(() => {
    localStorage.removeItem(ADMIN_HISTORY_KEY);
    api = jasmine.createSpyObj<ApiService>('ApiService', ['create', 'join']);
    api.create.and.returnValue(of(created));
    TestBed.configureTestingModule({
      imports: [CreateGroupComponent],
      providers: [provideRouter([]), { provide: ApiService, useValue: api }],
    });
  });
  afterEach(() => localStorage.removeItem(ADMIN_HISTORY_KEY));
  function fixture() {
    const f = TestBed.createComponent(CreateGroupComponent);
    f.componentInstance.form.patchValue({
      name: 'Natal',
      organizerName: 'Ana',
      eventDate: '2100-12-25',
    });
    f.componentInstance.password.setValue('Aa1!abcd');
    return f;
  }
  it('inicia desmarcado, omite opt-in e não autentica automaticamente', async () => {
    const f = fixture();
    expect(f.componentInstance.participate.value).toBeFalse();
    await f.componentInstance.submit();
    const sent = api.create.calls.mostRecent().args[0];
    expect(sent.organizerParticipant).toBeUndefined();
    expect(Object.keys(sent)).not.toContain('giftAmount');
    expect(TestBed.inject(CredentialsService).adminToken(id)).toBeNull();
    expect(TestBed.inject(AdminHistoryService).groups()).toEqual([{ id, name: 'Natal' }]);
    expect(f.componentInstance.password.value).toBe('');
    f.destroy();
  });
  it('reutiliza participante, permite editar nome e exclui telefone/booleano do DTO', async () => {
    const f = fixture(),
      c = f.componentInstance;
    c.participate.setValue(true);
    expect(c.participant.controls.name.value).toBe('Ana');
    c.participant.controls.name.setValue('Ana participante');
    c.participant.controls.name.markAsDirty();
    c.form.controls.organizerName.setValue('Outro nome');
    expect(c.participant.controls.name.value).toBe('Ana participante');
    c.phone.setValue('(11) 99999-9999');
    c.participant.controls.giftSuggestions.setValue('Livros');
    api.create.and.returnValue(
      of({
        ...created,
        group: { ...group, participantCount: 1 },
        organizerParticipant: {
          participant: {
            id: 1,
            name: 'Ana participante',
            giftSuggestions: 'Livros',
            createdAt: group.createdAt,
          },
          token: 'B'.repeat(43),
        },
      }),
    );
    await c.submit();
    const dto = api.create.calls.mostRecent().args[0];
    expect(dto.organizerParticipant).toEqual({
      name: 'Ana participante',
      giftSuggestions: 'Livros',
    });
    expect(JSON.stringify(dto)).not.toContain('99999');
    expect(Object.keys(dto)).not.toContain('participate');
    expect(api.join).not.toHaveBeenCalled();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(c.individual()?.token).toBe('B'.repeat(43));
    expect(TestBed.inject(CredentialsService).adminToken(id)).toBeNull();
    expect(localStorage.getItem(ADMIN_HISTORY_KEY)).not.toContain('99999');
    expect(localStorage.getItem(ADMIN_HISTORY_KEY)).not.toContain('BBBB');
    f.destroy();
  });
  it('condiciona o botão à validade e mostra requisitos dinâmicos, sem truncar senha', () => {
    const f = fixture();
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.password-requirements .met').length).toBe(6);
    const password = root.querySelector('#admin-password') as HTMLInputElement;
    expect(password.hasAttribute('maxlength')).toBeFalse();
    (root.querySelector('button[aria-label="Mostrar senha"]') as HTMLButtonElement).click();
    f.detectChanges();
    expect(password.type).toBe('text');
    (root.querySelector('button[aria-label="Ocultar senha"]') as HTMLButtonElement).click();
    f.detectChanges();
    expect(password.type).toBe('password');
    f.componentInstance.password.setValue('invalida');
    f.detectChanges();
    expect((root.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBeTrue();
    f.destroy();
  });
  it('não repete criação ambígua e apresenta o novo SVG acessível no sucesso', async () => {
    const f = fixture();
    api.create.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await f.componentInstance.submit();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(f.componentInstance.created()).toBeNull();
    expect(f.componentInstance.error()).toContain('confirm');
    api.create.and.returnValue(of(created));
    await f.componentInstance.submit();
    f.detectChanges();
    const image = f.nativeElement.querySelector(
      'img[src$="group-success.svg"]',
    ) as HTMLImageElement;
    expect(image).not.toBeNull();
    expect(image.alt).toContain('sucesso');
    f.destroy();
  });
});
