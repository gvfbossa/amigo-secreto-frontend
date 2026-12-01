import { Component } from '@angular/core';
/** Keeps native button/link semantics, form submission, keyboard and disabled behavior. */
@Component({
  selector: 'button[appButton], a[appButton]',
  standalone: true,
  template: '<ng-content />',
  host: { class: 'btn' },
})
export class ButtonComponent {}
