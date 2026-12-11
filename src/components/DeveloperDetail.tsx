import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calculator,
  Edit3,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  Developer,
  DeveloperContact,
  DeveloperSite,
  DeveloperSource,
  DeveloperStatus,
  LegalEntity,
  LegalEntityRole,
  SiteConstructionStage,
  SiteObjectType,
  TaxSystem,
} from '../types';
import { DEAL_STAGES, formatCompactRub, formatDateRu, formatNumber } from '../utils/format';
import { ConfirmDialog, Modal } from './Modal';

interface DeveloperDetailProps {
  developer: Developer;
  onBack: () => void;
  onOpenDealInFunnel: (dealId: string) => void;
  onCreateDealForSite: (developerId: string, legalEntityId: string, siteId: string) => void;
  onCreateEstimateForSite: (developerId: string, legalEntityId: string, siteId: string) => void;
  onOpenProject: (projectId: string) => void;
}

type DetailTab = 'entities' | 'contacts' | 'sites' | 'activity';

const DEV_STATUSES: DeveloperStatus[] = [
  'Новый',
  'Сбор данных',
  'В работе',
  'Партнер',
  'Архив',
];

const DEV_SOURCES: DeveloperSource[] = [
  '2ГИС',
  'наш.дом.рф',
  'Сайт застройщика',
  'Тендерная площадка',
  'Рекомендация',
  'Другое',
];

const ENTITY_ROLES: LegalEntityRole[] = [
  'Головная компания',
  'Спецзастройщик (СЗ)',
  'Аффилированное юрлицо',
];

const TAX_SYSTEMS: TaxSystem[] = ['ОСНО (с НДС 20%)', 'УСН 6%', 'УСН 15%'];

const OBJECT_TYPES: SiteObjectType[] = [
  'Жилой комплекс',
  'Коммерческая недвижимость',
  'Соцобъект',
  'Паркинг',
  'Промышленный объект',
];

const SITE_STAGES: SiteConstructionStage[] = [
  'Проектирование',
  'Котлован и фундамент',
  'Монолитный каркас',
  'Кладка и фасады',
  'Инженерные сети',
  'Отделка и благоустройство',
  'Ввод в эксплуатацию',
];

const emptyEntity = (): Omit<LegalEntity, 'id'> => ({
  role: 'Спецзастройщик (СЗ)',
  shortName: '',
  fullName: '',
  inn: '',
  kpp: '',
  ogrn: '',
  legalAddress: '',
  actualAddress: '',
  founders: '',
  taxSystem: 'ОСНО (с НДС 20%)',
  bankName: '',
  bik: '',
  checkingAccount: '',
  correspondentAccount: '',
  notes: '',
});

const emptyContact = (defaultPos: string): Omit<DeveloperContact, 'id'> => ({
  fullName: '',
  position: defaultPos,
  legalEntityId: '',
  siteId: '',
  phone: '',
  email: '',
  messenger: '',
  isDecisionMaker: false,
  notes: '',
});

const emptySite = (defaultEntityId: string): Omit<DeveloperSite, 'id'> => ({
  name: '',
  legalEntityId: defaultEntityId,
  address: '',
  declarationNumber: '',
  nashDomUrl: '',
  objectType: 'Жилой комплекс',
  stage: 'Монолитный каркас',
  totalAreaSqm: 0,
  plannedCompletion: '',
  workScopeNotes: '',
});

export const DeveloperDetail: React.FC<DeveloperDetailProps> = ({
  developer,
  onBack,
  onOpenDealInFunnel,
  onCreateDealForSite,
  onCreateEstimateForSite,
  onOpenProject,
}) => {
  const {
    data,
    updateDeveloper,
    deleteDeveloper,
    addLegalEntity,
    updateLegalEntity,
    deleteLegalEntity,
    addContact,
    updateContact,
    deleteContact,
    addSite,
    updateSite,
    deleteSite,
    addPosition,
  } = useApp();

  const [tab, setTab] = useState<DetailTab>('entities');
  const [contactEntityFilter, setContactEntityFilter] = useState<string>('all');

  // Modals state
  const [editDevOpen, setEditDevOpen] = useState(false);
  const [devForm, setDevForm] = useState({
    brandName: developer.brandName,
    city: developer.city,
    source: developer.source,
    sourceUrl: developer.sourceUrl,
    website: developer.website,
    phone: developer.phone,
    email: developer.email,
    status: developer.status,
    notes: developer.notes,
  });

  const [entityModalOpen, setEntityModalOpen] = useState(false);
  const [editingEntityId, setEditingEntityId] = useState<string | null>(null);
  const [entityForm, setEntityForm] = useState<Omit<LegalEntity, 'id'>>(emptyEntity());

  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactForm, setContactForm] = useState<Omit<DeveloperContact, 'id'>>(
    emptyContact(data.positions[0] || 'Генеральный директор')
  );
  const [customPosInput, setCustomPosInput] = useState('');
  const [showCustomPos, setShowCustomPos] = useState(false);

  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteForm, setSiteForm] = useState<Omit<DeveloperSite, 'id'>>(emptySite(''));

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  const entityMap = useMemo(() => {
    const m = new Map<string, LegalEntity>();
    developer.legalEntities.forEach((le) => m.set(le.id, le));
    return m;
  }, [developer.legalEntities]);

  const siteMap = useMemo(() => {
    const m = new Map<string, DeveloperSite>();
    developer.sites.forEach((s) => m.set(s.id, s));
    return m;
  }, [developer.sites]);

  const developerDeals = useMemo(
    () => data.deals.filter((d) => d.developerId === developer.id),
    [data.deals, developer.id]
  );

  const developerProjects = useMemo(
    () => data.projects.filter((p) => p.developerId === developer.id),
    [data.projects, developer.id]
  );

  const filteredContacts = useMemo(() => {
    if (contactEntityFilter === 'all') return developer.contacts;
    if (contactEntityFilter === 'lpr') return developer.contacts.filter((c) => c.isDecisionMaker);
    return developer.contacts.filter((c) => c.legalEntityId === contactEntityFilter);
  }, [developer.contacts, contactEntityFilter]);

  const totalArea = useMemo(
    () => developer.sites.reduce((acc, s) => acc + (s.totalAreaSqm || 0), 0),
    [developer.sites]
  );

  const openEditDev = () => {
    setDevForm({
      brandName: developer.brandName,
      city: developer.city,
      source: developer.source,
      sourceUrl: developer.sourceUrl,
      website: developer.website,
      phone: developer.phone,
      email: developer.email,
      status: developer.status,
      notes: developer.notes,
    });
    setEditDevOpen(true);
  };

  const handleSaveDev = (e: React.FormEvent) => {
    e.preventDefault();
    if (!devForm.brandName.trim()) return;
    updateDeveloper(developer.id, devForm);
    setEditDevOpen(false);
  };

  const openNewEntity = () => {
    setEditingEntityId(null);
    setEntityForm({
      ...emptyEntity(),
      role: developer.legalEntities.length === 0 ? 'Головная компания' : 'Спецзастройщик (СЗ)',
    });
    setEntityModalOpen(true);
  };

  const openEditEntity = (le: LegalEntity) => {
    setEditingEntityId(le.id);
    const { id: _id, ...rest } = le;
    setEntityForm(rest);
    setEntityModalOpen(true);
  };

  const handleSaveEntity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityForm.shortName.trim()) return;
    const payload = {
      ...entityForm,
      fullName: entityForm.fullName.trim() || entityForm.shortName.trim(),
    };
    if (editingEntityId) {
      updateLegalEntity(developer.id, editingEntityId, payload);
    } else {
      addLegalEntity(developer.id, payload);
    }
    setEntityModalOpen(false);
  };

  const openNewContact = () => {
    setEditingContactId(null);
    setShowCustomPos(false);
    setCustomPosInput('');
    setContactForm({
      ...emptyContact(data.positions[0] || 'Генеральный директор'),
      legalEntityId: developer.legalEntities[0]?.id || '',
    });
    setContactModalOpen(true);
  };

  const openEditContact = (cnt: DeveloperContact) => {
    setEditingContactId(cnt.id);
    setShowCustomPos(false);
    setCustomPosInput('');
    const { id: _id, ...rest } = cnt;
    setContactForm(rest);
    setContactModalOpen(true);
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.fullName.trim()) return;
    const finalPosition =
      showCustomPos && customPosInput.trim() ? customPosInput.trim() : contactForm.position;
    if (showCustomPos && customPosInput.trim()) {
      addPosition(customPosInput.trim());
    }
    const payload = { ...contactForm, position: finalPosition };
    if (editingContactId) {
      updateContact(developer.id, editingContactId, payload);
    } else {
      addContact(developer.id, payload);
    }
    setContactModalOpen(false);
  };

  const openNewSite = () => {
    setEditingSiteId(null);
    const defaultSz =
      developer.legalEntities.find((le) => le.role === 'Спецзастройщик (СЗ)')?.id ||
      developer.legalEntities[0]?.id ||
      '';
    setSiteForm(emptySite(defaultSz));
    setSiteModalOpen(true);
  };

  const openEditSite = (site: DeveloperSite) => {
    setEditingSiteId(site.id);
    const { id: _id, ...rest } = site;
    setSiteForm(rest);
    setSiteModalOpen(true);
  };

  const handleSaveSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteForm.name.trim()) return;
    if (editingSiteId) {
      updateSite(developer.id, editingSiteId, siteForm);
    } else {
      addSite(developer.id, siteForm);
    }
    setSiteModalOpen(false);
  };

  const statusColor = (status: DeveloperStatus) => {
    switch (status) {
      case 'Партнер':
        return 'text-emerald-700';
      case 'В работе':
        return 'text-blue-700';
      case 'Сбор данных':
        return 'text-amber-700';
      case 'Архив':
        return 'text-slate-400';
      default:
        return 'text-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Back & Main Header Card */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              Все заказчики
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <h1 className="text-lg font-bold text-slate-900 truncate">{developer.brandName}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Статус заказчика"
              value={developer.status}
              onChange={(e) =>
                updateDeveloper(developer.id, { status: e.target.value as DeveloperStatus })
              }
              className={`text-sm font-medium bg-white border border-slate-200 rounded-md px-3 py-1.5 focus:outline-none focus:border-blue-600 ${statusColor(developer.status)}`}
            >
              {DEV_STATUSES.map((st) => (
                <option key={st} value={st} className="text-slate-900">
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={openEditDev}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Редактировать
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmAction({
                  title: 'Удалить карточку заказчика?',
                  description: `Девелопер «${developer.brandName}», все его юрлица (${developer.legalEntities.length}), контакты (${developer.contacts.length}) и площадки (${developer.sites.length}) будут удалены из базы.`,
                  onConfirm: () => {
                    deleteDeveloper(developer.id);
                    onBack();
                  },
                })
              }
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
              aria-label="Удалить заказчика"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Metadata Strip */}
        <div className="px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <span className="font-medium text-slate-900">{developer.city}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>Источник: {developer.source}</span>
              {developer.phone && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-slate-800">{developer.phone}</span>
                </>
              )}
              {developer.email && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>{developer.email}</span>
                </>
              )}
            </div>
            {developer.notes && (
              <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">{developer.notes}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              {developer.website && (
                <a
                  href={
                    developer.website.startsWith('http')
                      ? developer.website
                      : `https://${developer.website}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                >
                  Сайт застройщика
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {developer.sourceUrl && (
                <a
                  href={
                    developer.sourceUrl.startsWith('http')
                      ? developer.sourceUrl
                      : `https://${developer.sourceUrl}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 hover:underline font-medium"
                >
                  Карточка в {developer.source}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <span className="text-slate-400 tabular-nums">
                Добавлен {formatDateRu(developer.createdAt)}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-3 gap-4 lg:border-l lg:border-slate-100 lg:pl-6">
            <div>
              <div className="text-xs text-slate-500">Юрлица / СЗ</div>
              <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {developer.legalEntities.length}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {developer.legalEntities.filter((l) => l.role === 'Спецзастройщик (СЗ)').length} СЗ
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Сотрудники</div>
              <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {developer.contacts.length}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {developer.contacts.filter((c) => c.isDecisionMaker).length} ЛПР
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Площадки ЖК</div>
              <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {developer.sites.length}
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                {formatNumber(totalArea)} м²
              </div>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-6 border-t border-slate-200 flex items-center gap-6 overflow-x-auto">
          {(
            [
              {
                id: 'entities',
                label: `Юрлица и СЗ (${developer.legalEntities.length})`,
              },
              {
                id: 'contacts',
                label: `Штат и контакты (${developer.contacts.length})`,
              },
              {
                id: 'sites',
                label: `Объекты / ЖК (${developer.sites.length})`,
              },
              {
                id: 'activity',
                label: `Сделки и проекты (${developerDeals.length + developerProjects.length})`,
              },
            ] as { id: DetailTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: LEGAL ENTITIES & SZ */}
      {tab === 'entities' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Структура юридических лиц (головная и аффилированные СЗ)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Добавляйте неограниченное количество спецзастройщиков и реквизитов для договоров и
                актов КС-2
              </p>
            </div>
            <button
              type="button"
              onClick={openNewEntity}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Добавить юрлицо / СЗ
            </button>
          </div>

          {developer.legalEntities.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-900">Юридические лица не внесены</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Внесите головную компанию и все аффилированные СЗ с ИНН, КПП, ОГРН и банковскими
                реквизитами.
              </p>
              <button
                type="button"
                onClick={openNewEntity}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
              >
                <Plus className="w-4 h-4" />
                Добавить головную компанию
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {developer.legalEntities.map((le) => {
                const linkedSites = developer.sites.filter((s) => s.legalEntityId === le.id);
                const linkedContacts = developer.contacts.filter((c) => c.legalEntityId === le.id);
                return (
                  <div
                    key={le.id}
                    className="bg-white border border-slate-200 rounded-lg overflow-hidden"
                  >
                    <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span
                            className={
                              le.role === 'Головная компания'
                                ? 'font-semibold text-blue-700'
                                : 'font-medium text-slate-700'
                            }
                          >
                            {le.role}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{le.taxSystem}</span>
                          <span aria-hidden="true">·</span>
                          <span>Площадок: {linkedSites.length}</span>
                          <span aria-hidden="true">·</span>
                          <span>Сотрудников: {linkedContacts.length}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-1">
                          {le.shortName}
                        </h3>
                        {le.fullName && le.fullName !== le.shortName && (
                          <p className="text-xs text-slate-500 mt-0.5">{le.fullName}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditEntity(le)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                        >
                          Изменить реквизиты
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Удалить юридическое лицо?',
                              description: `Юрлицо «${le.shortName}» будет удалено. Привязанные сотрудники и площадки останутся в карточке девелопера без привязки к СЗ.`,
                              onConfirm: () => deleteLegalEntity(developer.id, le.id),
                            })
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                          aria-label="Удалить юрлицо"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                      <div className="space-y-2">
                        <div>
                          <div className="text-xs text-slate-500">ИНН / КПП / ОГРН</div>
                          <div className="font-mono tabular-nums text-slate-900 mt-0.5 text-xs">
                            ИНН {le.inn || '—'} · КПП {le.kpp || '—'} · ОГРН {le.ogrn || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Учредители / бенефициары</div>
                          <div className="text-slate-800 mt-0.5 text-xs leading-relaxed">
                            {le.founders || 'Не указаны'}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div>
                          <div className="text-xs text-slate-500">Юридический адрес</div>
                          <div className="text-slate-800 mt-0.5 text-xs leading-relaxed">
                            {le.legalAddress || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Фактический адрес / штаб</div>
                          <div className="text-slate-800 mt-0.5 text-xs leading-relaxed">
                            {le.actualAddress || '—'}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div>
                          <div className="text-xs text-slate-500">Банк и БИК</div>
                          <div className="text-slate-800 mt-0.5 text-xs">
                            {le.bankName || '—'}{' '}
                            {le.bik ? (
                              <span className="font-mono tabular-nums text-slate-500">
                                (БИК {le.bik})
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Расчетный / корр. счет</div>
                          <div className="font-mono tabular-nums text-slate-800 mt-0.5 text-xs">
                            Р/с {le.checkingAccount || '—'}
                          </div>
                          {le.correspondentAccount && (
                            <div className="font-mono tabular-nums text-slate-500 text-xs">
                              К/с {le.correspondentAccount}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {(le.notes || linkedSites.length > 0) && (
                      <div className="px-6 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <div>
                          {linkedSites.length > 0 ? (
                            <span>
                              Строит объекты:{' '}
                              <span className="font-medium text-slate-900">
                                {linkedSites.map((s) => s.name).join('; ')}
                              </span>
                            </span>
                          ) : (
                            <span>Объекты пока не привязаны</span>
                          )}
                        </div>
                        {le.notes && <div className="text-slate-500">{le.notes}</div>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONTACTS & STAFF */}
      {tab === 'contacts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Штат сотрудников и контактные лица
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Выбирайте должности из справочника или добавляйте новые прямо в карточке
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <select
                aria-label="Фильтр по юрлицу"
                value={contactEntityFilter}
                onChange={(e) => setContactEntityFilter(e.target.value)}
                className="text-xs bg-white border border-slate-200 rounded-md px-3 py-2 text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="all">Все сотрудники ({developer.contacts.length})</option>
                <option value="lpr">
                  Только ЛПР ({developer.contacts.filter((c) => c.isDecisionMaker).length})
                </option>
                {developer.legalEntities.map((le) => (
                  <option key={le.id} value={le.id}>
                    {le.shortName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={openNewContact}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Добавить сотрудника
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {filteredContacts.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <h3 className="text-sm font-semibold text-slate-900">Сотрудники не найдены</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Добавьте генерального директора, главного инженера, инженера ПТО, снабженца или
                  бухгалтера.
                </p>
                <button
                  type="button"
                  onClick={openNewContact}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Добавить первого сотрудника
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Должность и ФИО</th>
                      <th className="py-3 px-4">Юрлицо / Объект ЖК</th>
                      <th className="py-3 px-4">Телефон и связь</th>
                      <th className="py-3 px-4">Комментарий</th>
                      <th className="py-3 px-5 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredContacts.map((cnt) => {
                      const le = entityMap.get(cnt.legalEntityId);
                      const site = siteMap.get(cnt.siteId);
                      return (
                        <tr key={cnt.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-5 align-top">
                            <div className="font-semibold text-slate-900">{cnt.fullName}</div>
                            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                              <span>{cnt.position}</span>
                              {cnt.isDecisionMaker && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-blue-700">ЛПР</span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-top text-xs">
                            <div className="text-slate-800 font-medium">
                              {le ? le.shortName : 'Весь холдинг / бренд'}
                            </div>
                            {site && <div className="text-slate-500 mt-0.5">{site.name}</div>}
                          </td>
                          <td className="py-3.5 px-4 align-top text-xs space-y-0.5">
                            <div className="font-mono tabular-nums text-slate-900">
                              {cnt.phone || '—'}
                            </div>
                            {cnt.email && <div className="text-slate-600">{cnt.email}</div>}
                            {cnt.messenger && (
                              <div className="text-slate-500">{cnt.messenger}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top text-xs text-slate-600 max-w-xs">
                            {cnt.notes || '—'}
                          </td>
                          <td className="py-3.5 px-5 align-top text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditContact(cnt)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                            >
                              Изменить
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Удалить контакт?',
                                  description: `Сотрудник «${cnt.fullName}» (${cnt.position}) будет удален из карточки заказчика.`,
                                  onConfirm: () => deleteContact(developer.id, cnt.id),
                                })
                              }
                              className="p-1.5 ml-1 text-slate-400 hover:text-rose-600 rounded transition-colors align-middle"
                              aria-label="Удалить сотрудника"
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

      {/* TAB 3: CONSTRUCTION SITES / ЖК */}
      {tab === 'sites' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Строительные площадки и ЖК девелопера
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Привязка каждого объекта к конкретному спецзастройщику (СЗ), проектным декларациям
                и перевод в сделку или смету
              </p>
            </div>
            <button
              type="button"
              onClick={openNewSite}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Добавить объект / ЖК
            </button>
          </div>

          {developer.sites.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
              <h3 className="text-sm font-semibold text-slate-900">Строительные площадки не внесены</h3>
              <p className="text-xs text-slate-500 mt-1">
                Добавьте строящиеся ЖК или коммерческие объекты с привязкой к СЗ и проектной
                декларации.
              </p>
              <button
                type="button"
                onClick={openNewSite}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
              >
                <Plus className="w-4 h-4" />
                Добавить площадку
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {developer.sites.map((site) => {
                const sz = entityMap.get(site.legalEntityId);
                return (
                  <div key={site.id} className="p-6 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{site.objectType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-800">{site.stage}</span>
                          {site.declarationNumber && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                ПД № {site.declarationNumber}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-1">{site.name}</h3>
                        <div className="text-xs text-slate-600 mt-1">
                          Застройщик (СЗ):{' '}
                          <span className="font-medium text-slate-900">
                            {sz ? `${sz.shortName} (ИНН ${sz.inn || '—'})` : 'Не привязан к СЗ'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onCreateDealForSite(developer.id, site.legalEntityId, site.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          В воронку продаж
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateEstimateForSite(developer.id, site.legalEntityId, site.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                        >
                          <Calculator className="w-3.5 h-3.5" />
                          Рассчитать смету
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditSite(site)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          Изменить
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Удалить площадку?',
                              description: `Объект «${site.name}» будет удален из карточки девелопера.`,
                              onConfirm: () => deleteSite(developer.id, site.id),
                            })
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                          aria-label="Удалить объект"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2 text-xs">
                      <div>
                        <span className="text-slate-400 block">Адрес площадки</span>
                        <span className="text-slate-800">{site.address || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Общая площадь</span>
                        <span className="font-mono tabular-nums text-slate-900 font-medium">
                          {site.totalAreaSqm ? `${formatNumber(site.totalAreaSqm)} м²` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Плановый ввод</span>
                        <span className="font-mono tabular-nums text-slate-800">
                          {formatDateRu(site.plannedCompletion)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Потенциал СМР</span>
                        <span className="text-slate-700">{site.workScopeNotes || '—'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DEALS & PROJECTS */}
      {tab === 'activity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Сделки в воронке ({developerDeals.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  onCreateDealForSite(
                    developer.id,
                    developer.legalEntities[0]?.id || '',
                    developer.sites[0]?.id || ''
                  )
                }
                className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                + Новая сделка
              </button>
            </div>
            {developerDeals.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                По этому заказчику пока нет сделок в воронке продаж.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {developerDeals.map((deal) => {
                  const stageMeta = DEAL_STAGES.find((s) => s.id === deal.stage);
                  return (
                    <button
                      key={deal.id}
                      type="button"
                      onClick={() => onOpenDealInFunnel(deal.id)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {deal.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                          <span className={`font-medium ${stageMeta?.accentText || ''}`}>
                            {stageMeta?.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{deal.workPackage}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                          {formatCompactRub(deal.estimatedBudget)}
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {deal.probability}%
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Проекты в производстве ({developerProjects.length})
              </h3>
            </div>
            {developerProjects.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                Активных проектов в ERP по этому заказчику пока нет.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {developerProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-mono tabular-nums text-slate-500">
                        {proj.code} · Договор {proj.contractNumber}
                      </div>
                      <div className="text-sm font-medium text-slate-900 mt-0.5 truncate">
                        {proj.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Статус: {proj.status} · ПТО: {proj.ptoEngineer}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        {formatCompactRub(proj.contractAmount)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Edit Developer */}
      <Modal
        open={editDevOpen}
        onClose={() => setEditDevOpen(false)}
        title="Редактировать карточку девелопера"
      >
        <form onSubmit={handleSaveDev} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Название бренда / девелопера *
              </label>
              <input
                required
                value={devForm.brandName}
                onChange={(e) => setDevForm({ ...devForm, brandName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Город / регион</label>
              <input
                value={devForm.city}
                onChange={(e) => setDevForm({ ...devForm, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Источник</label>
              <select
                value={devForm.source}
                onChange={(e) =>
                  setDevForm({ ...devForm, source: e.target.value as DeveloperSource })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {DEV_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Статус</label>
              <select
                value={devForm.status}
                onChange={(e) =>
                  setDevForm({ ...devForm, status: e.target.value as DeveloperStatus })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {DEV_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Общий телефон
              </label>
              <input
                value={devForm.phone}
                onChange={(e) => setDevForm({ ...devForm, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                value={devForm.email}
                onChange={(e) => setDevForm({ ...devForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Сайт</label>
              <input
                value={devForm.website}
                onChange={(e) => setDevForm({ ...devForm, website: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ссылка на 2ГИС / наш.дом.рф
              </label>
              <input
                value={devForm.sourceUrl}
                onChange={(e) => setDevForm({ ...devForm, sourceUrl: e.target.value })}
                placeholder="https://2gis.ru/..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Заметки менеджера
            </label>
            <textarea
              rows={3}
              value={devForm.notes}
              onChange={(e) => setDevForm({ ...devForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditDevOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Сохранить
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit Legal Entity */}
      <Modal
        open={entityModalOpen}
        onClose={() => setEntityModalOpen(false)}
        title={
          editingEntityId
            ? 'Редактировать юридическое лицо'
            : 'Добавить юридическое лицо / Спецзастройщик (СЗ)'
        }
        subtitle={`Девелопер: ${developer.brandName}`}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveEntity} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Роль в структуре *
              </label>
              <select
                value={entityForm.role}
                onChange={(e) =>
                  setEntityForm({ ...entityForm, role: e.target.value as LegalEntityRole })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {ENTITY_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Система налогообложения
              </label>
              <select
                value={entityForm.taxSystem}
                onChange={(e) =>
                  setEntityForm({ ...entityForm, taxSystem: e.target.value as TaxSystem })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {TAX_SYSTEMS.map((tx) => (
                  <option key={tx} value={tx}>
                    {tx}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Краткое наименование (например, ООО «СЗ «Европейский берег») *
              </label>
              <input
                required
                value={entityForm.shortName}
                onChange={(e) => setEntityForm({ ...entityForm, shortName: e.target.value })}
                placeholder="ООО «СЗ «...»"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Полное наименование для договоров и актов
              </label>
              <input
                value={entityForm.fullName}
                onChange={(e) => setEntityForm({ ...entityForm, fullName: e.target.value })}
                placeholder="Общество с ограниченной ответственностью «Специализированный застройщик ...»"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ИНН</label>
              <input
                value={entityForm.inn}
                onChange={(e) => setEntityForm({ ...entityForm, inn: e.target.value })}
                placeholder="5405981245"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">КПП</label>
              <input
                value={entityForm.kpp}
                onChange={(e) => setEntityForm({ ...entityForm, kpp: e.target.value })}
                placeholder="540501001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ОГРН</label>
              <input
                value={entityForm.ogrn}
                onChange={(e) => setEntityForm({ ...entityForm, ogrn: e.target.value })}
                placeholder="1165476145210"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Юридический адрес
              </label>
              <input
                value={entityForm.legalAddress}
                onChange={(e) => setEntityForm({ ...entityForm, legalAddress: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Фактический адрес / штаб стройки
              </label>
              <input
                value={entityForm.actualAddress}
                onChange={(e) => setEntityForm({ ...entityForm, actualAddress: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Учредители и доли собственности
            </label>
            <input
              value={entityForm.founders}
              onChange={(e) => setEntityForm({ ...entityForm, founders: e.target.value })}
              placeholder="Иванов И.И. (60%), Петров П.П. (40%)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-700 mb-3">Банковские реквизиты</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Банк</label>
                <input
                  value={entityForm.bankName}
                  onChange={(e) => setEntityForm({ ...entityForm, bankName: e.target.value })}
                  placeholder="ПАО Сбербанк / Банк ДОМ.РФ"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">БИК</label>
                <input
                  value={entityForm.bik}
                  onChange={(e) => setEntityForm({ ...entityForm, bik: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Расчетный счет (Р/с)
                </label>
                <input
                  value={entityForm.checkingAccount}
                  onChange={(e) =>
                    setEntityForm({ ...entityForm, checkingAccount: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Корреспондентский счет (К/с)
                </label>
                <input
                  value={entityForm.correspondentAccount}
                  onChange={(e) =>
                    setEntityForm({ ...entityForm, correspondentAccount: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Примечание</label>
            <textarea
              rows={2}
              value={entityForm.notes}
              onChange={(e) => setEntityForm({ ...entityForm, notes: e.target.value })}
              placeholder="Условия оплаты, эскроу-банк, требования к ЭДО..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEntityModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              {editingEntityId ? 'Сохранить изменения' : 'Добавить юрлицо'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit Contact */}
      <Modal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        title={editingContactId ? 'Редактировать сотрудника' : 'Добавить сотрудника в штат клиента'}
        subtitle={`Девелопер: ${developer.brandName}`}
      >
        <form onSubmit={handleSaveContact} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">
                Должность (из справочника) *
              </label>
              <button
                type="button"
                onClick={() => setShowCustomPos((v) => !v)}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                {showCustomPos ? 'Выбрать из списка' : '+ Своя должность'}
              </button>
            </div>
            {showCustomPos ? (
              <input
                required
                value={customPosInput}
                onChange={(e) => setCustomPosInput(e.target.value)}
                placeholder="Например: Ведущий инженер-сметчик"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            ) : (
              <select
                value={contactForm.position}
                onChange={(e) => setContactForm({ ...contactForm, position: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {data.positions.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ФИО сотрудника *
            </label>
            <input
              required
              value={contactForm.fullName}
              onChange={(e) => setContactForm({ ...contactForm, fullName: e.target.value })}
              placeholder="Иванов Сергей Петрович"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Привязка к юрлицу / СЗ
              </label>
              <select
                value={contactForm.legalEntityId}
                onChange={(e) => setContactForm({ ...contactForm, legalEntityId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Весь холдинг / бренд</option>
                {developer.legalEntities.map((le) => (
                  <option key={le.id} value={le.id}>
                    {le.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Привязка к объекту / ЖК
              </label>
              <select
                value={contactForm.siteId}
                onChange={(e) => setContactForm({ ...contactForm, siteId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не привязан к конкретному ЖК</option>
                {developer.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Телефон</label>
              <input
                value={contactForm.phone}
                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                placeholder="+7 (913) 000-00-00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                placeholder="name@company.ru"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Мессенджер</label>
              <input
                value={contactForm.messenger}
                onChange={(e) => setContactForm({ ...contactForm, messenger: e.target.value })}
                placeholder="Telegram / WhatsApp"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={contactForm.isDecisionMaker}
              onChange={(e) =>
                setContactForm({ ...contactForm, isDecisionMaker: e.target.checked })
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-sm text-slate-800">
              Лицо, принимающее решение (ЛПР по выбору подрядчика)
            </span>
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Комментарий</label>
            <textarea
              rows={2}
              value={contactForm.notes}
              onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })}
              placeholder="Зона ответственности, за что отвечает, удобное время для звонка..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setContactModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              {editingContactId ? 'Сохранить' : 'Добавить сотрудника'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit Site */}
      <Modal
        open={siteModalOpen}
        onClose={() => setSiteModalOpen(false)}
        title={editingSiteId ? 'Редактировать объект / ЖК' : 'Добавить строительную площадку / ЖК'}
        subtitle={`Девелопер: ${developer.brandName}`}
      >
        <form onSubmit={handleSaveSite} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Название ЖК / объекта *
            </label>
            <input
              required
              value={siteForm.name}
              onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })}
              placeholder="ЖК «Европейский берег» — Дом №45"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Спецзастройщик (СЗ) по проектной декларации
              </label>
              <select
                value={siteForm.legalEntityId}
                onChange={(e) => setSiteForm({ ...siteForm, legalEntityId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Не выбран</option>
                {developer.legalEntities.map((le) => (
                  <option key={le.id} value={le.id}>
                    {le.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Тип объекта</label>
              <select
                value={siteForm.objectType}
                onChange={(e) =>
                  setSiteForm({ ...siteForm, objectType: e.target.value as SiteObjectType })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {OBJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Текущая стадия строительства
              </label>
              <select
                value={siteForm.stage}
                onChange={(e) =>
                  setSiteForm({ ...siteForm, stage: e.target.value as SiteConstructionStage })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
              >
                {SITE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                № проектной декларации
              </label>
              <input
                value={siteForm.declarationNumber}
                onChange={(e) => setSiteForm({ ...siteForm, declarationNumber: e.target.value })}
                placeholder="54-001482 от 14.03.2026"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Адрес стройплощадки
            </label>
            <input
              value={siteForm.address}
              onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Общая площадь (м²)
              </label>
              <input
                type="number"
                min={0}
                value={siteForm.totalAreaSqm || ''}
                onChange={(e) =>
                  setSiteForm({ ...siteForm, totalAreaSqm: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Плановый срок сдачи
              </label>
              <input
                type="date"
                value={siteForm.plannedCompletion}
                onChange={(e) => setSiteForm({ ...siteForm, plannedCompletion: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Потенциальные объемы работ (наш профиль СМР)
            </label>
            <textarea
              rows={2}
              value={siteForm.workScopeNotes}
              onChange={(e) => setSiteForm({ ...siteForm, workScopeNotes: e.target.value })}
              placeholder="Монолит, кладка, фасад, кровля, отделка МОП, инженерка..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSiteModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              {editingSiteId ? 'Сохранить' : 'Добавить площадку'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => confirmAction?.onConfirm()}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
      />
    </div>
  );
};
