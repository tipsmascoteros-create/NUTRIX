import type { GoogleGenAI } from '@google/genai';
import {
  calculateRecipeNutrition,
  estimateIngredientGrams,
  findTacoFood,
  isBasicPantryStaple,
  TACO_FOODS,
} from '../data/tacoDatabase.js';
import type {
  EconomyTipResult,
  MealPlanDay,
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
  }): Promise<{ days: MealPlanDay[]; totalEstimatedCostBrl: number }>;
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
  }): Promise<{ days: MealPlanDay[]; totalEstimatedCostBrl: number }> {
    const { ai, ThinkingLevel, Type } = await this.getClient();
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

    type RawSlot = {
      title: string;
      prepTimeMin: number;
      ingredientsList: Array<{ name: string; gramsEstimate: number }>;
    };
    type RawDay = {
      dayKey: string;
      dayLabel: string;
      breakfast: RawSlot;
      lunch: RawSlot;
      snack: RawSlot;
      dinner: RawSlot;
    };

    // Split the 7 days into 3 parallel calls so each call finishes in <20s (safe for Vercel 60s limit)
    const batches: Array<{
      days: Array<{ dayKey: string; dayLabel: string }>;
      focus: string;
    }> = [
      {
        days: [
          { dayKey: 'day_1', dayLabel: 'Segunda' },
          { dayKey: 'day_2', dayLabel: 'Terça' },
        ],
        focus: 'Início de semana prático: priorize ingredientes próximos do vencimento e preparos rápidos.',
      },
      {
        days: [
          { dayKey: 'day_3', dayLabel: 'Quarta' },
          { dayKey: 'day_4', dayLabel: 'Quinta' },
        ],
        focus: 'Meio de semana variado: alterne proteínas e bases culinárias sem repetir os pratos de Segunda/Terça.',
      },
      {
        days: [
          { dayKey: 'day_5', dayLabel: 'Sexta' },
          { dayKey: 'day_6', dayLabel: 'Sábado' },
          { dayKey: 'day_7', dayLabel: 'Domingo' },
        ],
        focus: 'Fim de semana equilibrado e econômico: refeições saborosas, lanches caseiros e aproveitamento total da despensa.',
      },
    ];

    const sharedContext = `Despensa atual: ${available || 'Despensa vazia — use alimentos brasileiros acessíveis do dia a dia'}.
Objetivo: ${input.profile.goal || 'Comer de maneira mais equilibrada'}.
Restrições: ${(input.profile.restrictions || []).join(', ') || 'Nenhuma'}.
Alergias (NUNCA incluir): ${(input.profile.allergies || []).join(', ') || 'Nenhuma'}.
Alimentos que não gosta: ${(input.profile.dislikes || []).join(', ') || 'Nenhum'}.
Orçamento semanal: ${input.profile.weeklyBudgetBrl ? `R$ ${input.profile.weeklyBudgetBrl}` : 'Econômico'}.`;

    const batchResults = await Promise.all(
      batches.map(async (batch) => {
        const daySpec = batch.days.map((d) => `${d.dayLabel} (dayKey: "${d.dayKey}")`).join(', ');
        const response = await callWithFallback((model, useMinimal) =>
          ai.models.generateContent({
            model,
            contents: `Monte APENAS os dias ${daySpec} de um planejamento alimentar brasileiro para ${input.servings} pessoa(s).
${sharedContext}
Diretriz destes dias: ${batch.focus}

REGRAS OBRIGATÓRIAS:
1. Retorne exatamente ${batch.days.length} objetos na ordem pedida (${daySpec}).
2. Para cada refeição, informe de 2 a 6 ingredientes principais com peso realista em gramas POR PORÇÃO (ex: Peito de frango 150g, Arroz cozido 120g, Bolo de cenoura 70g, Milho de pipoca 40g).
3. Não liste água, sal ou pimenta como ingredientes principais; use nomes claros de alimentos brasileiros.`,
            config: {
              thinkingConfig: {
                thinkingLevel: useMinimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
              },
              responseMimeType: 'application/json',
              responseSchema: daySchema,
            },
          }),
        );

        const parsedBatch = parseModelJson<RawDay[]>(response.text, '[]');
        return batch.days.map((expected, idx) => {
          const found =
            parsedBatch.find((d) => d.dayKey === expected.dayKey) ||
            parsedBatch[idx];
          return {
            dayKey: expected.dayKey,
            dayLabel: expected.dayLabel,
            breakfast: found?.breakfast || { title: 'Café da manhã equilibrado', prepTimeMin: 10, ingredientsList: [] },
            lunch: found?.lunch || { title: 'Almoço caseiro equilibrado', prepTimeMin: 25, ingredientsList: [] },
            snack: found?.snack || { title: 'Lanche prático', prepTimeMin: 5, ingredientsList: [] },
            dinner: found?.dinner || { title: 'Jantar leve e nutritivo', prepTimeMin: 20, ingredientsList: [] },
          };
        });
      }),
    );

    const rawDays: RawDay[] = batchResults.flat();

    const availablePantry = input.pantryItems.filter((i) => i.status === 'available');
    let totalCost = 0;

    const enrichSlot = (slot: RawSlot) => {
      const ings: RecipeIngredient[] = (slot.ingredientsList || []).map((i) => {
        const cleanName = String(i.name || '').slice(0, 100);
        const taco = findTacoFood(cleanName);
        const grams = estimateIngredientGrams(
          cleanName,
          Math.max(1, Number(i.gramsEstimate) || taco?.defaultGramsPerUnit || 80),
          'g',
          Number(i.gramsEstimate),
          taco,
        );
        const cost = computeIngredientCostFromUserPantry(cleanName, grams * input.servings, availablePantry);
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
      const { perServing } = calculateRecipeNutrition(ings, 1);
      const slotCost = Number(ings.reduce((acc, x) => acc + x.estimatedCostBrl, 0).toFixed(2));
      totalCost += slotCost;
      return {
        title: String(slot.title || 'Refeição equilibrada').slice(0, 120),
        recipeId: '',
        calories: perServing.calories,
        proteinG: perServing.proteinG,
        carbsG: perServing.carbsG,
        fatG: perServing.fatG,
        estimatedCostBrl: slotCost,
        prepTimeMin: Math.max(5, Math.min(120, Math.round(Number(slot.prepTimeMin) || 20))),
        ingredientsList: ings
          .filter((i) => !isBasicPantryStaple(i.name))
          .map((i) => i.name)
          .slice(0, 8),
      };
    };

    const days: MealPlanDay[] = rawDays.slice(0, 7).map((d, idx) => ({
      dayKey: d.dayKey || `day_${idx + 1}`,
      dayLabel: d.dayLabel || ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'][idx],
      breakfast: enrichSlot(d.breakfast),
      lunch: enrichSlot(d.lunch),
      snack: enrichSlot(d.snack),
      dinner: enrichSlot(d.dinner),
    }));

    return { days, totalEstimatedCostBrl: Number(totalCost.toFixed(2)) };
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
