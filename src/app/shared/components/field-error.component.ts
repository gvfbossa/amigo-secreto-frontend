import { Component, Input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
@Component({
  selector: 'app-field-error',
  standalone: true,
  template: `@if (control?.invalid && control?.touched) {
    <small class="field-error" role="alert">{{ message }}</small>
  }`,
})
export class FieldErrorComponent {
  @Input() control: AbstractControl | null = null;
  get message(): string {
    const e = this.control?.errors;
    if (e?.['server']) return String(e['server']);
    if (e?.['maxlength']) return `Use até ${e['maxlength'].requiredLength} caracteres.`;
    if (e?.['date']) return 'Escolha hoje ou uma data futura.';
    if (e?.['money'])
      return 'Informe de 0 a 9.999.999.999,99, com até duas casas decimais e vírgula.';
    if (e?.['pattern'])
      return 'Use de 10 a 72 caracteres: letras sem acento, números, símbolos ou espaços.';
    return 'Preencha este campo.';
  }
}
