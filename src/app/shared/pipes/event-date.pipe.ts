import { Pipe, PipeTransform } from '@angular/core';
@Pipe({ name: 'eventDate', standalone: true })
export class EventDatePipe implements PipeTransform {
  transform(value: string): string {
    const [y, m, d] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(y, m - 1, d));
  }
}
