import { useState } from 'react';
import { ArrowRight, Check, ChefHat, Plus, X } from 'lucide-react';
import { findTacoFood } from '../data/tacoDatabase.ts';
import { ApiError, apiFetch } from '../lib/apiClient.ts';
import {
  addPantryItem,
  logAnalyticsEvent,
  saveGeneratedRecipe,
  updateUserProfileFields,
} from '../lib/nutrixService.ts';
import type { PantryItem, SavedRecipe, UserProfile } from '../types/nutrix.ts';

interface OnboardingModalProps {
  profile: UserProfile;
  emailVerified?: boolean;
  onComplete: (result?: { openChefWithRecipeId?: string; openChef?: boolean }) => void;
}

const POPULAR_INGREDIENTS = [
  'Peito de frango',
  'Ovo',
  'Arroz',
  'Feijão',
  'Tomate',
  'Cenoura',
  'Batata',
  'Queijo',
  'Macarrão',
  'Banana',
  'Cebola',
  'Carne moída',
];

const QUICK_RESTRICTIONS = ['Sem lactose', 'Sem glúten', 'Vegetariano'];

export function OnboardingModal({
  profile,
  emailVerified = true,
  onComplete,
}: OnboardingModalProps) {
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [restrictions, setRestrictions] = useState<string[]>(profile.restrictions || []);
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const firstName = (profile.displayName || 'Chef').split(' ')[0];

  const toggleIngredient = (name: string) => {
    setError('');
    setSelectedIngredients((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name);
      if (prev.length >= 10) return prev;
      return [...prev, name];
    });
  };

  const handleAddCustom = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    setError('');
    if (!selectedIngredients.some((i) => i.toLowerCase() === cleaned.toLowerCase())) {
      if (selectedIngredients.length >= 10) {
        setError('Você pode começar com até 10 ingredientes.');
        return;
      }
      setSelectedIngredients((prev) => [...prev, cleaned]);
    }
    setCustomInput('');
  };

  const toggleRestriction = (value: string) => {
    setRestrictions((prev) =>
      prev.includes(value) ? prev.filter((r) => r !== value) : [...prev, value],
    );
  };

  const handleSkip = async () => {
    setSubmitting(true);
    setError('');
    try {
      await updateUserProfileFields(profile.uid, {
        onboardingCompleted: true,
        lgpdConsentAt: new Date().toISOString().slice(0, 30),
      });
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao continuar.');
    } finally {
      setSubmitting(false);
    }
  };

  const [savedPantryDraft, setSavedPantryDraft] = useState<PantryItem[] | null>(null);

  const handleGenerateFirstRecipe = async () => {
    const finalList = customInput.trim()
      ? Array.from(new Set([...selectedIngredients, customInput.trim()])).slice(0, 10)
      : selectedIngredients;

    if (finalList.length < 1) {
      setError('Escolha ou digite pelo menos 1 ingrediente que você tem em casa (recomendamos 3).');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      let savedPantryItems = savedPantryDraft;

      if (!savedPantryItems || savedPantryItems.length === 0) {
        setStatusMessage('Salvando seus ingredientes na despensa...');
        const created: PantryItem[] = [];

        for (const ingName of finalList) {
          const matched = findTacoFood(ingName);
          const category = matched?.category || 'outros';
          const unit = matched?.defaultUnit || 'un';
          const quantity = unit === 'g' || unit === 'ml' ? 300 : 2;

          const id = await addPantryItem(profile.uid, {
            name: ingName,
            tacoKey: matched?.key || 'custom',
            category,
            quantity,
            unit,
            minThreshold: 0,
            purchasePriceBrl: 0,
            priceUnitQty: quantity,
            expiryDate: '',
            storageLocation: 'geladeira',
            status: 'available',
          });

          created.push({
            id,
            userId: profile.uid,
            name: ingName,
            tacoKey: matched?.key || 'custom',
            category,
            quantity,
            unit,
            minThreshold: 0,
            purchasePriceBrl: 0,
            priceUnitQty: quantity,
            expiryDate: '',
            storageLocation: 'geladeira',
            status: 'available',
          });
        }

        savedPantryItems = created;
        setSavedPantryDraft(created);

        void logAnalyticsEvent({
          userId: profile.uid,
          eventName: 'first_ingredient_added',
          plan: profile.plan,
          metadata: finalList.slice(0, 5).join(', '),
          analyticsConsent: profile.analyticsConsent,
        });
      }

      if (!emailVerified) {
        await updateUserProfileFields(profile.uid, {
          restrictions,
          onboardingCompleted: true,
          lgpdConsentAt: new Date().toISOString().slice(0, 30),
        });
        onComplete({ openChef: true });
        return;
      }

      setStatusMessage('Chef NUTRIX criando sua 1ª receita grátis...');

      const res = await apiFetch<{
        recipes: Array<Omit<SavedRecipe, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>;
      }>('/api/ai/recipes', {
        method: 'POST',
        body: JSON.stringify({
          pantryItems: savedPantryItems,
          profile: { ...profile, restrictions },
          customPrompt: `Crie uma receita deliciosa, rápida e prática usando principalmente: ${finalList.join(', ')}.`,
          filters: ['Até 30 minutos'],
          servings: 2,
          onlyAvailableIngredients: false,
          prioritizeExpiring: false,
          count: 1,
        }),
      });

      let savedRecipeId: string | undefined;
      if (res.recipes && res.recipes.length > 0) {
        savedRecipeId = await saveGeneratedRecipe(profile.uid, res.recipes[0]);
        void logAnalyticsEvent({
          userId: profile.uid,
          eventName: 'first_recipe_generated',
          plan: profile.plan,
          metadata: res.recipes[0].title || '',
          analyticsConsent: profile.analyticsConsent,
        });
      }

      await updateUserProfileFields(profile.uid, {
        restrictions,
        onboardingCompleted: true,
        lgpdConsentAt: new Date().toISOString().slice(0, 30),
      });

      onComplete({ openChefWithRecipeId: savedRecipeId });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'FREE_LIMIT_REACHED') {
        await updateUserProfileFields(profile.uid, {
          restrictions,
          onboardingCompleted: true,
          lgpdConsentAt: new Date().toISOString().slice(0, 30),
        }).catch(() => {});
        onComplete();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar sua primeira receita agora. Você pode tentar novamente na tela do Chef.',
      );
      setStatusMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bem-vindo ao NUTRIX"
    >
      <div className="bg-white border border-[#DCE4DF] rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="bg-[#173D32] text-white p-6 sm:p-7">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 border border-white/15 text-xs font-semibold text-[#C3F28B]">
            <ChefHat className="w-3.5 h-3.5" />
            <span>
              {profile.plan === 'free'
                ? 'Você tem 3 receitas grátis'
                : 'Primeira receita em menos de 1 minuto'}
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-3 leading-tight">
            Bem-vindo, {firstName}!
          </h2>
          <p className="text-sm text-white/85 mt-1.5 leading-relaxed">
            Escolha <strong>3 ingredientes</strong> que você tem em casa agora e veja sua primeira
            receita personalizada ficar pronta em segundos.
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {/* Selected Ingredients Counter */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#111B17]">
              Toque nos ingredientes que você tem em casa:
            </p>
            <span
              className={`font-mono text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                selectedIngredients.length >= 3
                  ? 'bg-emerald-50 text-[#173D32] border border-emerald-200'
                  : 'bg-[#F5F7F5] text-[#52635B] border border-[#DCE4DF]'
              }`}
            >
              {selectedIngredients.length}/3 selecionados
            </span>
          </div>

          {/* 1-Tap Popular Ingredients */}
          <div className="flex flex-wrap gap-2">
            {POPULAR_INGREDIENTS.map((item) => {
              const active = selectedIngredients.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  disabled={submitting}
                  onClick={() => toggleIngredient(item)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#173D32] text-white border-[#173D32]'
                      : 'bg-white text-[#24342D] border-[#DCE4DF] hover:border-[#173D32] hover:bg-[#F5F7F5]'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 text-[#C3F28B]" />}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>

          {/* Custom Ingredient Input */}
          <form onSubmit={handleAddCustom} className="flex gap-2">
            <input
              type="text"
              disabled={submitting}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Ou digite outro ingrediente (ex: atum, abobrinha, aveia...)"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-[#DCE4DF] outline-none focus:border-[#173D32]"
            />
            <button
              type="submit"
              disabled={submitting || !customInput.trim()}
              className="px-4 py-2.5 rounded-xl border border-[#173D32] text-[#173D32] text-xs font-semibold hover:bg-[#F5F7F5] inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar</span>
            </button>
          </form>

          {/* Selected Tags Preview */}
          {selectedIngredients.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE4DF] space-y-2">
              <p className="text-[11px] font-medium text-[#52635B]">
                Ingredientes escolhidos para sua 1ª receita:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedIngredients.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#DCE4DF] text-xs font-medium text-[#111B17]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => toggleIngredient(item)}
                      aria-label={`Remover ${item}`}
                      className="text-[#6B7D75] hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Optional quick restrictions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-[#52635B]">Alguma restrição? (opcional)</span>
            {QUICK_RESTRICTIONS.map((item) => (
              <button
                key={item}
                type="button"
                disabled={submitting}
                onClick={() => toggleRestriction(item)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                  restrictions.includes(item)
                    ? 'bg-[#173D32] text-white border-[#173D32]'
                    : 'bg-white text-[#455750] border-[#DCE4DF] hover:bg-[#F5F7F5]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {statusMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-950">
              {statusMessage}
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="pt-2 space-y-3">
            <button
              type="button"
              disabled={submitting || (selectedIngredients.length === 0 && !customInput.trim())}
              onClick={() => void handleGenerateFirstRecipe()}
              className="w-full py-3.5 px-5 rounded-xl bg-[#173D32] text-white font-bold text-sm sm:text-base hover:bg-[#0F2B23] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ChefHat className="w-4 h-4 text-[#C3F28B]" />
              <span>
                {submitting
                  ? emailVerified
                    ? 'Preparando sua receita...'
                    : 'Salvando seus ingredientes...'
                  : !emailVerified
                    ? 'Salvar ingredientes e ir para o Chef'
                    : profile.plan === 'free'
                      ? 'Gerar minha 1ª receita grátis'
                      : 'Gerar minha 1ª receita agora'}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4 text-[#C3F28B]" />}
            </button>

            <div className="text-center">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSkip()}
                className="text-xs text-[#52635B] hover:text-[#173D32] underline"
              >
                Pular por agora e explorar o painel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
