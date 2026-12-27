import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Technique } from '../../models/recipe';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { Lists } from '../../services/panel';
import { ToastService } from '../../services/toast.service';
import { Confirm, SortHeader, Sorting, UI } from '../../ui/ui';
import { Videos } from '../../ui/videos';

type Draft = Omit<Technique, 'id' | 'recipes'> & { id: string | null };
const EMPTY: Draft = { id: null, name: '', skill: 'knife_work', difficulty: 'Beginner', how_to: '', done_when: null, common_mistake: null, image_url: null, words: [], videos: [] };

@Component({ selector: 'app-techniques', imports: [FormsModule, UI, SortHeader, Videos], templateUrl: './techniques.html' })
export class TechniquesPage implements OnInit {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly lists = inject(Lists);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly confirmation = viewChild.required(Confirm);

  protected readonly all = signal<Technique[]>([]);
  protected readonly search = signal('');
  protected readonly draft = signal<Draft>(EMPTY);
  protected readonly sorting = new Sorting<Technique>({ name: (t) => t.name, skill: (t) => this.lists.name(t.skill), difficulty: (t) => this.lists.all().difficulties.findIndex((d) => d.key === t.difficulty), recipes: (t) => t.recipes }, 'name');
  protected readonly found = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.sorting.apply(this.all().filter((t) => !text || `${t.name} ${t.how_to}`.toLowerCase().includes(text)));
  });

  async ngOnInit(): Promise<void> {
    const [techniques] = await Promise.all([this.api.get<Technique[]>('/techniques'), this.lists.load()]);
    this.all.set(techniques);
  }

  protected edit(item: Technique | null): void {
    this.draft.set(structuredClone(item ?? EMPTY));
    this.dialog().nativeElement.showModal();
  }

  protected set(changes: Partial<Draft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  protected setWords(text: string): void {
    this.set({ words: text.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean) });
  }

  protected async addStartingList(): Promise<void> {
    const { added } = await this.api.post<{ added: number }>('/techniques/starting-list');
    this.toast.show(added ? `Added ${added} techniques` : 'Nothing is missing');
    await this.ngOnInit();
  }

  protected async save(): Promise<void> {
    const { id, ...data } = this.draft();
    this.all.set(id ? await this.api.put<Technique[]>(`/techniques/${id}`, data) : await this.api.post<Technique[]>('/techniques', data));
    this.dialog().nativeElement.close();
    this.toast.show(`Saved ${data.name}`);
  }

  protected async remove(): Promise<void> {
    const { id, name } = this.draft();
    if (!(await this.confirmation().ask(`Delete ${name}?`, 'Delete', 'Steps that use it stay, but without the explanation.'))) return;
    await this.api.delete(`/techniques/${id}`);
    this.dialog().nativeElement.close();
    await this.ngOnInit();
  }
}
