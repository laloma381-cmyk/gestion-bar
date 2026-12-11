import type { FormatPreset, VolumeUnit } from '../types/product';

export const BLUEPRINT_LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 120,
  BRAND_MAX: 80,
  CATEGORY_MIN: 1,
  CATEGORY_MAX: 60,
  FORMAT_LABEL_MAX: 32,
  SKU_MAX: 64,
  NOTES_MAX: 300,
  VOLUME_MAX: 100000,
  PRICE_MAX: 1000000,
  STOCK_MAX: 1000000,
  ALLOWED_UNITS: ['ml', 'cl', 'L', 'g', 'kg', 'ud'] as VolumeUnit[],
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export const DEFAULT_CATEGORIES: string[] = [
  'Refrescos',
  'Aguas',
  'Cervezas',
  'Vinos y Licores',
  'Zumos y Néctares',
  'Lácteos y Vegetales',
  'Café e Infusiones',
  'Aceites y Vinagres',
  'Conservas y Despensa',
  'Limpieza',
];

export const VOLUME_PRESETS: FormatPreset[] = [
  { id: '20cl', label: '20 cl', amount: 20, unit: 'cl', hint: 'Botellín' },
  { id: '25cl', label: '25 cl', amount: 25, unit: 'cl', hint: 'Lata mini' },
  { id: '33cl', label: '33 cl', amount: 33, unit: 'cl', hint: 'Lata / Tercio' },
  { id: '500ml', label: '500 ml', amount: 500, unit: 'ml', hint: 'Botella individual' },
  { id: '750ml', label: '750 ml', amount: 750, unit: 'ml', hint: 'Botella estándar' },
  { id: '1L', label: '1 L', amount: 1, unit: 'L', hint: 'Brik / Botella' },
  { id: '1.5L', label: '1,5 L', amount: 1.5, unit: 'L', hint: 'Familiar' },
  { id: '2L', label: '2 L', amount: 2, unit: 'L', hint: 'Ahorro' },
  { id: '5L', label: '5 L', amount: 5, unit: 'L', hint: 'Garrafa' },
];

export const VOLUME_UNIT_OPTIONS: { value: VolumeUnit; label: string; description: string }[] = [
  { value: 'cl', label: 'cl', description: 'Centilitros (ej. 33 cl)' },
  { value: 'ml', label: 'ml', description: 'Mililitros (ej. 500 ml)' },
  { value: 'L', label: 'L', description: 'Litros (ej. 1 L, 1,5 L)' },
  { value: 'g', label: 'g', description: 'Gramos (ej. 250 g)' },
  { value: 'kg', label: 'kg', description: 'Kilogramos (ej. 1 kg)' },
  { value: 'ud', label: 'ud', description: 'Unidades / Pack' },
];

export function parseLocaleDecimal(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return NaN;
  return Number(normalized);
}

export function formatNumberEs(value: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatVolumeLabel(amount: number, unit: VolumeUnit): string {
  const formattedAmount = formatNumberEs(amount, 3);
  return `${formattedAmount} ${unit}`.slice(0, BLUEPRINT_LIMITS.FORMAT_LABEL_MAX);
}

export function computeNormalizedMl(amount: number, unit: VolumeUnit): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  switch (unit) {
    case 'ml':
      return Math.round(amount * 100) / 100;
    case 'cl':
      return Math.round(amount * 10 * 100) / 100;
    case 'L':
      return Math.round(amount * 1000 * 100) / 100;
    default:
      return 0;
  }
}

export function formatPriceEur(price: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatPricePerLiter(price: number, normalizedMl: number): string | null {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(normalizedMl) || normalizedMl <= 0) {
    return null;
  }
  const perLiter = price / (normalizedMl / 1000);
  return `${new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(perLiter)} €/L`;
}

export interface ValidatedProductPayload {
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
}

export function validateProductInput(values: {
  name: string;
  brand: string;
  category: string;
  volumeAmount: string;
  volumeUnit: VolumeUnit;
  price: string;
  stock: string;
  sku: string;
  notes: string;
}): { ok: true; data: ValidatedProductPayload } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const name = values.name.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX);
  if (name.length < BLUEPRINT_LIMITS.NAME_MIN) {
    errors.name = 'Introduce el nombre del producto.';
  }

  const category = values.category.trim().slice(0, BLUEPRINT_LIMITS.CATEGORY_MAX);
  if (category.length < BLUEPRINT_LIMITS.CATEGORY_MIN) {
    errors.category = 'Selecciona o crea una categoría para el producto.';
  }

  const volumeAmount = parseLocaleDecimal(values.volumeAmount);
  if (!Number.isFinite(volumeAmount) || volumeAmount <= 0 || volumeAmount > BLUEPRINT_LIMITS.VOLUME_MAX) {
    errors.volumeAmount = 'Indica una cantidad válida (ej. 33, 500, 1 o 1,5).';
  }

  if (!BLUEPRINT_LIMITS.ALLOWED_UNITS.includes(values.volumeUnit)) {
    errors.volumeUnit = 'Selecciona una unidad válida (cl, ml, L, g, kg, ud).';
  }

  const rawPrice = values.price.trim();
  const price = rawPrice === '' ? 0 : parseLocaleDecimal(rawPrice);
  if (!Number.isFinite(price) || price < 0 || price > BLUEPRINT_LIMITS.PRICE_MAX) {
    errors.price = 'El precio debe ser un número mayor o igual a 0.';
  }

  const rawStock = values.stock.trim();
  const parsedStock = rawStock === '' ? 0 : Number(rawStock);
  if (
    !Number.isFinite(parsedStock) ||
    !Number.isInteger(parsedStock) ||
    parsedStock < 0 ||
    parsedStock > BLUEPRINT_LIMITS.STOCK_MAX
  ) {
    errors.stock = 'El stock debe ser un número entero mayor o igual a 0.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const roundedVolume = Math.round(volumeAmount * 1000) / 1000;
  const roundedPrice = Math.round(price * 100) / 100;

  return {
    ok: true,
    data: {
      name,
      brand: values.brand.trim().slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
      category,
      volumeAmount: roundedVolume,
      volumeUnit: values.volumeUnit,
      formatLabel: formatVolumeLabel(roundedVolume, values.volumeUnit),
      normalizedMl: computeNormalizedMl(roundedVolume, values.volumeUnit),
      price: roundedPrice,
      stock: parsedStock,
      sku: values.sku.trim().slice(0, BLUEPRINT_LIMITS.SKU_MAX),
      notes: values.notes.trim().slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
    },
  };
}
