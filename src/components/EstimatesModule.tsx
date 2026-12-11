import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { EstimateStatus } from '../types';
import {
  calculateEstimateTotals,
  formatCompactRub,
  formatCurrency,
  formatDateRu,
  formatNumber,
} from '../utils/format';
import { EstimateEditor } from './EstimateEditor';
import { ConfirmDialog, Modal } from './Modal';

export interface EstimatePrefill {
  developerId: string;
  legalEntityId: string;
  siteId: string;
  dealId?: string;
  projectId?: string;
  title?: string;
}

interface EstimatesModuleProps {
  selectedEstimateId: string | null;
  onSelectEstimate: (id: string | null) => void;
  createModalSignal: number;
  prefillEstimate: EstimatePrefill | null;
  onClearPrefill: () => void;
}

export const EstimatesModule: React.FC<EstimatesModuleProps> = ({
  selectedEstimateId,
  onSelectEstimate,
  createModalSignal,
  prefillEstimate,
  onClearPrefill,
}) => {
  const { data, addEstimate, deleteEstimate, duplicateEstimate } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Все' | EstimateStatus>('Все');
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    developerId: data.developers[0]?.id || '',
    legalEntityId: '',
    siteId: '',
    dealId: '',
    projectId: '',
    overheadPercent: 12,
    profitPercent: 15,
    vatPercent: 20,
  });

  const openCreateModal = (prefill?: EstimatePrefill) => {
    const devId = prefill?.developerId || data.developers[0]?.id || '';
    const dev = data.developers.find((d) => d.id === devId);
    const site = dev?.sites.find((s) => s.id === prefill?.siteId);
    setForm({
      title: prefill?.title || (site ? `Сметный расчет: ${site.name}` : 'Новый сметный расчет СМР'),
      developerId: devId,
      legalEntityId: prefill?.legalEntityId || dev?.legalEntities[0]?.id || '',
      siteId: prefill?.siteId || dev?.sites[0]?.id || '',
      dealId: prefill?.dealId || '',
      projectId: prefill?.projectId || '',
      overheadPercent: 12,
      profitPercent: 15,
      vatPercent: 20,
    });
    setCreateOpen(true);
  };

  useEffect(() => {
    if (createModalSignal > 0) openCreateModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createModalSignal]);

  useEffect(() => {
    if (prefillEstimate) {
      openCreateModal(prefillEstimate);
      onClearPrefill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillEstimate]);

  const selectedEstimate = useMemo(
    () => data.estimates.find((e) => e.id === selectedEstimateId) || null,
    [data.estimates, selectedEstimateId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.estimates.filter((est) => {
      if (statusFilter !== 'Все' && est.status !== statusFilter) return false;
      if (!q) return true;
      const dev = data.developers.find((d) => d.id === est.developerId);
      return (
        est.title.toLowerCase().includes(q) ||
        est.code.toLowerCase().includes(q) ||
        (dev?.brandName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.estimates, data.developers, search, statusFilter]);

  const summary = useMemo(() => {
    let totalGrand = 0;
    let totalProfit = 0;
    let approvedCount = 0;
    for (const est of data.estimates) {
      const t = calculateEstimateTotals(est);
      totalGrand += t.grandTotal;
      totalProfit += t.profitAmount;
      if (est.status === 'Утверждена') approvedCount++;
    }
    return { totalGrand, totalProfit, approvedCount };
  }, [data.estimates]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const code = `СМ-${new Date().getFullYear()}-${String(data.estimates.length + 106).padStart(3, '0')}`;
    const created = addEstimate({
      code,
      title: form.title.trim(),
      developerId: form.developerId,
      legalEntityId: form.legalEntityId,
      siteId: form.siteId,
      dealId: form.dealId,
      projectId: form.projectId,
      status: 'Черновик',
      overheadPercent: form.overheadPercent,
      profitPercent: form.profitPercent,
      vatPercent: form.vatPercent,
      items: [],
    });
    setCreateOpen(false);
    onSelectEstimate(created.id);
  };

  if (selectedEstimate) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectEstimate(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Все сметы
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const copy = duplicateEstimate(selectedEstimate.id);
                if (copy) onSelectEstimate(copy.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              <Copy className="w-3.5 h-3.5" />
              Дублировать
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(selectedEstimate.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-slate-200 hover:bg-rose-50 rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Удалить
            </button>
          </div>
        </div>

        <EstimateEditor estimate={selectedEstimate} />

        <ConfirmDialog
          open={Boolean(confirmDeleteId)}
          onClose={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            if (confirmDeleteId) {
              deleteEstimate(confirmDeleteId);
              onSelectEstimate(null);
            }
          }}
          title="Удалить смету?"
          description="Смета и все ее позиции будут удалены."
        />
      </div>
    );
  }

  const formDev = data.developers.find((d) => d.id === form.developerId);

  return (
    <div className="space-y-6">
      {/* KPI Bar */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Объем рассчитанных смет (с НДС)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCompactRub(summary.totalGrand)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Всего смет: {data.estimates.length}</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Плановая сметная прибыль</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatCompactRub(summary.totalProfit)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">До вычета налогов на прибыль</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Утверждено заказчиками</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {summary.approvedCount} из {data.estimates.length}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Синхронизировано с ERP-проектами</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск сметы по номеру, названию или девелоперу..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {(['Все', 'Черновик', 'На проверке ПТО', 'Отправлена заказчику', 'Утверждена'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Estimates Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Сметы не найдены</h3>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              <Plus className="w-4 h-4" />
              Создать смету
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Код и наименование сметы</th>
                  <th className="py-3 px-4">Заказчик / Объект</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right">Себестоимость</th>
                  <th className="py-3 px-4 text-right">Прибыль</th>
                  <th className="py-3 px-5 text-right">Итого с НДС</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((est) => {
                  const t = calculateEstimateTotals(est);
                  const dev = data.developers.find((d) => d.id === est.developerId);
                  const site = dev?.sites.find((s) => s.id === est.siteId);
                  return (
                    <tr
                      key={est.id}
                      onClick={() => onSelectEstimate(est.id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          {est.code} · поз.: {est.items.length} · обн. {formatDateRu(est.updatedAt)}
                        </div>
                        <div className="font-semibold text-slate-900 mt-0.5">{est.title}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs">
                        <div className="font-medium text-slate-800">{dev?.brandName || '—'}</div>
                        <div className="text-slate-500 mt-0.5 truncate max-w-[220px]">
                          {site?.name || 'Объект не указан'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs">
                        <span
                          className={
                            est.status === 'Утверждена'
                              ? 'font-semibold text-emerald-700'
                              : est.status === 'На проверке ПТО'
                              ? 'font-medium text-amber-700'
                              : 'text-slate-600'
                          }
                        >
                          {est.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatCurrency(t.totalCostWithOverhead)}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-xs text-emerald-700 whitespace-nowrap">
                        <div>{formatCurrency(t.profitAmount)}</div>
                        <div className="text-[11px] text-slate-400">
                          {formatNumber(t.marginPercent, 1)}%
                        </div>
                      </td>
                      <td className="py-3.5 px-5 align-top text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(t.grandTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Estimate Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Создать сметный расчет"
        subtitle="После создания вы сможете добавить расценки из справочника или ввести позиции вручную"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Наименование сметы *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Заказчик</label>
              <select
                value={form.developerId}
                onChange={(e) => {
                  const dev = data.developers.find((d) => d.id === e.target.value);
                  setForm({
                    ...form,
                    developerId: e.target.value,
                    legalEntityId: dev?.legalEntities[0]?.id || '',
                    siteId: dev?.sites[0]?.id || '',
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {data.developers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.brandName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Объект / ЖК</label>
              <select
                value={form.siteId}
                onChange={(e) => setForm({ ...form, siteId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не выбран</option>
                {(formDev?.sites || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Накладные, %</label>
              <input
                type="number"
                min={0}
                value={form.overheadPercent}
                onChange={(e) => setForm({ ...form, overheadPercent: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Прибыль, %</label>
              <input
                type="number"
                min={0}
                value={form.profitPercent}
                onChange={(e) => setForm({ ...form, profitPercent: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">НДС</label>
              <select
                value={form.vatPercent}
                onChange={(e) => setForm({ ...form, vatPercent: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value={20}>20%</option>
                <option value={0}>0%</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Открыть калькулятор
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
