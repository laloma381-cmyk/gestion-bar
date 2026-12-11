import { useCallback, useEffect, useState } from 'react';
import {
  type User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  computeNormalizedMl,
  formatVolumeLabel,
  type ValidatedProductPayload,
} from '../lib/validation';
import { SAMPLE_PRODUCTS } from '../data/sampleProducts';
import type { CustomCategory, Product } from '../types/product';

function generateSafeDocId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function useCatalog() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProducts([]);
        setCustomCategories([]);
        setLoadingData(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    setLoadingData(true);
    const productsPath = 'products';
    const productsQuery = query(
      collection(db, productsPath),
      where('ownerId', '==', uid),
      limit(250)
    );

    const unsubscribeProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(data.ownerId ?? ''),
            name: String(data.name ?? ''),
            brand: String(data.brand ?? ''),
            category: String(data.category ?? ''),
            volumeAmount: Number(data.volumeAmount ?? 0),
            volumeUnit: (data.volumeUnit ?? 'ml') as Product['volumeUnit'],
            formatLabel: String(data.formatLabel ?? ''),
            normalizedMl: Number(data.normalizedMl ?? 0),
            price: Number(data.price ?? 0),
            stock: Number(data.stock ?? 0),
            sku: String(data.sku ?? ''),
            notes: String(data.notes ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setProducts(list);
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, productsPath);
      }
    );

    const categoriesPath = 'categories';
    const categoriesQuery = query(
      collection(db, categoriesPath),
      where('ownerId', '==', uid),
      limit(100)
    );

    const unsubscribeCategories = onSnapshot(
      categoriesQuery,
      (snapshot) => {
        const cats: CustomCategory[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(data.ownerId ?? ''),
            name: String(data.name ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        cats.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setCustomCategories(cats);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, categoriesPath);
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeCategories();
    };
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Se cerró la ventana de inicio de sesión antes de completar el acceso.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('El navegador bloqueó la ventana emergente. Permite las ventanas emergentes para iniciar sesión.');
      } else {
        setAuthError('No se pudo iniciar sesión con Google. Inténtalo de nuevo.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setActionError(null);
    try {
      await signOut(auth);
    } catch {
      setActionError('No se pudo cerrar la sesión.');
    }
  }, []);

  const createProduct = useCallback(
    async (payload: ValidatedProductPayload): Promise<void> => {
      if (!uid) return;
      setActionError(null);
      const id = generateSafeDocId('prod');
      const path = `products/${id}`;
      try {
        await setDoc(doc(db, 'products', id), {
          ownerId: uid,
          name: payload.name,
          brand: payload.brand,
          category: payload.category,
          volumeAmount: payload.volumeAmount,
          volumeUnit: payload.volumeUnit,
          formatLabel: payload.formatLabel,
          normalizedMl: payload.normalizedMl,
          price: payload.price,
          stock: payload.stock,
          sku: payload.sku,
          notes: payload.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateProduct = useCallback(
    async (productId: string, payload: ValidatedProductPayload): Promise<void> => {
      if (!uid) return;
      setActionError(null);
      const path = `products/${productId}`;
      try {
        await updateDoc(doc(db, 'products', productId), {
          name: payload.name,
          brand: payload.brand,
          category: payload.category,
          volumeAmount: payload.volumeAmount,
          volumeUnit: payload.volumeUnit,
          formatLabel: payload.formatLabel,
          normalizedMl: payload.normalizedMl,
          price: payload.price,
          stock: payload.stock,
          sku: payload.sku,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const adjustStock = useCallback(
    async (product: Product, delta: number): Promise<void> => {
      if (!uid) return;
      const nextStock = Math.max(0, Math.min(BLUEPRINT_LIMITS.STOCK_MAX, Math.round(product.stock + delta)));
      if (nextStock === product.stock) return;
      setActionError(null);
      const path = `products/${product.id}`;
      try {
        await updateDoc(doc(db, 'products', product.id), {
          stock: nextStock,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteProduct = useCallback(
    async (productId: string): Promise<void> => {
      if (!uid) return;
      setActionError(null);
      const path = `products/${productId}`;
      try {
        await deleteDoc(doc(db, 'products', productId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const createCategory = useCallback(
    async (rawName: string): Promise<string | null> => {
      if (!uid) return null;
      const cleanName = rawName.trim().slice(0, BLUEPRINT_LIMITS.CATEGORY_MAX);
      if (!cleanName) return null;
      setActionError(null);
      const id = generateSafeDocId('cat');
      const path = `categories/${id}`;
      try {
        await setDoc(doc(db, 'categories', id), {
          ownerId: uid,
          name: cleanName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return cleanName;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteCategory = useCallback(
    async (categoryId: string): Promise<void> => {
      if (!uid) return;
      setActionError(null);
      const path = `categories/${categoryId}`;
      try {
        await deleteDoc(doc(db, 'categories', categoryId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const seedSampleCatalog = useCallback(async (): Promise<void> => {
    if (!uid) return;
    setActionError(null);
    const batch = writeBatch(db);
    for (const item of SAMPLE_PRODUCTS) {
      const id = generateSafeDocId('prod');
      const ref = doc(db, 'products', id);
      batch.set(ref, {
        ownerId: uid,
        name: item.name.slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        brand: item.brand.slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
        category: item.category.slice(0, BLUEPRINT_LIMITS.CATEGORY_MAX),
        volumeAmount: item.volumeAmount,
        volumeUnit: item.volumeUnit,
        formatLabel: formatVolumeLabel(item.volumeAmount, item.volumeUnit),
        normalizedMl: computeNormalizedMl(item.volumeAmount, item.volumeUnit),
        price: item.price,
        stock: item.stock,
        sku: item.sku.slice(0, BLUEPRINT_LIMITS.SKU_MAX),
        notes: item.notes.slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }, [uid]);

  return {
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
  };
}
