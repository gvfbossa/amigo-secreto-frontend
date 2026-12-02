import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ParticipantSettingsComponent } from './participant-settings.component';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { SessionStateService } from '../../core/services/session-state.service';
import { Participant, ProfileInput, AuthResponse } from '../../core/models/api.models';
const id = '12345678-1234-4234-8234-123456789abc';
const identity: AuthResponse = {
  user: { id, name: 'Ana', email: 'ana@example.test', createdAt: '2026-12-02T12:00:00Z' },
  expiresAt: '2100-01-01T00:00:00Z',
};
const participant: Participant = {
  id: 1,
  name: 'Ana',
  giftSuggestions: 'Livros',
  createdAt: identity.user.createdAt,
};
describe('Meus dados e minhas sugestões', () => {
  let api: jasmine.SpyObj<ApiService>,
    saveProfile: jasmine.Spy<(input: ProfileInput) => Promise<AuthResponse>>,
    state: SessionStateService,
    f: ComponentFixture<ParticipantSettingsComponent>,
    c: ParticipantSettingsComponent;
  beforeEach(() => {
    api = jasmine.createSpyObj<ApiService>('ApiService', [
      'myParticipation',
      'updateMyParticipation',
    ]);
    api.myParticipation.and.returnValue(of(participant));
    api.updateMyParticipation.and.returnValue(of(participant));
    state = new SessionStateService();
    state.accept(identity);
    saveProfile = jasmine.createSpy('updateProfile');
    saveProfile.and.callFake(async (input) => {
      const response = { ...identity, user: { ...identity.user, ...input } };
      state.accept(response);
      return response;
    });
    TestBed.configureTestingModule({
      imports: [ParticipantSettingsComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { state, updateProfile: saveProfile } },
      ],
    });
    f = TestBed.createComponent(ParticipantSettingsComponent);
    c = f.componentInstance;
    f.componentRef.setInput('groupId', id);
  });
  afterEach(() => f.destroy());
  async function ready() {
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
  }
  it('carrega participação e preenche perfil a partir da conta restaurada', async () => {
    await ready();
    expect(api.myParticipation).toHaveBeenCalledOnceWith(id);
    c.open('profile');
    f.detectChanges();
    expect(c.profileForm.getRawValue()).toEqual({ name: 'Ana', email: 'ana@example.test' });
    expect(f.nativeElement.querySelector('dialog[open]')).not.toBeNull();
  });
  it('valida nome/e-mail obrigatórios e limites antes de enviar', async () => {
    await ready();
    c.open('profile');
    for (const input of [
      { name: ' ', email: 'ana@example.test' },
      { name: 'Ana', email: 'invalid' },
      { name: 'a'.repeat(101), email: 'ana@example.test' },
      { name: 'Ana', email: 'a'.repeat(255) + '@example.test' },
    ]) {
      c.profileForm.setValue(input);
      await c.saveProfile();
      expect(c.profileForm.invalid).toBeTrue();
    }
    expect(saveProfile).not.toHaveBeenCalled();
  });
  it('salva perfil uma vez, mostra carregamento e sucesso sem pedir credenciais', async () => {
    await ready();
    c.open('profile');
    c.profileForm.setValue({ name: 'Ana Nova', email: 'nova@example.test' });
    let resolve!: (value: AuthResponse) => void;
    saveProfile.and.returnValue(new Promise((r) => (resolve = r)));
    const request = c.saveProfile();
    expect(c.busy()).toBeTrue();
    await c.saveProfile();
    expect(saveProfile).toHaveBeenCalledTimes(1);
    resolve({ ...identity, user: { ...identity.user, name: 'Ana Nova' } });
    await request;
    expect(c.dialog()).toBeNull();
    expect(c.success()).toContain('atualizados');
    expect(c.busy()).toBeFalse();
  });
  it('409 mantém formulário e mostra mensagem amigável sem encerrar sessão', async () => {
    await ready();
    c.open('profile');
    saveProfile.and.rejectWith(
      new HttpErrorResponse({ status: 409, error: { code: 'EMAIL_UNAVAILABLE' } }),
    );
    await c.saveProfile();
    expect(c.modalError()).toContain('e-mail já está em uso');
    expect(c.dialog()).toBe('profile');
    expect(c.profileForm.controls.email.value).toBe(identity.user.email);
    expect(state.status()).toBe('authenticated');
  });
  it('edita, consulta novamente e remove sugestões com PUT null, sem depender de status do sorteio', async () => {
    await ready();
    c.open('suggestions');
    expect(c.suggestionsForm.controls.giftSuggestions.value).toBe('Livros');
    c.suggestionsForm.controls.giftSuggestions.setValue('  Chocolate  ');
    api.updateMyParticipation.and.returnValue(of({ ...participant, giftSuggestions: 'Chocolate' }));
    await c.saveSuggestions();
    expect(api.updateMyParticipation).toHaveBeenCalledWith(id, { giftSuggestions: 'Chocolate' });
    expect(c.success()).toContain('atualizadas');
    c.open('suggestions');
    expect(c.suggestionsForm.controls.giftSuggestions.value).toBe('Chocolate');
    api.updateMyParticipation.and.returnValue(of({ ...participant, giftSuggestions: null }));
    await c.saveSuggestions(true);
    expect(api.updateMyParticipation).toHaveBeenCalledWith(id, { giftSuggestions: null });
    expect(c.participant()?.giftSuggestions).toBeNull();
    expect(c.success()).toContain('removidas');
  });
  it('limite UTF-16 e falha de gravação preservam sugestões anteriores', async () => {
    await ready();
    c.open('suggestions');
    c.suggestionsForm.controls.giftSuggestions.setValue('🎁'.repeat(1001));
    await c.saveSuggestions();
    expect(api.updateMyParticipation).not.toHaveBeenCalled();
    c.suggestionsForm.controls.giftSuggestions.setValue('🎁'.repeat(1000));
    api.updateMyParticipation.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 503 })),
    );
    await c.saveSuggestions();
    expect(c.participant()?.giftSuggestions).toBe('Livros');
    expect(c.modalError()).toContain('servidor');
    expect(c.dialog()).toBe('suggestions');
  });
  it('mostra erro de leitura e permite tentar novamente, mantendo edição de perfil disponível', async () => {
    api.myParticipation.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await ready();
    expect(c.error()).toContain('conectar');
    c.open('profile');
    expect(c.dialog()).toBe('profile');
    c.close();
    api.myParticipation.and.returnValue(of(participant));
    await c.load();
    expect(c.error()).toBe('');
    expect(c.participant()).toEqual(participant);
  });
  it('não perde dados nem duplica gravação durante remoção pendente', async () => {
    await ready();
    c.open('suggestions');
    const response = new Subject<Participant>();
    api.updateMyParticipation.and.returnValue(response);
    const pending = c.saveSuggestions(true);
    expect(c.busy()).toBeTrue();
    c.close();
    expect(c.dialog()).toBe('suggestions');
    await c.saveSuggestions(true);
    expect(api.updateMyParticipation).toHaveBeenCalledTimes(1);
    response.next({ ...participant, giftSuggestions: null });
    response.complete();
    await pending;
    expect(c.dialog()).toBeNull();
  });
});
