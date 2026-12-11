export type NavSection =
  | 'developers'
  | 'funnel'
  | 'projects'
  | 'estimates'
  | 'supply'
  | 'directories';

export type DeveloperSource =
  | '2ГИС'
  | 'наш.дом.рф'
  | 'Сайт застройщика'
  | 'Тендерная площадка'
  | 'Рекомендация'
  | 'Другое';

export type DeveloperStatus =
  | 'Новый'
  | 'Сбор данных'
  | 'В работе'
  | 'Партнер'
  | 'Архив';

export type LegalEntityRole =
  | 'Головная компания'
  | 'Спецзастройщик (СЗ)'
  | 'Аффилированное юрлицо';

export type TaxSystem = 'ОСНО (с НДС 20%)' | 'УСН 6%' | 'УСН 15%';

export interface LegalEntity {
  id: string;
  role: LegalEntityRole;
  shortName: string;
  fullName: string;
  inn: string;
  kpp: string;
  ogrn: string;
  legalAddress: string;
  actualAddress: string;
  founders: string;
  taxSystem: TaxSystem;
  bankName: string;
  bik: string;
  checkingAccount: string;
  correspondentAccount: string;
  notes: string;
}

export interface DeveloperContact {
  id: string;
  fullName: string;
  position: string;
  legalEntityId: string; // '' if developer-wide
  siteId: string; // '' if not tied to specific ЖК
  phone: string;
  email: string;
  messenger: string;
  isDecisionMaker: boolean;
  notes: string;
}

export type SiteObjectType =
  | 'Жилой комплекс'
  | 'Коммерческая недвижимость'
  | 'Соцобъект'
  | 'Паркинг'
  | 'Промышленный объект';

export type SiteConstructionStage =
  | 'Проектирование'
  | 'Котлован и фундамент'
  | 'Монолитный каркас'
  | 'Кладка и фасады'
  | 'Инженерные сети'
  | 'Отделка и благоустройство'
  | 'Ввод в эксплуатацию';

export interface DeveloperSite {
  id: string;
  name: string;
  legalEntityId: string;
  address: string;
  declarationNumber: string;
  nashDomUrl: string;
  objectType: SiteObjectType;
  stage: SiteConstructionStage;
  totalAreaSqm: number;
  plannedCompletion: string;
  workScopeNotes: string;
}

export interface Developer {
  id: string;
  brandName: string;
  city: string;
  source: DeveloperSource;
  sourceUrl: string;
  website: string;
  phone: string;
  email: string;
  status: DeveloperStatus;
  notes: string;
  createdAt: string;
  legalEntities: LegalEntity[];
  contacts: DeveloperContact[];
  sites: DeveloperSite[];
}

export type DealStage =
  | 'new_2gis'
  | 'contact_lpr'
  | 'tz_received'
  | 'estimating'
  | 'kp_sent'
  | 'negotiation'
  | 'contract_signed'
  | 'lost';

export interface Deal {
  id: string;
  title: string;
  developerId: string;
  legalEntityId: string;
  siteId: string;
  contactId: string;
  stage: DealStage;
  workPackage: string;
  estimatedBudget: number;
  probability: number;
  responsible: string;
  nextStep: string;
  nextStepDate: string;
  source: DeveloperSource;
  notes: string;
  createdAt: string;
  linkedProjectId?: string;
}

export type EstimateUnit =
  | 'м³'
  | 'м²'
  | 'т'
  | 'п.м.'
  | 'шт'
  | 'компл.'
  | 'маш.-час'
  | 'кг';

export type EstimateStatus =
  | 'Черновик'
  | 'На проверке ПТО'
  | 'Отправлена заказчику'
  | 'Утверждена';

export interface EstimateItem {
  id: string;
  section: string;
  name: string;
  unit: EstimateUnit;
  quantity: number;
  laborPrice: number;
  materialPrice: number;
  machineryPrice: number;
  completedQty: number;
}

export interface Estimate {
  id: string;
  code: string;
  title: string;
  projectId: string; // '' if only attached to deal/draft
  dealId: string; // '' if standalone
  developerId: string;
  legalEntityId: string;
  siteId: string;
  status: EstimateStatus;
  overheadPercent: number;
  profitPercent: number;
  vatPercent: number;
  updatedAt: string;
  items: EstimateItem[];
}

export type ProjectStatus =
  | 'На расчете'
  | 'Подготовка'
  | 'В работе'
  | 'Сдача'
  | 'Завершен';

export type TaskStatus = 'Не начата' | 'В работе' | 'Проверка ПТО' | 'Выполнена';

export interface ProjectTask {
  id: string;
  title: string;
  section: string;
  assignee: string;
  startDate: string;
  endDate: string;
  progress: number;
  status: TaskStatus;
}

export type PaymentCategory =
  | 'Поступление (Аванс / КС-2)'
  | 'Расход (Материалы)'
  | 'Расход (ФОТ / Субподряд)'
  | 'Расход (Техника и накладные)';

export interface ProjectPayment {
  id: string;
  date: string;
  category: PaymentCategory;
  counterparty: string;
  documentRef: string;
  amount: number;
  status: 'План' | 'Оплачено';
}

export interface Project {
  id: string;
  code: string;
  name: string;
  developerId: string;
  legalEntityId: string;
  siteId: string;
  dealId?: string;
  contractNumber: string;
  contractDate: string;
  contractAmount: number;
  status: ProjectStatus;
  manager: string;
  ptoEngineer: string;
  foreman: string;
  startDate: string;
  endDate: string;
  tasks: ProjectTask[];
  payments: ProjectPayment[];
}

export type SupplyStatus = 'Черновик' | 'В заявке' | 'Оплачено' | 'На объекте';

export interface SupplyOrder {
  id: string;
  orderNumber: string;
  projectId: string;
  materialName: string;
  unit: EstimateUnit;
  quantity: number;
  unitPrice: number;
  supplier: string;
  deliveryDate: string;
  status: SupplyStatus;
  requestedBy: string;
  notes: string;
}

export interface RateCatalogItem {
  id: string;
  section: string;
  name: string;
  unit: EstimateUnit;
  laborPrice: number;
  materialPrice: number;
  machineryPrice: number;
}

export interface AppDataState {
  developers: Developer[];
  deals: Deal[];
  projects: Project[];
  estimates: Estimate[];
  supplyOrders: SupplyOrder[];
  positions: string[];
  rateCatalog: RateCatalogItem[];
}
