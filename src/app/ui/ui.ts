import { ChangeDetectionStrategy, Component, computed, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

export type StatusKind = 'ok' | 'warn' | 'error' | 'run' | 'wait' | 'off';

/** An icon and a word. "plain" keeps the text in the normal colour. */
@Component({
  selector: 'app-status',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'kind()' },
  template: `<app-icon [name]="kind()" /><span><ng-content /></span>`,
})
export class Status {
  readonly kind = input.required<StatusKind>();
}

/** Breadcrumbs, title and the page's buttons. */
@Component({
  selector: 'app-page-head',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (crumbs(); as list) {
      <nav class="crumbs" aria-label="Breadcrumbs">
        @for (crumb of list; track crumb[1]) { <a [routerLink]="crumb[1]">{{ crumb[0] }}</a><span>/</span> }
        <span>{{ title() }}</span>
      </nav>
    }
    <header class="page-head"><h1>{{ title() }}</h1><div class="actions"><ng-content /></div></header>`,
})
export class PageHead {
  readonly title = input.required<string>();
  /** [name, address] of the pages above this one. */
  readonly crumbs = input<[string, string][] | null>([['Dashboard', '/dashboard']]);
}

/** A container with a title. Content marked with "actions" goes to the right of the title. */
@Component({
  selector: 'app-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'box', '[class.flush]': 'flush()' },
  template: `
    <header>
      <div>
        <h2>{{ title() }}@if (count() !== null) { <span>({{ count() }})</span> }</h2>
        @if (sub()) { <p>{{ sub() }}</p> }
      </div>
      <div class="actions"><ng-content select="[actions]" /></div>
    </header>
    <ng-content />`,
})
export class Box {
  readonly title = input.required<string>();
  readonly count = input<number | string | null>(null);
  readonly sub = input('');
  /** For tables that go to the edge of the box. */
  readonly flush = input(false);
}

@Component({
  selector: 'app-search',
  imports: [FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `<label class="search"><app-icon name="search" />
    <input type="search" [(ngModel)]="value" [placeholder]="label()" [attr.aria-label]="label()" autocomplete="off" /></label>`,
})
export class Search {
  readonly label = input.required<string>();
  readonly value = model('');
}

/** Remembers which column a table is sorted by. */
export class Sorting<Row> {
  readonly column = signal('');
  readonly down = signal(false);

  constructor(private readonly values: Record<string, (row: Row) => string | number>, column = '') {
    this.column.set(column);
  }

  toggle(column: string): void {
    this.down.set(this.column() === column && !this.down());
    this.column.set(column);
  }

  apply(rows: Row[]): Row[] {
    const value = this.values[this.column()];
    if (!value) return rows;
    const direction = this.down() ? -1 : 1;
    return [...rows].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      return direction * (typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y));
    });
  }
}

/** A table header that sorts: <th appSort="name" [by]="sorting">Name</th> */
@Component({
  selector: 'th[appSort]',
  host: { scope: 'col', '[attr.aria-sort]': 'state()' },
  template: `<button type="button" (click)="by().toggle(appSort())"><ng-content /><i aria-hidden="true">{{
    state() === 'ascending' ? '▲' : state() ? '▼' : '▽' }}</i></button>`,
})
export class SortHeader {
  readonly appSort = input.required<string>();
  readonly by = input.required<Pick<Sorting<unknown>, 'column' | 'down' | 'toggle'>>();
  protected readonly state = computed(() =>
    this.by().column() !== this.appSort() ? null : this.by().down() ? 'descending' : 'ascending');
}

/** A question with two buttons: if (await confirm.ask('Delete it?', 'Delete')) … */
@Component({
  selector: 'app-confirm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog (close)="answer(dialog.returnValue === 'yes')" aria-labelledby="confirm-title">
      <form method="dialog">
        <h2 id="confirm-title">{{ title() }}</h2>
        <p>{{ text() }}</p>
        <div class="actions"><button class="btn" value="no">Cancel</button><button class="btn primary" value="yes">{{ action() }}</button></div>
      </form>
    </dialog>`,
})
export class Confirm {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly title = signal('');
  protected readonly text = signal('');
  protected readonly action = signal('');
  protected answer: (yes: boolean) => void = () => undefined;

  ask(title: string, action: string, text = ''): Promise<boolean> {
    this.title.set(title);
    this.action.set(action);
    this.text.set(text);
    this.dialog().nativeElement.returnValue = '';
    this.dialog().nativeElement.showModal();
    return new Promise((resolve) => (this.answer = resolve));
  }
}

export const UI = [Icon, Status, PageHead, Box, Search, SortHeader, Confirm];
