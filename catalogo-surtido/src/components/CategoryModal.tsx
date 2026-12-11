import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import type { CustomCategory } from '../types/product';

interface CategoryModalProps {
  open: boolean;
  defaultCategories: string[];
  customCategories: CustomCategory[];
  categoryCounts: Record<string, number>;
  onClose: () => void;
  onCreateCategory: (name: string) => Promise<string | null>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export function CategoryModal({
  open,
  defaultCategories,
  customCategories,
  categoryCounts,
  onClose,
  onCreateCategory,
  onDeleteCategory,
}: CategoryModalProps) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    setBusy(true);
    try {
      await onCreateCategory(clean);
      setName('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="category-modal-title" className="text-lg font-semibold text-slate-900">
              Categorías del catálogo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Añade categorías personalizadas para clasificar tus productos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar gestor de categorías"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.CATEGORY_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nueva categoría (ej. Bebidas energéticas)"
              className="flex-1 px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Añadir
            </button>
          </form>

          {customCategories.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Categorías personalizadas
              </h3>
              <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {customCategories.map((cat) => {
                  const count = categoryCounts[cat.name] ?? 0;
                  return (
                    <li
                      key={cat.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-slate-900">{cat.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {count} {count === 1 ? 'producto' : 'productos'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteCategory(cat.id)}
                          aria-label={`Eliminar categoría ${cat.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              Categorías base incluidas
            </h3>
            <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {defaultCategories.map((catName) => {
                const count = categoryCounts[catName] ?? 0;
                return (
                  <li
                    key={catName}
                    className="flex items-center justify-between px-3.5 py-2 text-sm"
                  >
                    <span className="text-slate-700">{catName}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {count} {count === 1 ? 'producto' : 'productos'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
