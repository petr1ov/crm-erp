import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Developer, DeveloperSource, DeveloperStatus, LegalEntityRole } from '../types';
import { formatCompactRub, formatNumber, generateId } from '../utils/format';
import { DeveloperDetail } from './DeveloperDetail';
import { Modal } from './Modal';

interface DevelopersModuleProps {
  selectedDeveloperId: string | null;
  onSelectDeveloper: (id: string | null) => void;
  createModalSignal: number;
  onOpenDealInFunnel: (dealId: string) => void;
  onCreateDealForSite: (developerId: string, legalEntityId: string, siteId: string) => void;
  onCreateEstimateForSite: (developerId: string, legalEntityId: string, siteId: string) => void;
  onOpenProject: (projectId: string) => void;
}

const STATUS_FILTERS: ('Все' | DeveloperStatus)[] = [
  'Все',
  'Новый',
  'Сбор данных',
  'В работе',
  'Партнер',
  'Архив',
];

const SOURCES: DeveloperSource[] = [
  '2ГИС',
  'наш.дом.рф',
  'Сайт застройщика',
  'Тендерная площадка',
  'Рекомендация',
  'Другое',
];

export const DevelopersModule: React.FC<DevelopersModuleProps> = ({
  selectedDeveloperId,
  onSelectDeveloper,
  createModalSignal,
  onOpenDealInFunnel,
  onCreateDealForSite,
  onCreateEstimateForSite,
  onOpenProject,
}) => {
  const { data, addDeveloper } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Все' | DeveloperStatus>('Все');
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    brandName: '',
    city: 'Новосибирск',
    source: '2ГИС' as DeveloperSource,
    sourceUrl: '',
    website: '',
    phone: '',
    email: '',
    status: 'Новый' as DeveloperStatus,
    notes: '',
    headEntityName: '',
    headEntityRole: 'Головная компания' as LegalEntityRole,
    headEntityInn: '',
    firstSiteName: '',
  });

  React.useEffect(() => {
    if (createModalSignal > 0) {
      setCreateOpen(true);
    }
  }, [createModalSignal]);

  const selectedDeveloper = useMemo(
    () => data.developers.find((d) => d.id === selectedDeveloperId) || null,
    [data.developers, selectedDeveloperId]
  );

  const totals = useMemo(() => {
    let legalEntities = 0;
    let szCount = 0;
    let contacts = 0;
    let lprCount = 0;
    let sites = 0;
    let totalSqm = 0;
    for (const dev of data.developers) {
      legalEntities += dev.legalEntities.length;
      szCount += dev.legalEntities.filter((l) => l.role === 'Спецзастройщик (СЗ)').length;
      contacts += dev.contacts.length;
      lprCount += dev.contacts.filter((c) => c.isDecisionMaker).length;
      sites += dev.sites.length;
      totalSqm += dev.sites.reduce((a, s) => a + (s.totalAreaSqm || 0), 0);
    }
    return { legalEntities, szCount, contacts, lprCount, sites, totalSqm };
  }, [data.developers]);

  const filteredDevelopers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.developers.filter((dev) => {
      if (statusFilter !== 'Все' && dev.status !== statusFilter) return false;
      if (!q) return true;
      const inBrand = dev.brandName.toLowerCase().includes(q) || dev.city.toLowerCase().includes(q);
      const inEntity = dev.legalEntities.some(
        (le) =>
          le.shortName.toLowerCase().includes(q) ||
          le.fullName.toLowerCase().includes(q) ||
          le.inn.includes(q)
      );
      const inContact = dev.contacts.some(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.position.toLowerCase().includes(q) ||
          c.phone.includes(q)
      );
      const inSite = dev.sites.some(
        (s) => s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q)
      );
      return inBrand || inEntity || inContact || inSite;
    });
  }, [data.developers, search, statusFilter]);

  const handleCreateDeveloper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.brandName.trim()) return;

    const legalEntities = form.headEntityName.trim()
      ? [
          {
            id: generateId('le'),
            role: form.headEntityRole,
            shortName: form.headEntityName.trim(),
            fullName: form.headEntityName.trim(),
            inn: form.headEntityInn.trim(),
            kpp: '',
            ogrn: '',
            legalAddress: '',
            actualAddress: '',
            founders: '',
            taxSystem: 'ОСНО (с НДС 20%)' as const,
            bankName: '',
            bik: '',
            checkingAccount: '',
            correspondentAccount: '',
            notes: '',
          },
        ]
      : [];

    const sites = form.firstSiteName.trim()
      ? [
          {
            id: generateId('site'),
            name: form.firstSiteName.trim(),
            legalEntityId: legalEntities[0]?.id || '',
            address: '',
            declarationNumber: '',
            nashDomUrl: '',
            objectType: 'Жилой комплекс' as const,
            stage: 'Проектирование' as const,
            totalAreaSqm: 0,
            plannedCompletion: '',
            workScopeNotes: '',
          },
        ]
      : [];

    const created: Developer = addDeveloper({
      brandName: form.brandName.trim(),
      city: form.city.trim() || 'Новосибирск',
      source: form.source,
      sourceUrl: form.sourceUrl.trim(),
      website: form.website.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      status: form.status,
      notes: form.notes.trim(),
      legalEntities,
      contacts: [],
      sites,
    });

    setForm({
      brandName: '',
      city: 'Новосибирск',
      source: '2ГИС',
      sourceUrl: '',
      website: '',
      phone: '',
      email: '',
      status: 'Новый',
      notes: '',
      headEntityName: '',
      headEntityRole: 'Головная компания',
      headEntityInn: '',
      firstSiteName: '',
    });
    setCreateOpen(false);
    onSelectDeveloper(created.id);
  };

  if (selectedDeveloper) {
    return (
      <DeveloperDetail
        developer={selectedDeveloper}
        onBack={() => onSelectDeveloper(null)}
        onOpenDealInFunnel={onOpenDealInFunnel}
        onCreateDealForSite={onCreateDealForSite}
        onCreateEstimateForSite={onCreateEstimateForSite}
        onOpenProject={onOpenProject}
      />
    );
  }

  const statusTextClass = (st: DeveloperStatus) => {
    switch (st) {
      case 'Партнер':
        return 'text-emerald-700 font-semibold';
      case 'В работе':
        return 'text-blue-700 font-semibold';
      case 'Сбор данных':
        return 'text-amber-700 font-medium';
      case 'Архив':
        return 'text-slate-400';
      default:
        return 'text-slate-700 font-medium';
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip — flat single-elevation bar with hairline dividers */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Заказчики-девелоперы</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {data.developers.length}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            В работе и партнерах:{' '}
            {data.developers.filter((d) => d.status === 'В работе' || d.status === 'Партнер').length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Юрлица и СЗ в базе</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {totals.legalEntities}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Спецзастройщиков (СЗ): {totals.szCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Контакты сотрудников</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {totals.contacts}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Выявлено ЛПР: {totals.lprCount}</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500">Стройплощадки (ЖК)</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {totals.sites}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
            {formatNumber(totals.totalSqm)} м² всего
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[260px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по бренду, ИНН, СЗ, ФИО или названию ЖК..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Developers Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredDevelopers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Заказчики не найдены</h3>
            <p className="text-xs text-slate-500 mt-1">
              Измените параметры поиска или внесите нового застройщика из 2ГИС / наш.дом.рф.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" />
              Добавить застройщика
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Девелопер / Бренд</th>
                  <th className="py-3 px-4">Юрлица и СЗ</th>
                  <th className="py-3 px-4">Штат / ЛПР</th>
                  <th className="py-3 px-4">Объекты ЖК</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-5 text-right">Портфель сделок</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredDevelopers.map((dev) => {
                  const devDeals = data.deals.filter(
                    (d) => d.developerId === dev.id && d.stage !== 'lost'
                  );
                  const dealsSum = devDeals.reduce((acc, d) => acc + d.estimatedBudget, 0);
                  const head =
                    dev.legalEntities.find((l) => l.role === 'Головная компания') ||
                    dev.legalEntities[0];
                  const szCount = dev.legalEntities.filter(
                    (l) => l.role === 'Спецзастройщик (СЗ)'
                  ).length;
                  const lprCount = dev.contacts.filter((c) => c.isDecisionMaker).length;

                  return (
                    <tr
                      key={dev.id}
                      onClick={() => onSelectDeveloper(dev.id)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors flex items-center gap-1.5">
                          <span>{dev.brandName}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600" />
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {dev.city} · {dev.source}
                          {dev.phone ? ` · ${dev.phone}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="text-xs font-medium text-slate-800 max-w-xs truncate">
                          {head ? head.shortName : 'Юрлицо не заполнено'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {head?.inn ? `ИНН ${head.inn}` : 'Без ИНН'} · всего{' '}
                          {dev.legalEntities.length} ({szCount} СЗ)
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs">
                        <div className="font-mono tabular-nums text-slate-900 font-medium">
                          {dev.contacts.length} чел.
                        </div>
                        <div className="text-slate-500 mt-0.5">ЛПР: {lprCount}</div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs">
                        <div className="font-mono tabular-nums text-slate-900 font-medium">
                          {dev.sites.length} площадок
                        </div>
                        <div className="text-slate-500 mt-0.5 truncate max-w-[200px]">
                          {dev.sites[0]?.name || 'Объекты не внесены'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs">
                        <span className={statusTextClass(dev.status)}>{dev.status}</span>
                      </td>

                      <td className="py-3.5 px-5 align-top text-right">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {dealsSum > 0 ? formatCompactRub(dealsSum) : '—'}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {devDeals.length > 0 ? `Сделок: ${devDeals.length}` : 'Нет сделок'}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Developer Modal (Quick 2GIS / Developer intake) */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новый заказчик-девелопер"
        subtitle="Внесите базовые данные из 2ГИС или сайта застройщика. Дополнительные СЗ, штат и ЖК можно добавлять без ограничений внутри карточки."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateDeveloper} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Название бренда / девелопера *
              </label>
              <input
                required
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                placeholder="Например: Брусника, СМСС, Энергомонтаж"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Город *</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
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
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Телефон из 2ГИС / сайта
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+7 (383) 000-00-00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Сайт</label>
              <input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="tender@developer.ru"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="text-xs font-semibold text-slate-700">
              Быстрый ввод первого юрлица и объекта (необязательно)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-600 mb-1">
                  Головная компания или СЗ
                </label>
                <input
                  value={form.headEntityName}
                  onChange={(e) => setForm({ ...form, headEntityName: e.target.value })}
                  placeholder="ООО «СЗ «...»"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">ИНН</label>
                <input
                  value={form.headEntityInn}
                  onChange={(e) => setForm({ ...form, headEntityInn: e.target.value })}
                  placeholder="5400000000"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Первый строящийся объект / ЖК
              </label>
              <input
                value={form.firstSiteName}
                onChange={(e) => setForm({ ...form, firstSiteName: e.target.value })}
                placeholder="ЖК «...»"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Комментарий по застройщику
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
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
              Создать карточку
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
