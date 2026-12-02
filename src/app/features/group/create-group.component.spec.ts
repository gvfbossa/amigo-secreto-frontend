import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CreateGroupComponent } from './create-group.component';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { SessionStateService } from '../../core/services/session-state.service';
import { HttpErrorResponse } from '@angular/common/http';
describe('Criação por usuário autenticado', () => {
  function setup() {
    const state = new SessionStateService();
    const group = {
      id: '12345678-1234-4234-8234-123456789abc',
      name: 'Natal',
      eventDate: '2100-12-25',
    };
    const api = {
      create: jasmine.createSpy().and.returnValue(of({ group, organizerParticipant: null })),
    };
    TestBed.configureTestingModule({
      imports: [CreateGroupComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { state } },
      ],
    });
    const fixture = TestBed.createComponent(CreateGroupComponent);
    const component = fixture.componentInstance;
    component.form.patchValue({ name: 'Natal', eventDate: '2100-12-25' });
    return { fixture, component, api };
  }
  it('opt-in começa desmarcado e não envia nome, senha ou credenciais', async () => {
    const { component, api } = setup();
    expect(component.participate.value).toBeFalse();
    await component.submit();
    expect(api.create.calls.mostRecent().args[0]).toEqual({
      name: 'Natal',
      eventDate: '2100-12-25',
      description: null,
      location: null,
      address: null,
      minGiftAmount: null,
      maxGiftAmount: null,
      participate: false,
    });
  });
  it('inscreve organizador na mesma criação com sugestões e sem segunda chamada', async () => {
    const { component, api } = setup();
    component.participate.setValue(true);
    component.participant.controls.giftSuggestions.setValue('Livros');
    await component.submit();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.create.calls.mostRecent().args[0].giftSuggestions).toBe('Livros');
    expect(api.create.calls.mostRecent().args[0].participate).toBeTrue();
  });
  it('não repete criação com falha ambígua e preserva campos', async () => {
    const { component, api } = setup();
    api.create.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await component.submit();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(component.created()).toBeNull();
    expect(component.form.controls.name.value).toBe('Natal');
  });
});
