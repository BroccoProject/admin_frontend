import { RecipeData, StepLine } from '../models/recipe';
import { merge } from './merge';

const step = (id: string, more: Partial<StepLine> = {}): StepLine => ({
  id, title: id, instruction: 'Do it.', done_when: null, duration_seconds: null, technique_id: null, image_url: null, image_is_ai: false, ingredients: [], ...more,
});
const BASE = {
  title: 'Omelette', description: 'Old', servings: 1, image_url: 'a', image_credit: 'Ann', image_source_url: 'x', image_license: null,
  ingredients: [{ ingredient_id: 'egg', amount: 3, unit: 'piece', prep_note: null }], steps: [step('s1'), step('s2')],
} as unknown as RecipeData;

describe('merge', () => {
  it('keeps the changes of both people', () => {
    const { data, conflicts } = merge(BASE, { ...BASE, description: 'Mine' }, { ...BASE, servings: 2, steps: [step('s2')] });
    expect(conflicts).toEqual([]);
    expect([data.description, data.servings, data.steps.length]).toEqual(['Mine', 2, 1]);
  });

  it('names what both changed, unless they changed it to the same', () => {
    expect(merge(BASE, { ...BASE, servings: 3 }, { ...BASE, servings: 2 })).toEqual({ data: { ...BASE, servings: 3 }, conflicts: ['portions'] });
    expect(merge(BASE, { ...BASE, servings: 2 }, { ...BASE, servings: 2 }).conflicts).toEqual([]);
  });

  it('never mixes two photos and their credits', () => {
    const { data, conflicts } = merge(BASE, { ...BASE, image_credit: 'Bob' }, { ...BASE, image_url: 'b', image_credit: 'Cat' });
    expect(conflicts).toEqual(['thumbnail']);
    expect([data.image_url, data.image_credit]).toEqual(['a', 'Bob']);
  });

  it('asks about the ingredients when the other person changed the steps', () => {
    const mine = { ...BASE, ingredients: [] };
    expect(merge(BASE, mine, { ...BASE, steps: [step('s1')] }).conflicts).toEqual(['ingredients and steps']);
  });

  it('adds a new step photo without a question', () => {
    const mine = { ...BASE, steps: [step('s2', { title: 'Mine' }), step('s1')] };
    const { data, conflicts } = merge(BASE, mine, { ...BASE, steps: [step('s1'), step('s2', { image_url: 'new', image_is_ai: true })] });
    expect(conflicts).toEqual([]);
    expect(data.steps.map((s) => [s.title, s.image_url, s.image_is_ai])).toEqual([['Mine', 'new', true], ['s1', null, false]]);
  });
});
