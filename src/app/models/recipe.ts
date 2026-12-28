export type Unit = 'g' | 'ml' | 'tsp' | 'tbsp' | 'piece';
export const UNITS: Unit[] = ['g', 'ml', 'tsp', 'tbsp', 'piece'];

export interface IngredientLine {
  ingredient_id: string;
  amount: number | null;
  unit: Unit | null;
  prep_note: string | null;
}

export interface StepLine {
  id: string | null;
  title: string;
  instruction: string;
  done_when: string | null;
  duration_seconds: number | null;
  technique_id: string | null;
  image_url: string | null;
  image_is_ai: boolean;
  ingredients: { ingredient_id: string; amount: number | null; unit: Unit | null }[];
}

export interface Video {
  youtube_id: string;
  title: string;
  channel: string | null;
  thumbnail_url: string | null;
  start_seconds: number;
  note: string | null;
}

/** What the editor changes and the server saves. */
export interface RecipeData {
  title: string;
  description: string | null;
  difficulty_level: string | null;
  duration_minutes: number | null;
  servings: number | null;
  meal_type: string | null;
  cuisine: string | null;
  dish_type: string | null;
  methods: string[];
  occasions: string[];
  /** The main skill first. */
  skills: string[];
  image_url: string | null;
  image_source_url: string | null;
  image_credit: string | null;
  image_license: string | null;
  source_url: string | null;
  cooked_by_us: boolean;
  ingredients: IngredientLine[];
  steps: StepLine[];
  videos: Video[];
}

export interface Check {
  key: string;
  text: string;
  ok: boolean;
  problem: string;
}

export interface Calculated {
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  options: string[];
  allergens: string[];
  main_protein: string;
}

export interface RecipeDetail {
  id: string;
  status: 'draft' | 'published';
  origin: string;
  updated_at: string;
  /** Tells the server which version somebody has changed. */
  revision: string;
  data: RecipeData;
  calculated: Calculated;
  checks: Check[];
  roadmaps: { id: string; title: string }[];
}

export interface RecipeRow {
  id: string;
  title: string;
  image_url: string | null;
  status: 'draft' | 'published';
  duration_minutes: number | null;
  difficulty_level: string | null;
  main_protein: string | null;
  protein_g: number | null;
  kcal: number | null;
  options: string[];
  roadmaps: number;
  updated_at: string;
}

export interface Ingredient {
  id: string;
  name: string;
  confirmed: boolean;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  grams_per_piece: number | null;
  grams_per_ml: number | null;
  aliases: string[];
  allergens: string[];
  food_group: string | null;
  contains_meat: boolean;
  is_pantry: boolean;
  fdc_id: number | null;
  matched_to: string | null;
  recipes: number;
}

export interface Technique {
  id: string;
  name: string;
  skill: string;
  difficulty: string;
  how_to: string;
  done_when: string | null;
  common_mistake: string | null;
  image_url: string | null;
  words: string[];
  videos: Video[];
  recipes: number;
}

const FRACTIONS: Record<string, string> = { '25': '¼', '5': '½', '75': '¾' };
const UNIT_NAMES: Record<string, string> = { g: 'g', ml: 'ml', tsp: 'tsp', tbsp: 'tbsp' };

/** An amount the way the app shows it: "½ tsp", "300 g", "2". */
export function amountText(amount: number | null, unit: string | null): string {
  if (amount === null) return '';
  const rounded = amount >= 20 ? Math.round(amount) : Math.round(amount * 4) / 4 || Math.round(amount * 100) / 100;
  const [whole, part] = String(rounded).split('.');
  const text = part && FRACTIONS[part] ? (whole === '0' ? '' : whole) + FRACTIONS[part] : String(rounded);
  return unit && UNIT_NAMES[unit] ? `${text} ${UNIT_NAMES[unit]}` : text;
}
