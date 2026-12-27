import { Check, RecipeDetail } from './recipe';

export type State = 'waiting' | 'running' | 'ready' | 'check' | 'published' | 'discarded' | 'skipped' | 'failed';

export interface WorkerStatus {
  worker: boolean;
  note: string | null;
  today: number;
  per_day: number;
}

export interface Run {
  id: string;
  name: string;
  created_at: string;
  paused: boolean;
  running: boolean;
  counts: Partial<Record<State, number>>;
}

export interface RunItem {
  id: string;
  name: string;
  state: State;
  message: string | null;
  recipe_id: string | null;
  log: { key: string; name: string; by: string; text: string | null }[];
}

export type RunDetail = Run & WorkerStatus & { items: RunItem[] };

export interface QueueItem {
  id: string;
  title: string;
  image_url: string | null;
  state: 'ready' | 'check';
  problems: number;
}

export interface Photo {
  title: string;
  url: string;
  page: string;
  credit: string;
  license: string;
}

/** An ingredient that a person has to confirm, once for all waiting recipes. With an alias it is a question: is this the same food? */
export interface NewIngredient {
  id: string;
  name: string;
  matched_to: string | null;
  kcal: number | null;
  protein_g: number | null;
  allergens: string[];
  food_group: string | null;
  contains_meat: boolean;
  quotes: string[];
  recipes: string[];
  alias: string | null;
  key: string | null;
  item: string;
  recipe_id: string;
}

export interface ReviewItem {
  id: string;
  recipe: RecipeDetail;
  problems: { key: string; check: string; text: string; solved: boolean; fixable: boolean; alias?: string }[];
  base: { url: string | null; site: string; title: string; kcal?: number | null; protein?: number | null };
  others: { url: string; site: string; title: string; minutes: number | null }[];
  /** The time of the page, when we had to change it because it leaves out some waiting. */
  page_minutes: number | null;
  cards: {
    title: string; instruction: string; done_when: string | null; duration_seconds: number | null; quotes: string[]; original: string[]; done_from: string | null; changed: boolean;
    ingredients: { name: string; amount: number | null; unit: string | null }[];
  }[];
  ingredients: {
    id: string; name: string; confirmed: boolean; matched_to: string | null; allergens: string[]; amount: number | null; unit: string | null;
    /** "original" has the words before the translation. It is empty for English recipes. */
    quotes: string[]; original: string[]; grams: number | null; protein_g: number | null;
  }[];
  photos: Photo[];
  /** "skipped" says why a check could not run. */
  checks: (Check & { by: string; skipped: string | null })[];
}
