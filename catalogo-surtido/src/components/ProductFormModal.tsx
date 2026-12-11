import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  VOLUME_PRESETS,
  VOLUME_UNIT_OPTIONS,
  computeNormalizedMl,
  formatPricePerLiter,
  formatVolumeLabel,
  parseLocaleDecimal,
  validateProductInput,
  type ValidatedProductPayload,
} from '../lib/validation';
import type { Product, ProductFormValues, VolumeUnit } from '../types/product';

interface ProductFormModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'duplicate';
  initialProduct: Product | null;
  categories: string[];
  onClose: () => void;
  onSubmit: (payload: ValidatedProductPayload, editingId?: string) => Promise<void>;
  onCreateCategory: (name: string) => Promise<string | null>;
}

const EMPTY_FORM: ProductFormValues = {
  name: '',
  brand: '',
  category: '',
  volumeAmount: '33',
  volumeUnit: 'cl',
  price: '',
  stock: '0',
  sku: '',
  notes: '',
};

export function ProductFormModal({
  open,
  mode,
  initialProduct,
  categories,
  onClose,
  onSubmit,
  onCreateCategory,
}: ProductFormModalProps) {
  const [values, setValues] = useState<ProductFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setShowNewCategoryInput(false);
    setNewCategoryName('');

    if (initialProduct) {
      setValues({
        name: initialProduct.name,
        brand: initialProduct.brand,
        category: initialProduct.category,
        volumeAmount:
          mode === 'duplicate'
            ? ''
            : String(initialProduct.volumeAmount).replace('.', ','),
        volumeUnit: initialProduct.volumeUnit,
        price: initialProduct.price > 0 ? String(initialProduct.price).replace('.', ',') : '',
        stock: mode === 'duplicate' ? '0' : String(initialProduct.stock),
        sku: mode === 'duplicate' ? '' : initialProduct.sku,
        notes: initialProduct.notes,
      });
    } else {
      setValues({
        ...EMPTY_FORM,
        category: categories[0] ?? 'Refrescos',
      });
    }
  }, [open, initialProduct, mode, categories]);

  const parsedVolume = parseLocaleDecimal(values.volumeAmount);
  const normalizedMl = useMemo(() => {
    if (!Number.isFinite(parsedVolume) || parsedVolume <= 0) return 0;
    return computeNormalizedMl(parsedVolume, values.volumeUnit);
  }, [parsedVolume, values.volumeUnit]);

  const previewLabel = useMemo(() => {
    if (!Number.isFinite(parsedVolume) || parsedVolume <= 0) return null;
    return formatVolumeLabel(parsedVolume, values.volumeUnit);
  }, [parsedVolume, values.volumeUnit]);

  const parsedPrice = parseLocaleDecimal(values.price);
  const pricePerLiterPreview = useMemo(() => {
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return null;
    return formatPricePerLiter(parsedPrice, normalizedMl);
  }, [parsedPrice, normalizedMl]);

  if (!open) return null;

  const isPresetActive = (amount: number, unit: VolumeUnit): boolean => {
    return (
      Number.isFinite(parsedVolume) &&
      Math.abs(parsedVolume - amount) < 0.0001 &&
      values.volumeUnit === unit
    );
  };

  const handleSelectPreset = (amount: number, unit: VolumeUnit) => {
    setValues((prev) => ({
      ...prev,
      volumeAmount: String(amount).replace('.', ','),
      volumeUnit: unit,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.volumeAmount;
      delete next.volumeUnit;
      return next;
    });
  };

  const handleAddCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    setCreatingCategory(true);
    try {
      const created = await onCreateCategory(clean);
      if (created) {
        setValues((prev) => ({ ...prev, category: created }));
        setShowNewCategoryInput(false);
        setNewCategoryName('');
        setErrors((prev) => {
          const next = { ...prev };
          delete next.category;
          return next;
        });
      }
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProductInput(values);
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(validation.data, mode === 'edit' ? initialProduct?.id : undefined);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'edit'
      ? 'Editar producto'
      : mode === 'duplicate'
      ? 'Registrar nuevo formato del producto'
      : 'Registrar nuevo producto';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl my-auto overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="product-modal-title" className="text-lg font-semibold text-slate-900">
              {modalTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define nombre, categoría y capacidad exacta del envase (33 cl, 500 ml, 1 L, 1,5 L, etc.).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Name & Brand */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nombre del producto <span className="text-rose-600">*</span>
              </label>
              <input
                id="prod-name"
                type="text"
                maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                value={values.name}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, name: e.target.value }));
                  if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                }}
                placeholder="Ej. Coca-Cola Original, Agua Mineral..."
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
              {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="prod-brand" className="block text-xs font-medium text-slate-700 mb-1.5">
                Marca
              </label>
              <input
                id="prod-brand"
                type="text"
                maxLength={BLUEPRINT_LIMITS.BRAND_MAX}
                value={values.brand}
                onChange={(e) => setValues((prev) => ({ ...prev, brand: e.target.value }))}
                placeholder="Ej. Font Vella"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="prod-category" className="block text-xs font-medium text-slate-700">
                Categoría <span className="text-rose-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowNewCategoryInput((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showNewCategoryInput ? 'Cancelar nueva categoría' : 'Nueva categoría'}
              </button>
            </div>

            {showNewCategoryInput ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CATEGORY_MAX}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Nombre de la nueva categoría (ej. Isotónicas)"
                  className="flex-1 px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
                <button
                  type="button"
                  disabled={creatingCategory || !newCategoryName.trim()}
                  onClick={handleAddCategory}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Check className="w-4 h-4" />
                  Añadir
                </button>
              </div>
            ) : (
              <select
                id="prod-category"
                value={values.category}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, category: e.target.value }));
                  if (errors.category) setErrors((prev) => ({ ...prev, category: '' }));
                }}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                <option value="">Selecciona una categoría...</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
            {errors.category && <p className="text-xs text-rose-600 mt-1">{errors.category}</p>}
          </div>

          {/* Format / Volume Section */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <span className="block text-xs font-medium text-slate-700">
                  Formato / Contenido neto <span className="text-rose-600">*</span>
                </span>
                <p className="text-xs text-slate-500 mt-0.5">
                  Elige un formato habitual o introduce una medida personalizada.
                </p>
              </div>
              {previewLabel && (
                <div className="text-right shrink-0">
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {previewLabel}
                  </span>
                  {normalizedMl > 0 && values.volumeUnit !== 'ml' && (
                    <span className="block font-mono text-xs text-slate-500 tabular-nums">
                      {normalizedMl} ml
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Quick Format Presets */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {VOLUME_PRESETS.map((preset) => {
                const active = isPresetActive(preset.amount, preset.unit);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.amount, preset.unit)}
                    className={`px-3 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                    }`}
                  >
                    <span className="block font-mono text-sm font-semibold tabular-nums whitespace-nowrap">
                      {preset.label}
                    </span>
                    <span
                      className={`block text-[11px] truncate ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {preset.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Amount + Unit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="prod-volume" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Cantidad personalizada
                </label>
                <input
                  id="prod-volume"
                  type="text"
                  inputMode="decimal"
                  value={values.volumeAmount}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, volumeAmount: e.target.value }));
                    if (errors.volumeAmount) setErrors((prev) => ({ ...prev, volumeAmount: '' }));
                  }}
                  placeholder="Ej. 33, 500, 1, 1,5"
                  className="w-full px-3.5 py-2.5 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
                {errors.volumeAmount && (
                  <p className="text-xs text-rose-600 mt-1">{errors.volumeAmount}</p>
                )}
              </div>

              <div>
                <label htmlFor="prod-unit" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Unidad de medida
                </label>
                <select
                  id="prod-unit"
                  value={values.volumeUnit}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, volumeUnit: e.target.value as VolumeUnit }));
                    if (errors.volumeUnit) setErrors((prev) => ({ ...prev, volumeUnit: '' }));
                  }}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                >
                  {VOLUME_UNIT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.description}
                    </option>
                  ))}
                </select>
                {errors.volumeUnit && (
                  <p className="text-xs text-rose-600 mt-1">{errors.volumeUnit}</p>
                )}
              </div>
            </div>
          </div>

          {/* Price, Stock, SKU */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="prod-price" className="block text-xs font-medium text-slate-700">
                  Precio unitario (€)
                </label>
                {pricePerLiterPreview && (
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {pricePerLiterPreview}
                  </span>
                )}
              </div>
              <input
                id="prod-price"
                type="text"
                inputMode="decimal"
                value={values.price}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, price: e.target.value }));
                  if (errors.price) setErrors((prev) => ({ ...prev, price: '' }));
                }}
                placeholder="0,00"
                className="w-full px-3.5 py-2.5 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
              {errors.price && <p className="text-xs text-rose-600 mt-1">{errors.price}</p>}
            </div>

            <div>
              <label htmlFor="prod-stock" className="block text-xs font-medium text-slate-700 mb-1.5">
                Stock (unidades)
              </label>
              <input
                id="prod-stock"
                type="number"
                min={0}
                max={BLUEPRINT_LIMITS.STOCK_MAX}
                step={1}
                value={values.stock}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, stock: e.target.value }));
                  if (errors.stock) setErrors((prev) => ({ ...prev, stock: '' }));
                }}
                className="w-full px-3.5 py-2.5 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
              {errors.stock && <p className="text-xs text-rose-600 mt-1">{errors.stock}</p>}
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1.5">
                Referencia / SKU
              </label>
              <input
                id="prod-sku"
                type="text"
                maxLength={BLUEPRINT_LIMITS.SKU_MAX}
                value={values.sku}
                onChange={(e) => setValues((prev) => ({ ...prev, sku: e.target.value }))}
                placeholder="Ej. REF-CC-33CL"
                className="w-full px-3.5 py-2.5 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="prod-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Notas de envase o ubicación
            </label>
            <input
              id="prod-notes"
              type="text"
              maxLength={BLUEPRINT_LIMITS.NOTES_MAX}
              value={values.notes}
              onChange={(e) => setValues((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Ej. Lata refrigerada, Pack de 6, Botella vidrio..."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          {/* Footer actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {submitting
                ? 'Guardando...'
                : mode === 'edit'
                ? 'Guardar cambios'
                : 'Registrar producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
