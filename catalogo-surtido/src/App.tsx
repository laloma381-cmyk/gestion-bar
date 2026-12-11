import { useMemo, useState } from 'react';
import {
  Download,
  LayoutGrid,
  LogOut,
  Menu,
  Plus,
  Search,
  Table as TableIcon,
} from 'lucide-react';
import { AuthView } from './components/AuthView';
import { CatalogSidebar } from './components/CatalogSidebar';
import { CatalogTable } from './components/CatalogTable';
import { CategoryModal } from './components/CategoryModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductFormModal } from './components/ProductFormModal';
import { useCatalog } from './hooks/useCatalog';
import {
  DEFAULT_CATEGORIES,
  formatPriceEur,
  type ValidatedProductPayload,
} from './lib/validation';
import type { Product, SortDirection, SortField, ViewMode } from './types/product';

function DashboardContent() {
  const {
    user,
    authReady,
    authBusy,
    authError,
    products,
    customCategories,
    loadingData,
    actionError,
    signInWithGoogle,
    signOutUser,
    createProduct,
    updateProduct,
    adjustStock,
    deleteProduct,
    createCategory,
    deleteCategory,
    seedSampleCatalog,
  } = useCatalog();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedFormat, setSelectedFormat] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const [productModalState, setProductModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'duplicate';
    product: Product | null;
  }>({ open: false, mode: 'create', product: null });

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const availableCategories = useMemo(() => {
    const merged = new Set<string>(DEFAULT_CATEGORIES);
    for (const custom of customCategories) {
      merged.add(custom.name);
    }
    for (const prod of products) {
      if (prod.category) merged.add(prod.category);
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b, 'es'));
  }, [customCategories, products]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const prod of products) {
      counts[prod.category] = (counts[prod.category] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const formatCounts = useMemo(() => {
    const map = new Map<string, { count: number; orderMl: number }>();
    for (const prod of products) {
      const existing = map.get(prod.formatLabel);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(prod.formatLabel, { count: 1, orderMl: prod.normalizedMl });
      }
    }
    return Array.from(map.entries())
      .map(([label, info]) => ({ label, count: info.count, orderMl: info.orderMl }))
      .sort((a, b) => {
        if (a.orderMl !== b.orderMl) return a.orderMl - b.orderMl;
        return a.label.localeCompare(b.label, 'es');
      })
      .map(({ label, count }) => ({ label, count }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((prod) => {
      if (selectedCategory !== 'ALL' && prod.category !== selectedCategory) return false;
      if (selectedFormat !== 'ALL' && prod.formatLabel !== selectedFormat) return false;
      if (q) {
        const haystack = `${prod.name} ${prod.brand} ${prod.category} ${prod.formatLabel} ${prod.sku}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = a.name.localeCompare(b.name, 'es');
          break;
        case 'category':
          cmp = a.category.localeCompare(b.category, 'es');
          break;
        case 'normalizedMl':
          cmp = a.normalizedMl - b.normalizedMl;
          break;
        case 'price':
          cmp = a.price - b.price;
          break;
        case 'stock':
          cmp = a.stock - b.stock;
          break;
        default:
          cmp = a.name.localeCompare(b.name, 'es');
      }
      if (cmp === 0) {
        cmp = a.name.localeCompare(b.name, 'es');
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [products, searchQuery, selectedCategory, selectedFormat, sortField, sortDirection]);

  const stats = useMemo(() => {
    const totalUnits = filteredProducts.reduce((acc, p) => acc + p.stock, 0);
    const totalValue = filteredProducts.reduce((acc, p) => acc + p.price * p.stock, 0);
    const uniqueFormats = new Set(filteredProducts.map((p) => p.formatLabel)).size;
    return {
      count: filteredProducts.length,
      uniqueFormats,
      totalUnits,
      totalValue,
    };
  }, [filteredProducts]);

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleSubmitProduct = async (payload: ValidatedProductPayload, editingId?: string) => {
    if (editingId) {
      await updateProduct(editingId, payload);
    } else {
      await createProduct(payload);
    }
  };

  const handleExportCsv = () => {
    if (filteredProducts.length === 0) return;
    const header = ['Nombre', 'Marca', 'Categoría', 'Formato', 'Volumen_ml', 'Precio_EUR', 'Stock', 'SKU', 'Notas'];
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredProducts.map((p) =>
      [
        escapeCsv(p.name),
        escapeCsv(p.brand),
        escapeCsv(p.category),
        escapeCsv(p.formatLabel),
        p.normalizedMl,
        p.price.toFixed(2),
        p.stock,
        escapeCsv(p.sku),
        escapeCsv(p.notes),
      ].join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'catalogo-surtido.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Comprobando sesión...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthView busy={authBusy} error={authError} onSignIn={signInWithGoogle} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <CatalogSidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        totalProducts={products.length}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        categoryCounts={categoryCounts}
        availableCategories={availableCategories}
        selectedFormat={selectedFormat}
        onSelectFormat={setSelectedFormat}
        formatCounts={formatCounts}
        onOpenNewProduct={() =>
          setProductModalState({ open: true, mode: 'create', product: null })
        }
        onOpenCategoryManager={() => setCategoryModalOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Abrir filtros"
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 whitespace-nowrap">Catálogo</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="text-slate-600 truncate">
                {selectedCategory === 'ALL' ? 'Todas las categorías' : selectedCategory}
              </span>
              {selectedFormat !== 'ALL' && (
                <>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <span className="font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                    {selectedFormat}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 truncate max-w-[180px]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {actionError && (
            <div className="p-3.5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {actionError}
            </div>
          )}

          {/* KPI Strip */}
          <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4 sm:px-5">
              <span className="block text-xs text-slate-500">Productos visibles</span>
              <span className="block font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                {stats.count}
              </span>
            </div>
            <div className="p-4 sm:px-5">
              <span className="block text-xs text-slate-500">Formatos distintos</span>
              <span className="block font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                {stats.uniqueFormats}
              </span>
            </div>
            <div className="p-4 sm:px-5">
              <span className="block text-xs text-slate-500">Unidades en stock</span>
              <span className="block font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                {stats.totalUnits}
              </span>
            </div>
            <div className="p-4 sm:px-5">
              <span className="block text-xs text-slate-500">Valor estimado</span>
              <span className="block font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                {formatPriceEur(stats.totalValue)}
              </span>
            </div>
          </section>

          {/* Toolbar: Search, Quick Category/Format Selectors on Mobile, View Toggle, Export, Register */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, marca, categoría o formato (ej. 33 cl)..."
                className="w-full pl-10 pr-4 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <TableIcon className="w-3.5 h-3.5" />
                  Tabla
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Tarjetas
                </button>
              </div>

              <button
                type="button"
                disabled={filteredProducts.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </button>

              <button
                type="button"
                onClick={() =>
                  setProductModalState({ open: true, mode: 'create', product: null })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Registrar producto
              </button>
            </div>
          </section>

          {/* Table / Grid */}
          <CatalogTable
            products={filteredProducts}
            totalCatalogCount={products.length}
            loading={loadingData}
            viewMode={viewMode}
            sortField={sortField}
            sortDirection={sortDirection}
            onToggleSort={handleToggleSort}
            onEdit={(product) =>
              setProductModalState({ open: true, mode: 'edit', product })
            }
            onDuplicateFormat={(product) =>
              setProductModalState({ open: true, mode: 'duplicate', product })
            }
            onDelete={deleteProduct}
            onAdjustStock={adjustStock}
            onOpenNewProduct={() =>
              setProductModalState({ open: true, mode: 'create', product: null })
            }
            onSeedSample={seedSampleCatalog}
            onClearFilters={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedFormat('ALL');
            }}
          />
        </main>
      </div>

      <ProductFormModal
        open={productModalState.open}
        mode={productModalState.mode}
        initialProduct={productModalState.product}
        categories={availableCategories}
        onClose={() => setProductModalState({ open: false, mode: 'create', product: null })}
        onSubmit={handleSubmitProduct}
        onCreateCategory={createCategory}
      />

      <CategoryModal
        open={categoryModalOpen}
        defaultCategories={DEFAULT_CATEGORIES}
        customCategories={customCategories}
        categoryCounts={categoryCounts}
        onClose={() => setCategoryModalOpen(false)}
        onCreateCategory={createCategory}
        onDeleteCategory={deleteCategory}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardContent />
    </ErrorBoundary>
  );
}
