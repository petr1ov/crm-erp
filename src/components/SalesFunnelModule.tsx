import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  FolderKanban,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Deal, DealStage, DeveloperSource } from '../types';
import {
  DEAL_STAGES,
  formatCompactRub,
  formatCurrency,
  formatDateRu,
} from '../utils/format';
import { ConfirmDialog, Modal } from './Modal';

export interface DealPrefill {
  developerId: string;
  legalEntityId: string;
  siteId: string;
}

interface SalesFunnelModuleProps {
  createModalSignal: number;
  prefillDeal: DealPrefill | null;
  onClearPrefill: () => void;
  focusDealId: string | null;
  onClearFocusDeal: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenEstimateForDeal: (deal: Deal) => void;
  onOpenDeveloper: (developerId: string) => void;
}

const SOURCES: DeveloperSource[] = [
  '2ГИС',
  'наш.дом.рф',
  'Сайт застройщика',
  'Тендерная площадка',
  'Рекомендация',
  'Другое',
];

export const SalesFunnelModule: React.FC<SalesFunnelModuleProps> = ({
  createModalSignal,
  prefillDeal,
  onClearPrefill,
  focusDealId,
  onClearFocusDeal,
  onOpenProject,
  onOpenEstimateForDeal,
  onOpenDeveloper,
}) => {
  const { data, addDeal, updateDeal, moveDealStage, deleteDeal, convertDealToProject } = useApp();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [developerFilter, setDeveloperFilter] = useState<string>('all');
  const [showLost, setShowLost] = useState(false);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const defaultDevId = data.developers[0]?.id || '';
  const [form, setForm] = useState({
    title: '',
    developerId: defaultDevId,
    legalEntityId: '',
    siteId: '',
    contactId: '',
    stage: 'new_2gis' as DealStage,
    workPackage: '',
    estimatedBudget: 0,
    probability: 10,
    responsible: 'Иван Соколов',
    nextStep: '',
    nextStepDate: new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 10),
    source: '2ГИС' as DeveloperSource,
    notes: '',
  });

  const openNewDeal = (prefill?: DealPrefill) => {
    const devId = prefill?.developerId || data.developers[0]?.id || '';
    const dev = data.developers.find((d) => d.id === devId);
    const site = dev?.sites.find((s) => s.id === prefill?.siteId);
    setEditingDealId(null);
    setForm({
      title: site ? `СМР — ${site.name}` : '',
      developerId: devId,
      legalEntityId: prefill?.legalEntityId || dev?.legalEntities[0]?.id || '',
      siteId: prefill?.siteId || dev?.sites[0]?.id || '',
      contactId: dev?.contacts[0]?.id || '',
      stage: 'new_2gis',
      workPackage: site?.workScopeNotes || '',
      estimatedBudget: 15000000,
      probability: 15,
      responsible: 'Иван Соколов',
      nextStep: 'Связаться с отделом закупок / ПТО и запросить ТЗ',
      nextStepDate: new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 10),
      source: dev?.source || '2ГИС',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditDeal = (deal: Deal) => {
    setEditingDealId(deal.id);
    setForm({
      title: deal.title,
      developerId: deal.developerId,
      legalEntityId: deal.legalEntityId,
      siteId: deal.siteId,
      contactId: deal.contactId,
      stage: deal.stage,
      workPackage: deal.workPackage,
      estimatedBudget: deal.estimatedBudget,
      probability: deal.probability,
      responsible: deal.responsible,
      nextStep: deal.nextStep,
      nextStepDate: deal.nextStepDate,
      source: deal.source,
      notes: deal.notes,
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (createModalSignal > 0) {
      openNewDeal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createModalSignal]);

  useEffect(() => {
    if (prefillDeal) {
      openNewDeal(prefillDeal);
      onClearPrefill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillDeal]);

  useEffect(() => {
    if (focusDealId) {
      const target = data.deals.find((d) => d.id === focusDealId);
      if (target) {
        openEditDeal(target);
      }
      onClearFocusDeal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDealId]);

  const devMap = useMemo(() => {
    const m = new Map(data.developers.map((d) => [d.id, d]));
    return m;
  }, [data.developers]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.deals.filter((deal) => {
      if (developerFilter !== 'all' && deal.developerId !== developerFilter) return false;
      if (!q) return true;
      const dev = devMap.get(deal.developerId);
      return (
        deal.title.toLowerCase().includes(q) ||
        deal.workPackage.toLowerCase().includes(q) ||
        deal.responsible.toLowerCase().includes(q) ||
        (dev?.brandName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.deals, search, developerFilter, devMap]);

  const metrics = useMemo(() => {
    const active = filteredDeals.filter((d) => d.stage !== 'lost' && d.stage !== 'contract_signed');
    const signed = filteredDeals.filter((d) => d.stage === 'contract_signed');
    const activeVolume = active.reduce((a, d) => a + d.estimatedBudget, 0);
    const weightedForecast = active.reduce(
      (a, d) => a + d.estimatedBudget * (d.probability / 100),
      0
    );
    const signedVolume = signed.reduce((a, d) => a + d.estimatedBudget, 0);
    const nonLost = filteredDeals.filter((d) => d.stage !== 'lost');
    const avgCheck =
      nonLost.length > 0
        ? nonLost.reduce((a, d) => a + d.estimatedBudget, 0) / nonLost.length
        : 0;
    return {
      activeCount: active.length,
      activeVolume,
      weightedForecast,
      signedCount: signed.length,
      signedVolume,
      avgCheck,
    };
  }, [filteredDeals]);

  const visibleStages = useMemo(
    () => DEAL_STAGES.filter((st) => showLost || st.id !== 'lost'),
    [showLost]
  );

  const formDeveloper = devMap.get(form.developerId);
  const editingDealObj = editingDealId
    ? data.deals.find((d) => d.id === editingDealId) || null
    : null;

  const handleSaveDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (editingDealId) {
      updateDeal(editingDealId, form);
    } else {
      addDeal(form);
    }
    setModalOpen(false);
  };

  const stepStage = (deal: Deal, dir: -1 | 1) => {
    const idx = DEAL_STAGES.findIndex((s) => s.id === deal.stage);
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= DEAL_STAGES.length) return;
    const nextStage = DEAL_STAGES[nextIdx];
    moveDealStage(deal.id, nextStage.id, nextStage.defaultProbability);
  };

  const handleConvertToProject = (dealId: string) => {
    const proj = convertDealToProject(dealId);
    if (proj) {
      setModalOpen(false);
      onOpenProject(proj.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Bar */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">В работе в воронке</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {formatCompactRub(metrics.activeVolume)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Активных сделок: {metrics.activeCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Взвешенный прогноз</div>
          <div className="text-2xl font-bold text-blue-700 font-mono tabular-nums mt-1">
            {formatCompactRub(metrics.weightedForecast)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">С учетом вероятности закрытия</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Подписано договоров</div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {formatCompactRub(metrics.signedVolume)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Контрактов: {metrics.signedCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Средний чек подряда</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {formatCompactRub(metrics.avgCheck)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">По активным и подписанным</div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск сделки, девелопера, вида работ..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <select
            aria-label="Фильтр по девелоперу"
            value={developerFilter}
            onChange={(e) => setDeveloperFilter(e.target.value)}
            className="text-sm bg-white border border-slate-200 rounded-md px-3 py-2 text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="all">Все заказчики</option>
            {data.developers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.brandName}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLost}
              onChange={(e) => setShowLost(e.target.checked)}
              className="rounded border-slate-300 text-blue-700"
            />
            Показать отказы
          </label>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'kanban'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Канбан
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Таблица
          </button>
        </div>
      </div>

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' ? (
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-4 min-w-max items-start">
            {visibleStages.map((stage) => {
              const stageDeals = filteredDeals.filter((d) => d.stage === stage.id);
              const stageSum = stageDeals.reduce((a, d) => a + d.estimatedBudget, 0);
              const isDropTarget = dragOverStage === stage.id;

              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage.id) setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedDealId) {
                      moveDealStage(draggedDealId, stage.id, stage.defaultProbability);
                    }
                    setDraggedDealId(null);
                    setDragOverStage(null);
                  }}
                  className={`w-[280px] shrink-0 rounded-lg border transition-colors ${
                    isDropTarget
                      ? 'bg-blue-50/60 border-blue-400'
                      : 'bg-slate-100/70 border-slate-200/80'
                  }`}
                >
                  <div className="px-3.5 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${stage.accentText}`}>
                        {stage.label}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {stageDeals.length} · {formatCompactRub(stageSum)}
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 space-y-2.5 min-h-[260px]">
                    {stageDeals.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Перетащите сделку сюда
                      </div>
                    ) : (
                      stageDeals.map((deal) => {
                        const dev = devMap.get(deal.developerId);
                        const site = dev?.sites.find((s) => s.id === deal.siteId);
                        const linkedEst = data.estimates.find((e) => e.dealId === deal.id);
                        return (
                          <div
                            key={deal.id}
                            draggable
                            onDragStart={() => setDraggedDealId(deal.id)}
                            onDragEnd={() => {
                              setDraggedDealId(null);
                              setDragOverStage(null);
                            }}
                            onClick={() => openEditDeal(deal)}
                            className="bg-white border border-slate-200 hover:border-slate-300 rounded-md p-3.5 space-y-2.5 cursor-pointer transition-colors"
                          >
                            <div className="text-xs text-slate-500 truncate">
                              {dev?.brandName || 'Заказчик'}
                              {site ? ` · ${site.name}` : ''}
                            </div>
                            <div className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                              {deal.title}
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                                {formatCompactRub(deal.estimatedBudget)}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-slate-500">
                                {deal.probability}%
                              </span>
                            </div>
                            {deal.nextStep && (
                              <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 line-clamp-2">
                                {deal.nextStep}
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                              <span className="font-mono tabular-nums">
                                {deal.nextStepDate ? formatDateRu(deal.nextStepDate) : deal.responsible}
                              </span>
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {linkedEst && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenEstimateForDeal(deal)}
                                    title="Открыть смету"
                                    className="p-1 text-slate-400 hover:text-blue-700 rounded"
                                  >
                                    <Calculator className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => stepStage(deal, -1)}
                                  disabled={stage.id === DEAL_STAGES[0].id}
                                  title="На этап назад"
                                  className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded"
                                >
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => stepStage(deal, 1)}
                                  disabled={stage.id === DEAL_STAGES[DEAL_STAGES.length - 1].id}
                                  title="На этап вперед"
                                  className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {filteredDeals.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <h3 className="text-sm font-semibold text-slate-900">Сделок пока нет</h3>
              <p className="text-xs text-slate-500 mt-1">
                Создайте первую сделку по объекту застройщика из 2ГИС или базы заказчиков.
              </p>
              <button
                type="button"
                onClick={() => openNewDeal()}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
              >
                <Plus className="w-4 h-4" />
                Создать сделку
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Сделка и вид работ</th>
                    <th className="py-3 px-4">Заказчик / СЗ</th>
                    <th className="py-3 px-4">Этап воронки</th>
                    <th className="py-3 px-4">Следующий шаг</th>
                    <th className="py-3 px-4 text-right">Бюджет</th>
                    <th className="py-3 px-5 text-right">Действие</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredDeals.map((deal) => {
                    const dev = devMap.get(deal.developerId);
                    const le = dev?.legalEntities.find((l) => l.id === deal.legalEntityId);
                    const stageMeta = DEAL_STAGES.find((s) => s.id === deal.stage);
                    return (
                      <tr
                        key={deal.id}
                        onClick={() => openEditDeal(deal)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-5 align-top">
                          <div className="font-semibold text-slate-900">{deal.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {deal.workPackage} · Отв.: {deal.responsible}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs">
                          <div className="font-medium text-slate-800">
                            {dev?.brandName || '—'}
                          </div>
                          <div className="text-slate-500 mt-0.5 truncate max-w-[200px]">
                            {le?.shortName || 'СЗ не указан'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs">
                          <span className={`font-semibold ${stageMeta?.accentText || ''}`}>
                            {stageMeta?.label}
                          </span>
                          <div className="text-slate-400 font-mono tabular-nums mt-0.5">
                            Вероятность {deal.probability}%
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs text-slate-600 max-w-xs">
                          <div>{deal.nextStep || '—'}</div>
                          {deal.nextStepDate && (
                            <div className="text-slate-400 font-mono tabular-nums mt-0.5">
                              до {formatDateRu(deal.nextStepDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatCurrency(deal.estimatedBudget)}
                        </td>
                        <td
                          className="py-3.5 px-5 align-top text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {deal.linkedProjectId ? (
                            <button
                              type="button"
                              onClick={() => onOpenProject(deal.linkedProjectId!)}
                              className="text-xs font-medium text-emerald-700 hover:underline"
                            >
                              Открыть проект
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenEstimateForDeal(deal)}
                              className="text-xs font-medium text-blue-700 hover:underline"
                            >
                              Смета
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Deal Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDealId ? 'Карточка сделки' : 'Новая сделка в воронке продаж'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveDeal} className="space-y-4">
          {editingDealObj && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onOpenDeveloper(editingDealObj.developerId);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Карточка девелопера
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onOpenEstimateForDeal(editingDealObj);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Сметный расчет
                </button>
                {editingDealObj.linkedProjectId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onOpenProject(editingDealObj.linkedProjectId!);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap"
                  >
                    <FolderKanban className="w-3.5 h-3.5" />
                    Перейти в ERP-проект
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConvertToProject(editingDealObj.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    <FolderKanban className="w-3.5 h-3.5" />
                    Перевести в ERP-проект
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setConfirmDeleteId(editingDealObj.id)}
                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                aria-label="Удалить сделку"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Название сделки / тендера *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Например: Монолитный каркас секции 3–4 — ЖК Пшеница"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Заказчик-девелопер *
              </label>
              <select
                required
                value={form.developerId}
                onChange={(e) => {
                  const nextDev = devMap.get(e.target.value);
                  setForm({
                    ...form,
                    developerId: e.target.value,
                    legalEntityId: nextDev?.legalEntities[0]?.id || '',
                    siteId: nextDev?.sites[0]?.id || '',
                    contactId: nextDev?.contacts[0]?.id || '',
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {data.developers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.brandName} ({d.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Юрлицо / Спецзастройщик (СЗ)
              </label>
              <select
                value={form.legalEntityId}
                onChange={(e) => setForm({ ...form, legalEntityId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не выбрано</option>
                {(formDeveloper?.legalEntities || []).map((le) => (
                  <option key={le.id} value={le.id}>
                    {le.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Стройплощадка / ЖК
              </label>
              <select
                value={form.siteId}
                onChange={(e) => setForm({ ...form, siteId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не выбрана</option>
                {(formDeveloper?.sites || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Контактное лицо (ЛПР / ПТО)
              </label>
              <select
                value={form.contactId}
                onChange={(e) => setForm({ ...form, contactId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не выбран</option>
                {(formDeveloper?.contacts || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} — {c.position}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Этап воронки</label>
              <select
                value={form.stage}
                onChange={(e) => {
                  const next = DEAL_STAGES.find((s) => s.id === e.target.value);
                  setForm({
                    ...form,
                    stage: e.target.value as DealStage,
                    probability: next ? next.defaultProbability : form.probability,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {DEAL_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ориентировочный бюджет (₽)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={form.estimatedBudget || ''}
                onChange={(e) =>
                  setForm({ ...form, estimatedBudget: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Вероятность (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.probability}
                onChange={(e) =>
                  setForm({
                    ...form,
                    probability: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Комплекс работ (пакет СМР)
              </label>
              <input
                value={form.workPackage}
                onChange={(e) => setForm({ ...form, workPackage: e.target.value })}
                placeholder="Монолитные работы, кладка, фасад, кровля..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Источник</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value as DeveloperSource })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Следующий шаг по сделке
              </label>
              <input
                value={form.nextStep}
                onChange={(e) => setForm({ ...form, nextStep: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Срок шага</label>
              <input
                type="date"
                value={form.nextStepDate}
                onChange={(e) => setForm({ ...form, nextStepDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ответственный менеджер
              </label>
              <input
                value={form.responsible}
                onChange={(e) => setForm({ ...form, responsible: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Комментарий</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              {editingDealId ? 'Сохранить сделку' : 'Создать сделку'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) {
            deleteDeal(confirmDeleteId);
            setModalOpen(false);
          }
        }}
        title="Удалить сделку из воронки?"
        description="Сделка будет удалена без возможности восстановления."
      />
    </div>
  );
};
