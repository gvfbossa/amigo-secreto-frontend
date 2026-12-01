import { Component, Input, OnChanges, OnDestroy, signal } from '@angular/core';
export function remainingTime(
  date: string,
  now = Date.now(),
): { days: number; hours: number; minutes: number; reached: boolean } {
  const [y, m, d] = date.split('-').map(Number);
  const remaining = Math.max(0, new Date(y, m - 1, d).getTime() - now);
  return {
    days: Math.floor(remaining / 86400000),
    hours: Math.floor(remaining / 3600000) % 24,
    minutes: Math.floor(remaining / 60000) % 60,
    reached: remaining === 0,
  };
}
@Component({
  selector: 'app-countdown',
  standalone: true,
  template: `@if (time().reached) {
      <p class="celebration-message">Que a alegria deste encontro continue. Feliz celebração!</p>
    } @else {
      <div class="countdown" aria-label="Contagem regressiva para o início do dia do evento">
        <div>
          <strong>{{ time().days }}</strong><span>dias</span>
        </div>
        <div>
          <strong>{{ time().hours }}</strong><span>horas</span>
        </div>
        <div>
          <strong>{{ time().minutes }}</strong><span>minutos</span>
        </div>
      </div>
    }`,
})
export class CountdownComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) date = '';
  readonly time = signal({ days: 0, hours: 0, minutes: 0, reached: false });
  private timer: ReturnType<typeof setInterval> | undefined;
  ngOnChanges(): void {
    clearInterval(this.timer);
    this.update();
    this.timer = setInterval(() => this.update(), 30000);
  }
  private update(): void {
    if (this.date) this.time.set(remainingTime(this.date));
  }
  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}
