import React, { useRef, useState } from 'react';
import { Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { AppDataState, EstimateUnit } from '../types';
import { formatNumber } from '../utils/format';
import { ConfirmDialog } from './Modal';

type DirectoryTab = 'positions' | 'rates' | 'backup';

const UNITS: EstimateUnit[] = ['м³', 'м²', 'т', 'п.м.', 'шт', 'компл.', 'маш.-час', 'кг'];

export const DirectoriesModule: React.FC = () => {
  const {
    data,
    addPosition,
    deletePosition,
    addRateItem,
    deleteRateItem,
    importAllData,
    resetDemoData,
  } = useApp();

  const [tab, setTab] = useState<DirectoryTab>('positions');
  const [newPosition, setNewPosition] = useState('');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rateForm, setRateForm] = useState({
    section: '01. Монолитные работы',
    name: '',
    unit: 'м²' as EstimateUnit,
    laborPrice: 0,
    materialPrice: 0,
    machineryPrice: 0,
  });

  const handleAddPosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPosition.trim()) return;
    addPosition(newPosition.trim());
    setNewPosition('');
  };

  const handleAddRate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateForm.name.trim()) return;
    addRateItem(rateForm);
    setRateForm({
      section: rateForm.section,
      name: '',
      unit: 'м²',
      laborPrice: 0,
      materialPrice: 0,
      machineryPrice: 0,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `konturstroy_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBackupMsg('Резервная копия базы данных сохранена на компьютер.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDataState;
        if (!parsed || !Array.isArray(parsed.developers) || !Array.isArray(parsed.projects)) {
          setBackupMsg('Ошибка: файл не соответствует формату резервной копии КонтурСтрой.');
          return;
        }
        importAllData(parsed);
        setBackupMsg('База данных успешно загружена из резервной копии.');
      } catch {
        setBackupMsg('Ошибка чтения JSON-файла. Проверьте целостность резервной копии.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="px-6 flex items-center gap-6 border-b border-slate-200 overflow-x-auto">
          {(
            [
              { id: 'positions', label: `Справочник должностей (${data.positions.length})` },
              { id: 'rates', label: `Справочник расценок СМР (${data.rateCatalog.length})` },
              { id: 'backup', label: 'Резервное копирование базы' },
            ] as { id: DirectoryTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: POSITIONS DIRECTORY */}
        {tab === 'positions' && (
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Справочник должностей заказчиков
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Этот список используется в выпадающем меню при добавлении сотрудников в карточке
                девелопера (генеральный директор, инженер ПТО, бухгалтер, снабженец и др.).
              </p>
            </div>

            <form onSubmit={handleAddPosition} className="flex flex-wrap gap-3 max-w-xl">
              <input
                value={newPosition}
                onChange={(e) => setNewPosition(e.target.value)}
                placeholder="Добавить новую должность (например: Начальник тендерного отдела)..."
                className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Добавить
              </button>
            </form>

            <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-w-2xl">
              {data.positions.map((pos, idx) => (
                <div
                  key={pos}
                  className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-xs font-mono tabular-nums text-slate-400 w-6">
                      {idx + 1}.
                    </span>
                    <span className="text-slate-900">{pos}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deletePosition(pos)}
                    aria-label={`Удалить должность ${pos}`}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: RATE CATALOG */}
        {tab === 'rates' && (
          <div className="p-6 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                База единичных расценок СМР и материалов
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Используется для быстрого автоматического наполнения смет в 1 клик.
              </p>
            </div>

            <form
              onSubmit={handleAddRate}
              className="p-4 bg-slate-50 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-600 mb-1">Раздел</label>
                <input
                  value={rateForm.section}
                  onChange={(e) => setRateForm({ ...rateForm, section: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs text-slate-600 mb-1">Наименование работы *</label>
                <input
                  required
                  value={rateForm.name}
                  onChange={(e) => setRateForm({ ...rateForm, name: e.target.value })}
                  placeholder="Устройство кирпичной кладки..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs text-slate-600 mb-1">Ед.</label>
                <select
                  value={rateForm.unit}
                  onChange={(e) =>
                    setRateForm({ ...rateForm, unit: e.target.value as EstimateUnit })
                  }
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs text-slate-600 mb-1">Раб. ₽</label>
                <input
                  type="number"
                  min={0}
                  value={rateForm.laborPrice || ''}
                  onChange={(e) =>
                    setRateForm({ ...rateForm, laborPrice: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs text-slate-600 mb-1">Мат. ₽</label>
                <input
                  type="number"
                  min={0}
                  value={rateForm.materialPrice || ''}
                  onChange={(e) =>
                    setRateForm({ ...rateForm, materialPrice: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs text-slate-600 mb-1">Тех. ₽</label>
                <input
                  type="number"
                  min={0}
                  value={rateForm.machineryPrice || ''}
                  onChange={(e) =>
                    setRateForm({ ...rateForm, machineryPrice: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="md:col-span-1">
                <button
                  type="submit"
                  className="w-full py-1.5 px-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded whitespace-nowrap"
                >
                  + В базу
                </button>
              </div>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                    <th className="py-2.5 px-4">Раздел</th>
                    <th className="py-2.5 px-4">Наименование расценки</th>
                    <th className="py-2.5 px-3">Ед.</th>
                    <th className="py-2.5 px-3 text-right">Работы</th>
                    <th className="py-2.5 px-3 text-right">Материалы</th>
                    <th className="py-2.5 px-3 text-right">Техника</th>
                    <th className="py-2.5 px-4 text-right">Итого прямые</th>
                    <th className="py-2.5 px-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.rateCatalog.map((r) => {
                    const sum = r.laborPrice + r.materialPrice + r.machineryPrice;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                          {r.section}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{r.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{r.unit}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatNumber(r.laborPrice)} ₽
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatNumber(r.materialPrice)} ₽
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatNumber(r.machineryPrice)} ₽
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatNumber(sum)} ₽
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteRateItem(r.id)}
                            aria-label="Удалить расценку"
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
          </div>
        )}

        {/* TAB 3: JSON BACKUP & RESTORE */}
        {tab === 'backup' && (
          <div className="p-6 space-y-5 max-w-2xl">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Локальное хранилище и обмен данными (JSON)
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Все введенные вами девелоперы, юрлица (СЗ), сотрудники, сделки, сметы и проекты
                автоматически сохраняются в памяти браузера. Вы можете выгрузить полную резервную
                копию в JSON-файл, чтобы передать базу коллеге (ПТО / менеджеру) или перенести на
                другой компьютер.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Скачать резервную копию (.json)
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                Загрузить из файла (.json)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-rose-700 bg-white border border-slate-200 hover:bg-rose-50 rounded-md whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Сбросить к демо-данным
              </button>
            </div>

            {backupMsg && <p className="text-xs font-medium text-blue-700">{backupMsg}</p>}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          setBackupMsg('База восстановлена к исходным демонстрационным данным.');
        }}
        title="Сбросить базу к демо-данным?"
        description="Все текущие изменения будут заменены исходными примерами (Брусника, Бердский строительный трест, ГК Расцветай). Перед сбросом рекомендуется скачать резервную копию."
        confirmLabel="Сбросить"
      />
    </div>
  );
};
