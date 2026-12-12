import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Search, Minus, Pencil, Trash2, Package, X, Barcode, Camera, ImagePlus } from 'lucide-react';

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
  onStartScan: () => void;
  scannedBarcode: string;
  onBarcodeHandled: () => void;
};
const categories = ['Cerveza','Refrescos','Agua','Vino Tinto','Vino Blanco','Tinto de Verano','Whisky Primera Marca','whisky','Ginebra Primera Marca','Ginebra','Ron Primera Marca','Ron','Varios'];
const BEVERAGE_API_URL = 'https://shy-credit-c99fescaner-bebidas-bar.laloma381.workers.dev/';
const units: Unit[] = ['cl','dl','L','ml','mg','g','kg','ud'];
const unitNames: Record<Unit,string> = {cl:'centilitros (cl)',dl:'decilitros (dl)',L:'litros (L)',ml:'mililitros (ml)',mg:'miligramos (mg)',g:'gramos (g)',kg:'kilogramos (kg)',ud:'unidades (ud)'};
const volumeLabel = (amount: number, unit: Unit) => `${new Intl.NumberFormat('es-ES',{maximumFractionDigits:3}).format(amount)} ${unit}`;
const mlValue = (amount: number, unit: Unit) => unit==='ml'?amount:unit==='cl'?amount*10:unit==='dl'?amount*100:unit==='L'?amount*1000:0;
const empty = (): CatalogDraft => ({name:'',barcode:'',category:'',unit:'unidad',stock:0,minStock:0,recommended:0,location:'Almacén',notes:'',brand:'',volumeAmount:33,volumeUnit:'cl',formatLabel:'33 cl',normalizedMl:330,price:0,sku:'',packageType:'caja',unitsPerPackage:undefined});
export default function CatalogPage({products,isResponsable,onSave,onStockChange,onDelete,notify,onStartScan,scannedBarcode,onBarcodeHandled}:Props) {
 const [search,setSearch]=useState(''); const [category,setCategory]=useState('ALL');
 const [editing,setEditing]=useState<CatalogProduct|null|false>(false);
 const [draft,setDraft]=useState<CatalogDraft>(empty()); const [packageSizeText,setPackageSizeText]=useState(''); const [stockPackages,setStockPackages]=useState(0); const [looseUnits,setLooseUnits]=useState(0); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [lookupMessage,setLookupMessage]=useState(''); const [photoPreview,setPhotoPreview]=useState(''); const [visionBusy,setVisionBusy]=useState(false); const [photoError,setPhotoError]=useState(''); const [expandedSummary,setExpandedSummary]=useState<'products'|'categories'|'stock'|'reorder'|null>(null);
 const filtered=useMemo(()=>products.filter(p=>(category==='ALL'||p.category===category)&&`${p.name} ${p.brand??''} ${p.sku??''} ${p.category} ${p.formatLabel??''}`.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,'es')),[products,category,search]);
 const categoriesShown=categories;
 const open=(product:CatalogProduct|null)=>{const next=product?{...empty(),...product}:empty();const packSize=Math.max(1,Number(next.unitsPerPackage)||1);setEditing(product);setDraft(next);setPackageSizeText(Number(next.unitsPerPackage)>0?String(next.unitsPerPackage):'');setStockPackages(product?Math.floor(product.stock/packSize):0);setLooseUnits(product?product.stock%packSize:0);setError('');setLookupMessage('');setPhotoPreview('');setPhotoError('');};
 const setPackageCount=(value:number)=>{const count=Math.max(0,Math.floor(Number.isFinite(value)?value:0));setStockPackages(count);const packSize=Number(packageSizeText);if(Number.isFinite(packSize)&&packSize>0)setDraft(old=>({...old,stock:count*packSize+looseUnits}));};
 const setPackageSize=(raw:string)=>{setPackageSizeText(raw);if(raw.trim()===''){setDraft(old=>({...old,unitsPerPackage:undefined}));return;}const parsed=Number(raw);if(!Number.isFinite(parsed)||parsed<1||parsed>1000){setDraft(old=>({...old,unitsPerPackage:undefined}));return;}const packSize=Math.floor(parsed);const total=Math.max(0,Number(draft.stock)||0);const count=Math.floor(total/packSize);const remainder=total%packSize;setStockPackages(count);setLooseUnits(remainder);setDraft(old=>({...old,unitsPerPackage:packSize,stock:total}));};

 useEffect(()=>{
  if(!scannedBarcode) return;
  const code=scannedBarcode.trim();
  const existing=products.find(p=>(p.barcode||'').trim()===code);
  if(existing){
   const next={...empty(),...existing};const packSize=Math.max(1,Number(next.unitsPerPackage)||1);
   setPackageSizeText(Number(next.unitsPerPackage)>0?String(next.unitsPerPackage):'');
   setCategory('ALL');setSearch(existing.name);setEditing(existing);setDraft(next);
   setStockPackages(Math.floor(existing.stock/packSize));setLooseUnits(existing.stock%packSize);
  }else{
   setEditing(null);setDraft({...empty(),barcode:code});setPackageSizeText('');setStockPackages(0);setLooseUnits(0);
  }
  setError('');setLookupMessage('Analizando bebida…');
  let active=true;
  const lookup=async()=>{
   try{
    const response=await fetch(BEVERAGE_API_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({codigo:code})});
    const result=await response.json() as {ok?:boolean;producto?:{nombre?:string;marca?:string;categoria?:string;formato?:string};error?:string};
    if(!response.ok||result.ok!==true||!result.producto)throw new Error(result.error||'La API no ha podido reconocer este código.');
    if(!active)return;
    const product=result.producto;
    const categoryText=(product.categoria||'').trim();
    const categoryKey=categoryText.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
    const aliases:Record<string,string>={cervezas:'Cerveza',beer:'Cerveza',beers:'Cerveza',aguas:'Agua',water:'Agua',waters:'Agua',refresco:'Refrescos',softdrinks:'Refrescos',sodas:'Refrescos',vino:'Vino Tinto',wine:'Vino Tinto',whiskey:'whisky',whiskies:'whisky',gins:'Ginebra',gin:'Ginebra',rums:'Ron',rum:'Ron'};
    const matchedCategory=categories.find(value=>value.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()===categoryKey);
    const categoryName=matchedCategory||aliases[categoryKey]||categories.find(value=>value.toLowerCase()===categoryText.toLowerCase())||'Varios';
    const format=(product.formato||'').trim();
    const match=format.match(/(\\d+(?:[.,]\\d+)?)\\s*(ml|cl|dl|l)\\b/i);
    const amount=match?Number(match[1].replace(',','.')):undefined;
    const rawUnit=match?.[2].toLowerCase();
    const volumeUnit=(rawUnit==='l'?'L':rawUnit) as Unit|undefined;
    setDraft(old=>({...old,barcode:code,name:product.nombre?.trim()||old.name,brand:product.marca?.trim()||old.brand,category:categoryName,volumeAmount:amount??old.volumeAmount,volumeUnit:volumeUnit??old.volumeUnit,formatLabel:format||old.formatLabel,normalizedMl:amount!==undefined&&volumeUnit?mlValue(amount,volumeUnit):old.normalizedMl}));
    setLookupMessage(existing?'Bebida reconocida. Se han actualizado los datos de la ficha existente; revisa y guarda.':'Bebida reconocida. Revisa los datos, ajusta el stock y guarda en el inventario.');
    notify(`Bebida reconocida: ${product.nombre||code}.`);
   }catch(reason){
    if(!active)return;
    setLookupMessage(reason instanceof Error?`No se pudo reconocer automáticamente: ${reason.message} Puedes completar la ficha manualmente.`:'No se pudo reconocer automáticamente. Completa la ficha manualmente.');
   }finally{if(active)onBarcodeHandled();}
  };
  void lookup();
  return()=>{active=false;};
 },[scannedBarcode]);
 const set=(key:keyof CatalogDraft,value:string|number)=>setDraft(old=>({...old,[key]:value}));

 const analyzePhoto=async(file?:File)=>{
  if(!file)return;
  setPhotoError('');
  if(!file.type.startsWith('image/')){setPhotoError('Selecciona una fotografía válida.');return;}
  setVisionBusy(true);setLookupMessage('Analizando bebida…');
  try{
   const bitmap=await createImageBitmap(file);
   const scale=Math.min(1,800/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const context=canvas.getContext('2d');
   if(!context)throw new Error('No se ha podido preparar la fotografía.');
   context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   const dataUrl=canvas.toDataURL('image/jpeg',0.78);
   const base64=dataUrl.slice(dataUrl.indexOf(',')+1);
   setPhotoPreview(dataUrl);
   const response=await fetch(BEVERAGE_API_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({imagen:base64})});
   const result=await response.json() as {ok?:boolean;producto?:{nombre?:string;marca?:string;categoria?:string;formato?:string};error?:string};
   if(!response.ok||result.ok!==true||!result.producto)throw new Error(result.error||'La API no ha podido reconocer la fotografía.');
   const product=result.producto;
   const categoryText=(product.categoria||'').trim();
   const categoryKey=categoryText.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
   const aliases:Record<string,string>={cervezas:'Cerveza',beer:'Cerveza',beers:'Cerveza',aguas:'Agua',water:'Agua',waters:'Agua',refresco:'Refrescos',softdrinks:'Refrescos',sodas:'Refrescos',vino:'Vino Tinto',wine:'Vino Tinto',whiskey:'whisky',whiskies:'whisky',gins:'Ginebra',gin:'Ginebra',rums:'Ron',rum:'Ron'};
   const matchedCategory=categories.find(value=>value.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()===categoryKey);
   const categoryValue=matchedCategory||aliases[categoryKey]||'Varios';
   const format=(product.formato||'').trim();
   const match=format.match(/(\\d+(?:[.,]\\d+)?)\\s*(ml|cl|dl|l)\\b/i);
   const amount=match?Number(match[1].replace(',','.')):undefined;
   const rawUnit=match?.[2].toLowerCase();
   const volumeUnit=(rawUnit==='l'?'L':rawUnit) as Unit|undefined;
   setDraft(old=>({...old,name:product.nombre?.trim()||old.name,brand:product.marca?.trim()||old.brand,category:categoryValue,volumeAmount:amount??old.volumeAmount,volumeUnit:volumeUnit??old.volumeUnit,formatLabel:format||old.formatLabel,normalizedMl:amount!==undefined&&volumeUnit?mlValue(amount,volumeUnit):old.normalizedMl}));
   setLookupMessage('Bebida reconocida mediante fotografía. Revisa los cuatro datos, ajusta la cantidad y guarda en el inventario.');
  }catch(error){setPhotoError(error instanceof Error?error.message:'No se pudo analizar la fotografía.');}
  finally{setVisionBusy(false);}
 };
 const submit=async(e:FormEvent)=>{e.preventDefault();setError('');
  if(!draft.name.trim()||!draft.category.trim()||!Number.isFinite(draft.stock)||draft.stock<0||draft.minStock<0||draft.recommended<0||Number(draft.price)<0){setError('Revisa nombre, categoría, stock y precio.');return;}
  const amount=Number(draft.volumeAmount)||0; const unit=(draft.volumeUnit||'ud') as Unit;
  const normalized=mlValue(amount,unit);
  const safePackageSize=Number(packageSizeText);const payload={...draft,unitsPerPackage:Number.isFinite(safePackageSize)&&safePackageSize>=1&&safePackageSize<=1000?Math.floor(safePackageSize):undefined,name:draft.name.trim(),barcode:draft.barcode.trim(),brand:(draft.brand??'').trim(),category:draft.category.trim(),volumeAmount:amount,volumeUnit:unit,formatLabel:amount>0?volumeLabel(amount,unit):(draft.formatLabel||'Sin formato'),normalizedMl:normalized,price:Number(draft.price)||0,sku:(draft.sku??'').trim(),notes:(draft.notes??'').trim()};
  setBusy(true);try{await onSave(payload,editing||null);setEditing(false);notify(editing?'Ficha actualizada.':'Producto añadido al almacén y catálogo.');}catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar el producto.');}finally{setBusy(false);}
 };
 return <section>
  <div className="page-heading"><div><p className="eyebrow">CATÁLOGO INTEGRADO · CONTROL BAR</p><h1>Catálogo de productos</h1><p className="muted">Una sola ficha por producto: catálogo, almacén, stock y reposición comparten los mismos datos.</p></div><div className="catalog-heading-actions"><button className="button button-outline" onClick={onStartScan}><Barcode size={18}/>Escanear código</button>{isResponsable&&<button className="button button-primary" onClick={()=>open(null)}><Plus size={18}/>Nuevo producto</button>}</div></div>
  <div className="stats-grid">
   <button type="button" className={`stat-card summary-card ${expandedSummary==='products'?'summary-active':''}`} aria-expanded={expandedSummary==='products'} onClick={()=>setExpandedSummary(v=>v==='products'?null:'products')}><span className="stat-value">{products.length}</span><span className="stat-label">Productos</span></button>
   <button type="button" className={`stat-card summary-card ${expandedSummary==='categories'?'summary-active':''}`} aria-expanded={expandedSummary==='categories'} onClick={()=>setExpandedSummary(v=>v==='categories'?null:'categories')}><span className="stat-value">{new Set(products.map(p=>p.category)).size}</span><span className="stat-label">Categorías</span></button>
   <button type="button" className={`stat-card summary-card ${expandedSummary==='stock'?'summary-active':''}`} aria-expanded={expandedSummary==='stock'} onClick={()=>setExpandedSummary(v=>v==='stock'?null:'stock')}><span className="stat-value">{products.reduce((n,p)=>n+p.stock,0)}</span><span className="stat-label">Unidades en almacén</span></button>
   <button type="button" className={`stat-card summary-card ${expandedSummary==='reorder'?'summary-active':''}`} aria-expanded={expandedSummary==='reorder'} onClick={()=>setExpandedSummary(v=>v==='reorder'?null:'reorder')}><span className="stat-value">{products.filter(p=>p.stock<p.minStock).length}</span><span className="stat-label">Para reponer</span></button>
  </div>
  {expandedSummary&&<div className="summary-details" aria-live="polite">
   <div className="summary-details-head"><h2>{expandedSummary==='products'?'Listado de productos':expandedSummary==='categories'?'Desglose por categorías':expandedSummary==='stock'?'Unidades disponibles en almacén':'Productos para reponer'}</h2><button type="button" className="icon-button" onClick={()=>setExpandedSummary(null)} aria-label="Cerrar detalle"><X size={17}/></button></div>
   {expandedSummary==='products'&&<div className="summary-detail-list">{products.length?products.slice().sort((a,b)=>a.name.localeCompare(b.name,'es')).map(p=><div className="summary-detail-row" key={p.id}><b>{p.name}</b><span>{p.brand||p.category}</span><strong>{p.stock} uds.</strong></div>):<p className="muted">Todavía no hay productos registrados.</p>}</div>}
   {expandedSummary==='categories'&&<div className="summary-detail-list">{categories.map(c=>({name:c,count:products.filter(p=>p.category===c).length})).filter(c=>c.count>0).map(c=><div className="summary-detail-row" key={c.name}><b>{c.name}</b><span>{c.count} productos</span></div>)}</div>}
   {expandedSummary==='stock'&&<div className="summary-detail-list">{products.filter(p=>p.stock>0).length?products.filter(p=>p.stock>0).slice().sort((a,b)=>a.name.localeCompare(b.name,'es')).map(p=><div className="summary-detail-row" key={p.id}><b>{p.name}</b><span>{Number(p.unitsPerPackage)>0?`${Math.floor(p.stock/Number(p.unitsPerPackage))} ${p.packageType==='caja'?'cajas':(p.packageType||'paquete')+'s'}`:'Stock sin desglose de cajas'}</span><strong>{p.stock} uds.</strong></div>):<p className="muted">No hay unidades disponibles en almacén.</p>}</div>}
   {expandedSummary==='reorder'&&<div className="summary-detail-list">{products.filter(p=>p.stock<p.minStock).length?products.filter(p=>p.stock<p.minStock).map(p=><div className="summary-detail-row" key={p.id}><b>{p.name}</b><span>Stock: {p.stock} · Mínimo: {p.minStock}</span></div>):<p className="muted">No hay productos pendientes de reposición.</p>}</div>}
  </div>}
  <div className="toolbar"><label className="searchbox"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar nombre, marca, categoría o formato"/></label><select className="catalog-filter" value={category} onChange={e=>setCategory(e.target.value)}><option value="ALL">Todas las categorías</option>{categoriesShown.map(c=><option key={c}>{c}</option>)}</select></div>
  {filtered.length===0?<div className="empty-state"><span className="empty-icon"><Package/></span><h3>{products.length?'No hay coincidencias':'El catálogo está vacío'}</h3><p className="muted">Añade bebidas y productos desde aquí. Aparecerán automáticamente en el almacén y en los pedidos.</p>{isResponsable&&<button className="button button-primary" onClick={()=>open(null)}><Plus size={18}/>Registrar producto</button>}</div>:
   <div className="catalog-list">{filtered.map(p=><article className="catalog-card" key={p.id}><div className="catalog-main"><div><h3>{p.name}</h3><p className="muted">{p.brand||'Sin marca'} · {p.category} · {p.formatLabel||p.unit}</p>{p.sku&&<small>SKU: {p.sku}</small>}{p.notes&&<p className="catalog-notes">{p.notes}</p>}</div><div className="catalog-price">{Number(p.price||0).toLocaleString('es-ES',{style:'currency',currency:'EUR'})}</div></div>
    <div className="catalog-controls"><span className="tag tag-green">{(p.unitsPerPackage??0)>1?`Stock · ${Math.floor(p.stock/(p.unitsPerPackage??1))} ${p.packageType==='caja'?'cajas':(p.packageType||'caja')+'s'} · ${p.stock} unidades`:`Stock disponible · ${p.stock} unidades`}</span><div className="catalog-stepper"><button className="stock-button" disabled={p.stock<=0} onClick={()=>void onStockChange(p,-1)} aria-label="Restar stock"><Minus size={16}/></button><button className="stock-button stock-plus" onClick={()=>void onStockChange(p,1)} aria-label="Sumar stock"><Plus size={16}/></button></div>{isResponsable&&<><button className="button button-small button-outline" onClick={()=>open(p)}><Pencil size={14}/>Editar</button><button className="icon-button danger" onClick={()=>void onDelete(p)} aria-label="Eliminar producto"><Trash2 size={16}/></button></>}</div>
   </article>)}</div>}
  {editing!==false&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setEditing(false);}}><section className="modal modal-wide" role="dialog" aria-modal="true" aria-label="Ficha de producto"><header className="modal-head"><h2>{editing?'Editar producto':'Nuevo producto'}</h2><button className="icon-button" onClick={()=>setEditing(false)} aria-label="Cerrar"><X/></button></header>
   <form className="form-grid" onSubmit={submit}>
    <div className="form-full photo-ai-panel">
      <strong>Escáner inteligente de bebidas</strong>
      <p className="muted small">Lee el código de barras en directo o fotografía la botella/etiqueta. Se enviarán los datos a tu API y podrás revisar la ficha antes de guardarla.</p>
      <div className="photo-ai-actions">
       <button type="button" className="button button-outline" disabled={visionBusy} onClick={onStartScan}><Barcode size={17}/>Leer código en directo</button>
       <label className="button button-primary"><Camera size={17}/>Hacer foto<input type="file" accept="image/*" capture="environment" disabled={visionBusy} onChange={e=>{void analyzePhoto(e.target.files?.[0]);e.currentTarget.value='';}} hidden/></label>
       <label className="button button-outline"><ImagePlus size={17}/>Subir foto<input type="file" accept="image/*" disabled={visionBusy} onChange={e=>{void analyzePhoto(e.target.files?.[0]);e.currentTarget.value='';}} hidden/></label>
      </div>
      {photoPreview&&<img className="photo-ai-preview" src={photoPreview} alt="Foto seleccionada para reconocer la bebida"/>}
      {visionBusy&&<p className="notice notice-info">Analizando bebida…</p>}
      {photoError&&<p className="notice notice-error">{photoError}</p>}
    </div>
    {lookupMessage&&<div className="notice notice-info form-full">{lookupMessage}</div>}{error&&<div className="notice notice-error form-full">{error}</div>}
    <label className="field">Nombre<input required maxLength={100} value={draft.name} onChange={e=>set('name',e.target.value)}/></label>
    <label className="field">Marca<input value={draft.brand??''} onChange={e=>set('brand',e.target.value)} placeholder="Marca"/></label>
    <label className="field">Categoría<select required value={draft.category} onChange={e=>set('category',e.target.value)}><option value="" disabled>Categoría de bebida</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
    <div className="field form-full"><span>¿De cuánto es cada botella o envase?</span><div className="format-select-row">
      <label className="field"><span>Cantidad (0 a 60)</span><select value={draft.volumeAmount??0} onChange={e=>set('volumeAmount',Number(e.target.value))}>{Array.from({length:121},(_,i)=>i/2).map(n=><option key={n} value={n}>{Number.isInteger(n)?n:n.toLocaleString('es-ES',{maximumFractionDigits:1})}</option>)}</select></label>
      <label className="field"><span>Medida</span><select value={draft.volumeUnit??'cl'} onChange={e=>set('volumeUnit',e.target.value)}>{units.map(u=><option key={u} value={u}>{unitNames[u]}</option>)}</select></label>
    </div><small className="muted">Ejemplos: 33 cl, 1 L, 1,5 L o 500 ml. Puedes elegir de 0 a 60, también con medios puntos.</small></div>
    <div className="field form-full"><span>¿Cómo viene agrupado el producto para pedirlo?</span><div className="format-select-row">
      <label className="field"><span>Tipo de envase de pedido</span><select value={draft.packageType??'caja'} onChange={e=>set('packageType',e.target.value)}>{['caja','paquete','pack','bandeja','fardo','saco'].map(v=><option key={v} value={v}>{v.charAt(0).toUpperCase()+v.slice(1)}</option>)}</select></label>
      <label className="field"><span>Unidades por cada {draft.packageType??'caja'}</span><input type="number" min="1" max="1000" step="1" value={packageSizeText} placeholder="Ej. 12 o 24" onChange={e=>setPackageSize(e.target.value)}/></label>
    </div><small className="muted">Ejemplos: caja de 12 botellas de 1,5 L o paquete de 24 botellas pequeñas de 33 cl.</small></div>
    <label className="field">Stock disponible ({draft.packageType??'cajas'})<input required type="number" min="0" max="1000000" step="1" value={stockPackages||''} placeholder="Ej. 5" onChange={e=>setPackageCount(Number(e.target.value))}/></label>
    <div className="field"><span>Total calculado en botellas/unidades</span><strong className="stock-total-preview">{draft.stock.toLocaleString('es-ES')} { ['Cerveza','Refrescos','Agua','Vino Tinto','Vino Blanco','Tinto de Verano','Whisky Primera Marca','whisky','Ginebra Primera Marca','Ginebra','Ron Primera Marca','Ron'].includes(draft.category) ? 'botellas/unidades' : 'unidades'}</strong><small className="muted">{stockPackages} {draft.packageType==='caja'?'cajas':(draft.packageType??'caja')+'s'} × {Number(draft.unitsPerPackage)||0} + {looseUnits} sueltas.</small></div>
    <label className="field">SKU / referencia<input value={draft.sku??''} onChange={e=>set('sku',e.target.value)}/></label>
    <label className="field">Código de barras<input value={draft.barcode} onChange={e=>set('barcode',e.target.value)}/></label>
    <label className="field">Observaciones<textarea rows={2} value={draft.notes??''} onChange={e=>set('notes',e.target.value)}/></label>
    <div className="form-full modal-actions"><button type="button" className="button button-outline" onClick={()=>setEditing(false)}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy?'Guardando…':'Guardar ficha'}</button></div>
   </form></section></div>}
 </section>;
}
