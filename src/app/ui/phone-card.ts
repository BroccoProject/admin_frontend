import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { amountText, RecipeData, StepLine } from '../models/recipe';

/** One step the way the app shows it. */
@Component({
  selector: 'app-phone-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      --ink: light-dark(#0f4a3f, #e4f4ec); --muted: light-dark(#4f6f65, #9fc2b5); --soft: light-dark(#ddf1e7, #1d443a);
      --card: light-dark(#fff, #13302a); --line: light-dark(#a1e3c8, #2f6153);
      display: block; border: 1px solid var(--border); border-radius: 16px; overflow: hidden;
      background: light-dark(#f2faf5, #0b1f1a); color: var(--ink); font: 600 14px/1.45 'Nunito Variable', Nunito, sans-serif;
    }
    .photo { height: 160px; aspect-ratio: auto; border-radius: 0; position: relative; background: light-dark(#bfe6d3, #2a6151); display: grid; place-items: center; }
    .photo img { position: absolute; inset: 0; }
    .photo em { position: absolute; right: 10px; bottom: 10px; font-style: normal; font-size: 12px; font-weight: 800; background: #ffffffd9; color: #0f4a3f; border-radius: 8px; padding: 3px 8px; }
    .text { padding: 12px 14px 16px; }
    .number { font-weight: 800; color: var(--muted); }
    h3 { margin: 2px 0 6px; font-size: 20px; line-height: 1.15; font-weight: 900; }
    .what { font-size: 16px; font-weight: 700; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
    .chips span { background: var(--card); border: 1.5px solid var(--line); border-radius: 10px; padding: 3px 9px; }
    .done { background: var(--soft); border-radius: 16px; padding: 10px 14px; margin-top: 14px; line-height: 1.35; }
    .done b { display: block; font-size: 13px; color: light-dark(#1e6b5b, #86dfbe); }
    .buttons { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .buttons span { border-radius: 14px; padding: 7px 12px; font-weight: 900; background: var(--card); border: 2px solid var(--line); }
    .buttons .timer { background: light-dark(#0f4a3f, #1f6d5c); color: #fff; border-color: transparent; font-variant-numeric: tabular-nums; }`,
  template: `
    @if (step(); as s) {
      <div class="photo">
        @if (s.image_url) { <img [src]="s.image_url" alt="" />@if (s.image_is_ai) { <em>AI picture</em> } } @else { No step photo }
      </div>
      <div class="text">
        <p class="number">Step {{ index() + 1 }} of {{ total() }}</p>
        <h3>{{ s.title || 'No title yet' }}</h3>
        <p class="what">{{ s.instruction }}</p>
        @if (uses().length) { <p class="chips">@for (use of uses(); track use.name) { <span><b>{{ use.amount }}</b> {{ use.name }}</span> }</p> }
        @if (s.done_when) { <p class="done"><b>Done when</b>{{ s.done_when }}</p> }
        <p class="buttons">
          @if (s.duration_seconds) { <span class="timer">{{ timer() }} Start</span> }
          @if (technique()) { <span>{{ technique() }}</span> }
        </p>
      </div>
    }`,
})
export class PhoneCard {
  /** A fresh copy on every change, so the preview follows the editor. */
  readonly step = input<StepLine>();
  readonly index = input(0);
  readonly total = input(0);
  readonly lines = input<RecipeData['ingredients']>([]);
  readonly names = input<Map<string, string>>(new Map());
  readonly technique = input<string | undefined>();

  protected readonly uses = computed(() =>
    (this.step()?.ingredients ?? []).map((use) => {
      const line = use.amount === null ? this.lines().find((l) => l.ingredient_id === use.ingredient_id) : use;
      return { name: this.names().get(use.ingredient_id) ?? '?', amount: amountText(line?.amount ?? null, line?.unit ?? null) };
    }));

  protected readonly timer = computed(() => {
    const seconds = this.step()?.duration_seconds ?? 0;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });
}
