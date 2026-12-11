import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Estimate, EstimateItem, EstimateStatus, EstimateUnit, RateCatalogItem } from '../types';
import {
  calcItemDirectCost,
  calculateEstimateTotals,
  exportEstimateToCsv,
  formatCompactRub,
  formatCurrency,
  formatNumber,
  generateId,
} from '../utils/format';
import { Modal } from './Modal';

interface EstimateEditorProps {
  estimate: Estimate;
  compactHeader?: boolean;
}

const UNITS: EstimateUnit[] = ['м³', 'м²', 'т', 'п.м.', 'шт', 'компл.', 'маш.-час', 'кг'];
const ESTIMATE_STATUSES: EstimateStatus[] = [
  'Черновик',
  'На проверке ПТО',
  'Отправлена заказчику',
  'Утверждена',
];

export const EstimateEditor: React.FC<EstimateEditorProps> = ({ estimate, compactHeader }) => {
  const { data, updateEstimate, updateProject, updateDeal } = useApp();
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const developer = data.developers.find((d) => d.id === estimate.developerId);
  const site = developer?.sites.find((s) => s.id === estimate.siteId);
  const totals = useMemo(() => calculateEstimateTotals(estimate), [estimate]);

  const filteredRates = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return data.rateCatalog;
    return data.rateCatalog.filter(
      (r) => r.name.toLowerCase().includes(q) || r.section.toLowerCase().includes(q)
    );
  }, [data.rateCatalog, catalogSearch]);

  const updateItem = (itemId: string, patch: Partial<EstimateItem>) => {
    updateEstimate(estimate.id, {
      items: estimate.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    });
  };

  const removeItem = (itemId: string) => {
    updateEstimate(estimate.id, {
      items: estimate.items.filter((it) => it.id !== itemId),
    });
  };

  const addBlankRow = () => {
    const lastSection =
      estimate.items[estimate.items.length - 1]?.section || '01. Основные работы СМР';
    const newItem: EstimateItem = {
      id: generateId('ei'),
      section: lastSection,
      name: 'Новая позиция работ / материалов',
      unit: 'м²',
      quantity: 100,
      laborPrice: 1000,
      materialPrice: 1500,
      machineryPrice: 100,
      completedQty: 0,
    };
    updateEstimate(estimate.id, { items: [...estimate.items, newItem] });
  };

  const addFromCatalog = (rate: RateCatalogItem) => {
    const newItem: EstimateItem = {
      id: generateId('ei'),
      section: rate.section,
      name: rate.name,
      unit: rate.unit,
      quantity: 100,
      laborPrice: rate.laborPrice,
      materialPrice: rate.materialPrice,
      machineryPrice: rate.machineryPrice,
      completedQty: 0,
    };
    updateEstimate(estimate.id, { items: [...estimate.items, newItem] });
  };

  const handleSyncTotals = () => {
    const rounded = Math.round(totals.grandTotal);
    if (estimate.projectId) {
      updateProject(estimate.projectId, { contractAmount: rounded });
    }
    if (estimate.dealId) {
      updateDeal(estimate.dealId, { estimatedBudget: rounded });
    }
    setSyncNotice('Сумма синхронизирована с договором и сделкой');
    setTimeout(() => setSyncNotice(null), 2600);
  };

  return (
    <div className="space-y-5">
      {/* Header & Parameters */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {!compactHeader && (
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-mono tabular-nums text-slate-500">
                {estimate.code} · {developer?.brandName || 'Заказчик не выбран'}
                {site ? ` · ${site.name}` : ''}
              </div>
              <input
                value={estimate.title}
                onChange={(e) => updateEstimate(estimate.id, { title: e.target.value })}
                className="w-full text-base font-bold text-slate-900 mt-0.5 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none py-0.5"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Статус сметы"
                value={estimate.status}
                onChange={(e) =>
                  updateEstimate(estimate.id, { status: e.target.value as EstimateStatus })
                }
                className="text-xs font-medium bg-white border border-slate-200 rounded-md px-3 py-2 text-slate-800 focus:outline-none focus:border-blue-600"
              >
                {ESTIMATE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              {(estimate.projectId || estimate.dealId) && (
                <button
                  type="button"
                  onClick={handleSyncTotals}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Обновить сумму контракта
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  exportEstimateToCsv(
                    estimate,
                    developer?.brandName || 'Заказчик',
                    site?.name || 'Объект'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Экспорт CSV (Excel)
              </button>
            </div>
          </div>
        )}

        {/* Coefficient Inputs + Summary Numbers */}
        <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="flex items-center gap-2 text-slate-600">
              <span>Накладные, %</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={estimate.overheadPercent}
                onChange={(e) =>
                  updateEstimate(estimate.id, {
                    overheadPercent: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-16 px-2 py-1 font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded text-right focus:outline-none focus:border-blue-600"
              />
            </label>
            <label className="flex items-center gap-2 text-slate-600">
              <span>Сметная прибыль, %</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={estimate.profitPercent}
                onChange={(e) =>
                  updateEstimate(estimate.id, {
                    profitPercent: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-16 px-2 py-1 font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded text-right focus:outline-none focus:border-blue-600"
              />
            </label>
            <label className="flex items-center gap-2 text-slate-600">
              <span>НДС, %</span>
              <select
                value={estimate.vatPercent}
                onChange={(e) =>
                  updateEstimate(estimate.id, { vatPercent: Number(e.target.value) })
                }
                className="px-2 py-1 font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
              >
                <option value={20}>20%</option>
                <option value={0}>Без НДС (0%)</option>
              </select>
            </label>
            {syncNotice && <span className="text-emerald-700 font-medium">{syncNotice}</span>}
          </div>

          <div className="flex items-center gap-2">
            {compactHeader && (
              <button
                type="button"
                onClick={() =>
                  exportEstimateToCsv(
                    estimate,
                    developer?.brandName || 'Заказчик',
                    site?.name || 'Объект'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Excel (CSV)
              </button>
            )}
            <button
              type="button"
              onClick={() => setCatalogOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Из справочника расценок
            </button>
            <button
              type="button"
              onClick={addBlankRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Добавить позицию
            </button>
          </div>
        </div>

        {/* Economics Summary Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200 border-b border-slate-200">
          <div className="px-5 py-3.5">
            <div className="text-xs text-slate-500">Прямые затраты</div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {formatCurrency(totals.directCost)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              Раб {formatCompactRub(totals.laborTotal)} · Мат {formatCompactRub(totals.materialTotal)}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-xs text-slate-500">
              Накладные ({estimate.overheadPercent}%)
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {formatCurrency(totals.overheadAmount)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              Себест.: {formatCompactRub(totals.totalCostWithOverhead)}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-xs text-slate-500">
              Прибыль ({estimate.profitPercent}%)
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
              {formatCurrency(totals.profitAmount)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              Маржа {formatNumber(totals.marginPercent, 1)}% без НДС
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-xs text-slate-500">НДС ({estimate.vatPercent}%)</div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-800 mt-0.5">
              {formatCurrency(totals.vatAmount)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              Без НДС: {formatCompactRub(totals.subtotalNoVat)}
            </div>
          </div>
          <div className="px-5 py-3.5 bg-slate-50/70">
            <div className="text-xs font-medium text-slate-600">ИТОГО для заказчика</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-blue-800 mt-0.5">
              {formatCurrency(totals.grandTotal)}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              Выполнено: {formatNumber(totals.completionPercent, 1)}%
            </div>
          </div>
        </div>

        {/* Editable Spreadsheet Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1060px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4 w-10">#</th>
                <th className="py-2.5 px-3 w-48">Раздел сметы</th>
                <th className="py-2.5 px-3">Наименование работ / материалов</th>
                <th className="py-2.5 px-2 w-24">Ед.</th>
                <th className="py-2.5 px-2 w-24 text-right">Объем</th>
                <th className="py-2.5 px-2 w-28 text-right">Работы ₽</th>
                <th className="py-2.5 px-2 w-28 text-right">Материалы ₽</th>
                <th className="py-2.5 px-2 w-24 text-right">Техника ₽</th>
                <th className="py-2.5 px-3 w-36 text-right">Прямые затраты</th>
                <th className="py-2.5 px-2 w-24 text-right">Факт (КС-2)</th>
                <th className="py-2.5 px-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {estimate.items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-500">
                    В смете пока нет позиций. Добавьте расценки из справочника или введите строку
                    вручную.
                  </td>
                </tr>
              ) : (
                estimate.items.map((item, idx) => {
                  const rowTotal = calcItemDirectCost(item);
                  const rowPct =
                    item.quantity > 0
                      ? Math.min(100, Math.round((item.completedQty / item.quantity) * 100))
                      : 0;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={item.section}
                          onChange={(e) => updateItem(item.id, { section: e.target.value })}
                          className="w-full px-2 py-1 text-xs text-slate-700 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={item.name}
                          onChange={(e) => updateItem(item.id, { name: e.target.value })}
                          className="w-full px-2 py-1 text-xs font-medium text-slate-900 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={item.unit}
                          onChange={(e) =>
                            updateItem(item.id, { unit: e.target.value as EstimateUnit })
                          }
                          className="w-full px-1.5 py-1 text-xs text-slate-700 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.id, {
                              quantity: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums text-right text-slate-900 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          value={item.laborPrice}
                          onChange={(e) =>
                            updateItem(item.id, {
                              laborPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums text-right text-slate-800 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          value={item.materialPrice}
                          onChange={(e) =>
                            updateItem(item.id, {
                              materialPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums text-right text-slate-800 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          value={item.machineryPrice}
                          onChange={(e) =>
                            updateItem(item.id, {
                              machineryPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums text-right text-slate-800 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums font-semibold text-right text-slate-900 whitespace-nowrap">
                        {formatCurrency(rowTotal)}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex flex-col items-end">
                          <input
                            type="number"
                            min={0}
                            max={item.quantity}
                            step="any"
                            value={item.completedQty}
                            onChange={(e) =>
                              updateItem(item.id, {
                                completedQty: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            title="Выполненный объем для КС-2"
                            className="w-full px-2 py-1 text-xs font-mono tabular-nums text-right text-emerald-800 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded focus:outline-none"
                          />
                          <span className="text-[10px] font-mono tabular-nums text-slate-400 pr-2">
                            {rowPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Удалить строку"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rate Catalog Picker Modal */}
      <Modal
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        title="Добавить позиции из справочника расценок"
        subtitle="Нажмите «Добавить», чтобы перенести расценку в текущую смету"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Поиск расценки (монолит, кладка, фасад, кровля, стяжка, ЭОМ)..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[55vh] overflow-y-auto">
            {filteredRates.map((rate) => {
              const unitTotal = rate.laborPrice + rate.materialPrice + rate.machineryPrice;
              return (
                <div
                  key={rate.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">{rate.section}</div>
                    <div className="text-sm font-medium text-slate-900">{rate.name}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      Раб {formatNumber(rate.laborPrice)} + Мат {formatNumber(rate.materialPrice)} +
                      Тех {formatNumber(rate.machineryPrice)} = {formatNumber(unitTotal)} ₽/{rate.unit}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addFromCatalog(rate)}
                    className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap shrink-0"
                  >
                    + В смету
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
};
