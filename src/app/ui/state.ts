import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { State } from '../models/runs';
import { Status, StatusKind } from './ui';

export const STATES: Record<State, [StatusKind, string]> = {
  waiting: ['wait', 'Waiting'], running: ['run', 'Running'], ready: ['ok', 'Ready'], check: ['warn', 'Needs a check'],
  published: ['ok', 'Published'], discarded: ['off', 'Discarded'], skipped: ['off', 'Skipped'], failed: ['error', 'Failed'],
};

@Component({
  selector: 'app-state',
  imports: [Status],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-status [kind]="look()[0]">{{ look()[1] }}</app-status>`,
})
export class StateBadge {
  readonly state = input.required<State>();
  protected readonly look = computed(() => STATES[this.state()]);
}
