import React, { useMemo, useState } from 'react';
import { ArrowLeft, Building2, Plus, Printer, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  PaymentCategory,
  Project,
  ProjectPayment,
  ProjectStatus,
  ProjectTask,
  TaskStatus,
} from '../types';
import {
  calcItemDirectCost,
  calculateEstimateTotals,
  formatCompactRub,
  formatCurrency,
  formatDateRu,
  formatNumber,
  generateId,
} from '../utils/format';
import { EstimateEditor } from './EstimateEditor';
import { ConfirmDialog, Modal } from './Modal';
import { SupplyModule } from './SupplyModule';

interface ProjectWorkspaceProps {
  project: Project;
  onBack: () => void;
  onOpenDeveloper: (developerId: string) => void;
}

type ProjectTab = 'economics' | 'estimate' | 'schedule' | 'supply' | 'documents';

const PROJECT_STATUSES: ProjectStatus[] = [
  'На расчете',
  'Подготовка',
  'В работе',
  'Сдача',
  'Завершен',
];

const TASK_STATUSES: TaskStatus[] = ['Не начата', 'В работе', 'Проверка ПТО', 'Выполнена'];

const PAYMENT_CATEGORIES: PaymentCategory[] = [
  'Поступление (Аванс / КС-2)',
  'Расход (Материалы)',
  'Расход (ФОТ / Субподряд)',
  'Расход (Техника и накладные)',
];

export const ProjectWorkspace: React.FC<ProjectWorkspaceProps> = ({
  project,
  onBack,
  onOpenDeveloper,
}) => {
  const { data, updateProject, deleteProject, addEstimate } = useApp();
  const [tab, setTab] = useState<ProjectTab>('economics');
  const [docType, setDocType] = useState<'ks2' | 'contract' | 'aosr'>('ks2');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Add Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    section: 'Основные работы СМР',
    assignee: project.foreman || 'Прораб участка',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 21 * 86400 * 1000).toISOString().slice(0, 10),
    progress: 0,
    status: 'Не начата' as TaskStatus,
  });

  // Add Payment Modal
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Поступление (Аванс / КС-2)' as PaymentCategory,
    counterparty: '',
    documentRef: '',
    amount: 0,
    status: 'Оплачено' as 'План' | 'Оплачено',
  });

  const developer = data.developers.find((d) => d.id === project.developerId);
  const legalEntity = developer?.legalEntities.find((le) => le.id === project.legalEntityId);
  const site = developer?.sites.find((s) => s.id === project.siteId);
  const projectEstimate = data.estimates.find((e) => e.projectId === project.id) || null;
  const estTotals = useMemo(
    () => (projectEstimate ? calculateEstimateTotals(projectEstimate) : null),
    [projectEstimate]
  );

  const projectSupply = useMemo(
    () => data.supplyOrders.filter((s) => s.projectId === project.id),
    [data.supplyOrders, project.id]
  );

  // Project Economics calculations
  const economics = useMemo(() => {
    const paidIn = project.payments
      .filter((p) => p.category === 'Поступление (Аванс / КС-2)' && p.status === 'Оплачено')
      .reduce((a, p) => a + p.amount, 0);

    const plannedIn = project.payments
      .filter((p) => p.category === 'Поступление (Аванс / КС-2)' && p.status === 'План')
      .reduce((a, p) => a + p.amount, 0);

    const actualMaterials = project.payments
      .filter((p) => p.category === 'Расход (Материалы)' && p.status === 'Оплачено')
      .reduce((a, p) => a + p.amount, 0);

    const actualLabor = project.payments
      .filter((p) => p.category === 'Расход (ФОТ / Субподряд)' && p.status === 'Оплачено')
      .reduce((a, p) => a + p.amount, 0);

    const actualMachineryAndOverhead = project.payments
      .filter((p) => p.category === 'Расход (Техника и накладные)' && p.status === 'Оплачено')
      .reduce((a, p) => a + p.amount, 0);

    const totalActualExpense = actualMaterials + actualLabor + actualMachineryAndOverhead;
    const cashBalance = paidIn - totalActualExpense;

    const planMaterials = estTotals?.materialTotal ?? project.contractAmount * 0.48;
    const planLabor = estTotals?.laborTotal ?? project.contractAmount * 0.24;
    const planMachineryOverhead =
      estTotals ? estTotals.machineryTotal + estTotals.overheadAmount : project.contractAmount * 0.13;
    const planTotalCost = planMaterials + planLabor + planMachineryOverhead;

    const forecastProfit = project.contractAmount - Math.max(planTotalCost, totalActualExpense);
    const forecastMarginPct =
      project.contractAmount > 0 ? (forecastProfit / project.contractAmount) * 100 : 0;

    const supplyCommitted = projectSupply
      .filter((s) => s.status === 'Оплачено' || s.status === 'На объекте')
      .reduce((a, s) => a + s.quantity * s.unitPrice, 0);

    return {
      paidIn,
      plannedIn,
      actualMaterials,
      actualLabor,
      actualMachineryAndOverhead,
      totalActualExpense,
      cashBalance,
      planMaterials,
      planLabor,
      planMachineryOverhead,
      planTotalCost,
      forecastProfit,
      forecastMarginPct,
      supplyCommitted,
    };
  }, [project, estTotals, projectSupply]);

  const scheduleProgress = useMemo(() => {
    if (project.tasks.length === 0) return 0;
    const sum = project.tasks.reduce((a, t) => a + t.progress, 0);
    return Math.round(sum / project.tasks.length);
  }, [project.tasks]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    const created: ProjectTask = { ...taskForm, id: generateId('tsk') };
    updateProject(project.id, { tasks: [...project.tasks, created] });
    setTaskModalOpen(false);
    setTaskForm({
      title: '',
      section: 'Основные работы СМР',
      assignee: project.foreman || 'Прораб участка',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 21 * 86400 * 1000).toISOString().slice(0, 10),
      progress: 0,
      status: 'Не начата',
    });
  };

  const updateTask = (taskId: string, patch: Partial<ProjectTask>) => {
    updateProject(project.id, {
      tasks: project.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    });
  };

  const deleteTask = (taskId: string) => {
    updateProject(project.id, {
      tasks: project.tasks.filter((t) => t.id !== taskId),
    });
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.documentRef.trim() || paymentForm.amount <= 0) return;
    const created: ProjectPayment = {
      ...paymentForm,
      counterparty:
        paymentForm.counterparty.trim() ||
        (paymentForm.category === 'Поступление (Аванс / КС-2)'
          ? legalEntity?.shortName || developer?.brandName || 'Заказчик'
          : 'Поставщик / Бригада'),
      id: generateId('pay'),
    };
    updateProject(project.id, { payments: [created, ...project.payments] });
    setPaymentModalOpen(false);
    setPaymentForm({
      date: new Date().toISOString().slice(0, 10),
      category: 'Поступление (Аванс / КС-2)',
      counterparty: '',
      documentRef: '',
      amount: 0,
      status: 'Оплачено',
    });
  };

  const togglePaymentStatus = (payId: string) => {
    updateProject(project.id, {
      payments: project.payments.map((p) =>
        p.id === payId ? { ...p, status: p.status === 'Оплачено' ? 'План' : 'Оплачено' } : p
      ),
    });
  };

  const deletePayment = (payId: string) => {
    updateProject(project.id, {
      payments: project.payments.filter((p) => p.id !== payId),
    });
  };

  const handleCreateProjectEstimate = () => {
    addEstimate({
      code: `СМ-${project.code}`,
      title: `Смета проекта: ${project.name}`,
      projectId: project.id,
      dealId: project.dealId || '',
      developerId: project.developerId,
      legalEntityId: project.legalEntityId,
      siteId: project.siteId,
      status: 'Черновик',
      overheadPercent: 10,
      profitPercent: 14,
      vatPercent: 20,
      items: [],
    });
  };

  const costRows = [
    {
      label: 'Материалы и комплектующие',
      plan: economics.planMaterials,
      fact: economics.actualMaterials,
      extra: `В заявках снабжения: ${formatCompactRub(economics.supplyCommitted)}`,
    },
    {
      label: 'Работы (ФОТ и субподряд)',
      plan: economics.planLabor,
      fact: economics.actualLabor,
      extra: 'Бригады и линейный персонал',
    },
    {
      label: 'Техника, аренда и накладные',
      plan: economics.planMachineryOverhead,
      fact: economics.actualMachineryAndOverhead,
      extra: 'Механизмы, подъемники, общепроизводственные',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Project Header & Tabs (Gectaro-inspired horizontal workspace navigation) */}
      <div className="bg-white border border-slate-200 rounded-lg no-print">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Проекты
              </button>
              <span aria-hidden="true">/</span>
              <span className="font-mono tabular-nums">{project.code}</span>
              <span aria-hidden="true">·</span>
              <span>Договор {project.contractNumber}</span>
              {developer && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenDeveloper(developer.id)}
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                  >
                    <Building2 className="w-3 h-3" />
                    {developer.brandName}
                  </button>
                </>
              )}
            </div>
            <h1 className="text-lg font-bold text-slate-900 mt-1">{project.name}</h1>
            <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{legalEntity?.shortName || 'СЗ не указан'}</span>
              <span aria-hidden="true">·</span>
              <span>РП: {project.manager}</span>
              <span aria-hidden="true">·</span>
              <span>ПТО: {project.ptoEngineer}</span>
              <span aria-hidden="true">·</span>
              <span>Прораб: {project.foreman}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatDateRu(project.startDate)} — {formatDateRu(project.endDate)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Статус проекта"
              value={project.status}
              onChange={(e) =>
                updateProject(project.id, { status: e.target.value as ProjectStatus })
              }
              className="text-sm font-medium bg-white border border-slate-200 rounded-md px-3 py-1.5 text-slate-800 focus:outline-none focus:border-blue-600"
            >
              {PROJECT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              aria-label="Удалить проект"
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Project Tabs */}
        <div className="px-6 flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'economics', label: 'Экономика и аналитика' },
              { id: 'estimate', label: `Смета (${projectEstimate?.items.length ?? 0})` },
              { id: 'schedule', label: `План-график (${scheduleProgress}%)` },
              { id: 'supply', label: `Снабжение (${projectSupply.length})` },
              { id: 'documents', label: 'Документы ПТО (КС-2 / АОСР)' },
            ] as { id: ProjectTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: ECONOMICS & ANALYTICS */}
      {tab === 'economics' && (
        <div className="space-y-6">
          {/* Plan / Forecast / Balance KPI Strip */}
          <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="px-5 py-4">
              <div className="text-xs text-slate-500">Договор (План выручки)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatCompactRub(project.contractAmount)}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                {formatCurrency(project.contractAmount)}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="text-xs text-slate-500">Выручка (Факт поступлений)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                {formatCompactRub(economics.paidIn)}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                {project.contractAmount > 0
                  ? `${Math.round((economics.paidIn / project.contractAmount) * 100)}% от договора`
                  : '0%'}
                {economics.plannedIn > 0 ? ` · план +${formatCompactRub(economics.plannedIn)}` : ''}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="text-xs text-slate-500">Затраты (Факт)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatCompactRub(economics.totalActualExpense)}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                План себест.: {formatCompactRub(economics.planTotalCost)}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="text-xs text-slate-500">Финансовый баланс</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  economics.cashBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {economics.cashBalance >= 0 ? '+' : ''}
                {formatCompactRub(economics.cashBalance)}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {economics.cashBalance >= 0 ? 'Положительный cashflow' : 'Кассовый разрыв'}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="text-xs text-slate-500">Прогноз прибыли</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  economics.forecastProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatCompactRub(economics.forecastProfit)}
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                Рентабельность {formatNumber(economics.forecastMarginPct, 1)}%
              </div>
            </div>
          </div>

          {/* Cost Breakdown: Plan vs Fact */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Детализация затрат: План (смета) vs Факт
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Контроль перерасхода по статьям строительства в реальном времени
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500">
                Освоение бюджета:{' '}
                <span className="font-semibold text-slate-900">
                  {economics.planTotalCost > 0
                    ? `${Math.round((economics.totalActualExpense / economics.planTotalCost) * 100)}%`
                    : '0%'}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {costRows.map((row) => {
                const ratio = row.plan > 0 ? (row.fact / row.plan) * 100 : 0;
                const isOver = row.fact > row.plan && row.plan > 0;
                const barWidth = Math.min(100, Math.round(ratio));
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <div>
                        <span className="font-medium text-slate-900">{row.label}</span>
                        <span className="text-xs text-slate-400 ml-2">{row.extra}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                        <span className="text-slate-900 font-semibold">
                          Факт: {formatCurrency(row.fact)}
                        </span>
                        <span className="text-slate-400">из {formatCurrency(row.plan)}</span>
                        <span
                          className={`font-semibold ${
                            isOver ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {isOver ? `Перерасход ${Math.round(ratio)}%` : `В бюджете (${Math.round(ratio)}%)`}
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isOver ? 'bg-rose-600' : 'bg-blue-700'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cashflow / Payments Ledger */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Финансовые операции проекта ({project.payments.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Авансы, закрытия по КС-2/КС-3, оплаты поставщикам и бригадам
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить операцию
              </button>
            </div>

            {project.payments.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-500">
                По этому проекту пока не внесено финансовых операций.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Дата</th>
                      <th className="py-2.5 px-4">Статья</th>
                      <th className="py-2.5 px-4">Контрагент и основание</th>
                      <th className="py-2.5 px-4">Статус</th>
                      <th className="py-2.5 px-4 text-right">Сумма</th>
                      <th className="py-2.5 px-4 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {project.payments.map((pay) => {
                      const isIncome = pay.category === 'Поступление (Аванс / КС-2)';
                      return (
                        <tr key={pay.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {formatDateRu(pay.date)}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                            {pay.category}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{pay.counterparty}</div>
                            <div className="text-slate-500">{pay.documentRef}</div>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => togglePaymentStatus(pay.id)}
                              className={`text-xs font-medium hover:underline ${
                                pay.status === 'Оплачено' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {pay.status}
                            </button>
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              isIncome ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {isIncome ? '+' : '−'}
                            {formatCurrency(pay.amount)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => deletePayment(pay.id)}
                              aria-label="Удалить операцию"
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
        </div>
      )}

      {/* TAB 2: PROJECT ESTIMATE */}
      {tab === 'estimate' && (
        <div>
          {projectEstimate ? (
            <EstimateEditor estimate={projectEstimate} />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
              <h3 className="text-sm font-semibold text-slate-900">Смета к проекту не привязана</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Создайте сметный расчет для этого проекта — он автоматически синхронизируется с
                экономикой и актами КС-2.
              </p>
              <button
                type="button"
                onClick={handleCreateProjectEstimate}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
              >
                <Plus className="w-4 h-4" />
                Создать смету проекта
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SCHEDULE & TASKS */}
      {tab === 'schedule' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                График производства работ и задачи ПТО
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Общий физический прогресс по задачам:{' '}
                <span className="font-mono font-semibold text-slate-900">{scheduleProgress}%</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTaskModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Добавить этап / задачу
            </button>
          </div>

          {project.tasks.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-slate-500">
              Этапы работ пока не заведены.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Этап и задача</th>
                    <th className="py-3 px-4">Ответственный</th>
                    <th className="py-3 px-4">Сроки</th>
                    <th className="py-3 px-4 w-52">Прогресс</th>
                    <th className="py-3 px-4">Статус</th>
                    <th className="py-3 px-4 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {project.tasks.map((task) => (
                    <tr key={task.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 align-top">
                        <div className="text-xs text-slate-400">{task.section}</div>
                        <div className="font-medium text-slate-900 mt-0.5">{task.title}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                        {task.assignee}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateRu(task.startDate)} — {formatDateRu(task.endDate)}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={task.progress}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              updateTask(task.id, {
                                progress: val,
                                status:
                                  val === 100
                                    ? 'Выполнена'
                                    : val === 0
                                    ? 'Не начата'
                                    : task.status === 'Выполнена' || task.status === 'Не начата'
                                    ? 'В работе'
                                    : task.status,
                              });
                            }}
                            className="w-28 accent-blue-700"
                          />
                          <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 w-9 text-right">
                            {task.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <select
                          aria-label="Статус задачи"
                          value={task.status}
                          onChange={(e) => {
                            const st = e.target.value as TaskStatus;
                            updateTask(task.id, {
                              status: st,
                              progress: st === 'Выполнена' ? 100 : task.progress,
                            });
                          }}
                          className="text-xs bg-white border border-slate-200 rounded px-2 py-1 text-slate-800 focus:outline-none focus:border-blue-600"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          aria-label="Удалить задачу"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PROJECT SUPPLY */}
      {tab === 'supply' && <SupplyModule projectIdFilter={project.id} />}

      {/* TAB 5: PTO DOCUMENTS (KS-2 / CONTRACT / AOSR) */}
      {tab === 'documents' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'ks2', label: 'Акт КС-2 (выполнение)' },
                  { id: 'contract', label: 'Договор подряда' },
                  { id: 'aosr', label: 'АОСР (скрытые работы)' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDocType(d.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                    docType === d.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Печать / Сохранить PDF
            </button>
          </div>

          {/* Printable Auto-Filled Standard Form Sheet */}
          <div className="bg-white border border-slate-200 rounded-lg p-8 md:p-10 max-w-4xl mx-auto text-slate-900 space-y-6">
            {docType === 'ks2' && (
              <>
                <div className="flex justify-between items-start text-xs text-slate-500 border-b border-slate-200 pb-4">
                  <div>
                    <div className="font-semibold text-slate-900">Унифицированная форма № КС-2</div>
                    <div>Утверждена постановлением Госкомстата России от 11.11.99 № 100</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div>Код по ОКУД: 0322005</div>
                    <div>Дата составления: {formatDateRu(new Date().toISOString().slice(0, 10))}</div>
                  </div>
                </div>

                <div className="text-center space-y-1">
                  <h2 className="text-base font-bold uppercase tracking-wide">
                    Акт о приемке выполненных работ (КС-2)
                  </h2>
                  <p className="text-xs text-slate-600">
                    по договору подряда № {project.contractNumber} от{' '}
                    {formatDateRu(project.contractDate)}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs border border-slate-200 p-4 rounded">
                  <div>
                    <div className="text-slate-500">Заказчик (Генподрядчик / СЗ):</div>
                    <div className="font-semibold mt-0.5">
                      {legalEntity?.fullName || developer?.brandName || 'Не указан'}
                    </div>
                    <div className="font-mono tabular-nums text-slate-600 mt-0.5">
                      ИНН {legalEntity?.inn || '—'} / КПП {legalEntity?.kpp || '—'} · ОГРН{' '}
                      {legalEntity?.ogrn || '—'}
                    </div>
                    <div className="text-slate-600 mt-0.5">{legalEntity?.legalAddress || '—'}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Объект строительства (Стройка):</div>
                    <div className="font-semibold mt-0.5">{site?.name || project.name}</div>
                    <div className="text-slate-600 mt-0.5">{site?.address || '—'}</div>
                    <div className="text-slate-600 mt-0.5">
                      Ответственный ПТО: {project.ptoEngineer}
                    </div>
                  </div>
                </div>

                <table className="w-full text-left border-collapse text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-300">
                      <th className="py-2 px-3 border-r border-slate-300 w-10">№</th>
                      <th className="py-2 px-3 border-r border-slate-300">Наименование работ</th>
                      <th className="py-2 px-2 border-r border-slate-300 w-16">Ед.</th>
                      <th className="py-2 px-2 border-r border-slate-300 text-right w-20">
                        Выполнено
                      </th>
                      <th className="py-2 px-3 border-r border-slate-300 text-right w-28">
                        Цена за ед. ₽
                      </th>
                      <th className="py-2 px-3 text-right w-32">Стоимость ₽</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(projectEstimate?.items || [])
                      .filter((it) => it.completedQty > 0)
                      .map((item, idx) => {
                        const unitDirect =
                          item.laborPrice + item.materialPrice + item.machineryPrice;
                        const coef =
                          estTotals && estTotals.directCost > 0
                            ? estTotals.grandTotal / estTotals.directCost
                            : 1;
                        const unitContractPrice = unitDirect * coef;
                        const lineTotal = item.completedQty * unitContractPrice;
                        return (
                          <tr key={item.id}>
                            <td className="py-2 px-3 border-r border-slate-200 font-mono tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-200">{item.name}</td>
                            <td className="py-2 px-2 border-r border-slate-200">{item.unit}</td>
                            <td className="py-2 px-2 border-r border-slate-200 text-right font-mono tabular-nums">
                              {formatNumber(item.completedQty)}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-200 text-right font-mono tabular-nums">
                              {formatNumber(Math.round(unitContractPrice))}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                              {formatCurrency(lineTotal)}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-300 font-bold">
                      <td colSpan={5} className="py-2.5 px-3 text-right border-r border-slate-300">
                        ИТОГО к приемке по КС-2 (вкл. НДС {projectEstimate?.vatPercent ?? 20}%):
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(estTotals?.completedContractValue ?? 0)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                <div className="grid grid-cols-2 gap-12 pt-8 text-xs">
                  <div className="space-y-6">
                    <div className="font-semibold">Сдал (Подрядчик):</div>
                    <div className="border-b border-slate-400 pb-1 flex justify-between">
                      <span>Руководитель проекта / ПТО</span>
                      <span>{project.manager}</span>
                    </div>
                  </div>
                  <div className="space-y-6">
                    <div className="font-semibold">Принял (Заказчик):</div>
                    <div className="border-b border-slate-400 pb-1 flex justify-between">
                      <span>Представитель СЗ</span>
                      <span>{legalEntity?.shortName || '__________________'}</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {docType === 'contract' && (
              <>
                <div className="text-center space-y-1 border-b border-slate-200 pb-4">
                  <h2 className="text-base font-bold uppercase tracking-wide">
                    Договор строительного подряда № {project.contractNumber}
                  </h2>
                  <p className="text-xs text-slate-600">
                    г. {developer?.city || 'Новосибирск'} · от {formatDateRu(project.contractDate)}
                  </p>
                </div>

                <div className="text-xs leading-relaxed space-y-3 text-slate-800">
                  <p>
                    <strong>{legalEntity?.fullName || developer?.brandName}</strong> (ИНН{' '}
                    <span className="font-mono">{legalEntity?.inn || '—'}</span>, ОГРН{' '}
                    <span className="font-mono">{legalEntity?.ogrn || '—'}</span>), именуемое в
                    дальнейшем «Заказчик», с одной стороны, и Подрядная строительная организация,
                    именуемая в дальнейшем «Подрядчик», с другой стороны, заключили настоящий
                    Договор о нижеследующем:
                  </p>
                  <p>
                    <strong>1. Предмет договора:</strong> Подрядчик обязуется выполнить комплекс
                    строительно-монтажных работ на объекте{' '}
                    <strong>{site?.name || project.name}</strong> по адресу:{' '}
                    {site?.address || 'согласно проектной документации'}, в соответствии с
                    утвержденной Сметой № {projectEstimate?.code || '—'}.
                  </p>
                  <p>
                    <strong>2. Цена договора и порядок расчетов:</strong> Твердая договорная цена
                    работ составляет{' '}
                    <strong className="font-mono tabular-nums">
                      {formatCurrency(project.contractAmount)}
                    </strong>{' '}
                    (в т.ч. НДС {projectEstimate?.vatPercent ?? 20}%). Приемка выполненных работ
                    осуществляется ежемесячно по унифицированным формам КС-2 и КС-3 с приложением
                    исполнительной документации (АОСР).
                  </p>
                  <p>
                    <strong>3. Сроки выполнения работ:</strong> Начало работ —{' '}
                    <span className="font-mono">{formatDateRu(project.startDate)}</span>, окончание
                    работ — <span className="font-mono">{formatDateRu(project.endDate)}</span>.
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4 text-xs space-y-1">
                  <div className="font-semibold text-slate-900">Реквизиты Заказчика (СЗ):</div>
                  <div>{legalEntity?.fullName || developer?.brandName}</div>
                  <div className="font-mono tabular-nums text-slate-700">
                    ИНН {legalEntity?.inn || '—'} · КПП {legalEntity?.kpp || '—'} · ОГРН{' '}
                    {legalEntity?.ogrn || '—'}
                  </div>
                  <div>Юр. адрес: {legalEntity?.legalAddress || '—'}</div>
                  <div className="font-mono tabular-nums text-slate-700">
                    Банк: {legalEntity?.bankName || '—'} · БИК {legalEntity?.bik || '—'} · Р/с{' '}
                    {legalEntity?.checkingAccount || '—'}
                  </div>
                </div>
              </>
            )}

            {docType === 'aosr' && (
              <>
                <div className="text-center space-y-1 border-b border-slate-200 pb-4">
                  <div className="text-[11px] text-slate-500">
                    Приложение № 3 к РД-11-02-2006 (Приказ Минстроя России № 344/пр)
                  </div>
                  <h2 className="text-base font-bold uppercase tracking-wide">
                    Акт освидетельствования скрытых работ (АОСР)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Объект капитального строительства: {site?.name || project.name}
                  </p>
                </div>

                <div className="text-xs space-y-3 leading-relaxed">
                  <div>
                    <span className="text-slate-500">Застройщик (Технический заказчик): </span>
                    <span className="font-medium">
                      {legalEntity?.fullName || developer?.brandName}, ОГРН{' '}
                      {legalEntity?.ogrn || '—'}, ИНН {legalEntity?.inn || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Проектная декларация / Адрес: </span>
                    <span>
                      {site?.declarationNumber ? `№ ${site.declarationNumber}, ` : ''}
                      {site?.address || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Ответственный инженер ПТО подрядчика: </span>
                    <span className="font-medium">{project.ptoEngineer}</span>
                  </div>
                  <div className="pt-2">
                    <div className="font-semibold mb-1.5">
                      К освидетельствованию предъявлены следующие работы по смете:
                    </div>
                    <ul className="list-disc pl-5 space-y-1">
                      {(projectEstimate?.items || []).map((item) => (
                        <li key={item.id}>
                          {item.name} — объем по смете{' '}
                          <span className="font-mono tabular-nums">
                            {formatNumber(item.quantity)} {item.unit}
                          </span>{' '}
                          (выполнено {formatNumber(item.completedQty)} {item.unit}, прямые затраты{' '}
                          {formatCurrency(calcItemDirectCost(item))})
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="pt-2">
                    Работы выполнены в соответствии с проектной документацией, строительными нормами
                    и правилами (СП). Разрешается производство последующих работ.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Add Task */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Добавить этап / задачу в график"
      >
        <form onSubmit={handleAddTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Наименование этапа / задачи *
            </label>
            <input
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="Например: Армирование и бетонирование плиты перекрытия 5 этажа"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Раздел</label>
              <input
                value={taskForm.section}
                onChange={(e) => setTaskForm({ ...taskForm, section: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ответственный</label>
              <input
                value={taskForm.assignee}
                onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Дата начала</label>
              <input
                type="date"
                value={taskForm.startDate}
                onChange={(e) => setTaskForm({ ...taskForm, startDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Дата окончания
              </label>
              <input
                type="date"
                value={taskForm.endDate}
                onChange={(e) => setTaskForm({ ...taskForm, endDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Добавить
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add Payment */}
      <Modal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Добавить финансовую операцию по проекту"
      >
        <form onSubmit={handleAddPayment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Статья движения ДС *
              </label>
              <select
                value={paymentForm.category}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, category: e.target.value as PaymentCategory })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {PAYMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Дата</label>
              <input
                type="date"
                value={paymentForm.date}
                onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Сумма (₽) *</label>
              <input
                type="number"
                required
                min={1}
                value={paymentForm.amount || ''}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, amount: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Статус</label>
              <select
                value={paymentForm.status}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    status: e.target.value as 'План' | 'Оплачено',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="Оплачено">Оплачено (Факт)</option>
                <option value="План">План (Прогноз)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Контрагент</label>
            <input
              value={paymentForm.counterparty}
              onChange={(e) => setPaymentForm({ ...paymentForm, counterparty: e.target.value })}
              placeholder={legalEntity?.shortName || 'Поставщик / Заказчик / Бригада'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Основание (КС-2, счет, ведомость) *
            </label>
            <input
              required
              value={paymentForm.documentRef}
              onChange={(e) => setPaymentForm({ ...paymentForm, documentRef: e.target.value })}
              placeholder="КС-2 №2 / Счет №412 за бетон"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Сохранить операцию
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          deleteProject(project.id);
          onBack();
        }}
        title="Удалить проект из ERP?"
        description={`Проект «${project.name}» и его график задач/финансов будут удалены.`}
      />
    </div>
  );
};
