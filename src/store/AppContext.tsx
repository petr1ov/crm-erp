import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_APP_DATA } from '../data/seedData';
import {
  AppDataState,
  Deal,
  DealStage,
  Developer,
  DeveloperContact,
  DeveloperSite,
  Estimate,
  LegalEntity,
  Project,
  RateCatalogItem,
  SupplyOrder,
} from '../types';
import { calculateEstimateTotals, generateId } from '../utils/format';

const STORAGE_KEY = 'konturstroy_crm_erp_v1';

interface AppContextValue {
  data: AppDataState;
  // Developers CRUD
  addDeveloper: (dev: Omit<Developer, 'id' | 'createdAt'>) => Developer;
  updateDeveloper: (id: string, patch: Partial<Developer>) => void;
  deleteDeveloper: (id: string) => void;
  addLegalEntity: (developerId: string, entity: Omit<LegalEntity, 'id'>) => void;
  updateLegalEntity: (developerId: string, entityId: string, patch: Partial<LegalEntity>) => void;
  deleteLegalEntity: (developerId: string, entityId: string) => void;
  addContact: (developerId: string, contact: Omit<DeveloperContact, 'id'>) => void;
  updateContact: (developerId: string, contactId: string, patch: Partial<DeveloperContact>) => void;
  deleteContact: (developerId: string, contactId: string) => void;
  addSite: (developerId: string, site: Omit<DeveloperSite, 'id'>) => void;
  updateSite: (developerId: string, siteId: string, patch: Partial<DeveloperSite>) => void;
  deleteSite: (developerId: string, siteId: string) => void;

  // Deals CRUD
  addDeal: (deal: Omit<Deal, 'id' | 'createdAt'>) => Deal;
  updateDeal: (id: string, patch: Partial<Deal>) => void;
  moveDealStage: (id: string, stage: DealStage, probability?: number) => void;
  deleteDeal: (id: string) => void;
  convertDealToProject: (dealId: string) => Project | null;

  // Projects CRUD
  addProject: (project: Omit<Project, 'id'>) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  // Estimates CRUD
  addEstimate: (estimate: Omit<Estimate, 'id' | 'updatedAt'>) => Estimate;
  updateEstimate: (id: string, patch: Partial<Estimate>) => void;
  deleteEstimate: (id: string) => void;
  duplicateEstimate: (id: string) => Estimate | null;

  // Supply CRUD
  addSupplyOrder: (order: Omit<SupplyOrder, 'id'>) => SupplyOrder;
  updateSupplyOrder: (id: string, patch: Partial<SupplyOrder>) => void;
  deleteSupplyOrder: (id: string) => void;

  // Directories
  addPosition: (position: string) => void;
  deletePosition: (position: string) => void;
  addRateItem: (item: Omit<RateCatalogItem, 'id'>) => void;
  updateRateItem: (id: string, patch: Partial<RateCatalogItem>) => void;
  deleteRateItem: (id: string) => void;

  // Backup / Reset
  importAllData: (next: AppDataState) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_APP_DATA;
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!parsed || !Array.isArray(parsed.developers)) {
      return INITIAL_APP_DATA;
    }
    return {
      developers: parsed.developers ?? INITIAL_APP_DATA.developers,
      deals: parsed.deals ?? INITIAL_APP_DATA.deals,
      projects: parsed.projects ?? INITIAL_APP_DATA.projects,
      estimates: parsed.estimates ?? INITIAL_APP_DATA.estimates,
      supplyOrders: parsed.supplyOrders ?? INITIAL_APP_DATA.supplyOrders,
      positions:
        Array.isArray(parsed.positions) && parsed.positions.length > 0
          ? parsed.positions
          : INITIAL_APP_DATA.positions,
      rateCatalog:
        Array.isArray(parsed.rateCatalog) && parsed.rateCatalog.length > 0
          ? parsed.rateCatalog
          : INITIAL_APP_DATA.rateCatalog,
    };
  } catch {
    return INITIAL_APP_DATA;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppDataState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [data]);

  const todayIso = () => new Date().toISOString().slice(0, 10);

  const addDeveloper = (dev: Omit<Developer, 'id' | 'createdAt'>): Developer => {
    const created: Developer = {
      ...dev,
      id: generateId('dev'),
      createdAt: todayIso(),
    };
    setData((prev) => ({ ...prev, developers: [created, ...prev.developers] }));
    return created;
  };

  const updateDeveloper = (id: string, patch: Partial<Developer>) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const deleteDeveloper = (id: string) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.filter((d) => d.id !== id),
    }));
  };

  const addLegalEntity = (developerId: string, entity: Omit<LegalEntity, 'id'>) => {
    const created: LegalEntity = { ...entity, id: generateId('le') };
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId ? { ...d, legalEntities: [...d.legalEntities, created] } : d
      ),
    }));
  };

  const updateLegalEntity = (
    developerId: string,
    entityId: string,
    patch: Partial<LegalEntity>
  ) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId
          ? {
              ...d,
              legalEntities: d.legalEntities.map((le) =>
                le.id === entityId ? { ...le, ...patch } : le
              ),
            }
          : d
      ),
    }));
  };

  const deleteLegalEntity = (developerId: string, entityId: string) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId
          ? {
              ...d,
              legalEntities: d.legalEntities.filter((le) => le.id !== entityId),
              contacts: d.contacts.map((c) =>
                c.legalEntityId === entityId ? { ...c, legalEntityId: '' } : c
              ),
              sites: d.sites.map((s) =>
                s.legalEntityId === entityId ? { ...s, legalEntityId: '' } : s
              ),
            }
          : d
      ),
    }));
  };

  const addContact = (developerId: string, contact: Omit<DeveloperContact, 'id'>) => {
    const created: DeveloperContact = { ...contact, id: generateId('cnt') };
    setData((prev) => {
      const nextPositions =
        contact.position.trim() && !prev.positions.includes(contact.position.trim())
          ? [...prev.positions, contact.position.trim()]
          : prev.positions;
      return {
        ...prev,
        positions: nextPositions,
        developers: prev.developers.map((d) =>
          d.id === developerId ? { ...d, contacts: [...d.contacts, created] } : d
        ),
      };
    });
  };

  const updateContact = (
    developerId: string,
    contactId: string,
    patch: Partial<DeveloperContact>
  ) => {
    setData((prev) => {
      const pos = patch.position?.trim();
      const nextPositions =
        pos && !prev.positions.includes(pos) ? [...prev.positions, pos] : prev.positions;
      return {
        ...prev,
        positions: nextPositions,
        developers: prev.developers.map((d) =>
          d.id === developerId
            ? {
                ...d,
                contacts: d.contacts.map((c) => (c.id === contactId ? { ...c, ...patch } : c)),
              }
            : d
        ),
      };
    });
  };

  const deleteContact = (developerId: string, contactId: string) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId
          ? { ...d, contacts: d.contacts.filter((c) => c.id !== contactId) }
          : d
      ),
    }));
  };

  const addSite = (developerId: string, site: Omit<DeveloperSite, 'id'>) => {
    const created: DeveloperSite = { ...site, id: generateId('site') };
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId ? { ...d, sites: [...d.sites, created] } : d
      ),
    }));
  };

  const updateSite = (developerId: string, siteId: string, patch: Partial<DeveloperSite>) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId
          ? {
              ...d,
              sites: d.sites.map((s) => (s.id === siteId ? { ...s, ...patch } : s)),
            }
          : d
      ),
    }));
  };

  const deleteSite = (developerId: string, siteId: string) => {
    setData((prev) => ({
      ...prev,
      developers: prev.developers.map((d) =>
        d.id === developerId
          ? { ...d, sites: d.sites.filter((s) => s.id !== siteId) }
          : d
      ),
    }));
  };

  const addDeal = (deal: Omit<Deal, 'id' | 'createdAt'>): Deal => {
    const created: Deal = {
      ...deal,
      id: generateId('deal'),
      createdAt: todayIso(),
    };
    setData((prev) => ({ ...prev, deals: [created, ...prev.deals] }));
    return created;
  };

  const updateDeal = (id: string, patch: Partial<Deal>) => {
    setData((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const moveDealStage = (id: string, stage: DealStage, probability?: number) => {
    setData((prev) => ({
      ...prev,
      deals: prev.deals.map((d) =>
        d.id === id
          ? { ...d, stage, probability: probability !== undefined ? probability : d.probability }
          : d
      ),
    }));
  };

  const deleteDeal = (id: string) => {
    setData((prev) => ({
      ...prev,
      deals: prev.deals.filter((d) => d.id !== id),
    }));
  };

  const convertDealToProject = (dealId: string): Project | null => {
    const deal = data.deals.find((d) => d.id === dealId);
    if (!deal) return null;
    if (deal.linkedProjectId) {
      const existing = data.projects.find((p) => p.id === deal.linkedProjectId);
      if (existing) return existing;
    }

    const linkedEstimate = data.estimates.find((e) => e.dealId === dealId);
    const estTotal = linkedEstimate
      ? Math.round(calculateEstimateTotals(linkedEstimate).grandTotal)
      : deal.estimatedBudget;

    const nextNum = String(data.projects.length + 21).padStart(3, '0');
    const newProject: Project = {
      id: generateId('proj'),
      code: `ПР-${new Date().getFullYear()}-${nextNum}`,
      name: deal.title,
      developerId: deal.developerId,
      legalEntityId: deal.legalEntityId,
      siteId: deal.siteId,
      dealId: deal.id,
      contractNumber: `ДП-${new Date().getFullYear()}/${nextNum}`,
      contractDate: todayIso(),
      contractAmount: estTotal,
      status: 'Подготовка',
      manager: deal.responsible || 'Иван Соколов',
      ptoEngineer: 'Сергей Власов',
      foreman: 'Назначить прораба',
      startDate: todayIso(),
      endDate: new Date(Date.now() + 150 * 86400 * 1000).toISOString().slice(0, 10),
      tasks: [
        {
          id: generateId('tsk'),
          title: 'Приемка стройплощадки и рабочей документации от заказчика',
          section: 'Подготовка и ПТО',
          assignee: 'Сергей Власов (ПТО)',
          startDate: todayIso(),
          endDate: new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10),
          progress: 0,
          status: 'В работе',
        },
      ],
      payments: [],
    };

    setData((prev) => ({
      ...prev,
      projects: [newProject, ...prev.projects],
      deals: prev.deals.map((d) =>
        d.id === dealId
          ? { ...d, stage: 'contract_signed', probability: 100, linkedProjectId: newProject.id }
          : d
      ),
      estimates: prev.estimates.map((e) =>
        e.dealId === dealId ? { ...e, projectId: newProject.id, status: 'Утверждена' } : e
      ),
    }));

    return newProject;
  };

  const addProject = (project: Omit<Project, 'id'>): Project => {
    const created: Project = { ...project, id: generateId('proj') };
    setData((prev) => ({ ...prev, projects: [created, ...prev.projects] }));
    return created;
  };

  const updateProject = (id: string, patch: Partial<Project>) => {
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const deleteProject = (id: string) => {
    setData((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
  };

  const addEstimate = (estimate: Omit<Estimate, 'id' | 'updatedAt'>): Estimate => {
    const created: Estimate = {
      ...estimate,
      id: generateId('est'),
      updatedAt: todayIso(),
    };
    setData((prev) => ({ ...prev, estimates: [created, ...prev.estimates] }));
    return created;
  };

  const updateEstimate = (id: string, patch: Partial<Estimate>) => {
    setData((prev) => ({
      ...prev,
      estimates: prev.estimates.map((e) =>
        e.id === id ? { ...e, ...patch, updatedAt: todayIso() } : e
      ),
    }));
  };

  const deleteEstimate = (id: string) => {
    setData((prev) => ({
      ...prev,
      estimates: prev.estimates.filter((e) => e.id !== id),
    }));
  };

  const duplicateEstimate = (id: string): Estimate | null => {
    const source = data.estimates.find((e) => e.id === id);
    if (!source) return null;
    const copy: Estimate = {
      ...source,
      id: generateId('est'),
      code: `${source.code}-К`,
      title: `${source.title} (копия)`,
      status: 'Черновик',
      updatedAt: todayIso(),
      items: source.items.map((item) => ({ ...item, id: generateId('ei'), completedQty: 0 })),
    };
    setData((prev) => ({ ...prev, estimates: [copy, ...prev.estimates] }));
    return copy;
  };

  const addSupplyOrder = (order: Omit<SupplyOrder, 'id'>): SupplyOrder => {
    const created: SupplyOrder = { ...order, id: generateId('sup') };
    setData((prev) => ({ ...prev, supplyOrders: [created, ...prev.supplyOrders] }));
    return created;
  };

  const updateSupplyOrder = (id: string, patch: Partial<SupplyOrder>) => {
    setData((prev) => ({
      ...prev,
      supplyOrders: prev.supplyOrders.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const deleteSupplyOrder = (id: string) => {
    setData((prev) => ({
      ...prev,
      supplyOrders: prev.supplyOrders.filter((s) => s.id !== id),
    }));
  };

  const addPosition = (position: string) => {
    const trimmed = position.trim();
    if (!trimmed) return;
    setData((prev) => {
      if (prev.positions.includes(trimmed)) return prev;
      return { ...prev, positions: [...prev.positions, trimmed] };
    });
  };

  const deletePosition = (position: string) => {
    setData((prev) => ({
      ...prev,
      positions: prev.positions.filter((p) => p !== position),
    }));
  };

  const addRateItem = (item: Omit<RateCatalogItem, 'id'>) => {
    const created: RateCatalogItem = { ...item, id: generateId('rate') };
    setData((prev) => ({ ...prev, rateCatalog: [...prev.rateCatalog, created] }));
  };

  const updateRateItem = (id: string, patch: Partial<RateCatalogItem>) => {
    setData((prev) => ({
      ...prev,
      rateCatalog: prev.rateCatalog.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const deleteRateItem = (id: string) => {
    setData((prev) => ({
      ...prev,
      rateCatalog: prev.rateCatalog.filter((r) => r.id !== id),
    }));
  };

  const importAllData = (next: AppDataState) => {
    setData(next);
  };

  const resetDemoData = () => {
    setData(INITIAL_APP_DATA);
  };

  return (
    <AppContext.Provider
      value={{
        data,
        addDeveloper,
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
        addDeal,
        updateDeal,
        moveDealStage,
        deleteDeal,
        convertDealToProject,
        addProject,
        updateProject,
        deleteProject,
        addEstimate,
        updateEstimate,
        deleteEstimate,
        duplicateEstimate,
        addSupplyOrder,
        updateSupplyOrder,
        deleteSupplyOrder,
        addPosition,
        deletePosition,
        addRateItem,
        updateRateItem,
        deleteRateItem,
        importAllData,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
