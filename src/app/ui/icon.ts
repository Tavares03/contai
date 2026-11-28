import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Banknote,
  Calendar,
  ChartColumn,
  ChartPie,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  Cloud,
  CloudOff,
  CreditCard,
  Download,
  House,
  Info,
  Landmark,
  Lightbulb,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Pencil,
  PiggyBank,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tags,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
  X,
  type IconNode,
} from 'lucide';

const ICONS = {
  archive: Archive,
  restore: ArchiveRestore,
  'arrow-down': ArrowDown,
  'arrow-up': ArrowUp,
  back: ArrowLeft,
  banknote: Banknote,
  calendar: Calendar,
  bars: ChartColumn,
  pie: ChartPie,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  alert: CircleAlert,
  cloud: Cloud,
  'cloud-off': CloudOff,
  card: CreditCard,
  download: Download,
  home: House,
  info: Info,
  bank: Landmark,
  idea: Lightbulb,
  logout: LogOut,
  mail: Mail,
  monitor: Monitor,
  moon: Moon,
  edit: Pencil,
  piggy: PiggyBank,
  plus: Plus,
  pix: QrCode,
  receipt: Receipt,
  search: Search,
  settings: Settings,
  shield: ShieldCheck,
  sparkles: Sparkles,
  sun: Sun,
  tags: Tags,
  target: Target,
  trash: Trash2,
  'trend-down': TrendingDown,
  'trend-up': TrendingUp,
  upload: Upload,
  wallet: Wallet,
  close: X,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

const cache = new Map<string, string>();
function svgFor(name: IconName): string {
  let s = cache.get(name);
  if (!s) {
    s = ICONS[name]
      .map(([tag, attrs]) => {
        const a = Object.entries(attrs)
          .map(([k, v]) => `${k}="${String(v)}"`)
          .join(' ');
        return `<${tag} ${a}/>`;
      })
      .join('');
    cache.set(name, s);
  }
  return s;
}

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    [attr.width]="size()"
    [attr.height]="size()"
    fill="none"
    stroke="currentColor"
    [attr.stroke-width]="stroke()"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    [innerHTML]="html()"
  ></svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      line-height: 0;
    }
  `,
})
export class Icon {
  private sanitizer = inject(DomSanitizer);
  readonly name = input.required<IconName>();
  readonly size = input(22);
  readonly stroke = input(2);
  // Dados estáticos do pacote lucide (nunca entrada do usuário).
  protected readonly html = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(svgFor(this.name())));
}
