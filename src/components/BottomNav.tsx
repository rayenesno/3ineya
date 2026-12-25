import { Store, FolderKanban, Boxes, History } from 'lucide-react';
import type { T } from '@/lib/i18n';

export type Tab = 'commerce' | 'stock' | 'projects' | 'history';

interface Props {
  t: T;
  tab: Tab;
  onChange: (tab: Tab) => void;
}

export function BottomNav({ t, tab, onChange }: Props) {
  const items: { id: Tab; label: string; Icon: typeof Store }[] = [
    { id: 'commerce', label: t('tabCommerce'), Icon: Store },
    { id: 'stock', label: t('tabStock'), Icon: Boxes },
    { id: 'projects', label: t('tabProjects'), Icon: FolderKanban },
    { id: 'history', label: t('tabHistory'), Icon: History },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(18,41,77,0.08)]">
      <div className="mx-auto flex max-w-lg">
        {items.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                active ? 'text-navy' : 'text-slate-400'
              }`}
            >
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-xl transition-colors ${
                  active ? 'bg-navy/10' : ''
                }`}
              >
                <Icon className="h-6 w-6" />
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
