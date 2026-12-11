import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { ProjectStatus } from '../types';
import { formatCompactRub, formatCurrency, formatDateRu } from '../utils/format';
import { Modal } from './Modal';
import { ProjectWorkspace } from './ProjectWorkspace';

interface ProjectsModuleProps {
  selectedProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  createModalSignal: number;
  onOpenDeveloper: (developerId: string) => void;
}

const STATUS_FILTERS: ('Все' | ProjectStatus)[] = [
  'Все',
  'На расчете',
  'Подготовка',
  'В работе',
  'Сдача',
  'Завершен',
];

export const ProjectsModule: React.FC<ProjectsModuleProps> = ({
  selectedProjectId,
  onSelectProject,
  createModalSignal,
  onOpenDeveloper,
}) => {
  const { data, addProject } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Все' | ProjectStatus>('Все');
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    developerId: data.developers[0]?.id || '',
    legalEntityId: data.developers[0]?.legalEntities[0]?.id || '',
    siteId: data.developers[0]?.sites[0]?.id || '',
    contractNumber: '',
    contractDate: new Date().toISOString().slice(0, 10),
    contractAmount: 25000000,
    status: 'В работе' as ProjectStatus,
    manager: 'Иван Соколов',
    ptoEngineer: 'Сергей Власов',
    foreman: 'Виктор Макаров',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 180 * 86400 * 1000).toISOString().slice(0, 10),
  });

  useEffect(() => {
    if (createModalSignal > 0) setCreateOpen(true);
  }, [createModalSignal]);

  const selectedProject = useMemo(
    () => data.projects.find((p) => p.id === selectedProjectId) || null,
    [data.projects, selectedProjectId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.projects.filter((p) => {
      if (statusFilter !== 'Все' && p.status !== statusFilter) return false;
      if (!q) return true;
      const dev = data.developers.find((d) => d.id === p.developerId);
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.contractNumber.toLowerCase().includes(q) ||
        (dev?.brandName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.projects, data.developers, search, statusFilter]);

  const portfolio = useMemo(() => {
    let totalContracts = 0;
    let totalRevenueFact = 0;
    let totalExpenseFact = 0;
    for (const p of data.projects) {
      totalContracts += p.contractAmount;
      for (const pay of p.payments) {
        if (pay.status !== 'Оплачено') continue;
        if (pay.category === 'Поступление (Аванс / КС-2)') {
          totalRevenueFact += pay.amount;
        } else {
          totalExpenseFact += pay.amount;
        }
      }
    }
    return {
      totalContracts,
      totalRevenueFact,
      totalExpenseFact,
      cashBalance: totalRevenueFact - totalExpenseFact,
    };
  }, [data.projects]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const num = String(data.projects.length + 22).padStart(3, '0');
    const created = addProject({
      code: `ПР-${new Date().getFullYear()}-${num}`,
      name: form.name.trim(),
      developerId: form.developerId,
      legalEntityId: form.legalEntityId,
      siteId: form.siteId,
      contractNumber: form.contractNumber.trim() || `ДП-${new Date().getFullYear()}/${num}`,
      contractDate: form.contractDate,
      contractAmount: form.contractAmount,
      status: form.status,
      manager: form.manager,
      ptoEngineer: form.ptoEngineer,
      foreman: form.foreman,
      startDate: form.startDate,
      endDate: form.endDate,
      tasks: [],
      payments: [],
    });
    setCreateOpen(false);
    setForm((prev) => ({ ...prev, name: '', contractNumber: '' }));
    onSelectProject(created.id);
  };

  if (selectedProject) {
    return (
      <ProjectWorkspace
        project={selectedProject}
        onBack={() => onSelectProject(null)}
        onOpenDeveloper={onOpenDeveloper}
      />
    );
  }

  const formDev = data.developers.find((d) => d.id === form.developerId);

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Bar */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Портфель контрактов</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCompactRub(portfolio.totalContracts)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Проектов: {data.projects.length}</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Получено (Авансы / КС-2)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {formatCompactRub(portfolio.totalRevenueFact)}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
            {portfolio.totalContracts > 0
              ? `${Math.round((portfolio.totalRevenueFact / portfolio.totalContracts) * 100)}% от портфеля`
              : '0%'}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Фактические затраты</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCompactRub(portfolio.totalExpenseFact)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Материалы, ФОТ, техника</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Общий баланс проектов</div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              portfolio.cashBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {portfolio.cashBalance >= 0 ? '+' : ''}
            {formatCompactRub(portfolio.cashBalance)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Сальдо по оплаченным операциям</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск проекта по коду, договору, ЖК или заказчику..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {STATUS_FILTERS.map((st) => (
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
          ))}
        </div>
      </div>

      {/* Projects Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Проекты не найдены</h3>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              <Plus className="w-4 h-4" />
              Новый проект
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Код и проект</th>
                  <th className="py-3 px-4">Заказчик / СЗ</th>
                  <th className="py-3 px-4">Команда и сроки</th>
                  <th className="py-3 px-4">Прогресс</th>
                  <th className="py-3 px-4 text-right">Сумма договора</th>
                  <th className="py-3 px-5 text-right">Баланс ДС</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((proj) => {
                  const dev = data.developers.find((d) => d.id === proj.developerId);
                  const le = dev?.legalEntities.find((l) => l.id === proj.legalEntityId);
                  const avgProg =
                    proj.tasks.length > 0
                      ? Math.round(
                          proj.tasks.reduce((a, t) => a + t.progress, 0) / proj.tasks.length
                        )
                      : 0;
                  const paidIn = proj.payments
                    .filter((p) => p.category === 'Поступление (Аванс / КС-2)' && p.status === 'Оплачено')
                    .reduce((a, p) => a + p.amount, 0);
                  const paidOut = proj.payments
                    .filter((p) => p.category !== 'Поступление (Аванс / КС-2)' && p.status === 'Оплачено')
                    .reduce((a, p) => a + p.amount, 0);
                  const balance = paidIn - paidOut;

                  return (
                    <tr
                      key={proj.id}
                      onClick={() => onSelectProject(proj.id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors group"
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          {proj.code} · Договор {proj.contractNumber} ·{' '}
                          <span className="font-sans font-semibold text-blue-700">
                            {proj.status}
                          </span>
                        </div>
                        <div className="font-semibold text-slate-900 group-hover:text-blue-700 mt-0.5 flex items-center gap-1">
                          <span>{proj.name}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 shrink-0" />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs">
                        <div className="font-medium text-slate-800">{dev?.brandName || '—'}</div>
                        <div className="text-slate-500 mt-0.5 truncate max-w-[200px]">
                          {le?.shortName || 'СЗ не указан'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                        <div>ПТО: {proj.ptoEngineer}</div>
                        <div className="text-slate-400 font-mono tabular-nums mt-0.5">
                          до {formatDateRu(proj.endDate)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top w-36">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-700 mb-1">
                          <span>{avgProg}%</span>
                          <span className="text-slate-400">{proj.tasks.length} зад.</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-700"
                            style={{ width: `${avgProg}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(proj.contractAmount)}
                      </td>
                      <td
                        className={`py-3.5 px-5 align-top text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          balance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {balance >= 0 ? '+' : ''}
                        {formatCompactRub(balance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новый строительный проект (ERP)"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Название проекта *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ЖК «...» — Монолитные и фасадные работы"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Юрлицо (СЗ)</label>
              <select
                value={form.legalEntityId}
                onChange={(e) => setForm({ ...form, legalEntityId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не выбрано</option>
                {(formDev?.legalEntities || []).map((le) => (
                  <option key={le.id} value={le.id}>
                    {le.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Объект ЖК</label>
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Сумма договора (₽)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={form.contractAmount || ''}
                onChange={(e) =>
                  setForm({ ...form, contractAmount: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">№ договора</label>
              <input
                value={form.contractNumber}
                onChange={(e) => setForm({ ...form, contractNumber: e.target.value })}
                placeholder="ДП-2026/101"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Начало работ</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Окончание работ
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Руководитель проекта
              </label>
              <input
                value={form.manager}
                onChange={(e) => setForm({ ...form, manager: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Инженер ПТО</label>
              <input
                value={form.ptoEngineer}
                onChange={(e) => setForm({ ...form, ptoEngineer: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Прораб</label>
              <input
                value={form.foreman}
                onChange={(e) => setForm({ ...form, foreman: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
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
              Создать проект
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
