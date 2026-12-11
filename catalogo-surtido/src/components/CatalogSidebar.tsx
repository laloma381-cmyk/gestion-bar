import { FolderCog, Plus, X } from 'lucide-react';

interface CatalogSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  totalProducts: number;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  categoryCounts: Record<string, number>;
  availableCategories: string[];
  selectedFormat: string;
  onSelectFormat: (format: string) => void;
  formatCounts: { label: string; count: number }[];
  onOpenNewProduct: () => void;
  onOpenCategoryManager: () => void;
}

export function CatalogSidebar({
  mobileOpen,
  onCloseMobile,
  totalProducts,
  selectedCategory,
  onSelectCategory,
  categoryCounts,
  availableCategories,
  selectedFormat,
  onSelectFormat,
  formatCounts,
  onOpenNewProduct,
  onOpenCategoryManager,
}: CatalogSidebarProps) {
  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Surtido
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú lateral"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            onOpenNewProduct();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Registrar producto
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Categories Filter */}
        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-xs font-semibold text-slate-500">Categorías</span>
            <button
              type="button"
              onClick={() => {
                onOpenCategoryManager();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <FolderCog className="w-3.5 h-3.5" />
              Editar
            </button>
          </div>
          <ul className="space-y-0.5">
            <li>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('ALL');
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                  selectedCategory === 'ALL'
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="truncate">Todas las categorías</span>
                <span className="font-mono text-xs text-slate-500 tabular-nums ml-2">
                  {totalProducts}
                </span>
              </button>
            </li>
            {availableCategories.map((cat) => {
              const count = categoryCounts[cat] ?? 0;
              if (count === 0 && selectedCategory !== cat) return null;
              const active = selectedCategory === cat;
              return (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums ml-2">
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Formats Filter */}
        <div className="pt-4 border-t border-slate-200">
          <div className="px-2 mb-2">
            <span className="text-xs font-semibold text-slate-500">Formatos registrados</span>
          </div>
          <ul className="space-y-0.5">
            <li>
              <button
                type="button"
                onClick={() => {
                  onSelectFormat('ALL');
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                  selectedFormat === 'ALL'
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="truncate">Todos los tamaños</span>
                <span className="font-mono text-xs text-slate-500 tabular-nums ml-2">
                  {totalProducts}
                </span>
              </button>
            </li>
            {formatCounts.map(({ label, count }) => {
              const active = selectedFormat === label;
              return (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFormat(label);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="font-mono text-xs font-medium truncate">{label}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums ml-2">
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
