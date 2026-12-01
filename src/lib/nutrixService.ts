import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { estimateIngredientGrams } from '../data/tacoDatabase.ts';
import {
  DEFAULT_APP_CONFIG,
  type AnalyticsEventName,
  type AnalyticsEventRecord,
  type AppConfig,
  type EconomyEntry,
  type EntitlementStatus,
  type MealPlanDay,
  type MeasureUnit,
  type NutritionLog,
  type PantryItem,
  type PlanType,
  type SavedRecipe,
  type ShoppingItem,
  type StorageLocation,
  type SubscriptionEntitlement,
  type SubscriptionProvider,
  type UserProfile,
  type WeeklyMealPlan,
} from '../types/nutrix.ts';
import { trackCompleteRegistrationOnce } from './checkoutLinks.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { getCurrentIsoWeekKey } from './formatters.ts';

function generateSafeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStringList(arr: string[] | undefined, maxItems: number, maxLen = 60): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => String(s).trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

// --- Analytics & Conversion Tracking (LGPD Consent-Aware) ---
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

export async function logAnalyticsEvent(params: {
  userId: string;
  eventName: AnalyticsEventName;
  plan: PlanType;
  metadata?: string;
  analyticsConsent?: boolean;
}) {
  const eventId = generateSafeId('evt');
  const path = `analyticsEvents/${eventId}`;
  try {
    await setDoc(doc(db, 'analyticsEvents', eventId), {
      userId: params.userId,
      eventName: params.eventName,
      plan: params.plan,
      metadata: (params.metadata || '').slice(0, 400),
      createdAt: serverTimestamp(),
    });

    // Optional GA4 / Meta Pixel dispatch ONLY when user consented under LGPD
    if (params.analyticsConsent) {
      if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
        window.gtag('event', params.eventName, { plan: params.plan });
      }
      if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
        const isBasicTarget = (params.metadata || '').includes('target:basic');
        const value = isBasicTarget ? 19 : 37;
        if (params.eventName === 'checkout_started') {
          window.fbq('track', 'InitiateCheckout', { currency: 'BRL', value });
        }
        window.fbq('trackCustom', params.eventName, { plan: params.plan });
      }
    }
  } catch (error) {
    // Non-blocking for user UX, but logged for diagnostics
    console.warn('Analytics event failed:', path, error);
  }
}

// --- User Profile ---
export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', params.uid);
  const path = `users/${params.uid}`;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const weekKey = getCurrentIsoWeekKey();
    const newProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      uid: params.uid,
      email: (params.email || '').slice(0, 254),
      displayName: (params.displayName || params.email.split('@')[0] || 'Usuário NUTRIX').slice(0, 120),
      plan: 'free',
      role: 'user',
      subscriptionStatus: 'none',
      subscriptionProvider: 'none',
      subscriptionRenewsAt: '',
      age: 0,
      heightCm: 0,
      weightKg: 0,
      goal: 'Comer de maneira mais equilibrada',
      activityLevel: 'Moderado',
      mealsPerDay: 4,
      weeklyBudgetBrl: 200,
      monthlyBudgetBrl: 800,
      restrictions: [],
      allergies: [],
      dislikes: [],
      favoriteIngredients: [],
      onboardingCompleted: false,
      lgpdConsentAt: new Date().toISOString().slice(0, 30),
      analyticsConsent: true,
      weeklyRecipesCount: 0,
      weeklyRecipesResetAt: weekKey,
      freeRecipesUsed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Ensure Meta Pixel CompleteRegistration is sent once per UID even if signup happened outside AuthModal
    trackCompleteRegistrationOnce(params.uid);
    await setDoc(userRef, newProfile);
    await logAnalyticsEvent({
      userId: params.uid,
      eventName: 'signup_completed',
      plan: 'free',
      metadata: 'google_or_email_signup',
      analyticsConsent: true,
    });
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'age'
      | 'sex'
      | 'heightCm'
      | 'weightKg'
      | 'goal'
      | 'activityLevel'
      | 'mealsPerDay'
      | 'weeklyBudgetBrl'
      | 'monthlyBudgetBrl'
      | 'restrictions'
      | 'allergies'
      | 'dislikes'
      | 'favoriteIngredients'
      | 'onboardingCompleted'
      | 'lgpdConsentAt'
      | 'analyticsConsent'
      | 'paidWelcomeShown'
    >
  >,
) {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) clean.displayName = String(updates.displayName).slice(0, 120);
  if (updates.age !== undefined) clean.age = Math.max(0, Math.min(120, Number(updates.age) || 0));
  if (
    updates.sex !== undefined &&
    (updates.sex === 'female' || updates.sex === 'male' || updates.sex === 'unspecified')
  ) {
    clean.sex = updates.sex;
  }
  if (updates.heightCm !== undefined) clean.heightCm = Math.max(0, Math.min(260, Number(updates.heightCm) || 0));
  if (updates.weightKg !== undefined) clean.weightKg = Math.max(0, Math.min(400, Number(updates.weightKg) || 0));
  if (updates.goal !== undefined) clean.goal = String(updates.goal).slice(0, 80);
  if (updates.activityLevel !== undefined) clean.activityLevel = String(updates.activityLevel).slice(0, 60);
  if (updates.mealsPerDay !== undefined) clean.mealsPerDay = Math.max(1, Math.min(8, Number(updates.mealsPerDay) || 4));
  if (updates.weeklyBudgetBrl !== undefined) clean.weeklyBudgetBrl = Math.max(0, Math.min(50000, Number(updates.weeklyBudgetBrl) || 0));
  if (updates.monthlyBudgetBrl !== undefined) clean.monthlyBudgetBrl = Math.max(0, Math.min(200000, Number(updates.monthlyBudgetBrl) || 0));
  if (updates.restrictions !== undefined) clean.restrictions = clampStringList(updates.restrictions, 15);
  if (updates.allergies !== undefined) clean.allergies = clampStringList(updates.allergies, 15);
  if (updates.dislikes !== undefined) clean.dislikes = clampStringList(updates.dislikes, 20);
  if (updates.favoriteIngredients !== undefined) clean.favoriteIngredients = clampStringList(updates.favoriteIngredients, 20);
  if (updates.onboardingCompleted !== undefined) clean.onboardingCompleted = Boolean(updates.onboardingCompleted);
  if (updates.lgpdConsentAt !== undefined) clean.lgpdConsentAt = String(updates.lgpdConsentAt).slice(0, 40);
  if (updates.analyticsConsent !== undefined) clean.analyticsConsent = Boolean(updates.analyticsConsent);
  if (updates.paidWelcomeShown !== undefined) clean.paidWelcomeShown = Boolean(updates.paidWelcomeShown);

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementWeeklyRecipeCounter(profile: UserProfile) {
  const path = `users/${profile.uid}`;
  const currentWeek = getCurrentIsoWeekKey();
  const nextCount = profile.weeklyRecipesResetAt === currentWeek ? profile.weeklyRecipesCount + 1 : 1;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      weeklyRecipesCount: nextCount,
      weeklyRecipesResetAt: currentWeek,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Pantry Deduplication Helpers ---
export function normalizePantryMergeName(name: string): string {
  const norm = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_/]/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return norm
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      if (word.length <= 3) return word;
      if (word.endsWith('oes')) return `${word.slice(0, -3)}ao`;
      if (word.endsWith('aes')) return `${word.slice(0, -3)}ao`;
      if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
      return word;
    })
    .join(' ');
}

export function getPantryMergeKey(name: string, storageLocation: StorageLocation): string {
  return `${normalizePantryMergeName(name)}::${storageLocation}`;
}

export function findMatchingPantryDuplicate(
  name: string,
  storageLocation: StorageLocation,
  items: PantryItem[],
): PantryItem | undefined {
  const targetKey = getPantryMergeKey(name, storageLocation);
  return items.find(
    (p) =>
      p.status === 'available' &&
      p.quantity > 0 &&
      getPantryMergeKey(p.name, p.storageLocation) === targetKey,
  );
}

function combinePantryQuantities(
  itemName: string,
  baseQty: number,
  baseUnit: MeasureUnit,
  addQty: number,
  addUnit: MeasureUnit,
): { quantity: number; unit: MeasureUnit } {
  const safeBase = Math.max(0, Number(baseQty) || 0);
  const safeAdd = Math.max(0, Number(addQty) || 0);

  if (baseUnit === addUnit) {
    return {
      quantity: Math.min(100000, Number((safeBase + safeAdd).toFixed(2))),
      unit: baseUnit,
    };
  }

  // Mass conversion (g <-> kg)
  if ((baseUnit === 'g' || baseUnit === 'kg') && (addUnit === 'g' || addUnit === 'kg')) {
    const totalG =
      (baseUnit === 'kg' ? safeBase * 1000 : safeBase) +
      (addUnit === 'kg' ? safeAdd * 1000 : safeAdd);
    if (totalG >= 1000) {
      return { quantity: Math.min(100000, Number((totalG / 1000).toFixed(2))), unit: 'kg' };
    }
    return { quantity: Math.min(100000, Math.round(totalG)), unit: 'g' };
  }

  // Volume conversion (ml <-> L)
  if ((baseUnit === 'ml' || baseUnit === 'L') && (addUnit === 'ml' || addUnit === 'L')) {
    const totalMl =
      (baseUnit === 'L' ? safeBase * 1000 : safeBase) +
      (addUnit === 'L' ? safeAdd * 1000 : safeAdd);
    if (totalMl >= 1000) {
      return { quantity: Math.min(100000, Number((totalMl / 1000).toFixed(2))), unit: 'L' };
    }
    return { quantity: Math.min(100000, Math.round(totalMl)), unit: 'ml' };
  }

  // Mixed household/weight units for same ingredient & location -> unify in grams
  const baseG = estimateIngredientGrams(itemName, safeBase, baseUnit);
  const addG = estimateIngredientGrams(itemName, safeAdd, addUnit);
  const totalG = baseG + addG;
  if (totalG >= 1000) {
    return { quantity: Math.min(100000, Number((totalG / 1000).toFixed(2))), unit: 'kg' };
  }
  return { quantity: Math.min(100000, Math.round(totalG)), unit: 'g' };
}

function pickEarliestExpiryDate(a: string, b: string): string {
  const cleanA = (a || '').trim();
  const cleanB = (b || '').trim();
  if (!cleanA) return cleanB;
  if (!cleanB) return cleanA;
  return cleanA <= cleanB ? cleanA : cleanB;
}

// --- Pantry CRUD ---
export async function addPantryItem(
  uid: string,
  item: Omit<PantryItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const status = item.status || 'available';
  const cleanName = item.name.trim().slice(0, 120);
  const qty = Math.max(0, Math.min(100000, Number(item.quantity) || 0));
  const price = Math.max(0, Math.min(10000, Number(item.purchasePriceBrl) || 0));
  const threshold = Math.max(0, Math.min(100000, Number(item.minThreshold) || 0));
  const expiry = (item.expiryDate || '').slice(0, 20);

  // Unify with existing available item if same normalized name & storage location
  if (status === 'available' && cleanName) {
    try {
      const snap = await getDocs(
        query(collection(db, 'users', uid, 'pantry'), where('userId', '==', uid)),
      );
      const targetKey = getPantryMergeKey(cleanName, item.storageLocation);
      const existingDoc = snap.docs.find((d) => {
        const data = d.data() as PantryItem;
        return (
          data.status === 'available' &&
          Number(data.quantity) > 0 &&
          getPantryMergeKey(data.name, data.storageLocation) === targetKey
        );
      });

      if (existingDoc) {
        const existing = existingDoc.data() as PantryItem;
        const merged = combinePantryQuantities(
          existing.name,
          existing.quantity,
          existing.unit,
          qty,
          item.unit,
        );
        const mergedPrice = Math.min(
          10000,
          Number(((Number(existing.purchasePriceBrl) || 0) + price).toFixed(2)),
        );
        await updateDoc(doc(db, 'users', uid, 'pantry', existingDoc.id), {
          quantity: merged.quantity,
          unit: merged.unit,
          purchasePriceBrl: mergedPrice,
          priceUnitQty: merged.quantity,
          minThreshold: Math.max(Number(existing.minThreshold) || 0, threshold),
          expiryDate: pickEarliestExpiryDate(existing.expiryDate, expiry),
          tacoKey:
            existing.tacoKey && existing.tacoKey !== 'custom'
              ? existing.tacoKey
              : (item.tacoKey || 'custom').slice(0, 80),
          updatedAt: serverTimestamp(),
        });
        return existingDoc.id;
      }
    } catch (error) {
      // Non-fatal fallback: continue with normal create if query fails
      console.warn('Pantry duplicate check skipped:', error);
    }
  }

  const id = generateSafeId('pan');
  const path = `users/${uid}/pantry/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'pantry', id), {
      userId: uid,
      name: cleanName,
      tacoKey: (item.tacoKey || 'custom').slice(0, 80),
      category: item.category,
      quantity: qty,
      unit: item.unit,
      minThreshold: threshold,
      purchasePriceBrl: price,
      priceUnitQty: Math.max(0, Math.min(100000, Number(item.priceUnitQty) || qty || 1)),
      expiryDate: expiry,
      storageLocation: item.storageLocation,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function consolidateDuplicatePantryItems(
  uid: string,
  items: PantryItem[],
): Promise<number> {
  const active = items.filter((i) => i.status === 'available' && i.quantity > 0);
  const groups = new Map<string, PantryItem[]>();
  for (const item of active) {
    const key = getPantryMergeKey(item.name, item.storageLocation);
    const list = groups.get(key) || [];
    list.push(item);
    groups.set(key, list);
  }

  let mergedDuplicatesCount = 0;
  for (const group of groups.values()) {
    if (group.length < 2) continue;

    const [primary, ...duplicates] = group;
    let combinedQty = primary.quantity;
    let combinedUnit = primary.unit;
    let combinedPrice = Number(primary.purchasePriceBrl) || 0;
    let combinedThreshold = Number(primary.minThreshold) || 0;
    let combinedExpiry = primary.expiryDate || '';
    let bestTacoKey = primary.tacoKey || 'custom';

    for (const dup of duplicates) {
      const next = combinePantryQuantities(
        primary.name,
        combinedQty,
        combinedUnit,
        dup.quantity,
        dup.unit,
      );
      combinedQty = next.quantity;
      combinedUnit = next.unit;
      combinedPrice = Math.min(10000, Number((combinedPrice + (Number(dup.purchasePriceBrl) || 0)).toFixed(2)));
      combinedThreshold = Math.max(combinedThreshold, Number(dup.minThreshold) || 0);
      combinedExpiry = pickEarliestExpiryDate(combinedExpiry, dup.expiryDate || '');
      if (bestTacoKey === 'custom' && dup.tacoKey && dup.tacoKey !== 'custom') {
        bestTacoKey = dup.tacoKey;
      }
    }

    await updateDoc(doc(db, 'users', uid, 'pantry', primary.id), {
      quantity: combinedQty,
      unit: combinedUnit,
      purchasePriceBrl: combinedPrice,
      priceUnitQty: combinedQty,
      minThreshold: combinedThreshold,
      expiryDate: combinedExpiry,
      tacoKey: bestTacoKey.slice(0, 80),
      updatedAt: serverTimestamp(),
    });

    for (const dup of duplicates) {
      await deleteDoc(doc(db, 'users', uid, 'pantry', dup.id));
      mergedDuplicatesCount++;
    }
  }

  return mergedDuplicatesCount;
}

export async function updatePantryItem(
  uid: string,
  itemId: string,
  updates: Partial<Omit<PantryItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `users/${uid}/pantry/${itemId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) clean.name = updates.name.trim().slice(0, 120);
  if (updates.tacoKey !== undefined) clean.tacoKey = updates.tacoKey.slice(0, 80);
  if (updates.category !== undefined) clean.category = updates.category;
  if (updates.quantity !== undefined) clean.quantity = Math.max(0, Math.min(100000, Number(updates.quantity) || 0));
  if (updates.unit !== undefined) clean.unit = updates.unit;
  if (updates.minThreshold !== undefined) clean.minThreshold = Math.max(0, Math.min(100000, Number(updates.minThreshold) || 0));
  if (updates.purchasePriceBrl !== undefined) clean.purchasePriceBrl = Math.max(0, Math.min(10000, Number(updates.purchasePriceBrl) || 0));
  if (updates.priceUnitQty !== undefined) clean.priceUnitQty = Math.max(0, Math.min(100000, Number(updates.priceUnitQty) || 0));
  if (updates.expiryDate !== undefined) clean.expiryDate = updates.expiryDate.slice(0, 20);
  if (updates.storageLocation !== undefined) clean.storageLocation = updates.storageLocation;
  if (updates.status !== undefined) clean.status = updates.status;

  try {
    await updateDoc(doc(db, 'users', uid, 'pantry', itemId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePantryItem(uid: string, itemId: string) {
  const path = `users/${uid}/pantry/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'pantry', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Recipes CRUD ---
export async function saveGeneratedRecipe(
  uid: string,
  recipe: Omit<SavedRecipe, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = generateSafeId('rec');
  const path = `users/${uid}/recipes/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'recipes', id), {
      userId: uid,
      title: recipe.title.slice(0, 160),
      description: recipe.description.slice(0, 600),
      imageKey: recipe.imageKey,
      prepTimeMin: Math.max(1, Math.min(480, Math.round(recipe.prepTimeMin))),
      difficulty: recipe.difficulty,
      servings: Math.max(1, Math.min(24, Math.round(recipe.servings))),
      tags: clampStringList(recipe.tags, 10, 40),
      ingredients: recipe.ingredients.slice(0, 30),
      missingIngredients: clampStringList(recipe.missingIngredients, 15, 120),
      steps: clampStringList(recipe.steps, 20, 360),
      substitutions: clampStringList(recipe.substitutions, 10, 200),
      sideDishes: clampStringList(recipe.sideDishes, 8, 120),
      nutritionPerServing: recipe.nutritionPerServing,
      totalCostBrl: Math.max(0, Math.min(5000, Number(recipe.totalCostBrl) || 0)),
      costPerServingBrl: Math.max(0, Math.min(5000, Number(recipe.costPerServingBrl) || 0)),
      hasUserPrices: Boolean(recipe.hasUserPrices),
      isFavorite: Boolean(recipe.isFavorite),
      timesCooked: Number(recipe.timesCooked) || 0,
      rating: Math.max(0, Math.min(5, Number(recipe.rating) || 0)),
      lastCookedAt: (recipe.lastCookedAt || '').slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecipeFeedback(
  uid: string,
  recipeId: string,
  updates: Partial<Pick<SavedRecipe, 'isFavorite' | 'timesCooked' | 'rating' | 'lastCookedAt'>>,
) {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recipes', recipeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedRecipe(uid: string, recipeId: string) {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'recipes', recipeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Weekly Meal Plan ---
export async function saveWeeklyMealPlan(
  uid: string,
  weekKey: string,
  servings: number,
  days: MealPlanDay[],
  totalEstimatedCostBrl: number,
  dailyCalorieTarget?: number,
) {
  const safeWeekId = weekKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `users/${uid}/mealPlans/${safeWeekId}`;
  const ref = doc(db, 'users', uid, 'mealPlans', safeWeekId);
  const clampedTarget =
    typeof dailyCalorieTarget === 'number' && Number.isFinite(dailyCalorieTarget)
      ? Math.max(1200, Math.min(5000, Math.round(dailyCalorieTarget)))
      : undefined;

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        servings: Math.max(1, Math.min(12, servings)),
        days: days.slice(0, 7),
        totalEstimatedCostBrl: Math.max(0, Number(totalEstimatedCostBrl) || 0),
        ...(clampedTarget !== undefined ? { dailyCalorieTarget: clampedTarget } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        weekKey: safeWeekId,
        servings: Math.max(1, Math.min(12, servings)),
        days: days.slice(0, 7),
        totalEstimatedCostBrl: Math.max(0, Number(totalEstimatedCostBrl) || 0),
        ...(clampedTarget !== undefined ? { dailyCalorieTarget: clampedTarget } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Shopping List ---
export async function addShoppingItem(
  uid: string,
  item: Omit<ShoppingItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = generateSafeId('shop');
  const path = `users/${uid}/shoppingList/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'shoppingList', id), {
      userId: uid,
      name: item.name.trim().slice(0, 120),
      category: (item.category || 'outros').slice(0, 40),
      quantity: Math.max(0, Math.min(100000, Number(item.quantity) || 1)),
      unit: (item.unit || 'un').slice(0, 20),
      estimatedPriceBrl: Math.max(0, Math.min(10000, Number(item.estimatedPriceBrl) || 0)),
      priceSource: item.priceSource || 'none',
      checked: Boolean(item.checked),
      source: item.source || 'manual',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleShoppingItem(uid: string, itemId: string, checked: boolean) {
  const path = `users/${uid}/shoppingList/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'shoppingList', itemId), {
      checked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShoppingItem(uid: string, itemId: string) {
  const path = `users/${uid}/shoppingList/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'shoppingList', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Nutrition Logs ---
export async function addNutritionLog(
  uid: string,
  entry: Omit<NutritionLog, 'id' | 'userId' | 'createdAt'>,
): Promise<string> {
  const id = generateSafeId('nut');
  const path = `users/${uid}/nutritionLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'nutritionLogs', id), {
      userId: uid,
      date: entry.date.slice(0, 20),
      mealType: entry.mealType,
      title: entry.title.slice(0, 160),
      recipeId: (entry.recipeId || '').slice(0, 128),
      servings: Math.max(0.25, Math.min(20, Number(entry.servings) || 1)),
      calories: Math.max(0, Math.min(10000, Math.round(entry.calories))),
      proteinG: Math.max(0, Math.min(1000, Number(entry.proteinG.toFixed(1)))),
      carbsG: Math.max(0, Math.min(1500, Number(entry.carbsG.toFixed(1)))),
      fatG: Math.max(0, Math.min(1000, Number(entry.fatG.toFixed(1)))),
      fiberG: Math.max(0, Math.min(300, Number(entry.fiberG.toFixed(1)))),
      sodiumMg: Math.max(0, Math.min(20000, Math.round(entry.sodiumMg))),
      costBrl: Math.max(0, Math.min(5000, Number(entry.costBrl.toFixed(2)))),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteNutritionLog(uid: string, logId: string) {
  const path = `users/${uid}/nutritionLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'nutritionLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Economy & Zero Waste Entries ---
export async function addEconomyEntry(
  uid: string,
  entry: Omit<EconomyEntry, 'id' | 'userId' | 'createdAt'>,
): Promise<string> {
  const id = generateSafeId('eco');
  const path = `users/${uid}/purchases/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'purchases', id), {
      userId: uid,
      type: entry.type,
      itemName: entry.itemName.trim().slice(0, 120),
      category: (entry.category || 'outros').slice(0, 40),
      amountBrl: Math.max(0, Math.min(50000, Number(entry.amountBrl) || 0)),
      quantity: Math.max(0, Math.min(100000, Number(entry.quantity) || 1)),
      unit: (entry.unit || 'un').slice(0, 20),
      date: entry.date.slice(0, 20),
      notes: (entry.notes || '').slice(0, 240),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteEconomyEntry(uid: string, entryId: string) {
  const path = `users/${uid}/purchases/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'purchases', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Global App Config ---
export async function getAppConfig(): Promise<AppConfig> {
  const path = 'appConfig/plans';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'plans'));
    if (snap.exists()) {
      return snap.data() as AppConfig;
    }
    return DEFAULT_APP_CONFIG;
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

export async function saveAppConfig(config: Omit<AppConfig, 'updatedAt'>) {
  const path = 'appConfig/plans';
  try {
    await setDoc(doc(db, 'appConfig', 'plans'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Admin Queries ---
export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAnalyticsEventsForAdmin(): Promise<AnalyticsEventRecord[]> {
  const path = 'analyticsEvents';
  try {
    const snap = await getDocs(
      query(collection(db, 'analyticsEvents'), orderBy('createdAt', 'desc'), limit(400)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnalyticsEventRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserPlan(
  targetUid: string,
  plan: PlanType,
  subscriptionStatus: UserProfile['subscriptionStatus'],
  subscriptionProvider?: SubscriptionProvider,
) {
  const path = `users/${targetUid}`;
  const payload: Record<string, unknown> = {
    plan,
    subscriptionStatus,
    updatedAt: serverTimestamp(),
  };
  if (subscriptionProvider) {
    payload.subscriptionProvider = subscriptionProvider;
  }
  try {
    await updateDoc(doc(db, 'users', targetUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Subscription Entitlements (Hotmart & Admin Email-Based Access) ---
function emailToSafeEntitlementId(email: string): string {
  const normalized = email.trim().toLowerCase();
  const slug = normalized
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-z0-9_-]/g, '_');
  return `ent_${slug}`.slice(0, 120);
}

export async function fetchMyFirestoreEntitlement(
  email: string,
): Promise<SubscriptionEntitlement | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const path = 'entitlements';
  try {
    const snap = await getDocs(
      query(collection(db, 'entitlements'), where('email', '==', normalized), limit(5)),
    );
    if (snap.empty) return null;
    const docs = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionEntitlement, 'id'>),
    }));
    const active = docs.find((d) => d.status === 'active');
    return active || docs[0];
  } catch (error) {
    console.warn('Entitlement lookup warning:', path, error);
    return null;
  }
}

export async function fetchAllEntitlementsForAdmin(): Promise<SubscriptionEntitlement[]> {
  const path = 'entitlements';
  try {
    const snap = await getDocs(query(collection(db, 'entitlements'), limit(300)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionEntitlement, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpsertEntitlementByEmail(params: {
  email: string;
  buyerName?: string;
  plan: PlanType;
  status: EntitlementStatus;
  provider?: 'hotmart' | 'admin';
  hotmartOfferCode?: string;
  hotmartTransaction?: string;
}): Promise<string> {
  const normalizedEmail = params.email.trim().toLowerCase().slice(0, 254);
  const id = emailToSafeEntitlementId(normalizedEmail);
  const ref = doc(db, 'entitlements', id);
  const path = `entitlements/${id}`;
  try {
    const existing = await getDoc(ref);
    const normalizedPlan: PlanType =
      params.plan === 'premium' ? 'premium' : params.status === 'active' ? 'basic' : params.plan;
    const offerCode =
      (params.hotmartOfferCode || '').trim().slice(0, 40) ||
      (normalizedPlan === 'premium' ? 'cq053m7c' : '726sm43a');

    if (existing.exists()) {
      await updateDoc(ref, {
        email: normalizedEmail,
        buyerName: (params.buyerName || '').trim().slice(0, 120),
        plan: normalizedPlan,
        status: params.status,
        provider: params.provider || 'hotmart',
        hotmartOfferCode: offerCode,
        hotmartTransaction: (params.hotmartTransaction || '').trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: normalizedEmail,
        buyerName: (params.buyerName || '').trim().slice(0, 120),
        plan: normalizedPlan,
        status: params.status,
        provider: params.provider || 'hotmart',
        hotmartOfferCode: offerCode,
        hotmartTransaction: (params.hotmartTransaction || '').trim().slice(0, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteEntitlement(entitlementId: string): Promise<void> {
  const path = `entitlements/${entitlementId}`;
  try {
    await deleteDoc(doc(db, 'entitlements', entitlementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- LGPD Compliance: Full Data Export & Permanent Account Deletion ---
export async function exportUserDataLgpd(uid: string) {
  const userSnap = await getDoc(doc(db, 'users', uid));
  const subcollections = ['pantry', 'recipes', 'mealPlans', 'shoppingList', 'nutritionLogs', 'purchases'] as const;
  const result: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    lawReference: 'LGPD — Lei nº 13.709/2018 (Portabilidade e Acesso aos Dados)',
    profile: userSnap.exists() ? userSnap.data() : null,
  };

  for (const sub of subcollections) {
    const snap = await getDocs(query(collection(db, 'users', uid, sub), where('userId', '==', uid)));
    result[sub] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return result;
}

export async function deleteAllUserDataLgpd(uid: string) {
  const subcollections = ['pantry', 'recipes', 'mealPlans', 'shoppingList', 'nutritionLogs', 'purchases'] as const;
  for (const sub of subcollections) {
    const snap = await getDocs(query(collection(db, 'users', uid, sub), where('userId', '==', uid)));
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
  }
  await deleteDoc(doc(db, 'users', uid));
}
