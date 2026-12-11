import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  FolderKanban,
  Kanban,
  Menu,
  Package,
  Plus,
  X,
} from 'lucide-react';
import { DevelopersModule } from './components/DevelopersModule';
import { DirectoriesModule } from './components/DirectoriesModule';
import { EstimatePrefill, EstimatesModule } from './components/EstimatesModule';
import { ProjectsModule } from './components/ProjectsModule';
import { DealPrefill, SalesFunnelModule } from './components/SalesFunnelModule';
import { SupplyModule } from './components/SupplyModule';
import { AppProvider, useApp } from './store/AppContext';
import { Deal, NavSection } from './types';

function WorkspaceShell() {
  const { data } = useApp();

  const [section, setSection] = useState<NavSection>('developers');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [selectedDeveloperId, setSelectedDeveloperId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedEstimateId, setSelectedEstimateId] = useState<string | null>(null);

  // Trigger signals for the Top Bar contextual primary CTA
  const [devCreateSignal, setDevCreateSignal] = useState(0);
  const [dealCreateSignal, setDealCreateSignal] = useState(0);
  const [projCreateSignal, setProjCreateSignal] = useState(0);
  const [estCreateSignal, setEstCreateSignal] = useState(0);
  const [supCreateSignal, setSupCreateSignal] = useState(0);

  // Cross-module prefill / focus states
  const [dealPrefill, setDealPrefill] = useState<DealPrefill | null>(null);
  const [focusDealId, setFocusDealId] = useState<string | null>(null);
  const [estimatePrefill, setEstimatePrefill] = useState<EstimatePrefill | null>(null);

  const navigateTo = (target: NavSection) => {
    setSection(target);
    setMobileNavOpen(false);
    if (target !== 'developers') setSelectedDeveloperId(null);
    if (target !== 'projects') setSelectedProjectId(null);
    if (target !== 'estimates') setSelectedEstimateId(null);
  };

  const handleOpenDeveloper = (developerId: string) => {
    setSection('developers');
    setSelectedDeveloperId(developerId);
    setMobileNavOpen(false);
  };

  const handleOpenProject = (projectId: string) => {
    setSection('projects');
    setSelectedProjectId(projectId);
    setMobileNavOpen(false);
  };

  const handleOpenDealInFunnel = (dealId: string) => {
    setSection('funnel');
    setFocusDealId(dealId);
    setMobileNavOpen(false);
  };

  const handleCreateDealForSite = (
    developerId: string,
    legalEntityId: string,
    siteId: string
  ) => {
    setSection('funnel');
    setDealPrefill({ developerId, legalEntityId, siteId });
  };

  const handleCreateEstimateForSite = (
    developerId: string,
    legalEntityId: string,
    siteId: string
  ) => {
    setSection('estimates');
    setSelectedEstimateId(null);
    setEstimatePrefill({ developerId, legalEntityId, siteId });
  };

  const handleOpenEstimateForDeal = (deal: Deal) => {
    const existing = data.estimates.find((e) => e.dealId === deal.id);
    setSection('estimates');
    if (existing) {
      setSelectedEstimateId(existing.id);
    } else {
      setSelectedEstimateId(null);
      setEstimatePrefill({
        developerId: deal.developerId,
        legalEntityId: deal.legalEntityId,
        siteId: deal.siteId,
        dealId: deal.id,
        projectId: deal.linkedProjectId || '',
        title: `Смета: ${deal.title}`,
      });
    }
  };

  const activeDealsCount = useMemo(
    () => data.deals.filter((d) => d.stage !== 'lost').length,
    [data.deals]
  );

  // Contextual breadcrumb + primary action
  const headerMeta = useMemo(() => {
    if (section === 'developers') {
      const dev = data.developers.find((d) => d.id === selectedDeveloperId);
      return {
        crumbs: dev ? ['CRM', 'Заказчики', dev.brandName] : ['CRM', 'Заказчики и девелоперы'],
        ctaLabel: dev ? null : 'Добавить застройщика',
        onCta: () => setDevCreateSignal((n) => n + 1),
      };
    }
    if (section === 'funnel') {
      return {
        crumbs: ['CRM', 'Воронка продаж'],
        ctaLabel: 'Новая сделка',
        onCta: () => setDealCreateSignal((n) => n + 1),
      };
    }
    if (section === 'projects') {
      const proj = data.projects.find((p) => p.id === selectedProjectId);
      return {
        crumbs: proj ? ['ERP', 'Проекты', proj.code] : ['ERP', 'Строительные проекты'],
        ctaLabel: proj ? null : 'Новый проект',
        onCta: () => setProjCreateSignal((n) => n + 1),
      };
    }
    if (section === 'estimates') {
      const est = data.estimates.find((e) => e.id === selectedEstimateId);
      return {
        crumbs: est ? ['ERP', 'Сметы', est.code] : ['ERP', 'Сметный калькулятор'],
        ctaLabel: est ? null : 'Новая смета',
        onCta: () => setEstCreateSignal((n) => n + 1),
      };
    }
    if (section === 'supply') {
      return {
        crumbs: ['ERP', 'Снабжение и закупки'],
        ctaLabel: 'Новая заявка',
        onCta: () => setSupCreateSignal((n) => n + 1),
      };
    }
    return {
      crumbs: ['ERP', 'Справочники и резервные копии'],
      ctaLabel: null,
      onCta: () => {},
    };
  }, [
    section,
    selectedDeveloperId,
    selectedProjectId,
    selectedEstimateId,
    data.developers,
    data.projects,
    data.estimates,
  ]);

  const navGroups: {
    groupLabel: string;
    items: { id: NavSection; label: string; icon: React.ReactNode; count?: number }[];
  }[] = [
    {
      groupLabel: 'CRM · Продажи',
      items: [
        {
          id: 'developers',
          label: 'Заказчики',
          icon: <Building2 className="w-4 h-4 shrink-0" />,
          count: data.developers.length,
        },
        {
          id: 'funnel',
          label: 'Воронка продаж',
          icon: <Kanban className="w-4 h-4 shrink-0" />,
          count: activeDealsCount,
        },
      ],
    },
    {
      groupLabel: 'ERP · Производство',
      items: [
        {
          id: 'projects',
          label: 'Проекты',
          icon: <FolderKanban className="w-4 h-4 shrink-0" />,
          count: data.projects.length,
        },
        {
          id: 'estimates',
          label: 'Сметы',
          icon: <Calculator className="w-4 h-4 shrink-0" />,
          count: data.estimates.length,
        },
        {
          id: 'supply',
          label: 'Снабжение',
          icon: <Package className="w-4 h-4 shrink-0" />,
          count: data.supplyOrders.length,
        },
        {
          id: 'directories',
          label: 'Справочники',
          icon: <BookOpen className="w-4 h-4 shrink-0" />,
        },
      ],
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 select-none">
      {/* Brand Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('developers')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <span className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="w-3.5 h-3.5 text-white"
              aria-hidden="true"
            >
              <path
                d="M2.5 13.5V3.5L8 1.5L13.5 3.5V13.5M2.5 13.5H13.5M6 13.5V8.5H10V13.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="square"
              />
            </svg>
          </span>
          <span className="text-base font-bold tracking-tight text-white">КонтурСтрой</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
          aria-label="Закрыть меню"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.groupLabel} className="space-y-1">
            <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400 tracking-wide">
              {group.groupLabel}
            </div>
            {group.items.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Quiet Footer */}
      <div className="px-5 py-3.5 border-t border-slate-800 text-[11px] text-slate-500">
        Подрядная CRM + ERP
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/50 no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <div className="w-[260px] h-full shadow-xl">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumbs on left, single contextual primary action on right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
              aria-label="Открыть меню"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Навигация" className="flex items-center gap-2 text-sm min-w-0">
              {headerMeta.crumbs.map((crumb, idx) => {
                const isLast = idx === headerMeta.crumbs.length - 1;
                return (
                  <React.Fragment key={`${crumb}-${idx}`}>
                    {idx > 0 && (
                      <span className="text-slate-300 shrink-0" aria-hidden="true">
                        /
                      </span>
                    )}
                    <span
                      className={`truncate ${
                        isLast ? 'font-semibold text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {crumb}
                    </span>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="shrink-0">
            {headerMeta.ctaLabel && (
              <button
                type="button"
                onClick={headerMeta.onCta}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                {headerMeta.ctaLabel}
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {section === 'developers' && (
            <DevelopersModule
              selectedDeveloperId={selectedDeveloperId}
              onSelectDeveloper={setSelectedDeveloperId}
              createModalSignal={devCreateSignal}
              onOpenDealInFunnel={handleOpenDealInFunnel}
              onCreateDealForSite={handleCreateDealForSite}
              onCreateEstimateForSite={handleCreateEstimateForSite}
              onOpenProject={handleOpenProject}
            />
          )}

          {section === 'funnel' && (
            <SalesFunnelModule
              createModalSignal={dealCreateSignal}
              prefillDeal={dealPrefill}
              onClearPrefill={() => setDealPrefill(null)}
              focusDealId={focusDealId}
              onClearFocusDeal={() => setFocusDealId(null)}
              onOpenProject={handleOpenProject}
              onOpenEstimateForDeal={handleOpenEstimateForDeal}
              onOpenDeveloper={handleOpenDeveloper}
            />
          )}

          {section === 'projects' && (
            <ProjectsModule
              selectedProjectId={selectedProjectId}
              onSelectProject={setSelectedProjectId}
              createModalSignal={projCreateSignal}
              onOpenDeveloper={handleOpenDeveloper}
            />
          )}

          {section === 'estimates' && (
            <EstimatesModule
              selectedEstimateId={selectedEstimateId}
              onSelectEstimate={setSelectedEstimateId}
              createModalSignal={estCreateSignal}
              prefillEstimate={estimatePrefill}
              onClearPrefill={() => setEstimatePrefill(null)}
            />
          )}

          {section === 'supply' && <SupplyModule createModalSignal={supCreateSignal} />}

          {section === 'directories' && <DirectoriesModule />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}
