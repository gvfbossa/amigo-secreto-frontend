import { CurrencyPipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { Group } from '../../core/models/api.models';
import { EventDatePipe } from '../pipes/event-date.pipe';
import { IconComponent } from './icon.component';
@Component({
  selector: 'app-event-details',
  standalone: true,
  imports: [CurrencyPipe, EventDatePipe, IconComponent],
  template: ` <dl class="event-details">
    <div>
      <app-icon name="calendar" />
      <dt>Nosso encontro</dt>
      <dd>{{ group.eventDate | eventDate }}</dd>
    </div>
    <div>
      <app-icon name="wallet" />
      <dt>Valor do presente</dt>
      <dd>{{ group.giftAmount | currency: 'BRL' }}</dd>
    </div>
    @if (group.location) {
      <div>
        <app-icon name="pin" />
        <dt>Onde nos encontramos</dt>
        <dd>{{ group.location }}</dd>
      </div>
    }
    <div>
      <app-icon name="users" />
      <dt>Organização</dt>
      <dd>{{ group.organizerName }}</dd>
    </div>
  </dl>`,
})
export class EventDetailsComponent {
  @Input({ required: true }) group!: Group;
}
