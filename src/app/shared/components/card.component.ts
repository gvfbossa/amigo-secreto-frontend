import { Component } from '@angular/core';
@Component({
  selector: 'section[appCard], div[appCard]',
  standalone: true,
  template: '<ng-content />',
  host: { class: 'card' },
})
export class CardComponent {}
