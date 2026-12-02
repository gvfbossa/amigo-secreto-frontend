import { CardComponent } from '../../shared/components/card.component';
import { ButtonComponent } from '../../shared/components/button.component';
import { Component, OnDestroy, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AdminHistoryService } from '../../core/services/admin-history.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { UUID_PATTERN } from '../../core/config/product';
import { loginPasswordValidators } from '../../shared/utils/forms';
import { errorMessage } from '../../shared/utils/errors';
import { IconComponent } from '../../shared/components/icon.component';
import { NoticeComponent } from '../../shared/components/notice.component';
import { FieldErrorComponent } from '../../shared/components/field-error.component';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CardComponent,
    ButtonComponent,
    ReactiveFormsModule,
    IconComponent,
    NoticeComponent,
    FieldErrorComponent,
  ],
  template: ` <section class="container page-section login-page">
    <div class="center-heading">
      <span class="round-icon"><app-icon name="shield" [size]="30" /></span
      ><span class="eyebrow">Bastidores da magia</span>
      <h1>Olá, organizador.</h1>
      <p>Seu grupo, seus convidados. Vamos preparar a surpresa?</p>
    </div>
    <div appCard class="card form-card">
      <h2>Acesso administrativo</h2>
      <app-notice
        [message]="
          expired ? 'Sua sessão expirou ou foi revogada. Entre novamente para continuar.' : ''
        "
        kind="info"
      /><app-notice [message]="error()" />
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <fieldset [disabled]="busy()">
          <div class="field">
            <label for="group-id">Identificador do grupo</label
            ><input
              id="group-id"
              formControlName="groupId"
              [readOnly]="fixedGroup"
              placeholder="Identificador recebido ao criar o grupo"
              autocomplete="off"
              spellcheck="false"
            />
            @if (form.controls.groupId.touched && form.controls.groupId.invalid) {
              <small class="field-error" role="alert"
                >Informe o identificador completo do grupo (UUID).</small
              >
            }
          </div>
          <div class="field">
            <label for="login-password">Senha administrativa</label>
            <div class="password-input">
              <input
                id="login-password"
                formControlName="password"
                [type]="visible() ? 'text' : 'password'"
                autocomplete="current-password"
              /><button
                type="button"
                class="icon-button"
                [attr.aria-label]="visible() ? 'Ocultar senha' : 'Mostrar senha'"
                (click)="visible.set(!visible())"
              >
                <app-icon [name]="visible() ? 'eyeOff' : 'eye'" />
              </button>
            </div>
            <app-field-error [control]="form.controls.password" />
          </div>
        </fieldset>
        <button
          appButton
          class="btn btn-primary w-full"
          [disabled]="busy() || waitSeconds() > 0"
          type="submit"
        >
          @if (busy()) {
            <span class="spinner"></span>Entrando…
          } @else if (waitSeconds() > 0) {
            Aguarde {{ waitSeconds() }} segundos
          } @else {
            <app-icon name="lock" />Entrar no meu grupo
          }
        </button>
        <p class="form-caption">
          A senha pertence a este grupo. Não há contas globais nem recuperação de senha.
        </p>
      </form>
    </div>
  </section>`,
})
export class LoginComponent implements OnDestroy {
  readonly form = new FormGroup({
    groupId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(UUID_PATTERN)],
    }),
    password: new FormControl('', { nonNullable: true, validators: loginPasswordValidators }),
  });
  readonly busy = signal(false);
  readonly error = signal('');
  readonly visible = signal(false);
  readonly waitSeconds = signal(0);
  readonly fixedGroup: boolean;
  readonly expired: boolean;
  private timer: ReturnType<typeof setInterval> | undefined;
  constructor(
    private api: ApiService,
    private credentials: CredentialsService,
    private router: Router,
    route: ActivatedRoute,
    private history: AdminHistoryService,
  ) {
    const id = route.snapshot.paramMap.get('groupId');
    this.fixedGroup = !!id;
    if (id) this.form.controls.groupId.setValue(id);
    this.expired = !!id && credentials.expiredGroup() === id;
    if (this.router.getCurrentNavigation()?.extras.state?.['logoutFailed'])
      this.error.set(
        'Você saiu deste navegador, mas não foi possível confirmar a revogação no servidor. A sessão expira no prazo original.',
      );
  }
  async submit(): Promise<void> {
    if (this.busy() || this.waitSeconds() > 0) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    const { password } = this.form.getRawValue();
    const groupId = this.form.controls.groupId.value.toLowerCase();
    try {
      const session = await firstValueFrom(this.api.login(groupId, password));
      this.credentials.saveAdmin(groupId, session);
      try {
        const group = await firstValueFrom(this.api.adminGroup(groupId));
        this.history.remember(group);
      } catch {
        /* O painel tenta novamente obter o nome; falha temporária não apaga o histórico. */
      }
      if (!this.credentials.adminToken(groupId)) return;
      await this.router.navigate(['/grupos', groupId, 'admin']);
    } catch (e) {
      this.error.set(
        e instanceof HttpErrorResponse && e.status === 401
          ? 'Senha ou identificador incorretos. Confira os dados do grupo.'
          : errorMessage(e, this.form),
      );
      if (e instanceof HttpErrorResponse && e.status === 429) {
        const raw = Number(e.headers.get('Retry-After') ?? '900');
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
      this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    clearInterval(this.timer);
    this.form.controls.password.reset();
  }
}
