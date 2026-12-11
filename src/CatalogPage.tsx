import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Search, Minus, Pencil, Trash2, Package, X } from 'lucide-react';

type Unit = 'ml' | 'cl' | 'dl' | 'L' | 'mg' | 'g' | 'kg' | 'ud';
export type CatalogProduct = {
  id: string; name: string; barcode: string; photo?: string; category: string; unit: string;
  stock: number; minStock: number; recommended: number; location: string; notes?: string;
  brand?: string; volumeAmount?: number; volumeUnit?: Unit; formatLabel?: string;
  packageType?: 'caja' | 'paquete' | 'pack' | 'bandeja' | 'fardo' | 'saco'; unitsPerPackage?: number;
  normalizedMl?: number; price?: number; sku?: string;
};
export type CatalogDraft = Omit<CatalogProduct, 'id'>;
type Props = {
  products: CatalogProduct[];
  isResponsable: boolean;
  onSave: (draft: CatalogDraft, original: CatalogProduct | null) => Promise<void>;
  onStockChange: (product: CatalogProduct, change: number, exact?: number) => Promise<void>;
  onDelete: (product: CatalogProduct) => Promise<void>;
  notify: (message: string) => void;
};
const categories = ['Refrescos','Aguas','Cervezas','Vinos y Licores','Zumos y Néctares','Lácteos y Vegetales','Café e Infusiones','Aceites y Vinagres','Conservas y Despensa','Limpieza'];
const units: Unit[] = ['cl','dl','L','ml','mg','g','kg','ud'];
const unitNames: Record<Unit,string> = {cl:'centilitros (cl)',dl:'decilitros (dl)',L:'litros (L)',ml:'mililitros (ml)',mg:'miligramos (mg)',g:'gramos (g)',kg:'kilogramos (kg)',ud:'unidades (ud)'};
const volumeLabel = (amount: number, unit: Unit) => `${new Intl.NumberFormat('es-ES',{maximumFractionDigits:3}).format(amount)} ${unit}`;
const mlValue = (amount: number, unit: Unit) => unit==='ml'?amount:unit==='cl'?amount*10:unit==='dl'?amount*100:unit==='L'?amount*1000:0;
const empty = (): CatalogDraft => ({name:'',barcode:'',category:'Refrescos',unit:'unidad',stock:0,minStock:0,recommended:0,location:'Almacén',notes:'',brand:'',volumeAmount:33,volumeUnit:'cl',formatLabel:'33 cl',normalizedMl:330,price:0,sku:'',packageType:'caja',unitsPerPackage:24});
export default function CatalogPage({products,isResponsable,onSave,onStockChange,onDelete,notify}:Props) {
 const [search,setSearch]=useState(''); const [category,setCategory]=useState('ALL');
 const [editing,setEditing]=useState<CatalogProduct|null|false>(false);
 const [draft,setDraft]=useState<CatalogDraft>(empty()); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 const filtered=useMemo(()=>products.filter(p=>(category==='ALL'||p.category===category)&&`${p.name} ${p.brand??''} ${p.sku??''} ${p.category} ${p.formatLabel??''}`.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,'es')),[products,category,search]);
 const categoriesShown=useMemo(()=>Array.from(new Set([...categories,...products.map(p=>p.category).filter(Boolean)])).sort((a,b)=>a.localeCompare(b,'es')),[products]);
 const open=(product:CatalogProduct|null)=>{setEditing(product);setDraft(product?{...empty(),...product}:empty());setError('');};
 const set=(key:keyof CatalogDraft,value:string|number)=>setDraft(old=>({...old,[key]:value}));
 const submit=async(e:FormEvent)=>{e.preventDefault();setError('');
  if(!draft.name.trim()||!draft.category.trim()||!Number.isFinite(draft.stock)||draft.stock<0||draft.minStock<0||draft.recommended<0||Number(draft.price)<0){setError('Revisa nombre, categoría, stock y precio.');return;}
  const amount=Number(draft.volumeAmount)||0; const unit=(draft.volumeUnit||'ud') as Unit;
  const normalized=mlValue(amount,unit);
  const payload={...draft,name:draft.name.trim(),barcode:draft.barcode.trim(),brand:(draft.brand??'').trim(),category:draft.category.trim(),volumeAmount:amount,volumeUnit:unit,formatLabel:amount>0?volumeLabel(amount,unit):'Sin formato',normalizedMl:normalized,price:Number(draft.price)||0,sku:(draft.sku??'').trim(),notes:(draft.notes??'').trim()};
  setBusy(true);try{await onSave(payload,editing||null);setEditing(false);notify(editing?'Ficha actualizada.':'Producto añadido al almacén y catálogo.');}catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar el producto.');}finally{setBusy(false);}
 };
 return <section>
  <div className="page-heading"><div><p className="eyebrow">CATÁLOGO INTEGRADO · CONTROL BAR</p><h1>Catálogo de productos</h1><p className="muted">Una sola ficha por producto: catálogo, almacén, stock y reposición comparten los mismos datos.</p></div>{isResponsable&&<button className="button button-primary" onClick={()=>open(null)}><Plus size={18}/>Nuevo producto</button>}</div>
  <div className="stats-grid">
   <article className="stat-card"><span className="stat-value">{products.length}</span><span className="stat-label">Productos</span></article>
   <article className="stat-card"><span className="stat-value">{new Set(products.map(p=>p.category)).size}</span><span className="stat-label">Categorías</span></article>
   <article className="stat-card"><span className="stat-value">{products.reduce((n,p)=>n+p.stock,0)}</span><span className="stat-label">Unidades en almacén</span></article>
   <article className="stat-card"><span className="stat-value">{products.filter(p=>p.stock<p.minStock).length}</span><span className="stat-label">Para reponer</span></article>
  </div>
  <div className="toolbar"><label className="searchbox"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar nombre, marca, categoría o formato"/></label><select className="catalog-filter" value={category} onChange={e=>setCategory(e.target.value)}><option value="ALL">Todas las categorías</option>{categoriesShown.map(c=><option key={c}>{c}</option>)}</select></div>
  {filtered.length===0?<div className="empty-state"><span className="empty-icon"><Package/></span><h3>{products.length?'No hay coincidencias':'El catálogo está vacío'}</h3><p className="muted">Añade bebidas y productos desde aquí. Aparecerán automáticamente en el almacén y en los pedidos.</p>{isResponsable&&<button className="button button-primary" onClick={()=>open(null)}><Plus size={18}/>Registrar producto</button>}</div>:
   <div className="catalog-list">{filtered.map(p=><article className="catalog-card" key={p.id}><div className="catalog-main"><div><h3>{p.name}</h3><p className="muted">{p.brand||'Sin marca'} · {p.category} · {p.formatLabel||p.unit}</p>{p.sku&&<small>SKU: {p.sku}</small>}{p.notes&&<p className="catalog-notes">{p.notes}</p>}</div><div className="catalog-price">{Number(p.price||0).toLocaleString('es-ES',{style:'currency',currency:'EUR'})}</div></div>
    <div className="catalog-controls"><span className={p.stock<p.minStock?'tag tag-amber':'tag tag-green'}>{p.stock<p.minStock?'Bajo mínimo':'Disponible'} · {p.stock}</span><span className="muted">Mínimo: {p.minStock}</span><div className="catalog-stepper"><button className="stock-button" disabled={p.stock<=0} onClick={()=>void onStockChange(p,-1)} aria-label="Restar stock"><Minus size={16}/></button><button className="stock-button stock-plus" onClick={()=>void onStockChange(p,1)} aria-label="Sumar stock"><Plus size={16}/></button></div>{isResponsable&&<><button className="button button-small button-outline" onClick={()=>open(p)}><Pencil size={14}/>Editar</button><button className="icon-button danger" onClick={()=>void onDelete(p)} aria-label="Eliminar producto"><Trash2 size={16}/></button></>}</div>
   </article>)}</div>}
  {editing!==false&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setEditing(false);}}><section className="modal modal-wide" role="dialog" aria-modal="true" aria-label="Ficha de producto"><header className="modal-head"><h2>{editing?'Editar producto':'Nuevo producto'}</h2><button className="icon-button" onClick={()=>setEditing(false)} aria-label="Cerrar"><X/></button></header>
   <form className="form-grid" onSubmit={submit}>{error&&<div className="notice notice-error form-full">{error}</div>}
    <label className="field">Nombre<input required maxLength={100} value={draft.name} onChange={e=>set('name',e.target.value)}/></label>
    <label className="field">Marca<input value={draft.brand??''} onChange={e=>set('brand',e.target.value)} placeholder="Marca"/></label>
    <label className="field">Categoría<select value={draft.category} onChange={e=>set('category',e.target.value)}>{categoriesShown.map(c=><option key={c}>{c}</option>)}</select></label>
    <div className="field form-full"><span>¿De cuánto es cada botella o envase?</span><div className="format-select-row">
      <label className="field"><span>Cantidad (0 a 60)</span><select value={draft.volumeAmount??0} onChange={e=>set('volumeAmount',Number(e.target.value))}>{Array.from({length:121},(_,i)=>i/2).map(n=><option key={n} value={n}>{Number.isInteger(n)?n:n.toLocaleString('es-ES',{maximumFractionDigits:1})}</option>)}</select></label>
      <label className="field"><span>Medida</span><select value={draft.volumeUnit??'cl'} onChange={e=>set('volumeUnit',e.target.value)}>{units.map(u=><option key={u} value={u}>{unitNames[u]}</option>)}</select></label>
    </div><small className="muted">Ejemplos: 33 cl, 1 L, 1,5 L o 500 ml. Puedes elegir de 0 a 60, también con medios puntos.</small></div>
    <div className="field form-full"><span>¿Cómo viene agrupado el producto para pedirlo?</span><div className="format-select-row">
      <label className="field"><span>Tipo de envase de pedido</span><select value={draft.packageType??'caja'} onChange={e=>set('packageType',e.target.value)}>{['caja','paquete','pack','bandeja','fardo','saco'].map(v=><option key={v} value={v}>{v.charAt(0).toUpperCase()+v.slice(1)}</option>)}</select></label>
      <label className="field"><span>Unidades por cada {draft.packageType??'caja'}</span><input type="number" min="0" max="1000" step="1" value={draft.unitsPerPackage||''} placeholder="Ej. 24" onChange={e=>set('unitsPerPackage',Number(e.target.value))}/></label>
    </div><small className="muted">Ejemplos: caja de 12 botellas de 1,5 L o paquete de 24 botellas pequeñas de 33 cl.</small></div>
    <label className="field">Precio por unidad (€)<input type="number" min="0" step="0.01" value={draft.price||''} placeholder="Introduce el precio" onChange={e=>set('price',Number(e.target.value))}/></label>
    <label className="field">Stock disponible<input required type="number" min="0" max="1000000" value={draft.stock||''} placeholder="Escribe el stock" onChange={e=>set('stock',Number(e.target.value))}/></label>
    <label className="field">Stock mínimo<input required type="number" min="0" max="1000000" value={draft.minStock||''} placeholder="Escribe el mínimo" onChange={e=>set('minStock',Number(e.target.value))}/></label>
    <label className="field">Cantidad recomendada<input required type="number" min="0" max="1000000" value={draft.recommended||''} placeholder="Escribe la cantidad" onChange={e=>set('recommended',Number(e.target.value))}/></label>
    <label className="field">SKU / referencia<input value={draft.sku??''} onChange={e=>set('sku',e.target.value)}/></label>
    <label className="field">Código de barras<input value={draft.barcode} onChange={e=>set('barcode',e.target.value)}/></label>
    <label className="field">Observaciones<textarea rows={2} value={draft.notes??''} onChange={e=>set('notes',e.target.value)}/></label>
    <div className="form-full modal-actions"><button type="button" className="button button-outline" onClick={()=>setEditing(false)}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy?'Guardando…':'Guardar ficha'}</button></div>
   </form></section></div>}
 </section>;
}
