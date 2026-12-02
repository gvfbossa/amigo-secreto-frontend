import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { AuthComponent } from './auth.component';
import { AuthService } from '../../core/services/auth.service';
import { SessionStateService } from '../../core/services/session-state.service';
const identity = {
  user: { id: 'a', name: 'Ana', email: 'ana@example.test', createdAt: '2026-12-02T00:00:00Z' },
  expiresAt: '2100-01-01T00:00:00Z',
};
describe('Formulário da conta', () => {
  function setup(register = true, returnTo = '/meus-grupos') {
    const state = new SessionStateService();
    state.status.set('anonymous');
    const auth = {
      state,
      register: jasmine.createSpy('register').and.resolveTo(identity),
      login: jasmine.createSpy('login').and.resolveTo(identity),
    };
    TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { data: { register }, queryParamMap: convertToParamMap({ returnTo }) },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AuthComponent);
    const component = fixture.componentInstance;
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.detectChanges();
    return { fixture, component, auth };
  }
  function fill(component: AuthComponent, password = 'Aa1!abcd') {
    component.form.setValue({
      name: 'Ana',
      email: 'ana@example.test',
      password,
      passwordConfirmation: password,
    });
  }
  it('inicializa todos os requisitos e bloqueia cadastro incompleto', () => {
    const { component, fixture } = setup();
    expect(component.form.invalid).toBeTrue();
    expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBeTrue();
    fill(component);
    fixture.detectChanges();
    expect(component.form.valid).toBeTrue();
    component.form.controls.passwordConfirmation.setValue('Diferente1!');
    expect(component.form.invalid).toBeTrue();
  });
  it('revalida confirmação ao alterar senha, incluindo Unicode e bytes', () => {
    const { component } = setup();
    fill(component, 'Aa1!' + 'é'.repeat(34));
    expect(component.form.valid).toBeTrue();
    component.form.controls.password.setValue('Aa1!' + 'é'.repeat(35));
    expect(component.form.invalid).toBeTrue();
    expect(component.form.controls.passwordConfirmation.hasError('confirmation')).toBeTrue();
  });
  it('exibe/oculta sem mudar senha e permite colagem/gerenciadores', () => {
    const { component, fixture } = setup();
    fill(component, ' Aa1!abcd ');
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    expect(input.type).toBe('password');
    expect(input.autocomplete).toBe('new-password');
    expect(input.maxLength).toBe(-1);
    fixture.nativeElement.querySelector('button[aria-label="Mostrar senha"]').click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(component.form.controls.password.value).toBe(' Aa1!abcd ');
  });
  it('envia confirmação exata, não apara senha e preserva destino interno', async () => {
    const { component, auth } = setup(true, '/criar-grupo');
    fill(component, ' Aa1!abcd ');
    await component.submit();
    expect(auth.register).toHaveBeenCalledOnceWith({
      name: 'Ana',
      email: 'ana@example.test',
      password: ' Aa1!abcd ',
      passwordConfirmation: ' Aa1!abcd ',
    });
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith('/criar-grupo');
    expect(component.form.controls.password.value).toBe('');
  });
  it('não duplica submissão em andamento e nunca repete erro de rede', async () => {
    const { component, auth } = setup();
    fill(component);
    let reject!: (reason: unknown) => void;
    auth.register.and.returnValue(new Promise((_resolve, no) => (reject = no)));
    const first = component.submit();
    await component.submit();
    expect(auth.register).toHaveBeenCalledTimes(1);
    reject(new HttpErrorResponse({ status: 0 }));
    await first;
    expect(component.error()).toContain('conectar');
    expect(auth.register).toHaveBeenCalledTimes(1);
  });
  it('login não exige complexidade nova e erro inválido é genérico', async () => {
    const { component, auth } = setup(false);
    fill(component, 'legacy');
    auth.login.and.rejectWith(
      new HttpErrorResponse({ status: 401, error: { code: 'INVALID_CREDENTIALS' } }),
    );
    await component.submit();
    expect(auth.login).toHaveBeenCalledOnceWith({ email: 'ana@example.test', password: 'legacy' });
    expect(component.error()).toBe('E-mail ou senha inválidos.');
  });
  it('cadastro informa e-mail indisponível sem prometer confirmação/recuperação', async () => {
    const { component, auth } = setup();
    fill(component);
    auth.register.and.rejectWith(
      new HttpErrorResponse({ status: 409, error: { code: 'EMAIL_UNAVAILABLE' } }),
    );
    await component.submit();
    expect(component.error()).toContain('este e-mail');
  });
  it('respeita Retry-After e impede reenvio até terminar espera', async () => {
    const { component, auth, fixture } = setup(false);
    fill(component);
    auth.login.and.rejectWith(
      new HttpErrorResponse({
        status: 429,
        error: { code: 'RATE_LIMITED' },
        headers: new HttpHeaders({ 'Retry-After': '10' }),
      }),
    );
    await component.submit();
    fixture.detectChanges();
    expect(component.waitSeconds()).toBe(10);
    expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBeTrue();
    await component.submit();
    expect(auth.login).toHaveBeenCalledTimes(1);
  });
  it('não aceita destino externo após login', async () => {
    const { component } = setup(false, '//evil.example');
    fill(component);
    await component.submit();
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith('/meus-grupos');
  });
});
