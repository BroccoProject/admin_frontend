import { inject, Injectable } from '@angular/core';
import { RecipeData, RecipeDetail } from '../models/recipe';
import { Confirm } from '../ui/ui';
import { Api, ApiError } from './api';
import { merge } from './merge';
import { ToastService } from './toast.service';

const CHANGED_MEANWHILE = 409;

/** Saves a recipe. If somebody else saved it first, both changes are put together, and only a real conflict needs an answer. */
@Injectable({ providedIn: 'root' })
export class RecipeSaver {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);

  /** "opened" is the recipe as the person got it. Returns null when they do not want to replace the other version. Then nothing was saved. */
  async save(opened: RecipeDetail, mine: RecipeData, confirm: Confirm): Promise<RecipeDetail | null> {
    const url = `/recipes/${opened.id}`;
    let [base, data] = [opened, mine];
    for (;;) {
      try {
        const saved = await this.api.put<RecipeDetail>(url, { revision: base.revision, data }, [CHANGED_MEANWHILE]);
        this.toast.show(base === opened ? 'Saved' : 'Saved, together with what somebody else changed meanwhile');
        return saved;
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== CHANGED_MEANWHILE) throw error;
      }
      const newest = await this.api.get<RecipeDetail>(url);
      const merged = merge(base.data, data, newest.data);
      const both = merged.conflicts.join(', ');
      if (both && !(await confirm.ask('Replace the other version?', 'Use mine', `Somebody else changed this recipe after you opened it. You both changed: ${both}. Their version stays in the history.`))) return null;
      [base, data] = [newest, merged.data];
    }
  }
}
