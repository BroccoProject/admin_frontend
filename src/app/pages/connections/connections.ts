import { DatePipe } from '@angular/common';
import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { UI } from '../../ui/ui';

interface Connection {
  key: string;
  name: string;
  used_for: string;
  cost: string;
  fields: string[];
  makes_text: boolean;
  chosen: boolean;
  base_url: string | null;
  model: string | null;
  has_secret: boolean;
  has_workflow: boolean;
  tested_at: string | null;
  test_ok: boolean | null;
  test_message: string | null;
}

export interface PanelSettings {
  text_service: string;
  at_limit: 'wait' | 'local';
  recipes_per_day: number;
  recipes_per_site: number;
  target_per_option: number;
  batch_publishing: boolean;
}

@Component({ selector: 'app-connections', imports: [DatePipe, FormsModule, UI], templateUrl: './connections.html' })
export class ConnectionsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly connections = signal<Connection[]>([]);
  protected readonly settings = signal<PanelSettings | null>(null);
  protected readonly writers = computed(() => this.connections().filter((c) => c.makes_text));
  protected readonly testing = signal('');
  protected readonly editing = signal<Connection | null>(null);
  protected form = { base_url: '', model: '', secret: '', workflow: '' };

  protected readonly number = (event: Event) => (event.target as HTMLInputElement).valueAsNumber;

  protected readonly trust = signal<{ published: number; changed: number } | null>(null);

  async ngOnInit(): Promise<void> {
    const [connections, settings, trust] = await Promise.all([
      this.api.get<Connection[]>('/connections'),
      this.api.get<PanelSettings>('/settings'),
      this.api.get<{ published: number; changed: number }>('/imports/trust'),
    ]);
    this.trust.set(trust);
    this.connections.set(connections);
    this.settings.set(settings);
  }

  protected async save(changes: Partial<PanelSettings>): Promise<void> {
    const before = this.settings()!;
    this.settings.set({ ...before, ...changes });
    try {
      this.settings.set(await this.api.patch<PanelSettings>('/settings', changes));
      this.toast.show('Saved');
    } catch (error) {
      this.settings.set({ ...before });
      throw error;
    }
    if (changes.text_service) this.connections.set(await this.api.get<Connection[]>('/connections'));
  }

  protected async test(item: Connection): Promise<void> {
    this.testing.set(item.key);
    try {
      this.connections.set(await this.api.post<Connection[]>(`/connections/${item.key}/test`));
    } finally {
      this.testing.set('');
    }
  }

  protected open(item: Connection): void {
    this.form = { base_url: item.base_url ?? '', model: item.model ?? '', secret: '', workflow: '' };
    this.editing.set(item);
    this.dialog().nativeElement.showModal();
  }

  protected async saveConnection(): Promise<void> {
    const item = this.editing()!;
    // The server never sends back the key or the workflow, so an empty field means: keep it.
    const { base_url, model, secret, workflow } = this.form;
    await this.api.patch(`/connections/${item.key}`, { base_url, model, ...(secret && { secret }), ...(workflow && { workflow }) });
    this.dialog().nativeElement.close();
    await this.test(item);
  }
}
