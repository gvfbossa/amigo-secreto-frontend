import { Component, Input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [IconComponent],
  template:
    '<app-icon [name]="icon" [size]="40" /><h2>{{ title }}</h2><p>{{ message }}</p><ng-content />',
  host: { class: 'empty-state' },
})
export class EmptyStateComponent {
  @Input() icon: IconName = 'gift';
  @Input() title = '';
  @Input() message = '';
}
