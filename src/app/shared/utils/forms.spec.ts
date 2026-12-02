import { FormControl } from '@angular/forms';
import {
  eventForm,
  futureDate,
  groupInput,
  moneyValidator,
  participantForm,
  passwordValidators,
} from './forms';
import { participationLink, individualLink } from './links';
import { remainingTime, CountdownComponent } from '../components/countdown.component';
import { fakeAsync, tick } from '@angular/core/testing';
import { EventDatePipe } from '../pipes/event-date.pipe';
describe('Formulários e contratos', () => {
  it('exige nome, organizador e data, preservando valores opcionais sem convertê-los em zero', () => {
    const form = eventForm();
    expect(form.invalid).toBeTrue();
    form.patchValue({
      name: '  Natal  ',
      organizerName: 'Ana',
      eventDate: '2100-12-25',
      minGiftAmount: '',
      maxGiftAmount: '',
    });
    expect(form.valid).toBeTrue();
    expect(groupInput(form)).toEqual({
      name: '  Natal  ',
      organizerName: 'Ana',
      eventDate: '2100-12-25',
      minGiftAmount: null,
      maxGiftAmount: null,
      address: null,
      description: null,
      location: null,
    });
  });
  it('recusa nomes em branco e limites acima do contrato', () => {
    const f = eventForm();
    f.controls.name.setValue('   ');
    expect(f.controls.name.invalid).toBeTrue();
    f.controls.organizerName.setValue('x'.repeat(101));
    expect(f.controls.organizerName.invalid).toBeTrue();
    f.controls.location.setValue('x'.repeat(251));
    expect(f.controls.location.invalid).toBeTrue();
    f.controls.description.setValue('x'.repeat(2001));
    expect(f.controls.description.invalid).toBeTrue();
  });
  it('converte moeda brasileira em número JSON sem arredondar entradas inválidas', () => {
    const f = eventForm();
    f.controls.minGiftAmount.setValue('1234,56');
    expect(groupInput(f).minGiftAmount).toBe(1234.56);
    for (const invalid of ['-1', '1,234', '10000000000', 'R$ 20', '0'])
      expect(moneyValidator(new FormControl(invalid))).not.toBeNull();
    expect(moneyValidator(new FormControl('9999999999,99'))).toBeNull();
  });
  it('recusa datas passadas', () => {
    expect(futureDate(new FormControl('2000-01-01'))).not.toBeNull();
    expect(futureDate(new FormControl('2100-01-01'))).toBeNull();
  });
  it('valida a nova política sem aparar espaços nem excluir Unicode válido', () => {
    const password = new FormControl(' Aa1!abcd ', passwordValidators);
    expect(password.valid).toBeTrue();
    expect(password.value).toBe(' Aa1!abcd ');
    for (const value of [
      'curta',
      'senhacomácento',
      'senha🔑123456',
      'x'.repeat(73),
      '0123456789\n',
    ]) {
      password.setValue(value);
      expect(password.invalid).toBeTrue();
    }
  });
  it('permite sugestões opcionais e limita os textos da participação', () => {
    const f = participantForm();
    f.controls.name.setValue('Lia');
    expect(f.valid).toBeTrue();
    f.controls.giftSuggestions.setValue('x'.repeat(2001));
    expect(f.invalid).toBeTrue();
    f.controls.giftSuggestions.reset();
    f.controls.name.setValue('  ');
    expect(f.invalid).toBeTrue();
  });
});
describe('Links e datas', () => {
  it('monta convite navegável da origem atual, sem caminhos da API', () => {
    expect(participationLink('http://localhost:4200', 'grupo')).toBe(
      'http://localhost:4200/grupos/grupo',
    );
  });
  it('nunca inclui uma credencial na URL individual', () => {
    expect(individualLink('http://localhost:4200')).toBe('http://localhost:4200/meu-segredo');
    expect(individualLink('http://localhost:4200')).not.toContain('#');
  });
  it('calcula dias, horas e minutos usando início do dia local', () => {
    expect(remainingTime('2100-12-25', new Date(2100, 11, 23, 12, 15).getTime())).toEqual({
      days: 1,
      hours: 11,
      minutes: 45,
      reached: false,
    });
  });
  it('não apresenta contagem negativa após o evento', () => {
    expect(remainingTime('2020-01-01')).toEqual({ days: 0, hours: 0, minutes: 0, reached: true });
  });
  it('libera o temporizador do componente', fakeAsync(() => {
    const c = new CountdownComponent();
    c.date = '2100-12-25';
    c.ngOnChanges();
    tick(60000);
    expect(c.time().days).toBeGreaterThan(0);
    c.ngOnDestroy();
    tick(60000);
  }));
  it('formata data sem mudar o dia no fuso brasileiro', () => {
    expect(new EventDatePipe().transform('2100-12-25')).toContain('25 de dezembro');
  });
});
