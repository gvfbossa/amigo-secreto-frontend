import { ButtonComponent } from './button.component';
import { Component, Input, OnChanges, signal } from '@angular/core';
import { IconComponent } from './icon.component';
import { ClipboardService } from '../../core/services/clipboard.service';
import { participationLink } from '../utils/links';
@Component({
  selector: 'app-invite',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  template: ` <div class="invite-content">
    <div class="qr-frame" [class.mascot-frame]="!qr()">
      @if (qr()) {
        <img
          [src]="qr()"
          width="156"
          height="156"
          alt="QR Code do convite público de participação"
        />
      } @else {
        <img
          src="/themes/christmas/noel-agent.svg"
          width="156"
          height="156"
          alt="Mascote Operação Noel"
          class="object-contain"
        />
      }
    </div>
    <div class="invite-details">
      <span class="eyebrow">A magia começa com um convite</span>
      <h3>Chame sua turma</h3>
      <p>Envie este link para quem vai participar do amigo secreto.</p>
      <label class="sr-only" for="invite-link">Link público de participação</label
      ><input
        id="invite-link"
        #inviteInput
        class="link-input"
        [value]="link"
        readonly
        (focus)="inviteInput.select()"
      />
      <div class="button-row">
        <button appButton class="btn btn-primary btn-sm" type="button" (click)="copy()">
          <app-icon name="copy" />Copiar convite</button
        ><a
          appButton
          class="btn btn-secondary btn-sm"
          [href]="whatsapp"
          target="_blank"
          rel="noopener noreferrer"
          ><app-icon name="share" />WhatsApp</a
        >
      </div>
      <small role="status">{{ feedback() }}</small>
    </div>
  </div>`,
})
export class InviteComponent implements OnChanges {
  @Input({ required: true }) groupId = '';
  @Input() groupName = '';
  readonly qr = signal('');
  readonly feedback = signal('');
  constructor(private clipboard: ClipboardService) { }
  get link(): string {
    return participationLink(window.location.origin, this.groupId);
  }
  get whatsapp(): string {
    return `https://wa.me/?text=${encodeURIComponent(`Você está convidado para ${this.groupName}! Participe do nosso amigo secreto: ${this.link}`)}`;
  }
  async ngOnChanges(): Promise<void> {
    this.qr.set('');
    try {
      const QR = await import('qrcode');
      this.qr.set(
        await QR.toDataURL(this.link, {
          width: 240,
          margin: 2,
          color: { dark: '#0D261E', light: '#FFFFFF' },
        }),
      );
    } catch {
      this.feedback.set('Use o link para compartilhar o convite.');
    }
  }
  async copy(): Promise<void> {
    this.feedback.set(
      (await this.clipboard.copy(this.link))
        ? 'Convite copiado!'
        : 'Selecione o link e copie manualmente.',
    );
  }
}
