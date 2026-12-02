import { Component, Input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClipboardService } from '../../core/services/clipboard.service';
import { administrativeLink } from '../utils/links';
import { WhatsAppShareComponent } from './whatsapp-share.component';
import { IconComponent } from './icon.component';
@Component({
  selector: 'app-admin-access',
  standalone: true,
  imports: [RouterLink, WhatsAppShareComponent, IconComponent],
  template: `<section class="access-section" aria-labelledby="administrative-access-title">
    <h2 id="administrative-access-title">Seu acesso administrativo</h2>
    <p>
      Use este link e a senha que você escolheu para gerenciar o grupo. Ele não substitui seu acesso
      individual.
    </p>
    <div class="button-row">
      <button class="btn btn-secondary" type="button" (click)="copy()">
        <app-icon name="copy" [size]="18" />Copiar link administrativo
      </button>
      <a class="btn btn-primary" [routerLink]="['/grupos', groupId, 'admin']"
        >Acessar área administrativa</a
      >
    </div>
    <app-whatsapp-share [message]="message" />
    <p class="small muted" role="status">{{ feedback() }}</p>
  </section>`,
})
export class AdminAccessComponent {
  @Input({ required: true }) groupId = '';
  @Input() groupName = '';
  readonly feedback = signal('');
  constructor(private clipboard: ClipboardService) {}
  get link(): string {
    return administrativeLink(window.location.origin, this.groupId);
  }
  get message(): string {
    return `🎄 Operação Noel — Administração de ${this.groupName}\n\n${this.link}\n\nUse a senha que você escolheu. Nenhuma senha está neste link.`;
  }
  async copy(): Promise<void> {
    this.feedback.set(
      (await this.clipboard.copy(this.link))
        ? 'Link administrativo copiado!'
        : 'Não foi possível copiar. Tente novamente.',
    );
  }
}
