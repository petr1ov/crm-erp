import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { EstimateUnit, SupplyOrder, SupplyStatus } from '../types';
import { formatCompactRub, formatCurrency, formatDateRu, formatNumber } from '../utils/format';
import { ConfirmDialog, Modal } from './Modal';

interface SupplyModuleProps {
  projectIdFilter?: string;
  createModalSignal?: number;
}

const SUPPLY_STATUSES: SupplyStatus[] = ['Черновик', 'В заявке', 'Оплачено', 'На объекте'];
const UNITS: EstimateUnit[] = ['м³', 'м²', 'т', 'п.м.', 'шт', 'компл.', 'маш.-час', 'кг'];

export const SupplyModule: React.FC<SupplyModuleProps> = ({
  projectIdFilter,
  createModalSignal = 0,
}) => {
  const { data, addSupplyOrder, updateSupplyOrder, deleteSupplyOrder } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Все' | SupplyStatus>('Все');
  const [selectedProject, setSelectedProject] = useState<string>(projectIdFilter || 'all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState<Omit<SupplyOrder, 'id'>>({
    orderNumber: '',
    projectId: projectIdFilter || data.projects[0]?.id || '',
    materialName: '',
    unit: 'м²',
    quantity: 100,
    unitPrice: 1000,
    supplier: '',
    deliveryDate: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10),
    status: 'В заявке',
    requestedBy: 'Виктор Макаров',
    notes: '',
  });

  useEffect(() => {
    if (projectIdFilter) setSelectedProject(projectIdFilter);
  }, [projectIdFilter]);

  const openNew = () => {
    setEditingId(null);
    const num = `ЗС-${new Date().getFullYear()}-${String(data.supplyOrders.length + 170).padStart(3, '0')}`;
    setForm({
      orderNumber: num,
      projectId: projectIdFilter || data.projects[0]?.id || '',
      materialName: '',
      unit: 'м²',
      quantity: 100,
      unitPrice: 1000,
      supplier: '',
      deliveryDate: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10),
      status: 'В заявке',
      requestedBy: 'Виктор Макаров',
      notes: '',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (createModalSignal > 0) openNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createModalSignal]);

  const openEdit = (order: SupplyOrder) => {
    setEditingId(order.id);
    const { id: _id, ...rest } = order;
    setForm(rest);
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.supplyOrders.filter((ord) => {
      if (selectedProject !== 'all' && ord.projectId !== selectedProject) return false;
      if (statusFilter !== 'Все' && ord.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ord.materialName.toLowerCase().includes(q) ||
        ord.supplier.toLowerCase().includes(q) ||
        ord.orderNumber.toLowerCase().includes(q)
      );
    });
  }, [data.supplyOrders, selectedProject, statusFilter, search]);

  const metrics = useMemo(() => {
    let totalAll = 0;
    let totalPaidOrDelivered = 0;
    let totalPending = 0;
    for (const o of filtered) {
      const sum = o.quantity * o.unitPrice;
      totalAll += sum;
      if (o.status === 'Оплачено' || o.status === 'На объекте') {
        totalPaidOrDelivered += sum;
      } else {
        totalPending += sum;
      }
    }
    return { totalAll, totalPaidOrDelivered, totalPending };
  }, [filtered]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.materialName.trim()) return;
    if (editingId) {
      updateSupplyOrder(editingId, form);
    } else {
      addSupplyOrder(form);
    }
    setModalOpen(false);
  };

  const statusColor = (st: SupplyStatus) => {
    switch (st) {
      case 'На объекте':
        return 'text-emerald-700 font-semibold';
      case 'Оплачено':
        return 'text-blue-700 font-semibold';
      case 'В заявке':
        return 'text-amber-700 font-medium';
      default:
        return 'text-slate-500';
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Общий бюджет заявок</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {formatCompactRub(metrics.totalAll)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Позиций: {filtered.length}</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Оплачено и поставлено</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
            {formatCompactRub(metrics.totalPaidOrDelivered)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Законтрактованы и в доставке</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Требуют оплаты / закупки</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-0.5">
            {formatCompactRub(metrics.totalPending)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Черновики и открытые заявки</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск материала, поставщика, № заявки..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          {!projectIdFilter && (
            <select
              aria-label="Фильтр по проекту"
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="text-sm bg-white border border-slate-200 rounded-md px-3 py-2 text-slate-700 focus:outline-none focus:border-blue-600 max-w-xs"
            >
              <option value="all">Все проекты</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(['Все', ...SUPPLY_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {projectIdFilter && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Заявка на материал
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Заявки на снабжение не найдены</h3>
            <button
              type="button"
              onClick={openNew}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              <Plus className="w-4 h-4" />
              Создать заявку
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Заявка и материал</th>
                  {!projectIdFilter && <th className="py-3 px-4">Проект</th>}
                  <th className="py-3 px-4">Поставщик и поставка</th>
                  <th className="py-3 px-4 text-right">Кол-во × Цена</th>
                  <th className="py-3 px-4 text-right">Сумма</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((ord) => {
                  const proj = data.projects.find((p) => p.id === ord.projectId);
                  const total = ord.quantity * ord.unitPrice;
                  return (
                    <tr
                      key={ord.id}
                      onClick={() => openEdit(ord)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-5 align-top">
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          {ord.orderNumber} · запросил: {ord.requestedBy}
                        </div>
                        <div className="font-semibold text-slate-900 mt-0.5">{ord.materialName}</div>
                        {ord.notes && (
                          <div className="text-xs text-slate-500 mt-0.5">{ord.notes}</div>
                        )}
                      </td>
                      {!projectIdFilter && (
                        <td className="py-3 px-4 align-top text-xs">
                          <div className="font-mono text-slate-500">{proj?.code || '—'}</div>
                          <div className="text-slate-800 max-w-[200px] truncate">
                            {proj?.name || 'Проект не указан'}
                          </div>
                        </td>
                      )}
                      <td className="py-3 px-4 align-top text-xs">
                        <div className="font-medium text-slate-800">
                          {ord.supplier || 'Поставщик не выбран'}
                        </div>
                        <div className="text-slate-500 font-mono tabular-nums mt-0.5">
                          Поставка: {formatDateRu(ord.deliveryDate)}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatNumber(ord.quantity)} {ord.unit} × {formatNumber(ord.unitPrice)} ₽
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(total)}
                      </td>
                      <td
                        className="py-3 px-4 align-top text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label="Статус снабжения"
                          value={ord.status}
                          onChange={(e) =>
                            updateSupplyOrder(ord.id, { status: e.target.value as SupplyStatus })
                          }
                          className={`bg-transparent border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-600 ${statusColor(ord.status)}`}
                        >
                          {SUPPLY_STATUSES.map((s) => (
                            <option key={s} value={s} className="text-slate-900">
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td
                        className="py-3 px-4 align-top text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ord.id)}
                          aria-label="Удалить заявку"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Supply Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Заявка ${form.orderNumber}` : 'Новая заявка в отдел снабжения'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Номер заявки</label>
              <input
                value={form.orderNumber}
                onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Проект</label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Наименование материала / оборудования *
            </label>
            <input
              required
              value={form.materialName}
              onChange={(e) => setForm({ ...form, materialName: e.target.value })}
              placeholder="Бетон В25 П4, арматура А500С д.12, минвата 150 мм..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ед. изм.</label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value as EstimateUnit })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Количество</label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Цена за ед. ₽</label>
              <input
                type="number"
                min={0}
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Поставщик</label>
              <input
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Плановая дата поставки
              </label>
              <input
                type="date"
                value={form.deliveryDate}
                onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Статус</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as SupplyStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {SUPPLY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Инициатор (Прораб/ПТО)</label>
              <input
                value={form.requestedBy}
                onChange={(e) => setForm({ ...form, requestedBy: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Примечание</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <div className="text-xs text-slate-500">
              Итого по заявке:{' '}
              <span className="font-mono font-bold text-slate-900">
                {formatCurrency(form.quantity * form.unitPrice)}
              </span>
            </div>
            <div className="flex gap-3">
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
                Сохранить заявку
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteSupplyOrder(confirmDeleteId);
        }}
        title="Удалить заявку на снабжение?"
        description="Позиция будет удалена из реестра закупок."
      />
    </div>
  );
};
