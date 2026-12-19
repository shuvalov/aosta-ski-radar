import { Compass, Settings, Ticket } from 'lucide-react';

export type ActiveTab = 'radar' | 'skipass' | 'settings';

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
}

export function BottomNav({ activeTab, onChangeTab }: BottomNavProps) {
  const tabs: { id: ActiveTab; label: string; icon: typeof Compass }[] = [
    { id: 'radar', label: 'Куда ехать', icon: Compass },
    { id: 'skipass', label: 'Ски-пасс', icon: Ticket },
    { id: 'settings', label: 'Настройки', icon: Settings },
  ];

  return (
    <nav
      aria-label="Основная навигация"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-950/95"
    >
      <div className="mx-auto grid max-w-xl grid-cols-3 gap-1 px-2 pt-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors active:scale-95 ${
                active
                  ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
              <span className="text-xs font-bold">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
