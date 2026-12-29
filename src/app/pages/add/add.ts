import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Run, RunDetail, State, WorkerStatus } from '../../models/runs';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { StateBadge, STATES } from '../../ui/state';
import { UI } from '../../ui/ui';
import { FromSites } from './from-sites';

@Component({ selector: 'app-add', imports: [DatePipe, FormsModule, RouterLink, UI, StateBadge, FromSites], templateUrl: './add.html', styleUrl: './add.scss' })
export class AddPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** From the address: ?run= shows an older run, ?option= comes from the dashboard. */
  readonly run = input<string>();
  readonly option = input<string>();
  /** Dish names that a roadmap is missing, one per line. */
  readonly names = input<string>();

  protected readonly from = signal<'names' | 'sites'>('names');
  protected readonly text = signal('');
  protected readonly wanted = signal('');
  protected readonly busy = signal(false);
  protected readonly status = signal<WorkerStatus | null>(null);
  protected readonly runs = signal<Run[]>([]);
  protected readonly detail = signal<RunDetail | null>(null);
  protected readonly chosen = signal<string | null>(null);
  protected paste = { name: '', text: '', link: '' };

  protected readonly lines = computed(() => this.text().split('\n').filter((line) => line.trim()));
  /** The dish someone clicked, otherwise the one that is being worked on. */
  protected readonly item = computed(() => {
    const items = this.detail()?.items ?? [];
    return items.find((i) => i.id === this.chosen()) ?? items.find((i) => i.state === 'running') ?? items[0];
  });
  protected readonly summary = computed(() => this.counts(this.detail()?.counts ?? {}));

  constructor() {
    this.lists.load();
    effect(() => this.wanted.set(this.option() ?? ''));
    effect(() => this.text.set(this.names() ?? ''));
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    inject(DestroyRef).onDestroy(() => { stopped = true; clearTimeout(timer); });
    const load = async () => {
      clearTimeout(timer);
      try {
        await this.load();
      } finally {
        // Often while something runs, and now and then to notice that the worker stopped.
        if (!stopped) timer = setTimeout(load, this.detail()?.running ? 2500 : 15000);
      }
    };
    effect(() => { this.run(); untracked(load); });
  }

  private async load(): Promise<void> {
    const list = await this.api.get<{ runs: Run[] } & WorkerStatus>('/imports');
    this.runs.set(list.runs);
    this.status.set(list);
    const id = this.run() ?? list.runs[0]?.id;
    const detail = id ? await this.api.get<RunDetail>(`/imports/${id}`) : null;
    if (id === (this.run() ?? list.runs[0]?.id)) this.detail.set(detail);
  }

  protected counts(counts: Partial<Record<State, number>>): string {
    return (Object.keys(STATES) as State[]).filter((s) => counts[s]).map((s) => `${counts[s]} ${STATES[s][1].toLowerCase()}`).join(', ');
  }

  /** How far a dish is: "4 of 9: Copy facts". */
  protected step(item: RunDetail['items'][number]): string {
    const done = item.log.filter((l) => l.text).length;
    if (['ready', 'check', 'published', 'discarded'].includes(item.state)) return 'Done';
    if (['failed', 'skipped'].includes(item.state)) return `Stopped at ${Math.min(done + 1, item.log.length)} of ${item.log.length}`;
    return `${Math.min(done + 1, item.log.length)} of ${item.log.length}: ${item.log[Math.min(done, item.log.length - 1)].name}`;
  }

  protected async suggest(): Promise<void> {
    this.busy.set(true);
    try {
      const { names } = await this.api.post<{ names: string[] }>('/imports/suggest', { option: this.wanted() || null, without: this.lines() });
      this.text.set([...this.lines(), ...names].join('\n'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async start(): Promise<void> {
    const { id } = await this.api.post<{ id: string }>('/imports', { lines: this.lines(), option: this.wanted() || null });
    this.text.set('');
    this.open(id);
  }

  protected async startPaste(): Promise<void> {
    const { id } = await this.api.post<{ id: string }>('/imports/paste', this.paste);
    this.dialog().nativeElement.close();
    this.paste = { name: '', text: '', link: '' };
    this.open(id);
  }

  protected open(id: string): void {
    this.chosen.set(null);
    this.router.navigate(['/add'], { queryParams: { run: id } });
  }

  protected async pause(): Promise<void> {
    const run = this.detail()!;
    await this.api.post(`/imports/${run.id}/pause`, { paused: !run.paused });
    await this.load();
  }

  protected async again(id: string): Promise<void> {
    await this.api.post(`/imports/items/${id}/again`);
    await this.load();
  }
}
