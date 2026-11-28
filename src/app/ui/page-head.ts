import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

@Component({
  selector: 'app-page-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RouterLink],
  template: `
    <header class="head">
      <div class="left">
        @if (back()) {
          <button type="button" class="icon-btn" (click)="goBack()" aria-label="Voltar">
            <app-icon name="back" />
          </button>
        }
        <h1>{{ title() }}</h1>
      </div>
      <div class="right">
        <ng-content />
        @if (settings()) {
          <a class="icon-btn settings" routerLink="/ajustes" aria-label="Ajustes">
            <app-icon name="settings" />
          </a>
        }
      </div>
    </header>
  `,
  styles: `
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 4px 12px;
      min-height: 56px;
      margin-bottom: 8px;
    }
    .left,
    .right {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .left {
      min-width: 0;
    }
    h1 {
      font-size: clamp(1.45rem, 6vw, 1.75rem);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .settings {
      text-decoration: none;
    }
    @media (min-width: 960px) {
      .settings {
        display: none;
      }
    }
  `,
})
export class PageHead {
  private location = inject(Location);
  readonly title = input.required<string>();
  readonly back = input(false);
  readonly settings = input(false);

  protected goBack() {
    this.location.back();
  }
}
