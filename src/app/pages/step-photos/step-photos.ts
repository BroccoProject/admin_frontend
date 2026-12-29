import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../services/api';
import { ToastService } from '../../services/toast.service';
import { StatusKind, UI } from '../../ui/ui';

interface StepPhoto {
  id: string;
  number: number;
  title: string;
  instruction: string;
  image_url: string | null;
  image_is_ai: boolean;
  description: string;
  /** The step was changed after its description was written. */
  outdated: boolean;
  status: 'idle' | 'waiting' | 'running' | 'ready' | 'failed';
  message: string | null;
  new_url: string | null;
}
interface Detail {
  title: string;
  /** ComfyUI is set up. */
  ready: boolean;
  style: string;
  steps: StepPhoto[];
}

@Component({ selector: 'app-step-photos', imports: [FormsModule, RouterLink, UI], templateUrl: './step-photos.html', styleUrl: './step-photos.scss' })
export class StepPhotosPage implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  readonly id = input.required<string>();

  protected readonly detail = signal<Detail | null>(null);
  protected readonly describing = signal(false);
  private readonly address = computed(() => `/recipes/${this.id()}/step-photos`);
  protected readonly toDescribe = computed(() => this.detail()?.steps.filter((s) => !s.description || s.outdated).length ?? 0);
  /** Steps that have a description, but no photo and nothing in the queue. */
  protected readonly toCreate = computed(() =>
    this.detail()?.steps.filter((s) => s.description && !s.image_url && (s.status === 'idle' || s.status === 'failed')).map((s) => s.id) ?? []);
  protected readonly waiting = computed(() => this.detail()?.steps.filter((s) => s.status === 'waiting').length ?? 0);
  protected readonly looks: Record<StepPhoto['status'], [StatusKind, string]> = {
    idle: ['off', ''], waiting: ['wait', 'Waiting'], running: ['run', 'Creating'], ready: ['ok', 'New photo to check'], failed: ['error', 'Failed'],
  };

  constructor() {
    const timer = setInterval(async () => {
      if (this.detail()?.steps.some((s) => s.status === 'waiting' || s.status === 'running')) this.show(await this.api.get<Detail>(this.address()));
    }, 3000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async ngOnInit(): Promise<void> {
    this.show(await this.api.get<Detail>(this.address()));
  }

  /** Rows that did not change stay the same object, so a text that someone is typing is not touched. */
  private show(detail: Detail): void {
    const old = new Map(this.detail()?.steps.map((s) => [s.id, s]));
    this.detail.set({ ...detail, steps: detail.steps.map((s) => (JSON.stringify(old.get(s.id)) === JSON.stringify(s) ? old.get(s.id)! : s)) });
  }

  private async send(path: string, body: object = {}): Promise<void> {
    this.show(await this.api.post<Detail>(`${this.address()}${path}`, body));
  }

  protected async describe(): Promise<void> {
    this.describing.set(true);
    try {
      await this.send('/describe');
    } finally {
      this.describing.set(false);
    }
  }

  protected async write(step: StepPhoto, description: string): Promise<void> {
    this.show(await this.api.put<Detail>(`${this.address()}/${step.id}`, { description }));
  }

  protected create(steps: string[]): Promise<void> {
    return this.send('/create', { steps });
  }

  protected stop(): Promise<void> {
    return this.send('/stop');
  }

  protected discard(step: StepPhoto): Promise<void> {
    return this.send(`/${step.id}/discard`);
  }

  protected use(step: StepPhoto, url: string, is_ai: boolean): Promise<void> {
    return this.send(`/${step.id}/use`, { url, is_ai });
  }

  protected async upload(step: StepPhoto, field: HTMLInputElement): Promise<void> {
    const form = new FormData();
    form.append('file', field.files![0]);
    field.value = '';
    const { url } = await this.api.post<{ url: string }>('/photos', form);
    await this.use(step, url, false);
    this.toast.show("Photo added. Tick 'AI picture' if a computer made it.");
  }

  protected async copy(step: StepPhoto): Promise<void> {
    await navigator.clipboard.writeText(`${step.description} ${this.detail()!.style}`);
    this.toast.show('Description copied');
  }
}
