import { inject, Injectable, signal } from '@angular/core';
import { Api } from './api';

export interface Option {
  key: string;
  name: string;
}

export interface Taxonomy {
  option_groups: { name: string; options: Option[] }[];
  methods: Option[];
  occasions: Option[];
  skills: Option[];
  meal_types: Option[];
  cuisines: Option[];
  dish_types: Option[];
  main_proteins: Option[];
  allergens: Option[];
  food_groups: Option[];
  difficulties: Option[];
}

const EMPTY: Taxonomy = {
  option_groups: [], methods: [], occasions: [], skills: [], meal_types: [], cuisines: [], dish_types: [], main_proteins: [], allergens: [], food_groups: [], difficulties: [],
};

/** The lists of allowed values. The server owns them, so they are loaded once. */
@Injectable({ providedIn: 'root' })
export class Lists {
  private readonly api = inject(Api);
  readonly all = signal<Taxonomy>(EMPTY);
  private names: Record<string, string> = {};
  private loading?: Promise<void>;

  load(): Promise<void> {
    return (this.loading ??= this.fetch().catch((error) => {
      this.loading = undefined;
      throw error;
    }));
  }

  private async fetch(): Promise<void> {
    const lists = await this.api.get<Taxonomy>('/taxonomy');
    const { option_groups, ...rest } = lists;
    for (const list of [...option_groups.map((g) => g.options), ...Object.values(rest)]) {
      for (const { key, name } of list) this.names[key] = name;
    }
    this.all.set(lists);
  }

  name(key: string | null | undefined): string {
    this.all();
    return key ? (this.names[key] ?? key) : '-';
  }

  join(keys: string[], none = 'None'): string {
    return keys.map((key) => this.name(key)).join(', ') || none;
  }
}
