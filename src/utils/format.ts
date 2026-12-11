import { DealStage, Estimate, EstimateItem } from '../types';

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatCurrency(value: number): string {
  const rounded = Math.round(value);
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function formatCompactRub(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)} млрд ₽`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)} млн ₽`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} тыс. ₽`;
  }
  return `${sign}${Math.round(abs)} ₽`;
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDateRu(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export interface EstimateTotals {
  laborTotal: number;
  materialTotal: number;
  machineryTotal: number;
  directCost: number;
  overheadAmount: number;
  totalCostWithOverhead: number;
  profitAmount: number;
  subtotalNoVat: number;
  vatAmount: number;
  grandTotal: number;
  marginAmount: number;
  marginPercent: number;
  completedContractValue: number;
  completionPercent: number;
}

export function calcItemDirectCost(item: EstimateItem): number {
  return item.quantity * (item.laborPrice + item.materialPrice + item.machineryPrice);
}

export function calculateEstimateTotals(estimate: Estimate): EstimateTotals {
  let laborTotal = 0;
  let materialTotal = 0;
  let machineryTotal = 0;
  let completedDirectCost = 0;

  for (const item of estimate.items) {
    const unitDirect = item.laborPrice + item.materialPrice + item.machineryPrice;
    laborTotal += item.quantity * item.laborPrice;
    materialTotal += item.quantity * item.materialPrice;
    machineryTotal += item.quantity * item.machineryPrice;
    completedDirectCost += Math.min(item.completedQty, item.quantity) * unitDirect;
  }

  const directCost = laborTotal + materialTotal + machineryTotal;
  const overheadAmount = directCost * (estimate.overheadPercent / 100);
  const totalCostWithOverhead = directCost + overheadAmount;
  const profitAmount = totalCostWithOverhead * (estimate.profitPercent / 100);
  const subtotalNoVat = totalCostWithOverhead + profitAmount;
  const vatAmount = subtotalNoVat * (estimate.vatPercent / 100);
  const grandTotal = subtotalNoVat + vatAmount;

  const marginAmount = profitAmount;
  const marginPercent = subtotalNoVat > 0 ? (marginAmount / subtotalNoVat) * 100 : 0;

  const multiplier = directCost > 0 ? grandTotal / directCost : 1;
  const completedContractValue = completedDirectCost * multiplier;
  const completionPercent = directCost > 0 ? (completedDirectCost / directCost) * 100 : 0;

  return {
    laborTotal,
    materialTotal,
    machineryTotal,
    directCost,
    overheadAmount,
    totalCostWithOverhead,
    profitAmount,
    subtotalNoVat,
    vatAmount,
    grandTotal,
    marginAmount,
    marginPercent,
    completedContractValue,
    completionPercent,
  };
}

export const DEAL_STAGES: {
  id: DealStage;
  label: string;
  shortLabel: string;
  defaultProbability: number;
  accentText: string;
}[] = [
  {
    id: 'new_2gis',
    label: 'Поиск / 2ГИС',
    shortLabel: 'Поиск / 2ГИС',
    defaultProbability: 10,
    accentText: 'text-slate-600',
  },
  {
    id: 'contact_lpr',
    label: 'Выход на ЛПР',
    shortLabel: 'Выход на ЛПР',
    defaultProbability: 25,
    accentText: 'text-blue-700',
  },
  {
    id: 'tz_received',
    label: 'Получено ТЗ / РД',
    shortLabel: 'Получено ТЗ',
    defaultProbability: 40,
    accentText: 'text-indigo-700',
  },
  {
    id: 'estimating',
    label: 'Расчет сметы',
    shortLabel: 'Расчет сметы',
    defaultProbability: 55,
    accentText: 'text-amber-700',
  },
  {
    id: 'kp_sent',
    label: 'КП отправлено',
    shortLabel: 'КП отправлено',
    defaultProbability: 70,
    accentText: 'text-orange-700',
  },
  {
    id: 'negotiation',
    label: 'Торги / Договор',
    shortLabel: 'Торги',
    defaultProbability: 85,
    accentText: 'text-cyan-700',
  },
  {
    id: 'contract_signed',
    label: 'Договор подписан',
    shortLabel: 'Подписан',
    defaultProbability: 100,
    accentText: 'text-emerald-700',
  },
  {
    id: 'lost',
    label: 'Отказ / Пауза',
    shortLabel: 'Отказ',
    defaultProbability: 0,
    accentText: 'text-rose-700',
  },
];

export function exportEstimateToCsv(estimate: Estimate, developerName: string, siteName: string): void {
  const totals = calculateEstimateTotals(estimate);
  const sep = ';';
  const rows: string[][] = [
    ['Смета', estimate.code, estimate.title],
    ['Заказчик', developerName, 'Объект', siteName],
    ['Накладные расходы (%)', String(estimate.overheadPercent), 'Сметная прибыль (%)', String(estimate.profitPercent), 'НДС (%)', String(estimate.vatPercent)],
    [],
    [
      '№',
      'Раздел',
      'Наименование работ / материалов',
      'Ед. изм.',
      'Объем',
      'Работы (₽/ед)',
      'Материалы (₽/ед)',
      'Техника (₽/ед)',
      'Прямые затраты (₽)',
      'Выполнено (объем)',
    ],
  ];

  estimate.items.forEach((item, idx) => {
    const direct = calcItemDirectCost(item);
    rows.push([
      String(idx + 1),
      item.section,
      item.name,
      item.unit,
      String(item.quantity),
      String(item.laborPrice),
      String(item.materialPrice),
      String(item.machineryPrice),
      String(Math.round(direct)),
      String(item.completedQty),
    ]);
  });

  rows.push([]);
  rows.push(['Итого прямые затраты', '', '', '', '', '', '', '', String(Math.round(totals.directCost))]);
  rows.push([`Накладные расходы (${estimate.overheadPercent}%)`, '', '', '', '', '', '', '', String(Math.round(totals.overheadAmount))]);
  rows.push([`Сметная прибыль (${estimate.profitPercent}%)`, '', '', '', '', '', '', '', String(Math.round(totals.profitAmount))]);
  rows.push([`НДС (${estimate.vatPercent}%)`, '', '', '', '', '', '', '', String(Math.round(totals.vatAmount))]);
  rows.push(['ИТОГО ПО СМЕТЕ С НДС', '', '', '', '', '', '', '', String(Math.round(totals.grandTotal))]);

  const csvContent = '\uFEFF' + rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(sep)).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${estimate.code.replace(/[^a-zA-Z0-9а-яА-Я_-]/g, '_')}_smeta.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
