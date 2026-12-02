import { Component, Input, OnDestroy, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from './icon.component';
import { NoticeComponent } from './notice.component';
import { WhatsAppShareComponent } from './whatsapp-share.component';
import { ClipboardService } from '../../core/services/clipboard.service';
import { CredentialsService } from '../../core/services/credentials.service';
import { individualLink } from '../utils/links';
import { individualMessage } from '../utils/whatsapp';
@Component({
  selector: 'app-private-access',
  standalone: true,
  imports: [IconComponent, NoticeComponent, WhatsAppShareComponent],
  template: `<div class="private-access">
    <div class="round-icon"><app-icon name="key" [size]="28" /></div>
    <h3>Seu acesso individual, {{ name }}.</h3>
    <p>Seu acesso é pessoal e secreto. Não compartilhe com outros participantes.</p>
    <app-notice
      kind="info"
      message="Guarde seu link agora. Depois do sorteio, não será possível recuperar ou reemitir a chave."
    />
    <div class="private-actions">
      <app-whatsapp-share [message]="message" [phone]="phone" />
      <button class="btn btn-primary" type="button" (click)="copyLink()">
        <app-icon name="copy" [size]="18" />Copiar meu link secreto
      </button>
      @if (!admin) {
        <button class="btn btn-secondary" type="button" (click)="enter()">
          Acessar meu amigo secreto
        </button>
      }
    </div>
    <p class="small muted" role="status">{{ feedback() }}</p>
    <details class="manual-access">
      <summary>Ver chave e acesso manual</summary>
      <label for="private-address">Endereço da área individual</label
      ><input id="private-address" [value]="manualLink" readonly />
      <label for="private-key">Sua chave privada</label>
      <input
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
      <button class="text-button" type="button" (click)="copyKey()">Copiar chave</button>
    </details>
  </div>`,
})
export class PrivateAccessComponent implements OnDestroy {
  @Input({ required: true }) token = '';
  @Input() name = '';
  @Input() groupName = '';
  @Input() phone = '';
  @Input() admin = false;
  readonly visible = signal(false);
  readonly feedback = signal('');
  readonly manualLink = individualLink(window.location.origin);
  constructor(
    private clipboard: ClipboardService,
    private credentials: CredentialsService,
    private router: Router,
  ) {}
  get link(): string {
    return individualLink(window.location.origin, this.token);
  }
  get message(): string {
    return individualMessage(this.groupName, this.link);
  }
  async copyLink(): Promise<void> {
    this.feedback.set(
      (await this.clipboard.copy(this.link))
        ? 'Link secreto copiado. Guarde-o em particular.'
        : 'Não foi possível copiar. Use a alternativa manual.',
    );
  }
  async copyKey(): Promise<void> {
    this.feedback.set(
      (await this.clipboard.copy(this.token))
        ? 'Chave copiada. Guarde-a em particular.'
        : 'Não foi possível copiar. Selecione sua chave manualmente.',
    );
  }
  enter(): void {
    this.credentials.participantToken.set(this.token);
    void this.router.navigate(['/meu-segredo']);
  }
  ngOnDestroy(): void {
    this.token = '';
    this.phone = '';
  }
}
