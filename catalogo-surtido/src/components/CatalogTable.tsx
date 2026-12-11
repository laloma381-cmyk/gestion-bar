import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CopyPlus,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatPriceEur, formatPricePerLiter } from '../lib/validation';
import type { Product, SortDirection, SortField, ViewMode } from '../types/product';

interface CatalogTableProps {
  products: Product[];
  totalCatalogCount: number;
  loading: boolean;
  viewMode: ViewMode;
  sortField: SortField;
  sortDirection: SortDirection;
  onToggleSort: (field: SortField) => void;
  onEdit: (product: Product) => void;
  onDuplicateFormat: (product: Product) => void;
  onDelete: (productId: string) => Promise<void>;
  onAdjustStock: (product: Product, delta: number) => Promise<void>;
  onOpenNewProduct: () => void;
  onSeedSample: () => Promise<void>;
  onClearFilters: () => void;
}

export function CatalogTable({
  products,
  totalCatalogCount,
  loading,
  viewMode,
  sortField,
  sortDirection,
  onToggleSort,
  onEdit,
  onDuplicateFormat,
  onDelete,
  onAdjustStock,
  onOpenNewProduct,
  onSeedSample,
  onClearFilters,
}: CatalogTableProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-200">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-3 w-28 bg-slate-100 rounded" />
              </div>
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-4 w-16 bg-slate-200 rounded" />
              <div className="h-4 w-16 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (totalCatalogCount === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto mb-4">
          <PackagePlus className="w-5 h-5" />
        </div>
        <h2 className="text-base font-semibold text-slate-900 mb-1.5">
          Tu catálogo de productos está vacío
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
          Registra tu primer producto indicando su nombre, su categoría y el formato exacto del envase
          (33 cl, 500 ml, 1 L, 1,5 L, etc.).
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Registrar primer producto
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await onSeedSample();
              } finally {
                setSeeding(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {seeding ? 'Cargando ejemplos...' : 'Cargar catálogo de ejemplo (8)'}
          </button>
        </div>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="text-base font-semibold text-slate-900 mb-1.5">
          Ningún producto coincide con los filtros actuales
        </h2>
        <p className="text-sm text-slate-600 mb-5">
          Prueba a limpiar la búsqueda o cambiar la categoría y formato seleccionados.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Mostrar todos los productos
        </button>
      </div>
    );
  }

  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {products.map((product) => {
          const perLiter = formatPricePerLiter(product.price, product.normalizedMl);
          const isConfirming = confirmDeleteId === product.id;

          return (
            <div
              key={product.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {product.name}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                      <span>{product.category}</span>
                      {product.brand && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{product.brand}</span>
                        </>
                      )}
                      {product.sku && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{product.sku}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                    {product.formatLabel}
                  </span>
                </div>

                {product.notes && (
                  <p className="text-xs text-slate-600 mt-3 line-clamp-2">{product.notes}</p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {product.price > 0 ? formatPriceEur(product.price) : '—'}
                  </span>
                  {perLiter && (
                    <span className="block font-mono text-[11px] text-slate-500 tabular-nums">
                      {perLiter}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAdjustStock(product, -1)}
                    disabled={product.stock <= 0}
                    aria-label={`Restar 1 unidad de ${product.name}`}
                    className="p-1.5 border border-slate-200 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xs font-medium text-slate-900 tabular-nums min-w-[2.5rem] text-center">
                    {product.stock} uds
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustStock(product, 1)}
                    aria-label={`Sumar 1 unidad de ${product.name}`}
                    className="p-1.5 border border-slate-200 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {isConfirming ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(product.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 cursor-pointer"
                    >
                      Confirmar baja
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onDuplicateFormat(product)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                      Otro formato
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(product)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      aria-label={`Eliminar ${product.name}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => onToggleSort('name')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Producto
                  {renderSortIcon('name')}
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => onToggleSort('category')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Categoría
                  {renderSortIcon('category')}
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('normalizedMl')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Formato
                  {renderSortIcon('normalizedMl')}
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('price')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Precio
                  {renderSortIcon('price')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">€/L</th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onToggleSort('stock')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Stock
                  {renderSortIcon('stock')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {products.map((product) => {
              const perLiter = formatPricePerLiter(product.price, product.normalizedMl);
              const isConfirming = confirmDeleteId === product.id;

              return (
                <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 max-w-[280px]">
                    <div className="font-medium text-slate-900 truncate">{product.name}</div>
                    {(product.brand || product.sku) && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 truncate">
                        {product.brand && <span className="truncate">{product.brand}</span>}
                        {product.brand && product.sku && <span aria-hidden="true">·</span>}
                        {product.sku && <span className="font-mono">{product.sku}</span>}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                    {product.category}
                  </td>

                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {product.formatLabel}
                  </td>

                  <td className="py-3 px-4 text-right font-mono text-slate-900 tabular-nums whitespace-nowrap">
                    {product.price > 0 ? formatPriceEur(product.price) : '—'}
                  </td>

                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {perLiter ?? '—'}
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        onClick={() => onAdjustStock(product, -1)}
                        disabled={product.stock <= 0}
                        aria-label={`Reducir stock de ${product.name}`}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded disabled:opacity-35 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={`font-mono text-xs font-medium tabular-nums min-w-[2.25rem] text-center ${
                          product.stock === 0 ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {product.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustStock(product, 1)}
                        aria-label={`Aumentar stock de ${product.name}`}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {isConfirming ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDelete(product.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 rounded hover:bg-rose-700 cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Registrar el mismo producto en otro formato"
                          onClick={() => onDuplicateFormat(product)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <CopyPlus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Editar producto"
                          onClick={() => onEdit(product)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar producto"
                          onClick={() => setConfirmDeleteId(product.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
