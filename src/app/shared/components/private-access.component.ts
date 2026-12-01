import { ButtonComponent } from './button.component';
import { Component, Input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from './icon.component';
import { NoticeComponent } from './notice.component';
import { ClipboardService } from '../../core/services/clipboard.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { individualLink } from '../utils/links';
import { PRODUCT } from '../../core/config/product';
@Component({
  selector: 'app-private-access',
  standalone: true,
  imports: [ButtonComponent, IconComponent, NoticeComponent],
  template: ` <div class="private-access">
    <div class="round-icon"><app-icon name="key" [size]="28" /></div>
    <h3>Guarde seu acesso, {{ name }}.</h3>
    <p>
      Esta chave é pessoal. Quem a possui consegue consultar o seu resultado. Não a compartilhe com
      outras pessoas.
    </p>
    <app-notice
      kind="info"
      message="A chave aparece somente nesta operação. Depois do sorteio, não será possível recuperá-la ou reemiti-la."
    />
    <label for="private-address">Endereço da área individual</label
    ><input id="private-address" [value]="link" readonly />
    <label for="private-key">Sua chave privada</label
    ><input
      id="private-key"
      [type]="visible() ? 'text' : 'password'"
      [value]="token"
      readonly
      autocomplete="off"
      spellcheck="false"
    />
    <button type="button" class="text-button" (click)="visible.set(!visible())">
      <app-icon [name]="visible() ? 'eyeOff' : 'eye'" />{{
        visible() ? 'Ocultar chave' : 'Mostrar chave'
      }}
    </button>
    <div class="button-row">
      <button appButton class="btn btn-primary" type="button" (click)="copy()">
        <app-icon name="copy" />Copiar acesso privado
      </button>
      @if (!admin) {
        <button appButton class="btn btn-secondary" type="button" (click)="enter()">
          Acessar meu segredo
        </button>
      }
    </div>
    <p class="small muted" role="status">{{ feedback() }}</p>
    <p class="small muted">
      O endereço e a chave são separados por segurança. Guarde ambos em um lugar privado.
    </p>
  </div>`,
})
export class PrivateAccessComponent {
  @Input({ required: true }) token = '';
  @Input() name = '';
  @Input() admin = false;
  readonly visible = signal(false);
  readonly feedback = signal('');
  readonly link = individualLink(window.location.origin);
  constructor(
    private clipboard: ClipboardService,
    private credentials: CredentialsService,
    private router: Router,
  ) {}
  async copy(): Promise<void> {
    this.feedback.set(
      (await this.clipboard.copy(
        `Meu acesso pessoal — ${PRODUCT.name}\n${this.link}\nChave privada: ${this.token}\nNão compartilhe este acesso.`,
      ))
        ? 'Acesso privado copiado. Guarde-o com cuidado.'
        : 'Não foi possível copiar. Guarde o endereço e a chave manualmente.',
    );
  }
  enter(): void {
    this.credentials.participantToken.set(this.token);
    void this.router.navigate(['/meu-segredo']);
  }
}
