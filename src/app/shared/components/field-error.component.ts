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
      return 'Informe um valor positivo até 9.999.999.999,99, com até duas casas decimais.';
    if (e?.['email']) return 'Informe um e-mail válido.';
    if (e?.['confirmation']) return 'A confirmação deve ser igual à senha.';
    if (e?.['passwordPolicy'])
      return 'Use 8 caracteres ou mais, maiúscula, minúscula, número e símbolo, até 72 bytes UTF-8.';
    if (e?.['loginPassword']) return 'Informe sua senha cadastrada, com até 72 bytes UTF-8.';
    if (e?.['pattern']) return 'Confira o formato informado.';
    return 'Preencha este campo.';
  }
}
