import { Component, Input, OnChanges, OnDestroy, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { PhoneFieldComponent } from './phone-field.component';
import { IconComponent } from './icon.component';
import { normalizePhone, optionalPhone, whatsappLink } from '../utils/whatsapp';
@Component({
  selector: 'app-whatsapp-share',
  standalone: true,
  imports: [PhoneFieldComponent, IconComponent],
  template: `<button class="btn btn-secondary" type="button" (click)="start()">
      <app-icon name="share" [size]="18" />Salvar no meu WhatsApp
    </button>
    @if (editing()) {
      <div class="share-phone">
        <app-phone-field [control]="number" />
        <p class="small muted">
          Informe seu número para abrir a mensagem. Você confirma o envio no WhatsApp.
        </p>
        <div class="button-row">
          <button class="btn btn-primary" type="button" (click)="open()">Abrir WhatsApp</button>
          <button class="text-button" type="button" (click)="editing.set(false)">Agora não</button>
        </div>
      </div>
    }
    @if (feedback()) {
      <p class="small muted" role="status">{{ feedback() }}</p>
    }`,
})
export class WhatsAppShareComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) message = '';
  @Input() phone = '';
  readonly number = new FormControl('', { nonNullable: true, validators: [optionalPhone] });
  readonly editing = signal(false);
  readonly feedback = signal('');
  ngOnChanges(): void {
    if (!this.editing()) this.number.setValue(this.phone);
  }
  start(): void {
    if (normalizePhone(this.number.value)) this.open();
    else this.editing.set(true);
  }
  open(): void {
    this.number.markAsTouched();
    const number = normalizePhone(this.number.value);
    if (!number) {
      this.number.setErrors({ phone: true });
      this.editing.set(true);
      return;
    }
    window.open(whatsappLink(number, this.message), '_blank', 'noopener,noreferrer');
    this.feedback.set(
      'Confira a mensagem no WhatsApp e confirme o envio. Se não abrir, copie o link.',
    );
    this.editing.set(false);
  }
  ngOnDestroy(): void {
    this.number.reset();
    this.message = '';
    this.phone = '';
  }
}
