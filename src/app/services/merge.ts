import { RecipeData } from '../models/recipe';

type Key = keyof RecipeData;

/** What belongs together. Half of a photo with the credit of another one, or steps with the amounts of another list, would be wrong. */
const TOGETHER: { name: string; keys: Key[] }[] = [
  { name: 'thumbnail', keys: ['image_url', 'image_source_url', 'image_credit', 'image_license'] },
  { name: 'ingredients and steps', keys: ['ingredients', 'steps'] },
];
const NAMES: Partial<Record<Key, string>> = {
  difficulty_level: 'difficulty', duration_minutes: 'time', servings: 'portions', meal_type: 'meal', dish_type: 'kind of dish', source_url: 'source', cooked_by_us: 'cooked by us',
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A new photo of a step is no reason to ask about all steps, so it goes to both sides that do not have it yet. */
function withStepPhotos(data: RecipeData, base: RecipeData, mine: RecipeData, theirs: RecipeData): RecipeData {
  const photo = (from: RecipeData, id: string | null) => {
    const step = from.steps.find((s) => id && s.id === id);
    return step && { image_url: step.image_url, image_is_ai: step.image_is_ai };
  };
  return {
    ...data,
    steps: data.steps.map((step) => {
      const [before, my, their] = [base, mine, theirs].map((from) => photo(from, step.id));
      return before && my && their && same(before, my) ? { ...step, ...their } : step;
    }),
  };
}

/**
 * Puts two changes of the same recipe together. "base" is what both people started with.
 * Where both changed the same thing, mine is in the result and its name is in "conflicts", so somebody can decide.
 */
export function merge(base: RecipeData, mine: RecipeData, theirs: RecipeData): { data: RecipeData; conflicts: string[] } {
  const [start, my] = [withStepPhotos(base, base, mine, theirs), withStepPhotos(mine, base, mine, theirs)];
  const grouped = TOGETHER.flatMap((g) => g.keys);
  const alone = (Object.keys(theirs) as Key[]).filter((key) => !grouped.includes(key)).map((key) => ({ name: NAMES[key] ?? key, keys: [key] }));
  const data = { ...theirs };
  const conflicts: string[] = [];
  for (const { name, keys } of [...TOGETHER, ...alone]) {
    const part = (from: RecipeData) => keys.map((key) => from[key]);
    if (same(part(my), part(start))) continue;
    if (!same(part(theirs), part(start)) && !same(part(theirs), part(my))) conflicts.push(name);
    for (const key of keys) Object.assign(data, { [key]: my[key] });
  }
  return { data, conflicts };
}
