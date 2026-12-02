import { Component, Input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { passwordRequirements } from '../utils/password';
import { IconComponent } from './icon.component';
import { FieldErrorComponent } from './field-error.component';
@Component({
  selector: 'app-password-field',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, FieldErrorComponent],
  template: ` <div class="field password-section">
    <label [for]="inputId">{{ label }} <span>*</span></label>
    <div class="password-input">
      <input
        [id]="inputId"
        [formControl]="control"
        [type]="visible() ? 'text' : 'password'"
        [autocomplete]="autocomplete"
        [attr.aria-invalid]="control.touched && control.invalid"
        [attr.aria-describedby]="inputId + '-error'"
      />
      <button
        class="icon-button"
        type="button"
        [attr.aria-label]="(visible() ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()"
        [attr.aria-pressed]="visible()"
        (click)="visible.set(!visible())"
      >
        <app-icon [name]="visible() ? 'eyeOff' : 'eye'" />
      </button>
    </div>
    <app-field-error [id]="inputId + '-error'" [control]="control" />
    @if (policy) {
      <ul class="password-requirements" aria-label="Requisitos da senha">
        @for (rule of requirements; track rule.label) {
          <li [class.met]="rule.met">
            <app-icon [name]="rule.met ? 'check' : 'lock'" [size]="15" /><span
              ><span class="sr-only">{{ rule.met ? 'Atendido: ' : 'Pendente: ' }}</span
              >{{ rule.label }}</span
            >
          </li>
        }
      </ul>
      <small class="muted" role="status">{{ met }} de 6 requisitos atendidos.</small>
    }
  </div>`,
})
export class PasswordFieldComponent {
  @Input({ required: true }) control!: FormControl<string>;
  @Input() inputId = 'password';
  @Input() label = 'Senha';
  @Input() autocomplete = 'current-password';
  @Input() policy = false;
  readonly visible = signal(false);
  get requirements() {
    return passwordRequirements(this.control.value);
  }
  get met() {
    return this.requirements.filter((rule) => rule.met).length;
  }
}
