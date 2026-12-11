import type { VolumeUnit } from '../types/product';

export interface SampleProductSeed {
  name: string;
  brand: string;
  category: string;
  volumeAmount: number;
  volumeUnit: VolumeUnit;
  price: number;
  stock: number;
  sku: string;
  notes: string;
}

export const SAMPLE_PRODUCTS: SampleProductSeed[] = [
  {
    name: 'Coca-Cola Original',
    brand: 'Coca-Cola',
    category: 'Refrescos',
    volumeAmount: 33,
    volumeUnit: 'cl',
    price: 0.95,
    stock: 48,
    sku: 'REF-CC-33CL',
    notes: 'Lata estándar refrigerada',
  },
  {
    name: 'Coca-Cola Zero Azúcar',
    brand: 'Coca-Cola',
    category: 'Refrescos',
    volumeAmount: 1.5,
    volumeUnit: 'L',
    price: 2.15,
    stock: 18,
    sku: 'REF-CCZ-15L',
    notes: 'Botella PET formato familiar',
  },
  {
    name: 'Agua Mineral Natural',
    brand: 'Font Vella',
    category: 'Aguas',
    volumeAmount: 500,
    volumeUnit: 'ml',
    price: 0.65,
    stock: 72,
    sku: 'AGU-FV-500ML',
    notes: 'Tapón estándar mineralización débil',
  },
  {
    name: 'Agua Mineral Natural',
    brand: 'Font Vella',
    category: 'Aguas',
    volumeAmount: 1.5,
    volumeUnit: 'L',
    price: 0.98,
    stock: 36,
    sku: 'AGU-FV-15L',
    notes: 'Pack almacén diario',
  },
  {
    name: 'Cerveza Especial Tercio',
    brand: 'Estrella Galicia',
    category: 'Cervezas',
    volumeAmount: 33,
    volumeUnit: 'cl',
    price: 1.25,
    stock: 60,
    sku: 'CER-EG-33CL',
    notes: 'Botella de vidrio retornable',
  },
  {
    name: 'Zumo de Naranja Exprimido',
    brand: 'Don Simón',
    category: 'Zumos y Néctares',
    volumeAmount: 1,
    volumeUnit: 'L',
    price: 2.45,
    stock: 22,
    sku: 'ZUM-DS-1L',
    notes: 'Brik refrigerado sin azúcares añadidos',
  },
  {
    name: 'Leche Semidesnatada',
    brand: 'Central Lechera Asturiana',
    category: 'Lácteos y Vegetales',
    volumeAmount: 1,
    volumeUnit: 'L',
    price: 1.18,
    stock: 40,
    sku: 'LAC-CLA-1L',
    notes: 'Brik UHT',
  },
  {
    name: 'Aceite de Oliva Virgen Extra',
    brand: 'Carbonell',
    category: 'Aceites y Vinagres',
    volumeAmount: 750,
    volumeUnit: 'ml',
    price: 8.9,
    stock: 12,
    sku: 'ACE-CAR-750ML',
    notes: 'Botella vidrio oscuro',
  },
];
