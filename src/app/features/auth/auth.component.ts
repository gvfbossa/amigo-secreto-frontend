import { Component, DestroyRef, OnDestroy, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { loginPasswordValidators, notBlank, passwordValidators } from '../../shared/utils/forms';
import { safeReturnTo } from '../../shared/utils/navigation';
import { errorMessage } from '../../shared/utils/errors';
import { PasswordFieldComponent } from '../../shared/components/password-field.component';
import { FieldErrorComponent } from '../../shared/components/field-error.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { IconComponent } from '../../shared/components/icon.component';
@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PasswordFieldComponent,
    FieldErrorComponent,
    NoticeComponent,
    IconComponent,
  ],
  template: ` <section class="container page-section login-page account-page">
    <div class="center-heading">
      <span class="round-icon"><app-icon name="lock" [size]="30" /></span
      ><span class="eyebrow">Todos os seus encontros em um só lugar</span>
      <h1>{{ register ? 'Crie sua conta' : 'Entre na sua conta' }}</h1>
      <p>
        {{
          register
            ? 'Uma conta para organizar, participar e descobrir seu amigo secreto.'
            : 'Sua turma e suas surpresas esperam por você.'
        }}
      </p>
    </div>
    <div class="card form-card">
      <app-notice [message]="error()" />
      @if (auth.state.status() === 'authenticated') {
        <p>Você já está na sua conta.</p>
        <a class="btn btn-primary w-full" [routerLink]="destination">Continuar</a>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <fieldset [disabled]="busy()">
            @if (register) {
              <div class="field">
                <label for="account-name">Nome <span>*</span></label
                ><input
                  id="account-name"
                  formControlName="name"
                  maxlength="100"
                  autocomplete="name"
                  aria-describedby="name-error"
                  [attr.aria-invalid]="form.controls.name.touched && form.controls.name.invalid"
                /><app-field-error id="name-error" [control]="form.controls.name" />
              </div>
            }
            <div class="field">
              <label for="account-email">E-mail <span>*</span></label
              ><input
                id="account-email"
                formControlName="email"
                type="email"
                inputmode="email"
                autocomplete="username"
                maxlength="254"
                autocapitalize="none"
                spellcheck="false"
                aria-describedby="email-error"
                [attr.aria-invalid]="form.controls.email.touched && form.controls.email.invalid"
              /><app-field-error id="email-error" [control]="form.controls.email" />
            </div>
            <app-password-field
              [control]="form.controls.password"
              [policy]="register"
              [autocomplete]="register ? 'new-password' : 'current-password'"
            />
            @if (register) {
              <app-password-field
                [control]="form.controls.passwordConfirmation"
                inputId="password-confirmation"
                label="Confirmação de senha"
                autocomplete="new-password"
              />
              <p class="small muted">
                Guarde sua senha com cuidado. Ainda não há recuperação de senha.
              </p>
            }
          </fieldset>
          <button
            class="btn btn-primary w-full"
            type="submit"
            [disabled]="busy() || waitSeconds() > 0 || (register && form.invalid)"
          >
            <app-icon name="sparkles" />{{
              busy() ? 'Aguarde…' : register ? 'Criar minha conta' : 'Entrar'
            }}
          </button>
          @if (waitSeconds()) {
            <p role="status" class="small muted">
              Aguarde {{ waitSeconds() }} segundos antes de tentar novamente.
            </p>
          }
        </form>
        <p class="account-switch">
          {{ register ? 'Já tem uma conta?' : 'Primeira vez por aqui?' }}
          <a
            class="text-link"
            [routerLink]="register ? '/entrar' : '/cadastro'"
            [queryParams]="{ returnTo: destination }"
            >{{ register ? 'Entrar' : 'Criar conta' }}</a
          >
        </p>
      }
    </div>
  </section>`,
})
export class AuthComponent implements OnDestroy {
  readonly register: boolean;
  readonly destination: string;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly waitSeconds = signal(0);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.email, Validators.maxLength(254)],
    }),
    password: new FormControl('', { nonNullable: true }),
    passwordConfirmation: new FormControl('', { nonNullable: true }),
  });
  private timer: ReturnType<typeof setInterval> | undefined;
  private alive = true;
  constructor(
    readonly auth: AuthService,
    route: ActivatedRoute,
    private router: Router,
    destroyRef: DestroyRef,
  ) {
    this.register = route.snapshot.data['register'] === true;
    this.destination = safeReturnTo(route.snapshot.queryParamMap.get('returnTo'));
    this.form.controls.password.setValidators(
      this.register ? passwordValidators : loginPasswordValidators,
    );
    if (this.register) {
      this.form.controls.name.setValidators([notBlank, Validators.maxLength(100)]);
      this.form.controls.passwordConfirmation.setValidators((control) =>
        control.value === this.form.controls.password.value && !!control.value
          ? null
          : { confirmation: true },
      );
      this.form.controls.password.valueChanges
        .pipe(takeUntilDestroyed(destroyRef))
        .subscribe(() => this.form.controls.passwordConfirmation.updateValueAndValidity());
    }
    Object.values(this.form.controls).forEach((control) => control.updateValueAndValidity());
    this.form.updateValueAndValidity();
  }
  async submit(): Promise<void> {
    if (this.busy() || this.waitSeconds()) return;
    this.form.controls.email.setValue(this.form.controls.email.value.trim());
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    try {
      if (this.register) await this.auth.register(value);
      else await this.auth.login({ email: value.email, password: value.password });
      if (this.alive) await this.router.navigateByUrl(this.destination);
    } catch (error) {
      if (!this.alive) return;
      this.error.set(errorMessage(error, this.form));
      if (error instanceof HttpErrorResponse && error.status === 429) {
        const raw = Number(error.headers.get('Retry-After'));
        const seconds = Number.isFinite(raw) && raw > 0 ? Math.ceil(raw) : 900;
        const until = Date.now() + seconds * 1000;
        this.waitSeconds.set(seconds);
        clearInterval(this.timer);
        this.timer = setInterval(() => {
          this.waitSeconds.set(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
          if (!this.waitSeconds()) clearInterval(this.timer);
        }, 1000);
      }
    } finally {
      this.form.controls.password.reset();
      this.form.controls.passwordConfirmation.reset();
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.alive = false;
    clearInterval(this.timer);
    this.form.reset();
  }
}
