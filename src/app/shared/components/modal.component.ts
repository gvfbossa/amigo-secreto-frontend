import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { IconComponent } from './icon.component';
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [IconComponent],
  template: `<dialog
    #dialog
    aria-labelledby="dialog-title"
    (cancel)="cancel($event)"
    (keydown)="trapFocus($event)"
  >
    <div class="dialog-header">
      <h2 id="dialog-title">{{ title }}</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Fechar diálogo"
        [disabled]="busy"
        (click)="closed.emit()"
      >
        <app-icon name="x" />
      </button>
    </div>
    <ng-content />
  </dialog>`,
})
export class ModalComponent implements AfterViewInit, OnDestroy {
  @Input() title = '';
  @Input() busy = false;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;
  private previousFocus: HTMLElement | null = null;
  ngAfterViewInit(): void {
    this.previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.dialog.nativeElement.showModal();
  }
  trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
    const dialog = this.dialog.nativeElement;
    const controls = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href],button,input:not([type="hidden"]),select,textarea,[tabindex]',
      ),
    ).filter((element) => {
      const rect = element.getBoundingClientRect();
      return (
        element.tabIndex >= 0 &&
        !element.matches(':disabled') &&
        rect.width > 0 &&
        rect.height > 0 &&
        getComputedStyle(element).visibility !== 'hidden'
      );
    });
    const first = controls[0],
      last = controls.at(-1);
    const active = document.activeElement;
    if (!first || !last) {
      event.preventDefault();
      dialog.focus();
    } else if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || active === dialog)) {
      event.preventDefault();
      first.focus();
    }
  }
  cancel(event: Event): void {
    event.preventDefault();
    if (!this.busy) this.closed.emit();
  }
  ngOnDestroy(): void {
    this.dialog.nativeElement.close();
    const target = this.previousFocus?.isConnected
      ? this.previousFocus
      : document.getElementById('main-content');
    target?.focus({ preventScroll: true });
  }
}
