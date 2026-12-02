import { Component, Input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FieldErrorComponent } from './field-error.component';
let nextPhoneId = 0;
@Component({
  selector: 'app-phone-field',
  standalone: true,
  imports: [ReactiveFormsModule, FieldErrorComponent],
  template: `<div class="field phone-field">
    <label [for]="id">WhatsApp <small>opcional</small></label>
    <input
      [id]="id"
      type="tel"
      inputmode="tel"
      autocomplete="tel"
      [formControl]="control"
      maxlength="32"
      placeholder="+55 11 99999-9999"
      [attr.aria-describedby]="id + '-hint'"
      [attr.aria-invalid]="control.touched && control.invalid"
    />
    <small class="muted" [id]="id + '-hint'"
      >Brasil: DDD e número. Exterior: +código do país e número. Seu telefone não será salvo.</small
    >
    <app-field-error [control]="control" />
  </div>`,
})
export class PhoneFieldComponent {
  @Input({ required: true }) control!: FormControl<string>;
  readonly id = 'whatsapp-number-' + nextPhoneId++;
}
