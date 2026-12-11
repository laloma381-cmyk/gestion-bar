import type { Timestamp } from 'firebase/firestore';

export type VolumeUnit = 'ml' | 'cl' | 'L' | 'g' | 'kg' | 'ud';

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  category: string;
  volumeAmount: number;
  volumeUnit: VolumeUnit;
  formatLabel: string;
  normalizedMl: number;
  price: number;
  stock: number;
  sku: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProductFormValues {
  name: string;
  brand: string;
  category: string;
  volumeAmount: string;
  volumeUnit: VolumeUnit;
  price: string;
  stock: string;
  sku: string;
  notes: string;
}

export interface CustomCategory {
  id: string;
  ownerId: string;
  name: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FormatPreset {
  id: string;
  label: string;
  amount: number;
  unit: VolumeUnit;
  hint: string;
}

export type SortField = 'name' | 'category' | 'normalizedMl' | 'price' | 'stock' | 'updatedAt';
export type SortDirection = 'asc' | 'desc';
export type ViewMode = 'table' | 'grid';
