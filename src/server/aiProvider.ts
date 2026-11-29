import type { GoogleGenAI } from '@google/genai';
import {
  calculateDailyCalorieTarget,
  calculateRecipeNutrition,
  estimateIngredientGrams,
  findTacoFood,
  isBasicPantryStaple,
  TACO_FOODS,
} from '../data/tacoDatabase.js';
import type {
  EconomyTipResult,
  MealPlanDay,
  MealSlot,
  PantryItem,
  RecipeImageKey,
  RecipeIngredient,
  RecognizedIngredient,
  SavedRecipe,
  UserProfile,
} from '../types/nutrix.js';

export interface GenerateRecipesInput {
  pantryItems: PantryItem[];
  profile: Partial<UserProfile>;
  customPrompt?: string;
  filters: string[];
  servings: number;
  maxPrepTimeMin?: number;
  onlyAvailableIngredients: boolean;
  prioritizeExpiring: boolean;
  count?: number;
}

export interface GeneratedRecipePayload
  extends Omit<SavedRecipe, 'id' | 'userId' | 'createdAt' | 'updatedAt'> {}

export interface NutrixAIProvider {
  readonly providerName: string;
  generateRecipes(input: GenerateRecipesInput): Promise<GeneratedRecipePayload[]>;
  recognizeIngredientsFromPhoto(
    base64Data: string,
    mimeType: string,
  ): Promise<{ items: RecognizedIngredient[]; safetyNote: string }>;
  generateWeeklyMealPlan(input: {
    pantryItems: PantryItem[];
    profile: Partial<UserProfile>;
    servings: number;
    weekKey: string;
  }): Promise<{ days: MealPlanDay[]; totalEstimatedCostBrl: number; dailyCalorieTarget: number }>;
  analyzeEconomy(input: {
    pantryItems: PantryItem[];
    profile: Partial<UserProfile>;
    spentThisWeekBrl: number;
  }): Promise<EconomyTipResult>;
}

export class GeminiProviderError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'GeminiProviderError';
    this.statusCode = statusCode;
  }
}

const PRIMARY_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';

function extractUpstreamErrorInfo(error: unknown): { code?: number; status?: string; message: string } {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    status?: number | string;
    code?: number | string;
    message?: string;
  };
  let rawMessage = error instanceof Error ? error.message : String(error ?? '');
  let code = typeof errObj.status === 'number' ? errObj.status : typeof errObj.code === 'number' ? errObj.code : undefined;
  let status = typeof errObj.status === 'string' ? errObj.status : undefined;

  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string };
      };
      if (parsed.error) {
        if (typeof parsed.error.code === 'number') code = parsed.error.code;
        if (typeof parsed.error.status === 'string') status = parsed.error.status;
        if (typeof parsed.error.message === 'string') rawMessage = parsed.error.message;
      }
    } catch {
      // Keep original message
    }
  }

  return { code, status, message: rawMessage };
}

function isRetryableOverload(info: { code?: number; status?: string; message: string }): boolean {
  if (info.code === 503 || info.code === 500 || info.code === 504 || info.code === 408) return true;
  if (info.status === 'UNAVAILABLE' || info.status === 'INTERNAL' || info.status === 'DEADLINE_EXCEEDED') {
    return true;
  }
  return /high demand|overloaded|unavailable|temporarily|timeout|timed out|aborted|econnreset|etimedout|fetch failed/i.test(
    info.message,
  );
}

function isRateLimitError(info: { code?: number; status?: string; message: string }): boolean {
  return info.code === 429 || info.status === 'RESOURCE_EXHAUSTED' || /quota|rate limit|resource_exhausted/i.test(info.message);
}

function toFriendlyProviderError(error: unknown): GeminiProviderError {
  if (error instanceof GeminiProviderError) return error;
  const info = extractUpstreamErrorInfo(error);

  if (info.message.includes('GEMINI_API_KEY')) {
    return new GeminiProviderError('GEMINI_API_KEY não configurada no servidor.', 502);
  }
  if (isRetryableOverload(info)) {
    return new GeminiProviderError(
      'O serviço está com pico temporário de demanda neste momento. Aguarde alguns segundos e tente novamente.',
      503,
    );
  }
  if (isRateLimitError(info)) {
    return new GeminiProviderError(
      'Limite momentâneo de solicitações atingido. Aguarde cerca de 1 minuto e tente novamente.',
      429,
    );
  }
  if (
    info.code === 403 ||
    info.status === 'PERMISSION_DENIED' ||
    /API_KEY_INVALID|API key not valid/i.test(info.message)
  ) {
    return new GeminiProviderError(
      'Chave de API inválida ou sem permissão. Verifique GEMINI_API_KEY nas configurações do servidor.',
      502,
    );
  }

  return new GeminiProviderError(
    'Não foi possível concluir a geração agora. Tente novamente em alguns instantes.',
    502,
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Request timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callWithFallback<T>(
  runForModel: (model: string, preferFastThinking: boolean) => Promise<T>,
  preferFastThinking = true,
): Promise<T> {
  // Total worst-case budget stays safely under Vercel's 60s maxDuration
  const attempts: Array<{ model: string; timeoutMs: number; delayAfterMs: number }> = [
    { model: PRIMARY_MODEL, timeoutMs: 18000, delayAfterMs: 350 },
    { model: FALLBACK_MODEL, timeoutMs: 22000, delayAfterMs: 350 },
    { model: PRIMARY_MODEL, timeoutMs: 14000, delayAfterMs: 0 },
  ];

  let lastError: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const { model, timeoutMs, delayAfterMs } = attempts[i];
    try {
      const useMinimal = preferFastThinking && model === PRIMARY_MODEL;
      return await withTimeout(runForModel(model, useMinimal), timeoutMs);
    } catch (error) {
      lastError = error;
      const info = extractUpstreamErrorInfo(error);
      const retryable = isRetryableOverload(info);
      const rateLimited = isRateLimitError(info);

      if (!retryable && !rateLimited) {
        throw toFriendlyProviderError(error);
      }

      if (i < attempts.length - 1 && delayAfterMs > 0) {
        await new Promise((r) => setTimeout(r, delayAfterMs));
      }
    }
  }

  throw toFriendlyProviderError(lastError);
}

function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[-_/]/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholeWordPhrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return new RegExp(`(?:^|\\s)${escapeRegExp(needle)}(?:\\s|$)`).test(haystack);
}

function singularizePtWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('oes')) return `${word.slice(0, -3)}ao`;
  if (word.endsWith('aes')) return `${word.slice(0, -3)}ao`;
  if (word.endsWith('is') && word.length > 4) return `${word.slice(0, -2)}l`;
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function normalizeForMatch(str: string): string {
  const norm = normalizeName(str);
  return norm
    .split(' ')
    .filter(Boolean)
    .map(singularizePtWord)
    .join(' ');
}

function ingredientMatchesCandidate(ingName: string, candidateName: string): boolean {
  const a = normalizeForMatch(ingName);
  const b = normalizeForMatch(candidateName);
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.length >= 3 && hasWholeWordPhrase(a, b)) return true;
  if (a.length >= 3 && hasWholeWordPhrase(b, a)) return true;

  // Match via canonical TACO key when both resolve to the same food (e.g., "Peito de frango" vs "Frango")
  const tacoA = findTacoFood(ingName);
  const tacoB = findTacoFood(candidateName);
  if (tacoA && tacoB && tacoA.key === tacoB.key) return true;
  return false;
}

const PROMPT_STOPWORDS = new Set([
  'tenho',
  'com',
  'para',
  'pra',
  'quero',
  'fazer',
  'faca',
  'faça',
  'crie',
  'criar',
  'receita',
  'receitas',
  'almoco',
  'jantar',
  'cafe',
  'lanche',
  'pratico',
  'pratica',
  'rapido',
  'rapida',
  'saudavel',
  'economico',
  'economica',
  'simples',
  'algo',
  'coisa',
  'usar',
  'usando',
  'aproveitar',
  'sobrando',
  'casa',
  'geladeira',
  'despensa',
  'hoje',
  'agora',
  'minha',
  'meu',
  'meus',
  'minhas',
  'uma',
  'uns',
  'umas',
  'porcao',
  'porcoes',
  'pessoa',
  'pessoas',
  'minutos',
  'minuto',
  'proteina',
  'proteinas',
  'calorias',
  'pouco',
  'poucos',
  'bastante',
  'muito',
  'bem',
  'mais',
  'menos',
  'que',
  'dos',
  'das',
  'nos',
  'nas',
  'aqui',
  'apenas',
  'somente',
  'so',
]);

/**
 * Extracts ingredients that the user explicitly said they have in the Chef prompt
 * (e.g. "Tenho frango, arroz, ovos, tomate e cenoura"), ignoring negated clauses
 * like "sem lactose", "não tenho cebola", "não gosto de coentro".
 */
export function extractPromptMentionedIngredients(customPrompt?: string): string[] {
  if (!customPrompt || !customPrompt.trim()) return [];

  // Strip negated segments first so "não tenho alho" or "sem queijo" are NOT treated as available
  const rawNorm = normalizeName(customPrompt);
  const withoutNegations = rawNorm
    .replace(/\b(?:sem|nao tenho|nao quero|nao gosto de|nao gosto|alergia a|alergico a|evitar|tirar)\s+[a-z0-9]+(?:\s+de\s+[a-z0-9]+)?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutNegations) return [];

  const mentioned = new Set<string>();
  const singularPrompt = normalizeForMatch(withoutNegations);

  // 1. Check all known TACO foods & aliases mentioned in the prompt
  for (const food of TACO_FOODS) {
    if (food.key === 'agua' || food.key === 'sal') continue;
    const candidates = [food.name, ...food.aliases];
    for (const alias of candidates) {
      const normAlias = normalizeForMatch(alias);
      if (normAlias.length >= 3 && hasWholeWordPhrase(singularPrompt, normAlias)) {
        mentioned.add(food.name);
        mentioned.add(alias);
        break;
      }
    }
  }

  // 2. Also parse comma / "e" lists after "tenho ..." / "com ..." / "usando ..." for custom items not in TACO
  const clauseRegex = /\b(?:tenho|com|usando|usar|aproveitar|sobrando|aqui tem)\s+([^.!?]+)/g;
  let match: RegExpExecArray | null;
  while ((match = clauseRegex.exec(withoutNegations)) !== null) {
    const segment = match[1] || '';
    // Stop segment before a new intent verb ("quero ...", "para ...", "que ...")
    const trimmedSegment = segment.split(/\b(?:quero|preciso|para|pra|faz|fazer|crie|que)\b/)[0] || '';
    const pieces = trimmedSegment
      .split(/,|;|\be\b|\bmais\b/)
      .map((p) => p.replace(/^\d+\s*(?:g|kg|ml|l|un|unidades?)?\s*(?:de\s+)?/, '').trim())
      .filter((p) => p.length >= 3);

    for (const piece of pieces) {
      const words = piece.split(' ').filter((w) => w.length >= 2 && !PROMPT_STOPWORDS.has(w));
      if (words.length >= 1 && words.length <= 4) {
        mentioned.add(words.join(' '));
      }
    }
  }

  return Array.from(mentioned);
}

function parseModelJson<T>(raw: string | undefined, fallback: string): T {
  const cleaned = (raw ?? fallback)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || fallback) as T;
}

function computeIngredientCostFromUserPantry(
  ingName: string,
  gramsEstimate: number,
  pantryItems: PantryItem[],
  promptMentionedIngredients: string[] = [],
): { inPantry: boolean; estimatedCostBrl: number; priceSource: 'user' | 'none' } {
  // Basic staples (água, sal, pimenta) are always considered available and never missing
  if (isBasicPantryStaple(ingName)) {
    return { inPantry: true, estimatedCostBrl: 0, priceSource: 'none' };
  }

  const matchedPantry = pantryItems.find((p) => {
    if (p.status !== 'available' || p.quantity <= 0) return false;
    return ingredientMatchesCandidate(ingName, p.name);
  });

  if (matchedPantry) {
    if (matchedPantry.purchasePriceBrl > 0) {
      const unitQty = Math.max(1, matchedPantry.priceUnitQty || matchedPantry.quantity || 1);
      let totalGramsBought = unitQty;
      if (matchedPantry.unit === 'kg' || matchedPantry.unit === 'L') {
        totalGramsBought = unitQty * 1000;
      } else if (matchedPantry.unit === 'un') {
        const taco = findTacoFood(matchedPantry.name);
        totalGramsBought = unitQty * (taco?.defaultGramsPerUnit ?? 100);
      } else if (matchedPantry.unit === 'pacote') {
        totalGramsBought = unitQty * 500;
      } else if (matchedPantry.unit === 'colher') {
        totalGramsBought = unitQty * 15;
      } else if (matchedPantry.unit === 'xicara') {
        totalGramsBought = unitQty * 160;
      }

      const ratio = Math.min(1, Math.max(0.02, gramsEstimate / Math.max(1, totalGramsBought)));
      const proportionalCost = Number((matchedPantry.purchasePriceBrl * ratio).toFixed(2));
      return { inPantry: true, estimatedCostBrl: proportionalCost, priceSource: 'user' };
    }

    return { inPantry: true, estimatedCostBrl: 0, priceSource: 'none' };
  }

  // Ingredients explicitly typed by the user in the Chef prompt ("Tenho frango...") are available
  const mentionedInPrompt = promptMentionedIngredients.some((mentioned) =>
    ingredientMatchesCandidate(ingName, mentioned),
  );
  if (mentionedInPrompt) {
    return { inPantry: true, estimatedCostBrl: 0, priceSource: 'none' };
  }

  return { inPantry: false, estimatedCostBrl: 0, priceSource: 'none' };
}

function chooseImageKey(title: string, tags: string[]): RecipeImageKey {
  const combined = normalizeName(`${title} ${tags.join(' ')}`);
  if (combined.includes('omelete') || combined.includes('ovo') || combined.includes('crepioca') || combined.includes('panqueca')) {
    return 'omelete';
  }
  if (combined.includes('vegan') || combined.includes('vegetar') || combined.includes('abobora') || combined.includes('feijao') || combined.includes('salada')) {
    return 'veggie';
  }
  if (combined.includes('frango') || combined.includes('carne') || combined.includes('peixe') || combined.includes('arroz') || combined.includes('bowl')) {
    return 'frango';
  }
  return 'hero';
}

export interface RawMealPlanIngredient {
  name: string;
  gramsEstimate: number;
}

export interface RawMealPlanSlot {
  title: string;
  prepTimeMin: number;
  ingredientsList: RawMealPlanIngredient[];
}

export interface RawMealPlanDay {
  dayKey: string;
  dayLabel: string;
  breakfast: RawMealPlanSlot;
  lunch: RawMealPlanSlot;
  snack: RawMealPlanSlot;
  dinner: RawMealPlanSlot;
}

export function finalizeWeeklyMealPlan(
  inputRawDays: RawMealPlanDay[],
  input: {
    pantryItems: PantryItem[];
    profile: Partial<UserProfile>;
    servings: number;
  },
): { days: MealPlanDay[]; totalEstimatedCostBrl: number; dailyCalorieTarget: number } {
  const caloriePlan = calculateDailyCalorieTarget(input.profile);
  const { targetKcal, minDayKcal, maxDayKcal, mealTargets } = caloriePlan;
  const safeServings = Math.max(1, Math.min(12, Number(input.servings) || 2));
  type SlotKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';

  const DAY_LABELS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const rawDays: RawMealPlanDay[] = Array.from({ length: 7 }, (_, idx) => {
    const src = inputRawDays[idx];
    return {
      dayKey: src?.dayKey || `day_${idx + 1}`,
      dayLabel: src?.dayLabel || DAY_LABELS[idx],
      breakfast: src?.breakfast || { title: '', prepTimeMin: 10, ingredientsList: [] },
      lunch: src?.lunch || { title: '', prepTimeMin: 25, ingredientsList: [] },
      snack: src?.snack || { title: '', prepTimeMin: 5, ingredientsList: [] },
      dinner: src?.dinner || { title: '', prepTimeMin: 20, ingredientsList: [] },
    };
  });

  // --- Dietary restriction / allergy / dislike filter for deterministic fallbacks & enrichments ---
  const restrictionsNorm = normalizeName((input.profile.restrictions || []).join(' '));
  const allergiesNorm = (input.profile.allergies || []).map((a) => normalizeForMatch(a)).filter(Boolean);
  const dislikesNorm = (input.profile.dislikes || []).map((d) => normalizeForMatch(d)).filter(Boolean);

  const isVegan = restrictionsNorm.includes('vegan');
  const isVegetarian = isVegan || restrictionsNorm.includes('vegetar');
  const isDairyFree =
    isVegan ||
    restrictionsNorm.includes('lactose') ||
    restrictionsNorm.includes('sem leite') ||
    restrictionsNorm.includes('aplv');
  const isGlutenFree =
    restrictionsNorm.includes('gluten') || restrictionsNorm.includes('celiac');
  const isPorkFree =
    restrictionsNorm.includes('suin') || restrictionsNorm.includes('porco');

  const MEAT_KEYS = new Set([
    'frango_peito',
    'frango_peito_cozido',
    'frango_coxa',
    'carne_patinho',
    'carne_patinho_cozida',
    'lombo_suino',
    'presunto',
    'peito_peru',
    'bacon',
    'linguica',
    'tilapia_file',
    'salmao',
    'camarao',
    'atum_lata',
    'sardinha_lata',
  ]);
  const DAIRY_KEYS = new Set([
    'leite_integral',
    'creme_leite',
    'leite_condensado',
    'iogurte_natural',
    'queijo_minas',
    'queijo_mussarela',
    'queijo_parmesao',
    'requeijao',
    'manteiga',
    'pao_queijo',
  ]);
  const GLUTEN_KEYS = new Set([
    'macarrao_cozido',
    'macarrao_cru',
    'pao_frances',
    'farinha_trigo',
    'biscoito_agua_sal',
    'bolo_cenoura',
    'bolo_simples',
    'granola',
  ]);

  const isIngredientAllowed = (name: string): boolean => {
    const food = findTacoFood(name);
    const normIng = normalizeForMatch(name);
    if (isVegetarian && food && MEAT_KEYS.has(food.key)) return false;
    if (isVegan && food?.key === 'ovo_galinha') return false;
    if (isDairyFree && food && DAIRY_KEYS.has(food.key)) return false;
    if (isGlutenFree && food && GLUTEN_KEYS.has(food.key)) return false;
    if (isPorkFree && food && ['lombo_suino', 'bacon', 'presunto', 'linguica'].includes(food.key)) {
      return false;
    }
    for (const blocked of [...allergiesNorm, ...dislikesNorm]) {
      if (blocked.length >= 3 && (normIng.includes(blocked) || blocked.includes(normIng))) {
        return false;
      }
    }
    return true;
  };

  const isTemplateAllowed = (tpl: RawMealPlanSlot): boolean =>
    tpl.ingredientsList.every((ing) => isIngredientAllowed(ing.name));

  const FALLBACK_TEMPLATES: Record<SlotKey, RawMealPlanSlot[]> = {
    breakfast: [
      {
        title: 'Ovos mexidos com pão francês, queijo minas e banana',
        prepTimeMin: 10,
        ingredientsList: [
          { name: 'Ovo de galinha', gramsEstimate: 100 },
          { name: 'Pão francês', gramsEstimate: 50 },
          { name: 'Queijo minas', gramsEstimate: 30 },
          { name: 'Banana prata', gramsEstimate: 90 },
          { name: 'Azeite de oliva', gramsEstimate: 5 },
        ],
      },
      {
        title: 'Cuscuz de milho com ovos mexidos e mamão',
        prepTimeMin: 12,
        ingredientsList: [
          { name: 'Cuscuz de milho cozido', gramsEstimate: 180 },
          { name: 'Ovo de galinha', gramsEstimate: 100 },
          { name: 'Manteiga', gramsEstimate: 8 },
          { name: 'Mamão', gramsEstimate: 150 },
        ],
      },
      {
        title: 'Tapioca recheada com queijo minas e fruta com aveia',
        prepTimeMin: 10,
        ingredientsList: [
          { name: 'Goma de tapioca', gramsEstimate: 80 },
          { name: 'Queijo minas', gramsEstimate: 45 },
          { name: 'Banana prata', gramsEstimate: 90 },
          { name: 'Aveia em flocos', gramsEstimate: 25 },
        ],
      },
      {
        title: 'Mingau de aveia com banana, leite e pasta de amendoim',
        prepTimeMin: 10,
        ingredientsList: [
          { name: 'Aveia em flocos', gramsEstimate: 50 },
          { name: 'Leite integral', gramsEstimate: 220 },
          { name: 'Banana prata', gramsEstimate: 90 },
          { name: 'Pasta de amendoim', gramsEstimate: 15 },
        ],
      },
      {
        title: 'Panqueca de banana com aveia e ovos',
        prepTimeMin: 12,
        ingredientsList: [
          { name: 'Ovo de galinha', gramsEstimate: 100 },
          { name: 'Aveia em flocos', gramsEstimate: 45 },
          { name: 'Banana prata', gramsEstimate: 100 },
          { name: 'Mel', gramsEstimate: 15 },
        ],
      },
      {
        title: 'Tapioca com tofu mexido, banana e pasta de amendoim',
        prepTimeMin: 12,
        ingredientsList: [
          { name: 'Goma de tapioca', gramsEstimate: 80 },
          { name: 'Tofu', gramsEstimate: 100 },
          { name: 'Banana prata', gramsEstimate: 90 },
          { name: 'Pasta de amendoim', gramsEstimate: 20 },
        ],
      },
      {
        title: 'Cuscuz de milho com banana, aveia e castanhas',
        prepTimeMin: 12,
        ingredientsList: [
          { name: 'Cuscuz de milho cozido', gramsEstimate: 200 },
          { name: 'Banana prata', gramsEstimate: 100 },
          { name: 'Aveia em flocos', gramsEstimate: 30 },
          { name: 'Castanha de caju', gramsEstimate: 20 },
        ],
      },
    ],
    lunch: [
      {
        title: 'Prato feito de frango grelhado com arroz, feijão e cenoura refogada',
        prepTimeMin: 25,
        ingredientsList: [
          { name: 'Peito de frango', gramsEstimate: 140 },
          { name: 'Arroz branco cozido', gramsEstimate: 180 },
          { name: 'Feijão carioca cozido', gramsEstimate: 130 },
          { name: 'Cenoura crua', gramsEstimate: 70 },
          { name: 'Tomate cru', gramsEstimate: 80 },
          { name: 'Azeite de oliva', gramsEstimate: 12 },
        ],
      },
      {
        title: 'Patinho moído refogado com arroz, feijão preto e brócolis',
        prepTimeMin: 25,
        ingredientsList: [
          { name: 'Carne moída patinho', gramsEstimate: 140 },
          { name: 'Arroz branco cozido', gramsEstimate: 180 },
          { name: 'Feijão preto cozido', gramsEstimate: 130 },
          { name: 'Brócolis', gramsEstimate: 80 },
          { name: 'Azeite de oliva', gramsEstimate: 10 },
        ],
      },
      {
        title: 'Filé de tilápia assado com batata-doce, arroz integral e salada',
        prepTimeMin: 30,
        ingredientsList: [
          { name: 'Filé de tilápia', gramsEstimate: 160 },
          { name: 'Arroz integral cozido', gramsEstimate: 150 },
          { name: 'Batata-doce', gramsEstimate: 160 },
          { name: 'Tomate cru', gramsEstimate: 90 },
          { name: 'Azeite de oliva', gramsEstimate: 14 },
        ],
      },
      {
        title: 'Lombo suíno grelhado com arroz, feijão carioca e abobrinha',
        prepTimeMin: 25,
        ingredientsList: [
          { name: 'Lombo suíno', gramsEstimate: 130 },
          { name: 'Arroz branco cozido', gramsEstimate: 170 },
          { name: 'Feijão carioca cozido', gramsEstimate: 120 },
          { name: 'Abobrinha italiana', gramsEstimate: 100 },
          { name: 'Azeite de oliva', gramsEstimate: 10 },
        ],
      },
      {
        title: 'Sobrecoxa assada com mandioca cozida, feijão e salada verde',
        prepTimeMin: 35,
        ingredientsList: [
          { name: 'Sobrecoxa de frango', gramsEstimate: 150 },
          { name: 'Mandioca', gramsEstimate: 180 },
          { name: 'Feijão carioca cozido', gramsEstimate: 120 },
          { name: 'Alface', gramsEstimate: 50 },
          { name: 'Azeite de oliva', gramsEstimate: 10 },
        ],
      },
      {
        title: 'Bowl de grão-de-bico com arroz integral, tofu grelhado e legumes',
        prepTimeMin: 25,
        ingredientsList: [
          { name: 'Grão-de-bico cozido', gramsEstimate: 150 },
          { name: 'Tofu', gramsEstimate: 140 },
          { name: 'Arroz integral cozido', gramsEstimate: 180 },
          { name: 'Brócolis', gramsEstimate: 90 },
          { name: 'Azeite de oliva', gramsEstimate: 14 },
        ],
      },
      {
        title: 'Arroz com lentilha refogada, ovos cozidos e legumes assados',
        prepTimeMin: 25,
        ingredientsList: [
          { name: 'Arroz branco cozido', gramsEstimate: 180 },
          { name: 'Lentilha cozida', gramsEstimate: 150 },
          { name: 'Ovo de galinha', gramsEstimate: 150 },
          { name: 'Cenoura crua', gramsEstimate: 80 },
          { name: 'Azeite de oliva', gramsEstimate: 12 },
        ],
      },
    ],
    snack: [
      {
        title: 'Iogurte natural com aveia e banana prata',
        prepTimeMin: 5,
        ingredientsList: [
          { name: 'Iogurte natural', gramsEstimate: 170 },
          { name: 'Aveia em flocos', gramsEstimate: 30 },
          { name: 'Banana prata', gramsEstimate: 80 },
        ],
      },
      {
        title: 'Maçã fatiada com pasta de amendoim',
        prepTimeMin: 5,
        ingredientsList: [
          { name: 'Maçã', gramsEstimate: 130 },
          { name: 'Pasta de amendoim', gramsEstimate: 25 },
        ],
      },
      {
        title: 'Vitamina de abacate com aveia',
        prepTimeMin: 5,
        ingredientsList: [
          { name: 'Abacate', gramsEstimate: 100 },
          { name: 'Aveia em flocos', gramsEstimate: 25 },
        ],
      },
      {
        title: 'Pipoca caseira com castanhas',
        prepTimeMin: 8,
        ingredientsList: [
          { name: 'Milho de pipoca', gramsEstimate: 35 },
          { name: 'Castanha de caju', gramsEstimate: 20 },
        ],
      },
      {
        title: 'Pão de queijo com fruta da estação',
        prepTimeMin: 10,
        ingredientsList: [
          { name: 'Pão de queijo', gramsEstimate: 55 },
          { name: 'Laranja', gramsEstimate: 130 },
        ],
      },
      {
        title: 'Banana amassada com aveia e mel',
        prepTimeMin: 5,
        ingredientsList: [
          { name: 'Banana prata', gramsEstimate: 110 },
          { name: 'Aveia em flocos', gramsEstimate: 35 },
          { name: 'Mel', gramsEstimate: 12 },
        ],
      },
      {
        title: 'Manga picada com castanhas de caju',
        prepTimeMin: 5,
        ingredientsList: [
          { name: 'Manga', gramsEstimate: 160 },
          { name: 'Castanha de caju', gramsEstimate: 25 },
        ],
      },
    ],
    dinner: [
      {
        title: 'Omelete nutritiva com queijo, tomate e pão francês',
        prepTimeMin: 15,
        ingredientsList: [
          { name: 'Ovo de galinha', gramsEstimate: 150 },
          { name: 'Queijo minas', gramsEstimate: 40 },
          { name: 'Tomate cru', gramsEstimate: 80 },
          { name: 'Pão francês', gramsEstimate: 50 },
          { name: 'Azeite de oliva', gramsEstimate: 8 },
        ],
      },
      {
        title: 'Macarrão ao molho de tomate com frango desfiado',
        prepTimeMin: 20,
        ingredientsList: [
          { name: 'Macarrão cozido', gramsEstimate: 200 },
          { name: 'Peito de frango', gramsEstimate: 130 },
          { name: 'Molho de tomate', gramsEstimate: 100 },
          { name: 'Azeite de oliva', gramsEstimate: 10 },
        ],
      },
      {
        title: 'Salada quente de atum com batata cozida, ovos e azeite',
        prepTimeMin: 20,
        ingredientsList: [
          { name: 'Atum em conserva', gramsEstimate: 120 },
          { name: 'Batata inglesa', gramsEstimate: 200 },
          { name: 'Ovo de galinha', gramsEstimate: 50 },
          { name: 'Tomate cru', gramsEstimate: 80 },
          { name: 'Azeite de oliva', gramsEstimate: 12 },
        ],
      },
      {
        title: 'Frango refogado com purê de abóbora e arroz',
        prepTimeMin: 25,
        ingredientsList: [
          { name: 'Peito de frango', gramsEstimate: 135 },
          { name: 'Abóbora cabotiá', gramsEstimate: 180 },
          { name: 'Arroz branco cozido', gramsEstimate: 130 },
          { name: 'Azeite de oliva', gramsEstimate: 12 },
        ],
      },
      {
        title: 'Carne moída com legumes salteados e cuscuz de milho',
        prepTimeMin: 20,
        ingredientsList: [
          { name: 'Carne moída patinho', gramsEstimate: 135 },
          { name: 'Cuscuz de milho cozido', gramsEstimate: 180 },
          { name: 'Abobrinha italiana', gramsEstimate: 100 },
          { name: 'Cenoura crua', gramsEstimate: 60 },
          { name: 'Azeite de oliva', gramsEstimate: 10 },
        ],
      },
      {
        title: 'Crepioca recheada de frango desfiado com salada',
        prepTimeMin: 15,
        ingredientsList: [
          { name: 'Goma de tapioca', gramsEstimate: 70 },
          { name: 'Ovo de galinha', gramsEstimate: 100 },
          { name: 'Peito de frango', gramsEstimate: 110 },
          { name: 'Tomate cru', gramsEstimate: 80 },
          { name: 'Azeite de oliva', gramsEstimate: 8 },
        ],
      },
      {
        title: 'Refogado de grão-de-bico com batata-doce, brócolis e azeite',
        prepTimeMin: 20,
        ingredientsList: [
          { name: 'Grão-de-bico cozido', gramsEstimate: 160 },
          { name: 'Batata-doce', gramsEstimate: 180 },
          { name: 'Brócolis', gramsEstimate: 100 },
          { name: 'Azeite de oliva', gramsEstimate: 14 },
        ],
      },
    ],
  };

  const normalizeDishTitle = (title: string): string =>
    normalizeForMatch(title)
      .replace(/\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  // --- Step A: Weekly Variety Guard (never repeat the same dish more than 2 times per week) ---
  const titleCounts = new Map<string, number>();
  const pickAlternativeTemplate = (slotKey: SlotKey): RawMealPlanSlot => {
    const pool = FALLBACK_TEMPLATES[slotKey];
    const allowedPool = pool.filter(isTemplateAllowed);
    const candidates = allowedPool.length > 0 ? allowedPool : pool;

    const unused = candidates.find((c) => (titleCounts.get(normalizeDishTitle(c.title)) || 0) === 0);
    if (unused) return { ...unused, ingredientsList: unused.ingredientsList.map((i) => ({ ...i })) };
    const once = candidates.find((c) => (titleCounts.get(normalizeDishTitle(c.title)) || 0) < 2);
    if (once) return { ...once, ingredientsList: once.ingredientsList.map((i) => ({ ...i })) };
    const fallback = candidates[0];
    return { ...fallback, ingredientsList: fallback.ingredientsList.map((i) => ({ ...i })) };
  };

  const slotKeys: SlotKey[] = ['breakfast', 'lunch', 'snack', 'dinner'];
  for (const day of rawDays) {
    for (const slotKey of slotKeys) {
      let slot = day[slotKey];
      const validIngs = (slot?.ingredientsList || []).filter(
        (i) => i && i.name && !isBasicPantryStaple(i.name),
      );
      const normTitle = normalizeDishTitle(slot?.title || '');
      const currentCount = normTitle ? titleCounts.get(normTitle) || 0 : 99;

      if (!normTitle || validIngs.length === 0 || currentCount >= 2) {
        slot = pickAlternativeTemplate(slotKey);
        day[slotKey] = slot;
      }
      const finalKey = normalizeDishTitle(slot.title);
      titleCounts.set(finalKey, (titleCounts.get(finalKey) || 0) + 1);
    }
  }

  // --- Step B & C: Per-Slot Nutrition Enrichment + Whole-Day Strict Calorie Bounds ---
  const availablePantry = input.pantryItems.filter((i) => i.status === 'available');
  const FAT_KEYS = new Set(['azeite_oliva', 'manteiga', 'amendoim', 'castanha', 'maionese']);

  const toRecipeIngredients = (rawIngs: RawMealPlanIngredient[]): RecipeIngredient[] =>
    rawIngs
      .filter((i) => i && i.name && !isBasicPantryStaple(i.name))
      .map((i) => {
        const cleanName = String(i.name || '').slice(0, 100);
        const taco = findTacoFood(cleanName);
        const rawG = Number(i.gramsEstimate);
        const grams = estimateIngredientGrams(
          cleanName,
          Math.max(5, Number.isFinite(rawG) && rawG > 0 ? rawG : taco?.defaultGramsPerUnit || 80),
          'g',
          rawG,
          taco,
        );
        const cost = computeIngredientCostFromUserPantry(
          cleanName,
          grams * safeServings,
          availablePantry,
        );
        return {
          name: cleanName,
          quantity: grams,
          unit: 'g',
          gramsEstimate: grams,
          inPantry: cost.inPantry,
          estimatedCostBrl: cost.estimatedCostBrl,
          priceSource: cost.priceSource,
          tacoMatched: Boolean(taco),
        };
      });

  const scaleRawIngredients = (
    rawIngs: RawMealPlanIngredient[],
    factor: number,
  ): RawMealPlanIngredient[] =>
    rawIngs.map((ing) => {
      const food = findTacoFood(ing.name);
      const isFat = Boolean(food && FAT_KEYS.has(food.key));
      const maxG = isFat ? 25 : 420;
      const minG = isFat ? 5 : 15;
      const scaled = Math.round((ing.gramsEstimate * factor) / 5) * 5;
      return {
        name: ing.name,
        gramsEstimate: Math.max(minG, Math.min(maxG, scaled || minG)),
      };
    });

  const pickAllowedProtein = (dayIndex: number): { name: string; label: string; grams: number } => {
    const options = [
      { name: 'Peito de frango', label: 'frango grelhado', grams: 135 },
      { name: 'Carne moída patinho', label: 'patinho refogado', grams: 135 },
      { name: 'Filé de tilápia', label: 'tilápia grelhada', grams: 150 },
      { name: 'Ovo de galinha', label: 'ovos', grams: 120 },
      { name: 'Tofu', label: 'tofu grelhado', grams: 150 },
      { name: 'Grão-de-bico cozido', label: 'grão-de-bico', grams: 150 },
    ].filter((opt) => isIngredientAllowed(opt.name));
    if (options.length === 0) return { name: 'Grão-de-bico cozido', label: 'grão-de-bico', grams: 150 };
    return options[dayIndex % options.length];
  };

  const calibrateSlot = (
    slot: RawMealPlanSlot,
    slotKey: SlotKey,
    dayIndex: number,
  ): { title: string; prepTimeMin: number; rawIngs: RawMealPlanIngredient[] } => {
    const slotTarget = mealTargets[slotKey];
    let title = String(slot.title || 'Refeição equilibrada').slice(0, 120);
    let rawIngs: RawMealPlanIngredient[] = (slot.ingredientsList || [])
      .filter((i) => i && i.name && !isBasicPantryStaple(i.name))
      .map((i) => {
        const cleanName = String(i.name).slice(0, 100);
        const taco = findTacoFood(cleanName);
        const g = estimateIngredientGrams(
          cleanName,
          Math.max(5, Number(i.gramsEstimate) || taco?.defaultGramsPerUnit || 80),
          'g',
          Number(i.gramsEstimate),
          taco,
        );
        return { name: cleanName, gramsEstimate: g };
      });

    const evalSlot = (ings: RawMealPlanIngredient[]) =>
      calculateRecipeNutrition(toRecipeIngredients(ings), 1).perServing;
    let perf = evalSlot(rawIngs);

    if (slotKey === 'lunch' || slotKey === 'dinner') {
      const hasProtein = perf.proteinG >= 16;
      if (!hasProtein || perf.calories < slotTarget * 0.6) {
        if (!hasProtein) {
          const protein = pickAllowedProtein(dayIndex + (slotKey === 'dinner' ? 2 : 0));
          const alreadyHas = rawIngs.some(
            (r) => findTacoFood(r.name)?.key === findTacoFood(protein.name)?.key,
          );
          if (!alreadyHas) {
            rawIngs.push({ name: protein.name, gramsEstimate: protein.grams });
            if (!normalizeName(title).includes(normalizeName(protein.label.split(' ')[0]))) {
              title = `${title} com ${protein.label}`.slice(0, 120);
            }
          }
        }

        const hasLegume = rawIngs.some((r) => {
          const k = findTacoFood(r.name)?.key;
          return k === 'feijao_carioca' || k === 'feijao_preto' || k === 'lentilha' || k === 'grao_de_bico';
        });
        perf = evalSlot(rawIngs);
        if (
          slotKey === 'lunch' &&
          !hasLegume &&
          perf.calories < slotTarget * 0.78 &&
          isIngredientAllowed('Feijão carioca cozido')
        ) {
          rawIngs.push({ name: 'Feijão carioca cozido', gramsEstimate: 110 });
        }

        const hasOil = rawIngs.some((r) => {
          const k = findTacoFood(r.name)?.key;
          return k === 'azeite_oliva' || k === 'manteiga';
        });
        perf = evalSlot(rawIngs);
        if (!hasOil && perf.calories < slotTarget * 0.85 && isIngredientAllowed('Azeite de oliva')) {
          rawIngs.push({ name: 'Azeite de oliva', gramsEstimate: 10 });
        }
      }
    } else if (perf.calories < slotTarget * 0.6) {
      const extras: RawMealPlanIngredient[] = [
        { name: 'Aveia em flocos', gramsEstimate: 30 },
        { name: 'Banana prata', gramsEstimate: 90 },
        { name: 'Pasta de amendoim', gramsEstimate: 15 },
        { name: 'Queijo minas', gramsEstimate: 35 },
      ];
      for (const extra of extras) {
        if (evalSlot(rawIngs).calories >= slotTarget * 0.82) break;
        if (!isIngredientAllowed(extra.name)) continue;
        const exists = rawIngs.some(
          (r) => findTacoFood(r.name)?.key === findTacoFood(extra.name)?.key,
        );
        if (!exists) {
          rawIngs.push(extra);
        }
      }
    }

    perf = evalSlot(rawIngs);
    if (perf.calories > 0 && (perf.calories < slotTarget * 0.8 || perf.calories > slotTarget * 1.22)) {
      const rawFactor = slotTarget / perf.calories;
      const clampedFactor = Math.max(0.55, Math.min(1.85, rawFactor));
      rawIngs = scaleRawIngredients(rawIngs, clampedFactor);
    }

    return {
      title,
      prepTimeMin: Math.max(5, Math.min(120, Math.round(Number(slot.prepTimeMin) || 20))),
      rawIngs,
    };
  };

  const buildMealSlot = (calibrated: {
    title: string;
    prepTimeMin: number;
    rawIngs: RawMealPlanIngredient[];
  }): MealSlot => {
    const ings = toRecipeIngredients(calibrated.rawIngs);
    const { perServing } = calculateRecipeNutrition(ings, 1);
    const slotCost = Number(ings.reduce((acc, x) => acc + x.estimatedCostBrl, 0).toFixed(2));
    const nonStaples = ings.filter((i) => !isBasicPantryStaple(i.name));
    return {
      title: calibrated.title,
      recipeId: '',
      calories: perServing.calories,
      proteinG: perServing.proteinG,
      carbsG: perServing.carbsG,
      fatG: perServing.fatG,
      estimatedCostBrl: slotCost,
      prepTimeMin: calibrated.prepTimeMin,
      ingredientsList: nonStaples.map((i) => i.name).slice(0, 8),
      ingredientsDetail: nonStaples
        .map((i) => ({ name: i.name, gramsPerPerson: Math.round(i.gramsEstimate) }))
        .slice(0, 8),
    };
  };

  let totalCost = 0;

  const days: MealPlanDay[] = rawDays.map((d, dayIdx) => {
    const slotsData: Record<
      SlotKey,
      { title: string; prepTimeMin: number; rawIngs: RawMealPlanIngredient[] }
    > = {
      breakfast: calibrateSlot(d.breakfast, 'breakfast', dayIdx),
      lunch: calibrateSlot(d.lunch, 'lunch', dayIdx),
      snack: calibrateSlot(d.snack, 'snack', dayIdx),
      dinner: calibrateSlot(d.dinner, 'dinner', dayIdx),
    };

    const buildDay = () => ({
      breakfast: buildMealSlot(slotsData.breakfast),
      lunch: buildMealSlot(slotsData.lunch),
      snack: buildMealSlot(slotsData.snack),
      dinner: buildMealSlot(slotsData.dinner),
    });

    let built = buildDay();
    let dayTotal =
      built.breakfast.calories + built.lunch.calories + built.snack.calories + built.dinner.calories;

    // Whole-day strict guard: NEVER below minDayKcal (>= 1200) and NEVER above maxDayKcal (target + 15%)
    for (let pass = 0; pass < 4 && (dayTotal < minDayKcal || dayTotal > maxDayKcal); pass++) {
      if (dayTotal < minDayKcal) {
        const desired = Math.round(targetKcal * 0.98);
        const factor = Math.min(1.65, desired / Math.max(1, dayTotal));
        for (const k of slotKeys) {
          slotsData[k].rawIngs = scaleRawIngredients(slotsData[k].rawIngs, factor);
        }
        built = buildDay();
        dayTotal =
          built.breakfast.calories + built.lunch.calories + built.snack.calories + built.dinner.calories;

        if (dayTotal < minDayKcal) {
          const weakestKey = slotKeys.reduce((best, k) =>
            built[k].calories / mealTargets[k] < built[best].calories / mealTargets[best] ? k : best,
          );
          const booster =
            weakestKey === 'breakfast' || weakestKey === 'snack'
              ? isIngredientAllowed('Aveia em flocos')
                ? { name: 'Aveia em flocos', gramsEstimate: 35 }
                : { name: 'Banana prata', gramsEstimate: 120 }
              : isIngredientAllowed('Arroz branco cozido')
                ? { name: 'Arroz branco cozido', gramsEstimate: 120 }
                : { name: 'Batata-doce', gramsEstimate: 150 };
          slotsData[weakestKey].rawIngs.push(booster);
          built = buildDay();
          dayTotal =
            built.breakfast.calories + built.lunch.calories + built.snack.calories + built.dinner.calories;
        }
      } else if (dayTotal > maxDayKcal) {
        const desired = Math.round(targetKcal * 1.04);
        const factor = Math.max(0.55, desired / Math.max(1, dayTotal));
        for (const k of slotKeys) {
          slotsData[k].rawIngs = scaleRawIngredients(slotsData[k].rawIngs, factor);
        }
        built = buildDay();
        dayTotal =
          built.breakfast.calories + built.lunch.calories + built.snack.calories + built.dinner.calories;
      }
    }

    totalCost +=
      built.breakfast.estimatedCostBrl +
      built.lunch.estimatedCostBrl +
      built.snack.estimatedCostBrl +
      built.dinner.estimatedCostBrl;

    return {
      dayKey: d.dayKey || `day_${dayIdx + 1}`,
      dayLabel: d.dayLabel || DAY_LABELS[dayIdx],
      ...built,
    };
  });

  return {
    days,
    totalEstimatedCostBrl: Number(totalCost.toFixed(2)),
    dailyCalorieTarget: targetKcal,
  };
}

export class GeminiAIProvider implements NutrixAIProvider {
  readonly providerName = PRIMARY_MODEL;

  private async getClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY não configurada no servidor.');
    }
    const { GoogleGenAI: GoogleGenAICtor, ThinkingLevel, Type } = await import('@google/genai');
    const ai: GoogleGenAI = new GoogleGenAICtor({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    return { ai, ThinkingLevel, Type };
  }

  async generateRecipes(input: GenerateRecipesInput): Promise<GeneratedRecipePayload[]> {
    const { ai, ThinkingLevel, Type } = await this.getClient();
    const availablePantry = input.pantryItems.filter((i) => i.status === 'available' && i.quantity > 0);
    const todayIso = new Date().toISOString().slice(0, 10);

    const sortedPantry = [...availablePantry]
      .sort((a, b) => (a.expiryDate || '9999-99-99').localeCompare(b.expiryDate || '9999-99-99'))
      .slice(0, 45);

    const expiringItems = sortedPantry
      .filter((i) => i.expiryDate && i.expiryDate <= new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10))
      .map((i) => `${i.name} (vence em ${i.expiryDate})`);

    const pantrySummary = sortedPantry
      .map((i) => `${i.name}: ${i.quantity} ${i.unit}${i.expiryDate ? ` (validade: ${i.expiryDate})` : ''}`)
      .join('; ');

    const recipeCount = Math.min(3, Math.max(1, input.count ?? 2));

    const promptMentioned = extractPromptMentionedIngredients(input.customPrompt);
    const promptMentionedSummary = promptMentioned.slice(0, 12).join(', ');

    const prompt = `
Você é o Chef do NUTRIX, uma plataforma brasileira de organização alimentar.
Gere exatamente ${recipeCount} receitas práticas, saborosas e adaptadas à culinária brasileira cotidiana.

CONTEXTO DO USUÁRIO:
- Ingredientes disponíveis na despensa: ${pantrySummary || 'Nenhum ingrediente cadastrado (sugira receitas brasileiras práticas com ingredientes acessíveis)'}
${promptMentionedSummary ? `- Ingredientes informados agora pelo usuário no pedido (CONSIDERE DISPONÍVEIS): ${promptMentionedSummary}\n` : ''}- Alimentos próximos do vencimento (priorizar se possível): ${expiringItems.join(', ') || 'Nenhum'}
- Número de porções desejado: ${input.servings}
- Tempo máximo de preparo: ${input.maxPrepTimeMin ? `${input.maxPrepTimeMin} minutos` : 'Flexível'}
- Usar SOMENTE ingredientes disponíveis: ${input.onlyAvailableIngredients ? 'SIM (permita apenas sal, água, pimenta e temperos básicos se indispensável)' : 'Priorizar os disponíveis, mas pode sugerir poucos complementos claramente listados'}
- Priorizar aproveitamento de vencimento: ${input.prioritizeExpiring ? 'SIM' : 'Normal'}
- Filtros selecionados: ${input.filters.join(', ') || 'Nenhum'}
- Pedido específico do usuário: ${input.customPrompt || 'Sem pedido extra'}
- Objetivo alimentar: ${input.profile.goal || 'Comer de maneira mais equilibrada'}
- Restrições alimentares (RESPEITAR RIGOROSAMENTE): ${(input.profile.restrictions || []).join(', ') || 'Nenhuma'}
- Alergias (NUNCA INCLUIR): ${(input.profile.allergies || []).join(', ') || 'Nenhuma'}
- Alimentos que o usuário não gosta: ${(input.profile.dislikes || []).join(', ') || 'Nenhum'}
- Ingredientes preferidos aprendidos: ${(input.profile.favoriteIngredients || []).join(', ') || 'Ainda em aprendizado'}
- Orçamento semanal informado: ${input.profile.weeklyBudgetBrl ? `R$ ${input.profile.weeklyBudgetBrl}` : 'Não informado'}
- Data atual: ${todayIso}

REGRAS OBRIGATÓRIAS:
1. Escreva tudo em Português do Brasil (PT-BR) natural, direto e objetivo (descrição curta de 1-2 frases e de 4 a 7 passos claros).
2. Para CADA ingrediente, informe "gramsEstimate" realista em gramas correspondente à quantidade total na receita (ex: 1 cenoura = 80g, 1 tomate = 100g, 1 cebola = 90g, 1 ovo = 50g, 1 batata = 150g).
3. Não invente preços de supermercado nem promessas médicas.
4. Use unidades brasileiras (g, kg, ml, un, colher de sopa, xícara).
5. Inclua até 3 substituições econômicas reais e até 3 sugestões de acompanhamento.
`.trim();

    const response = await callWithFallback((model, useMinimal) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um especialista em gastronomia brasileira cotidiana e organização alimentar. Retorne estritamente JSON válido e objetivo seguindo o schema solicitado.',
          thinkingConfig: {
            thinkingLevel: useMinimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                prepTimeMin: { type: Type.INTEGER },
                difficulty: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                ingredients: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      quantity: { type: Type.NUMBER },
                      unit: { type: Type.STRING },
                      gramsEstimate: { type: Type.NUMBER },
                    },
                    required: ['name', 'quantity', 'unit', 'gramsEstimate'],
                  },
                },
                steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                substitutions: { type: Type.ARRAY, items: { type: Type.STRING } },
                sideDishes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['title', 'description', 'prepTimeMin', 'difficulty', 'tags', 'ingredients', 'steps', 'substitutions', 'sideDishes'],
            },
          },
        },
      }),
    );

    const parsed = parseModelJson<Array<{
      title: string;
      description: string;
      prepTimeMin: number;
      difficulty: string;
      tags: string[];
      ingredients: Array<{ name: string; quantity: number; unit: string; gramsEstimate: number }>;
      steps: string[];
      substitutions: string[];
      sideDishes: string[];
    }>>(response.text, '[]');

    return parsed.slice(0, 3).map((rec) => {
      const servings = Math.max(1, Math.min(24, Number(input.servings) || 2));
      const enrichedIngredients: RecipeIngredient[] = (rec.ingredients || []).slice(0, 30).map((ing) => {
        const cleanName = String(ing.name || '').slice(0, 100);
        const qty = Number(ing.quantity) || 1;
        const unit = String(ing.unit || 'g').slice(0, 20);
        const taco = findTacoFood(cleanName);
        const grams = estimateIngredientGrams(cleanName, qty, unit, Number(ing.gramsEstimate), taco);
        const costInfo = computeIngredientCostFromUserPantry(
          cleanName,
          grams,
          availablePantry,
          promptMentioned,
        );
        return {
          name: cleanName,
          quantity: qty,
          unit,
          gramsEstimate: grams,
          inPantry: costInfo.inPantry,
          estimatedCostBrl: costInfo.estimatedCostBrl,
          priceSource: costInfo.priceSource,
          tacoMatched: Boolean(taco),
        };
      });

      const missingIngredients = enrichedIngredients
        .filter((i) => !i.inPantry && !isBasicPantryStaple(i.name))
        .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
        .slice(0, 15);

      const { perServing } = calculateRecipeNutrition(enrichedIngredients, servings);
      const hasUserPrices = enrichedIngredients.some((i) => i.priceSource === 'user');
      const totalCostBrl = Number(
        enrichedIngredients.reduce((acc, item) => acc + item.estimatedCostBrl, 0).toFixed(2),
      );
      const costPerServingBrl = Number((totalCostBrl / servings).toFixed(2));

      const rawDiff = rec.difficulty;
      const difficulty: 'Fácil' | 'Média' | 'Elaborada' =
        rawDiff === 'Média' || rawDiff === 'Elaborada' ? rawDiff : 'Fácil';

      return {
        title: String(rec.title || 'Receita NUTRIX').slice(0, 160),
        description: String(rec.description || '').slice(0, 600),
        imageKey: chooseImageKey(rec.title || '', rec.tags || []),
        prepTimeMin: Math.max(5, Math.min(240, Math.round(Number(rec.prepTimeMin) || 25))),
        difficulty,
        servings,
        tags: (rec.tags || []).map((t) => String(t).slice(0, 40)).slice(0, 10),
        ingredients: enrichedIngredients,
        missingIngredients,
        steps: (rec.steps || []).map((s) => String(s).slice(0, 360)).slice(0, 20),
        substitutions: (rec.substitutions || []).map((s) => String(s).slice(0, 200)).slice(0, 10),
        sideDishes: (rec.sideDishes || []).map((s) => String(s).slice(0, 120)).slice(0, 8),
        nutritionPerServing: perServing,
        totalCostBrl,
        costPerServingBrl,
        hasUserPrices,
        isFavorite: false,
        timesCooked: 0,
        rating: 0,
        lastCookedAt: '',
      };
    });
  }

  async recognizeIngredientsFromPhoto(
    base64Data: string,
    mimeType: string,
  ): Promise<{ items: RecognizedIngredient[]; safetyNote: string }> {
    const { ai, ThinkingLevel, Type } = await this.getClient();

    const response = await callWithFallback(
      (model) =>
        ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              {
                text: `Analise esta fotografia de geladeira, bancada, despensa ou alimentos individuais.
Identifique SOMENTE ingredientes realmente visíveis na imagem (em Português do Brasil).
REGRAS DE PRECISÃO:
1. Não invente itens que não estejam claramente visíveis.
2. Classifique a confiança como "alta", "media" ou "baixa".
3. Sempre marque "quantityNeedsConfirmation": true se o peso ou quantidade exata não puder ser medida com segurança pela imagem.
4. Sugira a categoria entre: carnes, frutas, verduras, graos, laticinios, temperos, massas, enlatados, congelados, outros.
5. Sugira a unidade entre: g, kg, ml, L, un, colher, xicara, pacote.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    confidence: { type: Type.STRING },
                    suggestedCategory: { type: Type.STRING },
                    suggestedQuantity: { type: Type.NUMBER },
                    suggestedUnit: { type: Type.STRING },
                    quantityNeedsConfirmation: { type: Type.BOOLEAN },
                    notes: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'confidence',
                    'suggestedCategory',
                    'suggestedQuantity',
                    'suggestedUnit',
                    'quantityNeedsConfirmation',
                    'notes',
                  ],
                },
              },
              safetyNote: { type: Type.STRING },
            },
            required: ['items', 'safetyNote'],
          },
        },
      }),
    );

    const parsed = parseModelJson<{
      items?: RecognizedIngredient[];
      safetyNote?: string;
    }>(response.text, '{}');

    const validCategories = new Set([
      'carnes',
      'frutas',
      'verduras',
      'graos',
      'laticinios',
      'temperos',
      'massas',
      'enlatados',
      'congelados',
      'outros',
    ]);
    const validUnits = new Set(['g', 'kg', 'ml', 'L', 'un', 'colher', 'xicara', 'pacote']);

    const items: RecognizedIngredient[] = (parsed.items || []).slice(0, 20).map((item) => {
      const confidence =
        item.confidence === 'alta' || item.confidence === 'media' || item.confidence === 'baixa'
          ? item.confidence
          : 'media';
      return {
        name: String(item.name || '').slice(0, 100),
        confidence,
        suggestedCategory: (validCategories.has(item.suggestedCategory) ? item.suggestedCategory : 'outros') as RecognizedIngredient['suggestedCategory'],
        suggestedQuantity: Math.max(1, Number(item.suggestedQuantity) || 1),
        suggestedUnit: (validUnits.has(item.suggestedUnit) ? item.suggestedUnit : 'un') as RecognizedIngredient['suggestedUnit'],
        quantityNeedsConfirmation: Boolean(item.quantityNeedsConfirmation),
        notes: String(item.notes || '').slice(0, 160),
        selected: confidence === 'alta',
      };
    });

    return {
      items,
      safetyNote:
        parsed.safetyNote ||
        'Confira cada item, quantidade e estado de conservação antes de adicionar à sua despensa.',
    };
  }

  async generateWeeklyMealPlan(input: {
    pantryItems: PantryItem[];
    profile: Partial<UserProfile>;
    servings: number;
    weekKey: string;
  }): Promise<{ days: MealPlanDay[]; totalEstimatedCostBrl: number; dailyCalorieTarget: number }> {
    const { ai, ThinkingLevel, Type } = await this.getClient();
    const caloriePlan = calculateDailyCalorieTarget(input.profile);
    const { targetKcal, minDayKcal, maxDayKcal, mealTargets } = caloriePlan;
    const safeServings = Math.max(1, Math.min(12, Number(input.servings) || 2));

    const available = input.pantryItems
      .filter((p) => p.status === 'available' && p.quantity > 0)
      .slice(0, 40)
      .map((p) => `${p.name} (${p.quantity} ${p.unit}${p.expiryDate ? `, vence ${p.expiryDate}` : ''})`)
      .join(', ');

    const slotSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        prepTimeMin: { type: Type.INTEGER },
        ingredientsList: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              gramsEstimate: { type: Type.NUMBER },
            },
            required: ['name', 'gramsEstimate'],
          },
        },
      },
      required: ['title', 'prepTimeMin', 'ingredientsList'],
    };

    const daySchema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dayKey: { type: Type.STRING },
          dayLabel: { type: Type.STRING },
          breakfast: slotSchema,
          lunch: slotSchema,
          snack: slotSchema,
          dinner: slotSchema,
        },
        required: ['dayKey', 'dayLabel', 'breakfast', 'lunch', 'snack', 'dinner'],
      },
    };

    // Split the 7 days into 3 parallel calls with distinct culinary themes so each call finishes fast
    // (<20s, safe for Vercel 60s limit) and naturally varies dishes across the week
    const batches: Array<{
      days: Array<{ dayKey: string; dayLabel: string }>;
      focus: string;
    }> = [
      {
        days: [
          { dayKey: 'day_1', dayLabel: 'Segunda' },
          { dayKey: 'day_2', dayLabel: 'Terça' },
        ],
        focus:
          'Início de semana prático: priorize frango grelhado/desfiado, carne moída ou ovos; café com pão/cuscuz e ovos; almoço tradicional (arroz, feijão, proteína 130–150g, legumes e azeite); lanches com iogurte/aveia/frutas; jantar leve completo.',
      },
      {
        days: [
          { dayKey: 'day_3', dayLabel: 'Quarta' },
          { dayKey: 'day_4', dayLabel: 'Quinta' },
        ],
        focus:
          'Meio de semana variado (NÃO repita pratos típicos de Segunda/Terça): use peixe/tilápia, patinho em tiras ou atum; café com tapioca recheada ou mingau de aveia com banana; almoço com batata-doce/mandioca ou arroz integral + lentilha/feijão; jantar com macarrão com proteína ou omelete completa.',
      },
      {
        days: [
          { dayKey: 'day_5', dayLabel: 'Sexta' },
          { dayKey: 'day_6', dayLabel: 'Sábado' },
          { dayKey: 'day_7', dayLabel: 'Domingo' },
        ],
        focus:
          'Fim de semana variado e saboroso (3 dias com pratos DIFERENTES entre si): alterne lombo suíno/sobrecoxa assada, frango assado com legumes, arroz de forno ou risoto; café com panqueca de banana/aveia, pão na chapa com ovo/queijo e cuscuz com ovos; lanches com abacate/amendoim, bolo caseiro ou pipoca caseira com fruta.',
      },
    ];

    const sharedContext = `Despensa atual: ${available || 'Despensa vazia — use alimentos brasileiros acessíveis do dia a dia'}.
Objetivo: ${input.profile.goal || 'Comer de maneira mais equilibrada'}.
Restrições alimentares (RESPEITAR RIGOROSAMENTE): ${(input.profile.restrictions || []).join(', ') || 'Nenhuma'}.
Alergias (NUNCA incluir): ${(input.profile.allergies || []).join(', ') || 'Nenhuma'}.
Alimentos que não gosta (evitar): ${(input.profile.dislikes || []).join(', ') || 'Nenhum'}.
Orçamento semanal: ${input.profile.weeklyBudgetBrl ? `R$ ${input.profile.weeklyBudgetBrl}` : 'Econômico'}.

METAS CALÓRICAS DIÁRIAS POR PESSOA (1 ADULTO — OBRIGATÓRIO ATINGIR):
- Meta diária total POR PESSOA: ${targetKcal} kcal (faixa obrigatória por dia: ${minDayKcal} a ${maxDayKcal} kcal).
- Café da manhã (~25%): ~${mealTargets.breakfast} kcal
- Almoço (~35%): ~${mealTargets.lunch} kcal — prato completo de adulto (120–150g proteína + 150–200g arroz/tubérculo/massa cozida + 100–130g feijão/leguminosa + legumes/salada + 10g azeite)
- Lanche (~13%): ~${mealTargets.snack} kcal
- Jantar (~27%): ~${mealTargets.dinner} kcal — refeição completa de adulto (120–150g proteína + carboidrato + legumes + 10g azeite)`;

    const batchResults = await Promise.all(
      batches.map(async (batch) => {
        const daySpec = batch.days.map((d) => `${d.dayLabel} (dayKey: "${d.dayKey}")`).join(', ');
        const response = await callWithFallback((model, useMinimal) =>
          ai.models.generateContent({
            model,
            contents: `Monte APENAS os dias ${daySpec} de um planejamento alimentar brasileiro realista para adultos (plano para ${safeServings} pessoa(s)).
${sharedContext}
Diretriz exclusiva deste bloco: ${batch.focus}

REGRAS OBRIGATÓRIAS:
1. Retorne exatamente ${batch.days.length} objetos na ordem pedida (${daySpec}), com pratos variados entre os dias.
2. IMPORTANTE: TODOS os pesos em "gramsEstimate" devem ser POR PESSOA (1 adulto), independentemente de o plano ser para ${safeServings} pessoa(s). NUNCA divida as porções pelo número de pessoas.
3. Use porções reais de adulto em cada refeição (ex.: Almoço: Peito de frango 140g + Arroz branco cozido 180g + Feijão carioca cozido 120g + Cenoura 60g + Azeite de oliva 10g; Café: Pão francês 60g + Ovo de galinha 100g + Queijo minas 30g + Banana prata 90g + Leite integral 150g).
4. Se a despensa tiver poucos ingredientes, COMPLEMENTE livremente com proteínas e básicos brasileiros acessíveis (frango, ovos, patinho moído, tilápia, arroz, feijão, aveia, pão, frutas, iogurte, azeite) — NUNCA monte almoço/jantar só de salada ou com menos de 400 kcal.
5. Não liste água, sal ou pimenta; use nomes claros de alimentos brasileiros (ex.: "Arroz branco cozido", "Feijão carioca cozido", "Peito de frango", "Ovo de galinha", "Azeite de oliva").
6. Respeite rigorosamente restrições e alergias (se vegetariano/vegano/sem lactose/sem glúten, adapte as proteínas e bases mantendo as metas calóricas).`,
            config: {
              thinkingConfig: {
                thinkingLevel: useMinimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
              },
              responseMimeType: 'application/json',
              responseSchema: daySchema,
            },
          }),
        );

        const parsedBatch = parseModelJson<RawMealPlanDay[]>(response.text, '[]');
        return batch.days.map((expected, idx) => {
          const found =
            parsedBatch.find((d) => d.dayKey === expected.dayKey) || parsedBatch[idx];
          return {
            dayKey: expected.dayKey,
            dayLabel: expected.dayLabel,
            breakfast: found?.breakfast || { title: '', prepTimeMin: 10, ingredientsList: [] },
            lunch: found?.lunch || { title: '', prepTimeMin: 25, ingredientsList: [] },
            snack: found?.snack || { title: '', prepTimeMin: 5, ingredientsList: [] },
            dinner: found?.dinner || { title: '', prepTimeMin: 20, ingredientsList: [] },
          };
        });
      }),
    );

    const rawDays: RawMealPlanDay[] = batchResults.flat().slice(0, 7);
    return finalizeWeeklyMealPlan(rawDays, {
      pantryItems: input.pantryItems,
      profile: input.profile,
      servings: safeServings,
    });
  }

  async analyzeEconomy(input: {
    pantryItems: PantryItem[];
    profile: Partial<UserProfile>;
    spentThisWeekBrl: number;
  }): Promise<EconomyTipResult> {
    const { ai, ThinkingLevel, Type } = await this.getClient();
    const itemsList = input.pantryItems
      .filter((p) => p.status === 'available')
      .map((p) => `${p.name} (${p.quantity} ${p.unit}, preço pago: ${p.purchasePriceBrl > 0 ? `R$ ${p.purchasePriceBrl}` : 'não informado'}, validade: ${p.expiryDate || 'não informada'})`)
      .join('; ');

    const response = await callWithFallback((model, useMinimal) =>
      ai.models.generateContent({
        model,
        contents: `Analise a despensa e o orçamento alimentar brasileiro deste usuário e forneça recomendações práticas de economia e aproveitamento sem desperdício.
Despensa: ${itemsList || 'Sem itens cadastrados'}.
Orçamento semanal: R$ ${input.profile.weeklyBudgetBrl || 0}.
Gasto registrado na semana: R$ ${input.spentThisWeekBrl.toFixed(2)}.
Objetivo: ${input.profile.goal || 'Economizar na alimentação'}.

REGRAS:
- Não invente preços específicos de supermercados.
- Sugira substituições econômicas brasileiras realistas (ex.: proteína de maior rendimento, cortes sazonais, leguminosas, aproveitamento integral de talos/cascas).
- Inclua orientações práticas de segurança alimentar e armazenamento.`,
        config: {
          thinkingConfig: {
            thinkingLevel: useMinimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              substitutions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['original', 'suggestion', 'reason'],
                },
              },
              zeroWasteActions: { type: Type.ARRAY, items: { type: Type.STRING } },
              budgetAdvice: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'substitutions', 'zeroWasteActions', 'budgetAdvice'],
          },
        },
      }),
    );

    return parseModelJson<EconomyTipResult>(response.text, '{}');
  }
}

export const nutrixAI: NutrixAIProvider = new GeminiAIProvider();
