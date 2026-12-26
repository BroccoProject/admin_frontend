import { ChangeDetectionStrategy, Component, computed, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Video } from '../models/recipe';
import { Api } from '../services/api';
import { ToastService } from '../services/toast.service';
import { Icon } from './icon';

/** A list of YouTube links in the order the app shows them. */
@Component({
  selector: 'app-videos',
  imports: [FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    li { display: flex; align-items: center; gap: 10px; padding: 5px 16px; border-top: 1px solid var(--divider); }
    li img { width: 64px; height: 36px; object-fit: cover; border-radius: 3px; }
    li div { flex: 1; min-width: 0; } li small { display: block; color: var(--text-2); font-size: 12px; line-height: 16px; }
    form { padding: 8px 16px 12px; border-top: 1px solid var(--divider); }`,
  template: `
    <ol>
      @for (video of videos(); track video.youtube_id; let i = $index, first = $first) {
        <li>
          @if (video.thumbnail_url) { <img [src]="video.thumbnail_url" alt="" loading="lazy" /> }
          <div><a class="link" target="_blank" rel="noopener" [href]="'https://www.youtube.com/watch?v=' + video.youtube_id + '&t=' + video.start_seconds">{{ video.title }}</a><small>{{ video.channel }}</small></div>
          <button type="button" class="icon-btn" [disabled]="first" (click)="up(i)" [attr.aria-label]="'Move ' + video.title + ' up'"><app-icon name="up" [size]="14" /></button>
          <button type="button" class="icon-btn" (click)="remove(i)" [attr.aria-label]="'Remove ' + video.title"><app-icon name="close" [size]="14" /></button>
        </li>
      }
    </ol>
    @if (found().length) {
      <ul aria-label="Search results">
        @for (video of found(); track video.youtube_id) {
          <li>
            <img [src]="video.thumbnail_url" alt="" loading="lazy" />
            <div><a class="link" target="_blank" rel="noopener" [href]="'https://www.youtube.com/watch?v=' + video.youtube_id">{{ video.title }}</a><small>{{ video.channel }}</small></div>
            <button type="button" class="btn" [disabled]="busy()" (click)="add('https://youtu.be/' + video.youtube_id)" [attr.aria-label]="'Add ' + video.title">Add</button>
          </li>
        }
      </ul>
    }
    <form class="row" (ngSubmit)="isLink() ? add(text()) : search()">
      <input name="text" [(ngModel)]="text" placeholder="Paste a YouTube link, or search" aria-label="YouTube link or words to search" autocomplete="off" />
      <button class="btn" [disabled]="busy() || text().trim().length < 2">{{ isLink() || !text() ? 'Add video' : 'Search' }}</button>
    </form>`,
})
export class Videos {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  readonly videos = model.required<Video[]>();
  protected readonly text = signal('');
  protected readonly isLink = computed(() => /youtu\.?be/i.test(this.text()));
  protected readonly found = signal<Pick<Video, 'youtube_id' | 'title' | 'channel' | 'thumbnail_url'>[]>([]);
  protected readonly busy = signal(false);

  protected async search(): Promise<void> {
    this.busy.set(true);
    try {
      this.found.set(await this.api.post('/videos/search', { words: this.text().trim() }));
      if (!this.found().length) this.toast.show('No videos found');
    } finally {
      this.busy.set(false);
    }
  }

  protected async add(link: string): Promise<void> {
    this.busy.set(true);
    try {
      const video = await this.api.post<Video>('/videos/look-up', { url: link });
      if (this.videos().some((v) => v.youtube_id === video.youtube_id)) return this.toast.show('This video is already on the list');
      this.videos.update((list) => [...list, video]);
      this.found.update((list) => list.filter((v) => v.youtube_id !== video.youtube_id));
      if (this.isLink()) this.text.set('');
    } finally {
      this.busy.set(false);
    }
  }

  protected up(index: number): void {
    this.videos.update((list) => list.map((video, i) => (i === index - 1 ? list[index] : i === index ? list[index - 1] : video)));
  }

  protected remove(index: number): void {
    this.videos.update((list) => list.filter((_, i) => i !== index));
  }
}
