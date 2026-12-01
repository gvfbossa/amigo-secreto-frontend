import { Component, Input } from '@angular/core';
import { IconComponent } from './icon.component';
@Component({
  selector: 'app-notice',
  standalone: true,
  imports: [IconComponent],
  template: `@if (message) {
    <div
      class="notice"
      [class.notice-error]="kind === 'error'"
      [class.notice-success]="kind === 'success'"
      [attr.role]="kind === 'error' ? 'alert' : 'status'"
    >
      <app-icon
        [name]="kind === 'error' ? 'alert' : kind === 'success' ? 'success' : 'shield'"
      /><span>{{ message }}</span>
    </div>
  }`,
})
export class NoticeComponent {
  @Input() message = '';
  @Input() kind: 'error' | 'success' | 'info' = 'error';
}
