import type {
  MeasureUnit,
  NutritionBreakdown,
  PantryCategory,
  RecipeIngredient,
  UserProfile,
} from '../types/nutrix.js';

export interface TacoFoodEntry {
  key: string;
  name: string;
  aliases: string[];
  category: PantryCategory;
  defaultUnit: MeasureUnit;
  defaultGramsPerUnit: number;
  source: 'TACO 4ª Ed.' | 'TBCA USP';
  // Values strictly per 100g edible portion (null when unavailable in official table)
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  saturatedFatG: number | null;
  fiberG: number;
  sugarG: number | null;
  sodiumMg: number;
  calciumMg: number | null;
  ironMg: number | null;
  vitaminCMg: number | null;
  potassiumMg: number | null;
  storageTip: string;
}

/**
 * Curated Brazilian Food Composition Database sourced from:
 * - TACO (Tabela Brasileira de Composição de Alimentos, NEPA/UNICAMP, 4ª Edição)
 * - TBCA (Tabela Brasileira de Composição de Alimentos, USP/Food Research Center)
 * Values are per 100g edible portion.
 * Raw meats default to raw weight (as listed in recipes); cooked variants have explicit keys/aliases.
 */
export const TACO_FOODS: TacoFoodEntry[] = [
  // Água, sal e temperos básicos
  {
    key: 'agua',
    name: 'Água',
    aliases: [
      'agua',
      'água',
      'agua filtrada',
      'água filtrada',
      'agua quente',
      'água quente',
      'agua fervente',
      'água fervente',
      'agua morna',
      'água morna',
      'agua gelada',
      'água gelada',
      'agua mineral',
      'água mineral',
      'gelo',
    ],
    category: 'outros',
    defaultUnit: 'ml',
    defaultGramsPerUnit: 200,
    source: 'TACO 4ª Ed.',
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 0,
    calciumMg: 0,
    ironMg: 0,
    vitaminCMg: 0,
    potassiumMg: 0,
    storageTip: 'Use água filtrada ou fervida em preparos culinários.',
  },
  {
    key: 'sal',
    name: 'Sal refinado',
    aliases: [
      'sal',
      'sal refinado',
      'sal marinho',
      'sal rosa',
      'sal grosso',
      'sal fino',
      'sal a gosto',
      'sal e pimenta',
      'sal e pimenta do reino',
    ],
    category: 'temperos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 2,
    source: 'TACO 4ª Ed.',
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 38758,
    calciumMg: 24,
    ironMg: 0.3,
    vitaminCMg: 0,
    potassiumMg: 8,
    storageTip: 'Armazene em recipiente bem fechado longe da umidade do fogão.',
  },
  {
    key: 'pimenta_reino',
    name: 'Pimenta-do-reino moída',
    aliases: [
      'pimenta',
      'pimenta do reino',
      'pimenta-do-reino',
      'pimenta preta',
      'pimenta branca',
      'pimenta calabresa',
      'pimenta do reino moida',
      'pimenta do reino moída',
      'pimenta a gosto',
    ],
    category: 'temperos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 1,
    source: 'TBCA USP',
    calories: 251,
    proteinG: 10.4,
    carbsG: 64.0,
    fatG: 3.3,
    saturatedFatG: 1.4,
    fiberG: 25.3,
    sugarG: 0.6,
    sodiumMg: 20,
    calciumMg: 443,
    ironMg: 9.7,
    vitaminCMg: 0,
    potassiumMg: 1329,
    storageTip: 'Guarde em pote fechado ao abrigo da luz para manter o aroma.',
  },
  {
    key: 'vinagre',
    name: 'Vinagre de álcool / maçã',
    aliases: ['vinagre', 'vinagre de maca', 'vinagre de maçã', 'vinagre balsamico', 'vinagre de vinho'],
    category: 'temperos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TBCA USP',
    calories: 18,
    proteinG: 0,
    carbsG: 0.9,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 0.4,
    sodiumMg: 2,
    calciumMg: 7,
    ironMg: 0.2,
    vitaminCMg: 0,
    potassiumMg: 73,
    storageTip: 'Conserve bem fechado em local fresco e ao abrigo da luz.',
  },
  {
    key: 'caldo_legumes',
    name: 'Caldo de legumes caseiro',
    aliases: ['caldo de legumes', 'caldo de frango', 'caldo caseiro', 'caldo de galinha'],
    category: 'temperos',
    defaultUnit: 'ml',
    defaultGramsPerUnit: 240,
    source: 'TBCA USP',
    calories: 12,
    proteinG: 0.5,
    carbsG: 2.0,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 0.8,
    sodiumMg: 180,
    calciumMg: 8,
    ironMg: 0.1,
    vitaminCMg: null,
    potassiumMg: 45,
    storageTip: 'Congele em forminhas ou potes individuais por até 60 dias.',
  },
  {
    key: 'temperos_secos',
    name: 'Temperos secos (orégano, páprica, cominho, cúrcuma)',
    aliases: [
      'oregano',
      'orégano',
      'paprica',
      'páprica',
      'paprica doce',
      'paprica defumada',
      'cominho',
      'curcuma',
      'cúrcuma',
      'acafrao',
      'açafrão',
      'louro',
      'folha de louro',
      'alecrim',
      'tomilho',
      'canela',
      'canela em po',
      'noz moscada',
      'colorau',
      'chimichurri',
      'ervas finas',
      'tempero baiano',
      'curry',
      'gengibre',
    ],
    category: 'temperos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 2,
    source: 'TBCA USP',
    calories: 265,
    proteinG: 9.0,
    carbsG: 60.0,
    fatG: 4.5,
    saturatedFatG: 1.0,
    fiberG: 25.0,
    sugarG: 2.0,
    sodiumMg: 25,
    calciumMg: 600,
    ironMg: 15.0,
    vitaminCMg: null,
    potassiumMg: 1200,
    storageTip: 'Mantenha em potes herméticos longe do vapor do fogão.',
  },
  {
    key: 'shoyu',
    name: 'Molho shoyu',
    aliases: ['shoyu', 'molho shoyu', 'molho de soja'],
    category: 'temperos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TBCA USP',
    calories: 53,
    proteinG: 8.1,
    carbsG: 4.9,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 0.8,
    sugarG: 0.4,
    sodiumMg: 5493,
    calciumMg: 33,
    ironMg: 1.5,
    vitaminCMg: 0,
    potassiumMg: 435,
    storageTip: 'Após aberto, guarde na geladeira para preservar o sabor.',
  },
  {
    key: 'maionese',
    name: 'Maionese tradicional',
    aliases: ['maionese'],
    category: 'temperos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TACO 4ª Ed.',
    calories: 302,
    proteinG: 0.6,
    carbsG: 7.9,
    fatG: 30.5,
    saturatedFatG: 4.9,
    fiberG: 0,
    sugarG: 2.0,
    sodiumMg: 787,
    calciumMg: 8,
    ironMg: 0.2,
    vitaminCMg: null,
    potassiumMg: 19,
    storageTip: 'Mantenha sempre refrigerada após aberta.',
  },
  {
    key: 'mostarda',
    name: 'Mostarda amarela',
    aliases: ['mostarda'],
    category: 'temperos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TBCA USP',
    calories: 66,
    proteinG: 4.0,
    carbsG: 5.8,
    fatG: 3.3,
    saturatedFatG: 0.2,
    fiberG: 3.3,
    sugarG: 1.4,
    sodiumMg: 1100,
    calciumMg: 58,
    ironMg: 1.5,
    vitaminCMg: null,
    potassiumMg: 138,
    storageTip: 'Mantenha refrigerada após aberta.',
  },
  {
    key: 'ketchup',
    name: 'Ketchup',
    aliases: ['ketchup', 'catchup'],
    category: 'temperos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TBCA USP',
    calories: 112,
    proteinG: 1.7,
    carbsG: 25.8,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 0.3,
    sugarG: 22.8,
    sodiumMg: 907,
    calciumMg: 18,
    ironMg: 0.4,
    vitaminCMg: 4.1,
    potassiumMg: 315,
    storageTip: 'Mantenha refrigerado após aberto.',
  },

  // Carnes e proteínas (peso CRU padrão de receita + variantes cozidas explícitas)
  {
    key: 'frango_peito',
    name: 'Peito de frango sem pele (cru)',
    aliases: [
      'frango',
      'peito de frango',
      'peito de frango sem pele',
      'peito de frango cru',
      'file de frango',
      'filé de frango',
      'file de peito de frango',
      'filé de peito de frango',
      'frango em cubos',
      'frango em tiras',
    ],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 119,
    proteinG: 22.8,
    carbsG: 0,
    fatG: 2.5,
    saturatedFatG: 0.8,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 56,
    calciumMg: 7,
    ironMg: 0.4,
    vitaminCMg: null,
    potassiumMg: 298,
    storageTip: 'Mantenha refrigerado a até 4°C por no máximo 2 dias após aberto ou congele em porções.',
  },
  {
    key: 'frango_peito_cozido',
    name: 'Peito de frango cozido / grelhado / desfiado',
    aliases: [
      'frango cozido',
      'frango desfiado',
      'frango grelhado',
      'frango assado',
      'peito de frango cozido',
      'peito de frango grelhado',
      'peito de frango desfiado',
    ],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 120,
    source: 'TACO 4ª Ed.',
    calories: 159,
    proteinG: 32.0,
    carbsG: 0,
    fatG: 2.5,
    saturatedFatG: 0.9,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 50,
    calciumMg: 5,
    ironMg: 0.4,
    vitaminCMg: null,
    potassiumMg: 318,
    storageTip: 'Armazene em pote hermético refrigerado por até 3 dias.',
  },
  {
    key: 'frango_coxa',
    name: 'Coxa e sobrecoxa de frango (crua)',
    aliases: ['sobrecoxa', 'coxa de frango', 'coxa e sobrecoxa', 'sobrecoxa de frango'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 160,
    source: 'TACO 4ª Ed.',
    calories: 145,
    proteinG: 18.8,
    carbsG: 0,
    fatG: 7.4,
    saturatedFatG: 2.1,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 82,
    calciumMg: 9,
    ironMg: 0.9,
    vitaminCMg: null,
    potassiumMg: 230,
    storageTip: 'Armazene na parte mais fria da geladeira em recipiente fechado e verifique odor e cor antes do preparo.',
  },
  {
    key: 'ovo_galinha',
    name: 'Ovo de galinha inteiro',
    aliases: ['ovo', 'ovos', 'ovo inteiro', 'ovo cozido', 'ovo caipira', 'ovo mexido', 'ovo frito'],
    category: 'carnes',
    defaultUnit: 'un',
    defaultGramsPerUnit: 50,
    source: 'TACO 4ª Ed.',
    calories: 143,
    proteinG: 13.0,
    carbsG: 1.6,
    fatG: 8.9,
    saturatedFatG: 2.6,
    fiberG: 0,
    sugarG: 0.4,
    sodiumMg: 146,
    calciumMg: 42,
    ironMg: 1.6,
    vitaminCMg: null,
    potassiumMg: 150,
    storageTip: 'Guarde nas prateleiras internas da geladeira (não na porta) e lave apenas imediatamente antes de usar.',
  },
  {
    key: 'carne_patinho',
    name: 'Carne bovina patinho / moída magra (crua)',
    aliases: [
      'carne',
      'carne bovina',
      'carne moida',
      'carne moída',
      'patinho',
      'acem',
      'acém',
      'alcatra',
      'coxao mole',
      'coxão mole',
      'bife',
      'musculo',
      'músculo',
    ],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 133,
    proteinG: 21.7,
    carbsG: 0,
    fatG: 4.5,
    saturatedFatG: 1.7,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 53,
    calciumMg: 4,
    ironMg: 2.1,
    vitaminCMg: null,
    potassiumMg: 340,
    storageTip: 'Carne moída tem maior superfície de contato: consuma em até 24–48h sob refrigeração ou congele imediatamente.',
  },
  {
    key: 'carne_patinho_cozida',
    name: 'Carne bovina patinho cozida / grelhada',
    aliases: [
      'carne cozida',
      'carne moida cozida',
      'carne moída cozida',
      'carne grelhada',
      'bife grelhado',
      'patinho grelhado',
      'carne desfiada',
    ],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 120,
    source: 'TACO 4ª Ed.',
    calories: 219,
    proteinG: 35.9,
    carbsG: 0,
    fatG: 7.3,
    saturatedFatG: 2.8,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 60,
    calciumMg: 5,
    ironMg: 2.9,
    vitaminCMg: null,
    potassiumMg: 342,
    storageTip: 'Armazene refrigerada em pote hermético por até 3 dias.',
  },
  {
    key: 'lombo_suino',
    name: 'Lombo suíno magro (cru)',
    aliases: ['porco', 'lombo', 'lombo suino', 'lombo suíno', 'bisteca', 'carne suina', 'carne suína', 'pernil'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 140,
    source: 'TACO 4ª Ed.',
    calories: 176,
    proteinG: 22.6,
    carbsG: 0,
    fatG: 8.8,
    saturatedFatG: 3.0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 62,
    calciumMg: 7,
    ironMg: 0.9,
    vitaminCMg: null,
    potassiumMg: 370,
    storageTip: 'Cozinhe completamente até o centro perder a cor rosada e mantenha refrigerado em pote hermético.',
  },
  {
    key: 'presunto',
    name: 'Presunto cozido magro',
    aliases: ['presunto', 'presunto cozido', 'presunto magro'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 20,
    source: 'TACO 4ª Ed.',
    calories: 94,
    proteinG: 14.4,
    carbsG: 2.1,
    fatG: 2.7,
    saturatedFatG: 1.0,
    fiberG: 0,
    sugarG: 0.5,
    sodiumMg: 1030,
    calciumMg: 8,
    ironMg: 0.8,
    vitaminCMg: null,
    potassiumMg: 240,
    storageTip: 'Consuma em até 4 dias após fatiado e mantenha bem vedado na geladeira.',
  },
  {
    key: 'peito_peru',
    name: 'Peito de peru defumado',
    aliases: ['peito de peru', 'blanquet de peru'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 20,
    source: 'TBCA USP',
    calories: 104,
    proteinG: 19.6,
    carbsG: 1.5,
    fatG: 1.8,
    saturatedFatG: 0.6,
    fiberG: 0,
    sugarG: 0.5,
    sodiumMg: 860,
    calciumMg: 10,
    ironMg: 0.8,
    vitaminCMg: null,
    potassiumMg: 260,
    storageTip: 'Mantenha refrigerado e fechado por até 4 dias.',
  },
  {
    key: 'bacon',
    name: 'Bacon',
    aliases: ['bacon'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 30,
    source: 'TACO 4ª Ed.',
    calories: 417,
    proteinG: 13.7,
    carbsG: 0.6,
    fatG: 39.7,
    saturatedFatG: 14.1,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 1200,
    calciumMg: 6,
    ironMg: 0.7,
    vitaminCMg: null,
    potassiumMg: 210,
    storageTip: 'Armazene bem embalado na geladeira ou congele em cubinhos.',
  },
  {
    key: 'linguica',
    name: 'Linguiça toscana / calabresa',
    aliases: ['linguica', 'linguiça', 'calabresa', 'linguica calabresa', 'linguica toscana'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 80,
    source: 'TACO 4ª Ed.',
    calories: 255,
    proteinG: 16.0,
    carbsG: 1.5,
    fatG: 20.5,
    saturatedFatG: 7.4,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 980,
    calciumMg: 12,
    ironMg: 1.1,
    vitaminCMg: null,
    potassiumMg: 245,
    storageTip: 'Mantenha sob refrigeração e cozinhe completamente antes de consumir.',
  },
  {
    key: 'tilapia_file',
    name: 'Filé de tilápia',
    aliases: ['tilapia', 'tilápia', 'peixe', 'file de peixe', 'filé de peixe', 'merluza', 'pescada'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TBCA USP',
    calories: 96,
    proteinG: 20.1,
    carbsG: 0,
    fatG: 1.7,
    saturatedFatG: 0.6,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 52,
    calciumMg: 14,
    ironMg: 0.6,
    vitaminCMg: null,
    potassiumMg: 302,
    storageTip: 'Peixes frescos devem ser consumidos em até 24h na geladeira; nunca recongele após descongelar.',
  },
  {
    key: 'salmao',
    name: 'Salmão fresco',
    aliases: ['salmao', 'salmão', 'file de salmao', 'filé de salmão'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 170,
    proteinG: 19.3,
    carbsG: 0,
    fatG: 9.7,
    saturatedFatG: 2.3,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 64,
    calciumMg: 14,
    ironMg: 0.4,
    vitaminCMg: null,
    potassiumMg: 345,
    storageTip: 'Mantenha refrigerado a até 2°C e consuma em 24h.',
  },
  {
    key: 'camarao',
    name: 'Camarão limpo',
    aliases: ['camarao', 'camarão'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 120,
    source: 'TACO 4ª Ed.',
    calories: 85,
    proteinG: 18.0,
    carbsG: 0.2,
    fatG: 1.1,
    saturatedFatG: 0.3,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 148,
    calciumMg: 54,
    ironMg: 0.5,
    vitaminCMg: null,
    potassiumMg: 185,
    storageTip: 'Mantenha congelado até o dia do preparo.',
  },
  {
    key: 'atum_lata',
    name: 'Atum em conserva',
    aliases: ['atum', 'atum em lata', 'atum solido', 'atum sólido', 'atum ralado', 'atum em agua', 'atum em óleo'],
    category: 'enlatados',
    defaultUnit: 'un',
    defaultGramsPerUnit: 120,
    source: 'TACO 4ª Ed.',
    calories: 118,
    proteinG: 26.2,
    carbsG: 0,
    fatG: 0.9,
    saturatedFatG: 0.3,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 362,
    calciumMg: 14,
    ironMg: 1.1,
    vitaminCMg: null,
    potassiumMg: 210,
    storageTip: 'Após abrir a lata, transfira o conteúdo restante para um pote de vidro com tampa na geladeira por até 2 dias.',
  },
  {
    key: 'sardinha_lata',
    name: 'Sardinha em conserva',
    aliases: ['sardinha', 'sardinha em lata'],
    category: 'enlatados',
    defaultUnit: 'un',
    defaultGramsPerUnit: 84,
    source: 'TACO 4ª Ed.',
    calories: 185,
    proteinG: 21.1,
    carbsG: 0,
    fatG: 11.0,
    saturatedFatG: 2.9,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 380,
    calciumMg: 382,
    ironMg: 2.9,
    vitaminCMg: null,
    potassiumMg: 340,
    storageTip: 'Conserve em local seco antes de abrir; depois de aberta, armazene em recipiente de vidro refrigerado.',
  },
  {
    key: 'tofu',
    name: 'Tofu (queijo de soja)',
    aliases: ['tofu', 'queijo de soja'],
    category: 'carnes',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 64,
    proteinG: 6.6,
    carbsG: 2.1,
    fatG: 4.0,
    saturatedFatG: 0.6,
    fiberG: 0.4,
    sugarG: null,
    sodiumMg: 6,
    calciumMg: 81,
    ironMg: 0.9,
    vitaminCMg: null,
    potassiumMg: 102,
    storageTip: 'Após aberto, mantenha submerso em água filtrada na geladeira e troque a água a cada 2 dias.',
  },

  // Grãos, cereais, farinhas e leguminosas
  {
    key: 'arroz_branco',
    name: 'Arroz branco tipo 1 (cozido)',
    aliases: ['arroz', 'arroz branco', 'arroz cozido', 'arroz parboilizado'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 128,
    proteinG: 2.5,
    carbsG: 28.1,
    fatG: 0.2,
    saturatedFatG: 0.1,
    fiberG: 1.6,
    sugarG: 0.1,
    sodiumMg: 1,
    calciumMg: 4,
    ironMg: 0.1,
    vitaminCMg: null,
    potassiumMg: 15,
    storageTip: 'Arroz cozido deve ser resfriado rapidamente e guardado na geladeira por até 3 dias.',
  },
  {
    key: 'arroz_cru',
    name: 'Arroz branco cru',
    aliases: ['arroz cru', 'arroz branco cru'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 80,
    source: 'TACO 4ª Ed.',
    calories: 358,
    proteinG: 7.2,
    carbsG: 78.8,
    fatG: 0.3,
    saturatedFatG: 0.1,
    fiberG: 1.6,
    sugarG: 0.1,
    sodiumMg: 1,
    calciumMg: 4,
    ironMg: 0.7,
    vitaminCMg: null,
    potassiumMg: 86,
    storageTip: 'Armazene em pote hermético seco e arejado.',
  },
  {
    key: 'arroz_integral',
    name: 'Arroz integral (cozido)',
    aliases: ['arroz integral'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 124,
    proteinG: 2.6,
    carbsG: 25.8,
    fatG: 1.0,
    saturatedFatG: 0.3,
    fiberG: 2.7,
    sugarG: 0.3,
    sodiumMg: 1,
    calciumMg: 5,
    ironMg: 0.3,
    vitaminCMg: null,
    potassiumMg: 75,
    storageTip: 'Guarde o grão cru em pote hermético longe da luz para preservar os óleos naturais.',
  },
  {
    key: 'feijao_carioca',
    name: 'Feijão carioca (cozido)',
    aliases: ['feijao', 'feijão', 'feijao carioca', 'feijão carioca', 'feijao cozido'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 76,
    proteinG: 4.8,
    carbsG: 13.6,
    fatG: 0.5,
    saturatedFatG: 0.1,
    fiberG: 8.5,
    sugarG: 0.3,
    sodiumMg: 2,
    calciumMg: 27,
    ironMg: 1.3,
    vitaminCMg: null,
    potassiumMg: 255,
    storageTip: 'Deixe de molho por 8–12h antes do cozimento; cozido, dura até 4 dias na geladeira ou 90 dias congelado.',
  },
  {
    key: 'feijao_preto',
    name: 'Feijão preto (cozido)',
    aliases: ['feijao preto', 'feijão preto'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 77,
    proteinG: 4.5,
    carbsG: 14.0,
    fatG: 0.5,
    saturatedFatG: 0.1,
    fiberG: 8.4,
    sugarG: 0.3,
    sodiumMg: 2,
    calciumMg: 29,
    ironMg: 1.5,
    vitaminCMg: null,
    potassiumMg: 256,
    storageTip: 'Congele em potes individuais para agilizar as refeições da semana sem desperdício.',
  },
  {
    key: 'lentilha',
    name: 'Lentilha (cozida)',
    aliases: ['lentilha'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 93,
    proteinG: 6.3,
    carbsG: 16.3,
    fatG: 0.5,
    saturatedFatG: 0.1,
    fiberG: 7.9,
    sugarG: 1.2,
    sodiumMg: 2,
    calciumMg: 16,
    ironMg: 1.5,
    vitaminCMg: null,
    potassiumMg: 190,
    storageTip: 'Armazene seca em pote fechado; após cozida, mantenha sob refrigeração por até 4 dias.',
  },
  {
    key: 'grao_de_bico',
    name: 'Grão-de-bico (cozido)',
    aliases: ['grao de bico', 'grão-de-bico', 'grão de bico'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TBCA USP',
    calories: 164,
    proteinG: 8.9,
    carbsG: 27.4,
    fatG: 2.6,
    saturatedFatG: 0.3,
    fiberG: 7.6,
    sugarG: 4.8,
    sodiumMg: 7,
    calciumMg: 49,
    ironMg: 2.9,
    vitaminCMg: 1.3,
    potassiumMg: 291,
    storageTip: 'Excelente para congelar cozido em porções de 150g para saladas e refogados rápidos.',
  },
  {
    key: 'aveia_flocos',
    name: 'Aveia em flocos',
    aliases: ['aveia', 'farelo de aveia', 'farinha de aveia', 'aveia em flocos'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 30,
    source: 'TACO 4ª Ed.',
    calories: 394,
    proteinG: 13.9,
    carbsG: 66.6,
    fatG: 8.5,
    saturatedFatG: 1.5,
    fiberG: 9.1,
    sugarG: 1.1,
    sodiumMg: 5,
    calciumMg: 48,
    ironMg: 4.4,
    vitaminCMg: null,
    potassiumMg: 336,
    storageTip: 'Mantenha bem vedada em local seco e fresco para evitar umidade.',
  },
  {
    key: 'milho_pipoca',
    name: 'Milho de pipoca / Pipoca caseira',
    aliases: [
      'pipoca',
      'pipoca caseira',
      'pipoca estourada',
      'pipoca salgada',
      'pipoca sem manteiga',
      'milho de pipoca',
      'milho para pipoca',
    ],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 40,
    source: 'TBCA USP',
    calories: 387,
    proteinG: 12.0,
    carbsG: 77.8,
    fatG: 4.5,
    saturatedFatG: 0.6,
    fiberG: 14.5,
    sugarG: 0.9,
    sodiumMg: 8,
    calciumMg: 7,
    ironMg: 3.2,
    vitaminCMg: 0,
    potassiumMg: 329,
    storageTip: 'Armazene os grãos secos em pote hermético para estourarem melhor.',
  },
  {
    key: 'granola',
    name: 'Granola tradicional',
    aliases: ['granola'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 40,
    source: 'TBCA USP',
    calories: 420,
    proteinG: 9.5,
    carbsG: 68.0,
    fatG: 12.5,
    saturatedFatG: 2.5,
    fiberG: 7.0,
    sugarG: 18.0,
    sodiumMg: 35,
    calciumMg: 45,
    ironMg: 3.2,
    vitaminCMg: null,
    potassiumMg: 290,
    storageTip: 'Mantenha bem fechada para preservar a crocância.',
  },
  {
    key: 'amendoim',
    name: 'Amendoim torrado / Pasta de amendoim',
    aliases: ['amendoim', 'pasta de amendoim', 'amendoim torrado'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 20,
    source: 'TACO 4ª Ed.',
    calories: 589,
    proteinG: 22.5,
    carbsG: 18.7,
    fatG: 49.0,
    saturatedFatG: 7.2,
    fiberG: 7.8,
    sugarG: 4.2,
    sodiumMg: 4,
    calciumMg: 42,
    ironMg: 2.0,
    vitaminCMg: 0,
    potassiumMg: 634,
    storageTip: 'Guarde em pote hermético longe de calor e umidade.',
  },
  {
    key: 'castanha',
    name: 'Castanha-do-pará / Castanha de caju',
    aliases: ['castanha', 'castanha de caju', 'castanha do para', 'castanha-do-pará', 'nozes', 'amendoas', 'amêndoas'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 20,
    source: 'TACO 4ª Ed.',
    calories: 570,
    proteinG: 18.5,
    carbsG: 29.1,
    fatG: 46.3,
    saturatedFatG: 8.5,
    fiberG: 3.7,
    sugarG: 5.0,
    sodiumMg: 12,
    calciumMg: 35,
    ironMg: 5.2,
    vitaminCMg: 0,
    potassiumMg: 565,
    storageTip: 'Armazene em vidro bem vedado, de preferência na geladeira.',
  },
  {
    key: 'cuscuz_milho',
    name: 'Flocão / Cuscuz de milho cozido',
    aliases: ['cuscuz', 'flocao', 'flocão', 'milharina', 'fuba', 'fubá'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 113,
    proteinG: 2.2,
    carbsG: 25.3,
    fatG: 0.7,
    saturatedFatG: 0.1,
    fiberG: 2.1,
    sugarG: null,
    sodiumMg: 2,
    calciumMg: 2,
    ironMg: 0.2,
    vitaminCMg: null,
    potassiumMg: 37,
    storageTip: 'Guarde o flocão seco em pote fechado; depois de cozido, consuma em até 2 dias refrigerado.',
  },
  {
    key: 'tapioca_goma',
    name: 'Goma de tapioca hidratada',
    aliases: ['tapioca', 'goma de tapioca'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 60,
    source: 'TBCA USP',
    calories: 240,
    proteinG: 0.1,
    carbsG: 59.8,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 0.2,
    sugarG: 0,
    sodiumMg: 2,
    calciumMg: 12,
    ironMg: 0.2,
    vitaminCMg: null,
    potassiumMg: 10,
    storageTip: 'Após abrir o pacote, mantenha sempre na geladeira bem fechado e observe sinais de mofo.',
  },
  {
    key: 'farinha_trigo',
    name: 'Farinha de trigo',
    aliases: ['farinha de trigo', 'farinha', 'farinha integral', 'farinha de rosca', 'farinha de mandioca'],
    category: 'graos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 120,
    source: 'TACO 4ª Ed.',
    calories: 360,
    proteinG: 9.8,
    carbsG: 75.1,
    fatG: 1.4,
    saturatedFatG: 0.2,
    fiberG: 2.3,
    sugarG: 0.3,
    sodiumMg: 1,
    calciumMg: 18,
    ironMg: 1.0,
    vitaminCMg: 0,
    potassiumMg: 151,
    storageTip: 'Armazene em pote hermético seco e fresco.',
  },
  {
    key: 'amido_milho',
    name: 'Amido de milho (maisena)',
    aliases: ['amido de milho', 'maisena', 'maizena', 'polvilho'],
    category: 'graos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TACO 4ª Ed.',
    calories: 361,
    proteinG: 0.6,
    carbsG: 87.1,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 0.7,
    sugarG: 0,
    sodiumMg: 8,
    calciumMg: 3,
    ironMg: 0.4,
    vitaminCMg: 0,
    potassiumMg: 11,
    storageTip: 'Mantenha bem fechado longe da umidade.',
  },
  {
    key: 'acucar',
    name: 'Açúcar refinado / cristal / demerara',
    aliases: ['acucar', 'açúcar', 'acucar refinado', 'acucar cristal', 'acucar demerara', 'acucar mascavo'],
    category: 'outros',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 12,
    source: 'TACO 4ª Ed.',
    calories: 387,
    proteinG: 0,
    carbsG: 99.5,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 99.5,
    sodiumMg: 1,
    calciumMg: 4,
    ironMg: 0.1,
    vitaminCMg: 0,
    potassiumMg: 2,
    storageTip: 'Conserve em pote fechado e seco.',
  },
  {
    key: 'mel',
    name: 'Mel de abelha',
    aliases: ['mel', 'mel de abelha'],
    category: 'outros',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 20,
    source: 'TACO 4ª Ed.',
    calories: 309,
    proteinG: 0.3,
    carbsG: 84.0,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 82.0,
    sodiumMg: 6,
    calciumMg: 10,
    ironMg: 0.3,
    vitaminCMg: 0.5,
    potassiumMg: 99,
    storageTip: 'Guarde em temperatura ambiente bem fechado.',
  },
  {
    key: 'cacau_po',
    name: 'Cacau em pó / Chocolate em pó',
    aliases: ['cacau', 'cacau em po', 'cacau em pó', 'chocolate em po', 'chocolate em pó', 'achocolatado'],
    category: 'outros',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 10,
    source: 'TBCA USP',
    calories: 315,
    proteinG: 19.6,
    carbsG: 54.0,
    fatG: 13.7,
    saturatedFatG: 8.1,
    fiberG: 30.0,
    sugarG: 1.8,
    sodiumMg: 21,
    calciumMg: 128,
    ironMg: 13.9,
    vitaminCMg: 0,
    potassiumMg: 1524,
    storageTip: 'Mantenha fechado em local seco e fresco.',
  },
  {
    key: 'fermento_po',
    name: 'Fermento químico em pó',
    aliases: ['fermento', 'fermento em po', 'fermento em pó', 'fermento quimico', 'fermento biologico', 'bicarbonato'],
    category: 'outros',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 10,
    source: 'TBCA USP',
    calories: 53,
    proteinG: 0,
    carbsG: 27.7,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0.2,
    sugarG: 0,
    sodiumMg: 10600,
    calciumMg: 5800,
    ironMg: 11.0,
    vitaminCMg: 0,
    potassiumMg: 20,
    storageTip: 'Feche imediatamente após o uso para manter o poder de fermentação.',
  },

  // Massas, pães, bolos e lanches prontos
  {
    key: 'macarrao_cozido',
    name: 'Macarrão de trigo (cozido)',
    aliases: ['macarrao', 'macarrão', 'macarrao cozido', 'espaguete', 'penne', 'massa', 'parafuso', 'fusilli'],
    category: 'massas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 120,
    source: 'TACO 4ª Ed.',
    calories: 102,
    proteinG: 3.4,
    carbsG: 19.9,
    fatG: 0.5,
    saturatedFatG: 0.1,
    fiberG: 1.5,
    sugarG: 0.6,
    sodiumMg: 3,
    calciumMg: 6,
    ironMg: 0.5,
    vitaminCMg: null,
    potassiumMg: 31,
    storageTip: 'Conserve a massa seca na despensa; após cozida, regue com um fio de azeite e refrigere por até 3 dias.',
  },
  {
    key: 'macarrao_cru',
    name: 'Macarrão de trigo cru',
    aliases: ['macarrao cru', 'macarrão cru', 'massa crua'],
    category: 'massas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 80,
    source: 'TACO 4ª Ed.',
    calories: 371,
    proteinG: 10.0,
    carbsG: 77.9,
    fatG: 1.3,
    saturatedFatG: 0.3,
    fiberG: 2.9,
    sugarG: 2.0,
    sodiumMg: 7,
    calciumMg: 17,
    ironMg: 0.9,
    vitaminCMg: 0,
    potassiumMg: 170,
    storageTip: 'Armazene na despensa em embalagem bem fechada.',
  },
  {
    key: 'pao_frances',
    name: 'Pão francês / Pão de forma',
    aliases: ['pao', 'pão', 'pao frances', 'pão francês', 'pao de forma', 'pão de forma', 'pao integral', 'pão integral', 'torrada'],
    category: 'massas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 50,
    source: 'TACO 4ª Ed.',
    calories: 300,
    proteinG: 8.0,
    carbsG: 58.6,
    fatG: 3.1,
    saturatedFatG: 0.8,
    fiberG: 2.3,
    sugarG: 2.4,
    sodiumMg: 648,
    calciumMg: 16,
    ironMg: 1.0,
    vitaminCMg: null,
    potassiumMg: 142,
    storageTip: 'Pães amanhecidos podem ser congelados fatiados ou reaproveitados em torradas e farinha de rosca.',
  },
  {
    key: 'pao_queijo',
    name: 'Pão de queijo assado',
    aliases: ['pao de queijo', 'pão de queijo'],
    category: 'massas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 40,
    source: 'TACO 4ª Ed.',
    calories: 363,
    proteinG: 5.1,
    carbsG: 34.2,
    fatG: 24.6,
    saturatedFatG: 8.4,
    fiberG: 0.6,
    sugarG: 1.2,
    sodiumMg: 773,
    calciumMg: 102,
    ironMg: 0.6,
    vitaminCMg: 0,
    potassiumMg: 104,
    storageTip: 'Congele as bolinhas cruas para assar na hora sem desperdício.',
  },
  {
    key: 'biscoito_agua_sal',
    name: 'Biscoito água e sal / Cream cracker',
    aliases: ['biscoito', 'biscoito agua e sal', 'cream cracker', 'bolacha', 'bolacha salgada'],
    category: 'massas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 30,
    source: 'TACO 4ª Ed.',
    calories: 432,
    proteinG: 10.1,
    carbsG: 68.7,
    fatG: 14.4,
    saturatedFatG: 3.5,
    fiberG: 2.5,
    sugarG: 2.0,
    sodiumMg: 854,
    calciumMg: 31,
    ironMg: 2.2,
    vitaminCMg: 0,
    potassiumMg: 160,
    storageTip: 'Guarde em pote hermético para manter crocante.',
  },
  {
    key: 'bolo_cenoura',
    name: 'Bolo de cenoura',
    aliases: [
      'bolo de cenoura',
      'bolo cenoura',
      'fatia de bolo de cenoura',
      'bolo de cenoura com cobertura',
      'bolo de cenoura caseiro',
    ],
    category: 'massas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 70,
    source: 'TBCA USP',
    calories: 357,
    proteinG: 5.2,
    carbsG: 52.8,
    fatG: 14.2,
    saturatedFatG: 2.8,
    fiberG: 1.8,
    sugarG: 26.0,
    sodiumMg: 245,
    calciumMg: 48,
    ironMg: 1.1,
    vitaminCMg: 1.2,
    potassiumMg: 135,
    storageTip: 'Guarde em boleira fechada por até 3 dias ou refrigere por até 5 dias.',
  },
  {
    key: 'bolo_simples',
    name: 'Bolo simples / Bolo caseiro',
    aliases: [
      'bolo',
      'bolo simples',
      'bolo caseiro',
      'bolo de fuba',
      'bolo de fubá',
      'bolo de milho',
      'bolo de laranja',
      'bolo de chocolate',
      'bolo de banana',
    ],
    category: 'massas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 70,
    source: 'TACO 4ª Ed.',
    calories: 330,
    proteinG: 5.8,
    carbsG: 52.0,
    fatG: 11.0,
    saturatedFatG: 3.0,
    fiberG: 1.5,
    sugarG: 24.0,
    sodiumMg: 260,
    calciumMg: 55,
    ironMg: 1.2,
    vitaminCMg: null,
    potassiumMg: 110,
    storageTip: 'Conserve bem tampado fora da geladeira por até 3 dias.',
  },

  // Verduras, legumes e tubérculos (pesos médios brasileiros ajustados)
  {
    key: 'tomate',
    name: 'Tomate cru',
    aliases: ['tomate', 'tomates', 'tomate cereja', 'tomate italiano', 'tomate salada'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 15,
    proteinG: 1.1,
    carbsG: 3.1,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 1.2,
    sugarG: 2.4,
    sodiumMg: 1,
    calciumMg: 7,
    ironMg: 0.2,
    vitaminCMg: 21.2,
    potassiumMg: 222,
    storageTip: 'Tomates maduros duram melhor na gaveta da geladeira; tomates muito maduros são ótimos para molho caseiro.',
  },
  {
    key: 'cebola',
    name: 'Cebola crua',
    aliases: ['cebola', 'cebola roxa', 'cebola branca', 'cebolas'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 90,
    source: 'TACO 4ª Ed.',
    calories: 39,
    proteinG: 1.7,
    carbsG: 8.9,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 2.2,
    sugarG: 4.2,
    sodiumMg: 1,
    calciumMg: 14,
    ironMg: 0.2,
    vitaminCMg: 4.7,
    potassiumMg: 175,
    storageTip: 'Armazene inteira em local seco e ventilado fora da geladeira; após cortada, guarde em pote vedado na geladeira.',
  },
  {
    key: 'cenoura',
    name: 'Cenoura crua',
    aliases: ['cenoura', 'cenouras', 'cenoura ralada', 'cenoura cozida'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 80,
    source: 'TACO 4ª Ed.',
    calories: 34,
    proteinG: 1.3,
    carbsG: 7.7,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 3.2,
    sugarG: 4.7,
    sodiumMg: 3,
    calciumMg: 23,
    ironMg: 0.2,
    vitaminCMg: 5.1,
    potassiumMg: 315,
    storageTip: 'Retire as ramas antes de guardar na gaveta da geladeira para manter a crocância por mais tempo.',
  },
  {
    key: 'brocolis',
    name: 'Brócolis',
    aliases: ['brocolis', 'brócolis', 'brocoli'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 25,
    proteinG: 3.6,
    carbsG: 4.0,
    fatG: 0.3,
    saturatedFatG: 0.1,
    fiberG: 2.9,
    sugarG: 1.5,
    sodiumMg: 3,
    calciumMg: 86,
    ironMg: 0.6,
    vitaminCMg: 42.0,
    potassiumMg: 185,
    storageTip: 'Aproveite talos e folhas em refogados ou sopas. Branqueie e congele se não for consumir em 4 dias.',
  },
  {
    key: 'couve_flor',
    name: 'Couve-flor',
    aliases: ['couve flor', 'couve-flor'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 23,
    proteinG: 1.9,
    carbsG: 4.5,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 2.4,
    sugarG: 1.9,
    sodiumMg: 3,
    calciumMg: 18,
    ironMg: 0.5,
    vitaminCMg: 36.1,
    potassiumMg: 245,
    storageTip: 'Guarde em saco perfurado na gaveta da geladeira por até 5 dias.',
  },
  {
    key: 'abobrinha',
    name: 'Abobrinha italiana',
    aliases: ['abobrinha', 'abobrinha italiana', 'abobrinhas'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 180,
    source: 'TACO 4ª Ed.',
    calories: 19,
    proteinG: 1.1,
    carbsG: 4.3,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.4,
    sugarG: 2.2,
    sodiumMg: 1,
    calciumMg: 15,
    ironMg: 0.2,
    vitaminCMg: 6.3,
    potassiumMg: 162,
    storageTip: 'Guarde seca na gaveta de legumes; umidade excessiva acelera o amolecimento da casca.',
  },
  {
    key: 'berinjela',
    name: 'Berinjela',
    aliases: ['berinjela', 'beringela'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 220,
    source: 'TACO 4ª Ed.',
    calories: 20,
    proteinG: 1.2,
    carbsG: 4.4,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 2.9,
    sugarG: 2.4,
    sodiumMg: 1,
    calciumMg: 11,
    ironMg: 0.2,
    vitaminCMg: 3.8,
    potassiumMg: 150,
    storageTip: 'Mantenha na gaveta de legumes por até 5 dias.',
  },
  {
    key: 'chuchu',
    name: 'Chuchu',
    aliases: ['chuchu'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 200,
    source: 'TACO 4ª Ed.',
    calories: 17,
    proteinG: 0.7,
    carbsG: 4.1,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.3,
    sugarG: 1.7,
    sodiumMg: 1,
    calciumMg: 12,
    ironMg: 0.2,
    vitaminCMg: 10.6,
    potassiumMg: 118,
    storageTip: 'Armazene na geladeira por até 10 dias.',
  },
  {
    key: 'beterraba',
    name: 'Beterraba',
    aliases: ['beterraba'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 130,
    source: 'TACO 4ª Ed.',
    calories: 49,
    proteinG: 1.9,
    carbsG: 11.1,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 3.4,
    sugarG: 6.8,
    sodiumMg: 10,
    calciumMg: 18,
    ironMg: 0.3,
    vitaminCMg: 3.1,
    potassiumMg: 375,
    storageTip: 'Retire as folhas antes de guardar na gaveta da geladeira.',
  },
  {
    key: 'pepino',
    name: 'Pepino',
    aliases: ['pepino', 'pepino japones', 'pepino japonês'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 10,
    proteinG: 0.9,
    carbsG: 2.0,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.1,
    sugarG: 1.4,
    sodiumMg: 1,
    calciumMg: 10,
    ironMg: 0.2,
    vitaminCMg: 3.2,
    potassiumMg: 157,
    storageTip: 'Conserve na gaveta da geladeira por até 7 dias.',
  },
  {
    key: 'repolho',
    name: 'Repolho branco / roxo',
    aliases: ['repolho', 'repolho branco', 'repolho roxo'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 17,
    proteinG: 0.9,
    carbsG: 3.9,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.9,
    sugarG: 2.3,
    sodiumMg: 4,
    calciumMg: 35,
    ironMg: 0.2,
    vitaminCMg: 18.7,
    potassiumMg: 150,
    storageTip: 'Inteiro dura até 2 semanas na geladeira.',
  },
  {
    key: 'vagem',
    name: 'Vagem',
    aliases: ['vagem', 'vagens'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 25,
    proteinG: 1.8,
    carbsG: 5.3,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 2.4,
    sugarG: 1.4,
    sodiumMg: 1,
    calciumMg: 37,
    ironMg: 0.5,
    vitaminCMg: 8.6,
    potassiumMg: 180,
    storageTip: 'Guarde seca na gaveta de legumes por até 5 dias.',
  },
  {
    key: 'ervilha',
    name: 'Ervilha fresca / congelada',
    aliases: ['ervilha', 'ervilhas', 'ervilha congelada', 'ervilha em conserva'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 74,
    proteinG: 4.6,
    carbsG: 13.4,
    fatG: 0.4,
    saturatedFatG: 0.1,
    fiberG: 5.1,
    sugarG: 4.0,
    sodiumMg: 5,
    calciumMg: 24,
    ironMg: 1.2,
    vitaminCMg: 14.0,
    potassiumMg: 180,
    storageTip: 'Mantenha congelada até o uso.',
  },
  {
    key: 'cogumelo',
    name: 'Cogumelo paris / shimeji / shitake',
    aliases: ['cogumelo', 'cogumelos', 'champignon', 'shimeji', 'shitake'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TBCA USP',
    calories: 22,
    proteinG: 3.1,
    carbsG: 3.3,
    fatG: 0.3,
    saturatedFatG: 0,
    fiberG: 1.0,
    sugarG: 1.9,
    sodiumMg: 5,
    calciumMg: 3,
    ironMg: 0.5,
    vitaminCMg: 2.1,
    potassiumMg: 318,
    storageTip: 'Guarde em saco de papel na geladeira e limpe com papel toalha úmido antes de usar.',
  },
  {
    key: 'batata_inglesa',
    name: 'Batata inglesa',
    aliases: ['batata', 'batata inglesa', 'batatas'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 64,
    proteinG: 1.8,
    carbsG: 14.7,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.2,
    sugarG: 0.8,
    sodiumMg: 2,
    calciumMg: 4,
    ironMg: 0.4,
    vitaminCMg: 10.6,
    potassiumMg: 302,
    storageTip: 'Armazene em local escuro, seco e arejado, separada das cebolas. Descarte partes esverdeadas ou brotadas.',
  },
  {
    key: 'batata_doce',
    name: 'Batata-doce cozida',
    aliases: ['batata doce', 'batata-doce'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 77,
    proteinG: 0.6,
    carbsG: 18.4,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 2.2,
    sugarG: 4.2,
    sodiumMg: 3,
    calciumMg: 17,
    ironMg: 0.2,
    vitaminCMg: 23.8,
    potassiumMg: 148,
    storageTip: 'Mantenha em local fresco e seco fora da geladeira; após cozida, dura até 4 dias refrigerada.',
  },
  {
    key: 'mandioca',
    name: 'Mandioca / Aipim cozida',
    aliases: ['mandioca', 'aipim', 'macaxeira'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 125,
    proteinG: 0.6,
    carbsG: 30.1,
    fatG: 0.3,
    saturatedFatG: 0.1,
    fiberG: 1.6,
    sugarG: 1.3,
    sodiumMg: 1,
    calciumMg: 19,
    ironMg: 0.1,
    vitaminCMg: 11.1,
    potassiumMg: 100,
    storageTip: 'Mandioca descascada deve ficar congelada ou imersa em água na geladeira por até 2 dias.',
  },
  {
    key: 'abobora_cabotia',
    name: 'Abóbora cabotiá',
    aliases: ['abobora', 'abóbora', 'cabotia', 'cabotiá', 'moranga'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 48,
    proteinG: 1.4,
    carbsG: 10.8,
    fatG: 0.7,
    saturatedFatG: 0.2,
    fiberG: 2.5,
    sugarG: 3.1,
    sodiumMg: 1,
    calciumMg: 9,
    ironMg: 0.4,
    vitaminCMg: 7.4,
    potassiumMg: 199,
    storageTip: 'Inteira dura semanas em local seco; depois de cortada, envolva bem e consuma em até 5 dias na geladeira.',
  },
  {
    key: 'couve_manteiga',
    name: 'Couve-manteiga',
    aliases: ['couve', 'couve manteiga', 'couve-manteiga'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 60,
    source: 'TACO 4ª Ed.',
    calories: 27,
    proteinG: 2.9,
    carbsG: 4.3,
    fatG: 0.5,
    saturatedFatG: 0.1,
    fiberG: 3.1,
    sugarG: null,
    sodiumMg: 6,
    calciumMg: 131,
    ironMg: 0.5,
    vitaminCMg: 96.7,
    potassiumMg: 403,
    storageTip: 'Higienize, seque bem com papel toalha e guarde em pote fechado na geladeira por até 5 dias.',
  },
  {
    key: 'espinafre',
    name: 'Espinafre',
    aliases: ['espinafre'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 60,
    source: 'TACO 4ª Ed.',
    calories: 16,
    proteinG: 2.0,
    carbsG: 2.6,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 2.1,
    sugarG: 0.4,
    sodiumMg: 26,
    calciumMg: 98,
    ironMg: 0.4,
    vitaminCMg: 3.1,
    potassiumMg: 336,
    storageTip: 'Folhas delicadas murcham rápido; refogue com alho ou use em omeletes antes que escureçam.',
  },
  {
    key: 'alface',
    name: 'Alface crespa / americana',
    aliases: ['alface', 'salada', 'salada verde', 'rucula', 'rúcula', 'agriao', 'agrião', 'folhas verdes'],
    category: 'verduras',
    defaultUnit: 'g',
    defaultGramsPerUnit: 50,
    source: 'TACO 4ª Ed.',
    calories: 11,
    proteinG: 1.3,
    carbsG: 1.7,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 1.8,
    sugarG: 0.8,
    sodiumMg: 3,
    calciumMg: 38,
    ironMg: 0.4,
    vitaminCMg: 15.6,
    potassiumMg: 267,
    storageTip: 'Seque completamente após lavar e intercale folhas com papel toalha em pote fechado.',
  },
  {
    key: 'pimentao',
    name: 'Pimentão (verde/vermelho/amarelo)',
    aliases: ['pimentao', 'pimentão', 'pimentao verde', 'pimentao vermelho', 'pimentao amarelo'],
    category: 'verduras',
    defaultUnit: 'un',
    defaultGramsPerUnit: 110,
    source: 'TACO 4ª Ed.',
    calories: 23,
    proteinG: 1.0,
    carbsG: 5.5,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.6,
    sugarG: 3.8,
    sodiumMg: 1,
    calciumMg: 6,
    ironMg: 0.3,
    vitaminCMg: 158.2,
    potassiumMg: 173,
    storageTip: 'Se sobrar metade, fatie e congele em saquinho para usar diretamente em refogados.',
  },
  {
    key: 'milho_verde',
    name: 'Milho verde em conserva',
    aliases: ['milho', 'milho verde', 'milho em conserva', 'milho cozido'],
    category: 'enlatados',
    defaultUnit: 'un',
    defaultGramsPerUnit: 170,
    source: 'TACO 4ª Ed.',
    calories: 98,
    proteinG: 3.2,
    carbsG: 17.1,
    fatG: 2.4,
    saturatedFatG: 0.4,
    fiberG: 4.6,
    sugarG: 3.2,
    sodiumMg: 280,
    calciumMg: 3,
    ironMg: 0.5,
    vitaminCMg: null,
    potassiumMg: 132,
    storageTip: 'Escorra a água da conserva e enxágue rapidamente para reduzir o teor de sódio.',
  },
  {
    key: 'molho_tomate',
    name: 'Molho de tomate tradicional',
    aliases: ['molho de tomate', 'extrato de tomate', 'passata', 'polpa de tomate'],
    category: 'enlatados',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TBCA USP',
    calories: 38,
    proteinG: 1.4,
    carbsG: 7.4,
    fatG: 0.4,
    saturatedFatG: 0.1,
    fiberG: 1.5,
    sugarG: 4.5,
    sodiumMg: 420,
    calciumMg: 18,
    ironMg: 0.7,
    vitaminCMg: 7.0,
    potassiumMg: 290,
    storageTip: 'Após aberto, congele em forminhas de gelo se não for utilizar em até 3 dias na geladeira.',
  },

  // Frutas
  {
    key: 'banana_prata',
    name: 'Banana prata / nanica',
    aliases: ['banana', 'banana prata', 'banana nanica', 'bananas'],
    category: 'frutas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 80,
    source: 'TACO 4ª Ed.',
    calories: 98,
    proteinG: 1.3,
    carbsG: 26.0,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 2.0,
    sugarG: 12.2,
    sodiumMg: 0,
    calciumMg: 8,
    ironMg: 0.4,
    vitaminCMg: 21.6,
    potassiumMg: 358,
    storageTip: 'Bananas muito maduras podem ser descascadas e congeladas em rodelas para vitaminas e panquecas.',
  },
  {
    key: 'maca',
    name: 'Maçã com casca',
    aliases: ['maca', 'maçã', 'maca fuji', 'maca gala', 'macas', 'maçãs'],
    category: 'frutas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 130,
    source: 'TACO 4ª Ed.',
    calories: 56,
    proteinG: 0.3,
    carbsG: 15.2,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.3,
    sugarG: 10.4,
    sodiumMg: 0,
    calciumMg: 2,
    ironMg: 0.1,
    vitaminCMg: 2.4,
    potassiumMg: 75,
    storageTip: 'Na geladeira dura até 3 semanas mantendo a textura firme.',
  },
  {
    key: 'abacate',
    name: 'Abacate / Avocado',
    aliases: ['abacate', 'avocado'],
    category: 'frutas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 96,
    proteinG: 1.2,
    carbsG: 6.0,
    fatG: 8.4,
    saturatedFatG: 2.2,
    fiberG: 6.3,
    sugarG: 0.7,
    sodiumMg: 0,
    calciumMg: 8,
    ironMg: 0.2,
    vitaminCMg: 8.7,
    potassiumMg: 206,
    storageTip: 'Depois de cortado, pincele gotas de limão na polpa e guarde com o caroço em pote vedado na geladeira.',
  },
  {
    key: 'mamao',
    name: 'Mamão papaia / formosa',
    aliases: ['mamao', 'mamão', 'mamao papaia', 'mamao formosa'],
    category: 'frutas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 40,
    proteinG: 0.5,
    carbsG: 10.4,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.0,
    sugarG: 7.8,
    sodiumMg: 2,
    calciumMg: 22,
    ironMg: 0.2,
    vitaminCMg: 82.2,
    potassiumMg: 126,
    storageTip: 'Após amadurecer, leve à geladeira para desacelerar a fermentação.',
  },
  {
    key: 'laranja',
    name: 'Laranja pera',
    aliases: ['laranja', 'laranja pera', 'suco de laranja'],
    category: 'frutas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 140,
    source: 'TACO 4ª Ed.',
    calories: 37,
    proteinG: 1.0,
    carbsG: 8.9,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 0.8,
    sugarG: 8.5,
    sodiumMg: 0,
    calciumMg: 22,
    ironMg: 0.1,
    vitaminCMg: 53.7,
    potassiumMg: 163,
    storageTip: 'Mantenha na gaveta de frutas da geladeira para conservar por até 2 semanas.',
  },
  {
    key: 'limao',
    name: 'Limão tahiti',
    aliases: ['limao', 'limão', 'suco de limao', 'suco de limão', 'caldo de limao'],
    category: 'frutas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 60,
    source: 'TACO 4ª Ed.',
    calories: 32,
    proteinG: 0.9,
    carbsG: 11.1,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.2,
    sugarG: 1.7,
    sodiumMg: 1,
    calciumMg: 51,
    ironMg: 0.2,
    vitaminCMg: 38.2,
    potassiumMg: 125,
    storageTip: 'Guarde em saco fechado na geladeira para evitar que a casca resseque.',
  },
  {
    key: 'morango',
    name: 'Morango',
    aliases: ['morango', 'morangos'],
    category: 'frutas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 30,
    proteinG: 0.9,
    carbsG: 6.8,
    fatG: 0.3,
    saturatedFatG: 0,
    fiberG: 1.7,
    sugarG: 4.9,
    sodiumMg: 1,
    calciumMg: 11,
    ironMg: 0.3,
    vitaminCMg: 63.6,
    potassiumMg: 184,
    storageTip: 'Lave somente antes de consumir para evitar mofo.',
  },
  {
    key: 'melancia',
    name: 'Melancia',
    aliases: ['melancia'],
    category: 'frutas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 200,
    source: 'TACO 4ª Ed.',
    calories: 33,
    proteinG: 0.9,
    carbsG: 8.1,
    fatG: 0,
    saturatedFatG: 0,
    fiberG: 0.1,
    sugarG: 6.2,
    sodiumMg: 0,
    calciumMg: 8,
    ironMg: 0.2,
    vitaminCMg: 6.1,
    potassiumMg: 104,
    storageTip: 'Guarde em cubos em pote tampado na geladeira por até 3 dias.',
  },
  {
    key: 'abacaxi',
    name: 'Abacaxi',
    aliases: ['abacaxi'],
    category: 'frutas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 48,
    proteinG: 0.9,
    carbsG: 12.3,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 1.0,
    sugarG: 9.8,
    sodiumMg: 0,
    calciumMg: 22,
    ironMg: 0.3,
    vitaminCMg: 34.6,
    potassiumMg: 131,
    storageTip: 'Descascado, dura até 4 dias em pote fechado na geladeira.',
  },
  {
    key: 'uva',
    name: 'Uva',
    aliases: ['uva', 'uvas'],
    category: 'frutas',
    defaultUnit: 'g',
    defaultGramsPerUnit: 100,
    source: 'TACO 4ª Ed.',
    calories: 53,
    proteinG: 0.7,
    carbsG: 13.6,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 0.9,
    sugarG: 12.0,
    sodiumMg: 3,
    calciumMg: 7,
    ironMg: 0.1,
    vitaminCMg: 2.4,
    potassiumMg: 162,
    storageTip: 'Armazene na geladeira e higienize pouco antes de servir.',
  },
  {
    key: 'manga',
    name: 'Manga palmer / tommy',
    aliases: ['manga'],
    category: 'frutas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 180,
    source: 'TACO 4ª Ed.',
    calories: 64,
    proteinG: 0.4,
    carbsG: 16.7,
    fatG: 0.3,
    saturatedFatG: 0.1,
    fiberG: 1.6,
    sugarG: 13.7,
    sodiumMg: 0,
    calciumMg: 8,
    ironMg: 0.1,
    vitaminCMg: 7.9,
    potassiumMg: 138,
    storageTip: 'Cubos de manga congelados são ótimos para vitaminas.',
  },
  {
    key: 'pera',
    name: 'Pera williams',
    aliases: ['pera', 'pêra'],
    category: 'frutas',
    defaultUnit: 'un',
    defaultGramsPerUnit: 130,
    source: 'TACO 4ª Ed.',
    calories: 53,
    proteinG: 0.6,
    carbsG: 14.0,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 3.0,
    sugarG: 9.8,
    sodiumMg: 0,
    calciumMg: 8,
    ironMg: 0.1,
    vitaminCMg: 2.3,
    potassiumMg: 103,
    storageTip: 'Deixe amadurecer fora da geladeira e depois refrigere.',
  },

  // Laticínios e bebidas
  {
    key: 'leite_integral',
    name: 'Leite de vaca integral',
    aliases: ['leite', 'leite integral', 'leite desnatado', 'leite semidesnatado'],
    category: 'laticinios',
    defaultUnit: 'ml',
    defaultGramsPerUnit: 200,
    source: 'TACO 4ª Ed.',
    calories: 61,
    proteinG: 3.2,
    carbsG: 4.5,
    fatG: 3.3,
    saturatedFatG: 2.0,
    fiberG: 0,
    sugarG: 4.5,
    sodiumMg: 43,
    calciumMg: 123,
    ironMg: 0.1,
    vitaminCMg: null,
    potassiumMg: 133,
    storageTip: 'Após aberto, consuma em até 3 dias sob refrigeração e verifique cheiro e consistência antes do uso.',
  },
  {
    key: 'leite_coco',
    name: 'Leite de coco',
    aliases: ['leite de coco'],
    category: 'outros',
    defaultUnit: 'ml',
    defaultGramsPerUnit: 200,
    source: 'TACO 4ª Ed.',
    calories: 166,
    proteinG: 1.0,
    carbsG: 2.2,
    fatG: 18.4,
    saturatedFatG: 15.8,
    fiberG: 0,
    sugarG: 2.0,
    sodiumMg: 15,
    calciumMg: 5,
    ironMg: 0.5,
    vitaminCMg: 1.0,
    potassiumMg: 145,
    storageTip: 'Após aberto, transfira para pote fechado e consuma em até 3 dias.',
  },
  {
    key: 'creme_leite',
    name: 'Creme de leite',
    aliases: ['creme de leite', 'nata'],
    category: 'laticinios',
    defaultUnit: 'g',
    defaultGramsPerUnit: 200,
    source: 'TACO 4ª Ed.',
    calories: 221,
    proteinG: 1.5,
    carbsG: 4.5,
    fatG: 22.5,
    saturatedFatG: 13.8,
    fiberG: 0,
    sugarG: 3.2,
    sodiumMg: 45,
    calciumMg: 66,
    ironMg: 0.1,
    vitaminCMg: null,
    potassiumMg: 105,
    storageTip: 'Após aberto, mantenha refrigerado e utilize em até 3 dias.',
  },
  {
    key: 'leite_condensado',
    name: 'Leite condensado',
    aliases: ['leite condensado'],
    category: 'laticinios',
    defaultUnit: 'g',
    defaultGramsPerUnit: 30,
    source: 'TACO 4ª Ed.',
    calories: 313,
    proteinG: 7.7,
    carbsG: 57.0,
    fatG: 6.7,
    saturatedFatG: 4.2,
    fiberG: 0,
    sugarG: 54.0,
    sodiumMg: 127,
    calciumMg: 240,
    ironMg: 0.2,
    vitaminCMg: null,
    potassiumMg: 340,
    storageTip: 'Guarde refrigerado em pote fechado após aberto.',
  },
  {
    key: 'iogurte_natural',
    name: 'Iogurte natural integral',
    aliases: ['iogurte', 'iogurte natural', 'iogurte desnatado', 'iogurte grego'],
    category: 'laticinios',
    defaultUnit: 'g',
    defaultGramsPerUnit: 170,
    source: 'TACO 4ª Ed.',
    calories: 51,
    proteinG: 4.1,
    carbsG: 1.9,
    fatG: 3.0,
    saturatedFatG: 1.9,
    fiberG: 0,
    sugarG: 1.9,
    sodiumMg: 52,
    calciumMg: 143,
    ironMg: null,
    vitaminCMg: null,
    potassiumMg: 173,
    storageTip: 'Mantenha refrigerado entre 2°C e 6°C; use sempre colher limpa para evitar contaminação.',
  },
  {
    key: 'queijo_minas',
    name: 'Queijo minas frescal',
    aliases: ['queijo minas', 'queijo branco', 'ricota', 'cottage'],
    category: 'laticinios',
    defaultUnit: 'g',
    defaultGramsPerUnit: 40,
    source: 'TACO 4ª Ed.',
    calories: 264,
    proteinG: 17.4,
    carbsG: 3.2,
    fatG: 20.2,
    saturatedFatG: 12.1,
    fiberG: 0,
    sugarG: 1.8,
    sodiumMg: 31,
    calciumMg: 579,
    ironMg: 0.3,
    vitaminCMg: null,
    potassiumMg: 105,
    storageTip: 'Queijos frescos têm alta umidade: armazene bem fechado na parte superior da geladeira e consuma em até 5 dias.',
  },
  {
    key: 'queijo_mussarela',
    name: 'Queijo mussarela',
    aliases: ['mussarela', 'mucarela', 'muçarela', 'queijo', 'queijo prato', 'queijo coalho'],
    category: 'laticinios',
    defaultUnit: 'g',
    defaultGramsPerUnit: 30,
    source: 'TACO 4ª Ed.',
    calories: 330,
    proteinG: 22.6,
    carbsG: 3.0,
    fatG: 25.2,
    saturatedFatG: 15.8,
    fiberG: 0,
    sugarG: 1.0,
    sodiumMg: 581,
    calciumMg: 875,
    ironMg: 0.3,
    vitaminCMg: null,
    potassiumMg: 78,
    storageTip: 'Se estiver perto de vencer, rale e congele em porções para usar em omeletes e gratinados.',
  },
  {
    key: 'queijo_parmesao',
    name: 'Queijo parmesão ralado',
    aliases: ['parmesao', 'parmesão', 'queijo parmesao', 'queijo parmesão', 'queijo ralado'],
    category: 'laticinios',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 15,
    source: 'TACO 4ª Ed.',
    calories: 453,
    proteinG: 35.6,
    carbsG: 1.7,
    fatG: 33.5,
    saturatedFatG: 21.0,
    fiberG: 0,
    sugarG: 0.5,
    sodiumMg: 1844,
    calciumMg: 992,
    ironMg: 0.8,
    vitaminCMg: null,
    potassiumMg: 112,
    storageTip: 'Mantenha bem fechado na geladeira.',
  },
  {
    key: 'requeijao',
    name: 'Requeijão cremoso',
    aliases: ['requeijao', 'requeijão', 'creme de ricota', 'cream cheese'],
    category: 'laticinios',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 30,
    source: 'TACO 4ª Ed.',
    calories: 257,
    proteinG: 9.6,
    carbsG: 2.4,
    fatG: 23.4,
    saturatedFatG: 14.3,
    fiberG: 0,
    sugarG: 2.0,
    sodiumMg: 558,
    calciumMg: 259,
    ironMg: 0.1,
    vitaminCMg: null,
    potassiumMg: 120,
    storageTip: 'Mantenha refrigerado e utilize em até 7 dias após aberto.',
  },
  {
    key: 'cafe_infusao',
    name: 'Café coado sem açúcar',
    aliases: ['cafe', 'café', 'cafe coado', 'café preto', 'cafe expresso', 'cha', 'chá'],
    category: 'outros',
    defaultUnit: 'ml',
    defaultGramsPerUnit: 150,
    source: 'TACO 4ª Ed.',
    calories: 9,
    proteinG: 0.7,
    carbsG: 1.5,
    fatG: 0.1,
    saturatedFatG: 0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 1,
    calciumMg: 4,
    ironMg: 0.1,
    vitaminCMg: 0,
    potassiumMg: 90,
    storageTip: 'Consuma fresco após o preparo.',
  },

  // Óleos, gorduras e ervas frescas
  {
    key: 'azeite_oliva',
    name: 'Azeite de oliva extra virgem',
    aliases: ['azeite', 'azeite de oliva', 'oleo', 'óleo', 'oleo de soja', 'óleo de soja', 'oleo vegetal', 'oleo de girassol', 'oleo de coco'],
    category: 'temperos',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 13,
    source: 'TACO 4ª Ed.',
    calories: 884,
    proteinG: 0,
    carbsG: 0,
    fatG: 100.0,
    saturatedFatG: 14.9,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 0,
    calciumMg: 0,
    ironMg: 0,
    vitaminCMg: null,
    potassiumMg: 0,
    storageTip: 'Conserve em vidro escuro longe do fogão e da luz solar para evitar oxidação.',
  },
  {
    key: 'manteiga',
    name: 'Manteiga sem sal',
    aliases: ['manteiga', 'manteiga com sal', 'margarina'],
    category: 'laticinios',
    defaultUnit: 'colher',
    defaultGramsPerUnit: 12,
    source: 'TACO 4ª Ed.',
    calories: 726,
    proteinG: 0.4,
    carbsG: 0.1,
    fatG: 82.4,
    saturatedFatG: 49.2,
    fiberG: 0,
    sugarG: 0.1,
    sodiumMg: 4,
    calciumMg: 9,
    ironMg: 0,
    vitaminCMg: null,
    potassiumMg: 18,
    storageTip: 'Mantenha refrigerada e fechada para não absorver odores da geladeira.',
  },
  {
    key: 'alho',
    name: 'Alho cru',
    aliases: ['alho', 'dente de alho', 'dentes de alho', 'alho picado'],
    category: 'temperos',
    defaultUnit: 'un',
    defaultGramsPerUnit: 5,
    source: 'TACO 4ª Ed.',
    calories: 113,
    proteinG: 7.0,
    carbsG: 23.9,
    fatG: 0.2,
    saturatedFatG: 0,
    fiberG: 4.3,
    sugarG: 1.0,
    sodiumMg: 5,
    calciumMg: 14,
    ironMg: 0.8,
    vitaminCMg: 10.0,
    potassiumMg: 535,
    storageTip: 'Guarde em local seco e ventilado; dentes descascados podem ser conservados refrigerados por poucos dias.',
  },
  {
    key: 'cheiro_verde',
    name: 'Cheiro-verde (salsa e cebolinha)',
    aliases: ['salsa', 'salsinha', 'cebolinha', 'coentro', 'cheiro verde', 'cheiro-verde', 'manjericao', 'manjericão', 'hortela', 'hortelã'],
    category: 'temperos',
    defaultUnit: 'g',
    defaultGramsPerUnit: 15,
    source: 'TACO 4ª Ed.',
    calories: 33,
    proteinG: 3.3,
    carbsG: 5.7,
    fatG: 0.6,
    saturatedFatG: 0.1,
    fiberG: 1.9,
    sugarG: 0.9,
    sodiumMg: 2,
    calciumMg: 179,
    ironMg: 3.2,
    vitaminCMg: 51.7,
    potassiumMg: 711,
    storageTip: 'Pique o excedente e congele em pote hermético: vai direto para a panela sem murchar.',
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_/]/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripParentheticals(value: string): string {
  return value.replace(/\([^)]*\)/g, ' ');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  const re = new RegExp(`(?:^|\\s)${escapeRegExp(needle)}(?:\\s|$)`);
  return re.test(haystack);
}

const PREP_ADJECTIVES = new Set([
  'cru',
  'crua',
  'crus',
  'cruas',
  'picado',
  'picada',
  'picados',
  'picadas',
  'ralado',
  'ralada',
  'fatiado',
  'fatiada',
  'fatiados',
  'fatiadas',
  'descascado',
  'descascada',
  'descascados',
  'medio',
  'media',
  'medios',
  'medias',
  'grande',
  'grandes',
  'pequeno',
  'pequena',
  'pequenos',
  'pequenas',
  'fresco',
  'fresca',
  'frescos',
  'frescas',
  'maduro',
  'madura',
  'maduros',
  'lavado',
  'lavada',
  'higienizado',
  'higienizada',
  'cortado',
  'cortada',
  'cortados',
  'amassado',
  'amassada',
  'triturado',
  'espremido',
  'batido',
  'inteiro',
  'inteira',
  'inteiros',
  'sem',
  'com',
  'casca',
  'pele',
  'osso',
  'sementes',
  'gosto',
  'cubos',
  'rodelas',
  'tiras',
  'pedacos',
  'fatias',
  'fatia',
  'dentes',
  'dente',
  'gomo',
  'ramos',
  'ramo',
  'folhas',
  'folha',
  'pitada',
]);

function stripPrepModifiers(norm: string): string {
  const words = norm.split(' ').filter((w) => w && !PREP_ADJECTIVES.has(w));
  return words.join(' ').trim();
}

const PREPARED_DISH_HEADWORDS = [
  'bolo',
  'torta',
  'pipoca',
  'biscoito',
  'bolacha',
  'pudim',
  'mousse',
  'panqueca',
  'pizza',
  'lasanha',
  'farofa',
  'sanduiche',
  'wrap',
  'hamburguer',
  'vitamina',
  'brigadeiro',
  'coxinha',
  'empada',
  'pastel',
  'quiche',
  'risoto',
  'strogonoff',
  'estrogonofe',
  'sorvete',
  'pave',
  'brownie',
  'cookie',
  'muffin',
  'esfirra',
  'empadinha',
  'tapioca recheada',
];

const ANIMAL_OR_DAIRY_TOKENS = new Set([
  'frango',
  'galinha',
  'peito',
  'coxa',
  'sobrecoxa',
  'carne',
  'boi',
  'bovina',
  'bovino',
  'patinho',
  'acem',
  'alcatra',
  'coxao',
  'musculo',
  'file',
  'bife',
  'porco',
  'suino',
  'suina',
  'lombo',
  'bisteca',
  'pernil',
  'bacon',
  'linguica',
  'calabresa',
  'presunto',
  'peru',
  'peixe',
  'tilapia',
  'salmao',
  'atum',
  'sardinha',
  'merluza',
  'pescada',
  'camarao',
  'bacalhau',
  'ovo',
  'ovos',
  'clara',
  'gema',
  'leite',
  'queijo',
  'iogurte',
  'requeijao',
  'manteiga',
  'margarina',
  'mussarela',
  'mucarela',
  'ricota',
  'cottage',
  'parmesao',
  'coalho',
  'nata',
  'cream',
  'tofu',
  'whey',
  'proteina',
  'shoyu',
]);

function queryHasAnimalOrProteinSignal(normQuery: string): boolean {
  // Coconut milk is plant-based, not dairy
  const withoutPlantMilk = normQuery.replace(/leite de coco|leite vegetal|leite de amendoas|leite de aveia|leite de soja/g, '');
  const tokens = withoutPlantMilk.split(' ');
  return tokens.some((t) => ANIMAL_OR_DAIRY_TOKENS.has(t));
}

function isProteinFoodEntry(entry: TacoFoodEntry): boolean {
  if (entry.category === 'carnes' || entry.category === 'laticinios') return true;
  if (entry.key === 'atum_lata' || entry.key === 'sardinha_lata') return true;
  return false;
}

/**
 * Basic kitchen staples that should NEVER be marked as missing or added to the shopping list.
 * Covers water (plain/hot/filtered/ice), salt, and black/ground pepper (excluding bell pepper "pimentão").
 */
export function isBasicPantryStaple(name: string): boolean {
  const norm = normalizeText(stripParentheticals(name));
  if (!norm) return false;

  // Exclude non-basic items that share words (like água de coco or pimentão)
  if (norm.includes('agua de coco') || norm.includes('pimentao') || norm.includes('pimenta biquinho') || norm.includes('pimenta dedo de moca') || norm.includes('pimenta malagueta')) {
    return false;
  }

  // Exact or clear water patterns
  if (
    norm === 'agua' ||
    norm === 'gelo' ||
    /^agua(\s+(filtrada|mineral|quente|fervente|morna|gelada|fria|natural|potavel|suficiente|para cozinhar|do cozimento|a gosto))*$/.test(norm)
  ) {
    return true;
  }

  // Exact or clear salt patterns
  if (
    norm === 'sal' ||
    /^sal(\s+(refinado|marinho|rosa|grosso|fino|do himalaia|a gosto|e pimenta|e pimenta do reino|pimenta))*$/.test(norm) ||
    /^pitada de sal$/.test(norm)
  ) {
    return true;
  }

  // Exact or clear black/white/cayenne pepper patterns
  if (
    norm === 'pimenta' ||
    /^pimenta(\s+(do reino|preta|branca|calabresa|moida|em po|a gosto|recem moida))*$/.test(norm) ||
    norm === 'sal e pimenta' ||
    norm === 'sal e pimenta do reino'
  ) {
    return true;
  }

  return false;
}

export function findTacoFood(nameOrKey: string): TacoFoodEntry | null {
  const rawNorm = normalizeText(nameOrKey);
  const noParenNorm = normalizeText(stripParentheticals(nameOrKey));
  if (!noParenNorm && !rawNorm) return null;

  const query = noParenNorm || rawNorm;
  const cleanedQuery = stripPrepModifiers(query) || query;

  // 1. Exact key, name (without parentheticals), or alias match on raw/noParen/cleaned query
  const exactQueries = Array.from(new Set([rawNorm, query, cleanedQuery].filter(Boolean)));
  for (const eq of exactQueries) {
    const exact = TACO_FOODS.find(
      (item) =>
        item.key === eq ||
        normalizeText(stripParentheticals(item.name)) === eq ||
        item.aliases.some((alias) => normalizeText(alias) === eq),
    );
    if (exact) return exact;
  }

  // Check if the query refers to a prepared dish (e.g., "bolo de ...", "pipoca ...", "torta de ...")
  const dishHeadword = PREPARED_DISH_HEADWORDS.find(
    (hw) => query === hw || query.startsWith(`${hw} `) || hasWholePhrase(query, hw),
  );
  const hasAnimalSignal = queryHasAnimalOrProteinSignal(query);

  // 2. Word-boundary phrase match: candidate alias/name appears as whole words inside query
  let bestMatch: TacoFoodEntry | null = null;
  let bestScore = 0;

  for (const item of TACO_FOODS) {
    // Safety guard: never match non-animal/plant/water queries to meats, fish, or dairy
    if (!hasAnimalSignal && isProteinFoodEntry(item)) {
      continue;
    }

    const itemCleanName = normalizeText(stripParentheticals(item.name));
    const candidates = [itemCleanName, ...item.aliases.map((a) => normalizeText(stripParentheticals(a)))].filter(Boolean);

    // Composite dish guard: if query is a prepared dish (e.g. "bolo de cenoura" or "bolo de abobrinha"),
    // only allow candidates that also contain that dish headword.
    if (dishHeadword) {
      const itemMatchesDish = candidates.some((c) => hasWholePhrase(c, dishHeadword));
      if (!itemMatchesDish) {
        continue;
      }
    }

    // Never match popcorn to canned sweet corn
    if (query.includes('pipoca') && item.key === 'milho_verde') {
      continue;
    }

    for (const c of candidates) {
      if (c.length < 3) continue;

      // Case A: candidate phrase appears as whole words inside query (e.g. "peito de frango" in "peito de frango em cubos")
      if (hasWholePhrase(query, c) || hasWholePhrase(cleanedQuery, c)) {
        const wordBonus = c.split(' ').length * 10;
        const score = c.length + wordBonus + 20;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = item;
        }
        continue;
      }

      // Case B: cleaned query appears as whole words inside candidate (only when query has >= 2 words
      // or matches the primary headword of the candidate, preventing "agua" inside "atum em agua")
      if (cleanedQuery.length >= 4 && hasWholePhrase(c, cleanedQuery)) {
        const cFirstWord = c.split(' ')[0];
        const qWords = cleanedQuery.split(' ');
        if (qWords.length >= 2 || qWords[0] === cFirstWord) {
          const score = cleanedQuery.length + qWords.length * 5;
          if (score > bestScore) {
            bestScore = score;
            bestMatch = item;
          }
        }
      }
    }
  }

  return bestMatch;
}

export function searchTacoFoods(query: string, limit = 8): TacoFoodEntry[] {
  const q = normalizeText(query);
  if (!q) return TACO_FOODS.slice(0, limit);
  return TACO_FOODS.filter(
    (item) =>
      normalizeText(item.name).includes(q) ||
      item.aliases.some((a) => normalizeText(a).includes(q)),
  ).slice(0, limit);
}

/**
 * Deterministic unit-to-grams conversion using realistic Brazilian household measures
 * and average unit weights (e.g., cenoura 80g, tomate 100g, cebola 90g, ovo 50g, batata 150g).
 * Explicit mass/volume units (g, kg, ml, L) ALWAYS override inaccurate model estimates.
 */
export function estimateIngredientGrams(
  name: string,
  quantity: number,
  unit: string,
  modelGramsEstimate?: number,
  prematchedFood?: TacoFoodEntry | null,
): number {
  const food = prematchedFood !== undefined ? prematchedFood : findTacoFood(name);
  const normName = normalizeText(stripParentheticals(name));
  const normUnit = normalizeText(unit || 'g');
  const qty = Number(quantity);
  const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
  const modelG = Number(modelGramsEstimate);
  const hasModelG = Number.isFinite(modelG) && modelG > 0;

  // Size modifier from ingredient name or unit
  const sizeMultiplier =
    normName.includes('pequeno') || normName.includes('pequena') || normUnit.includes('pequen')
      ? 0.75
      : normName.includes('grande') || normUnit.includes('grand')
        ? 1.25
        : 1;

  // 1. Explicit weight units: ALWAYS deterministic
  if (normUnit === 'g' || normUnit === 'gr' || normUnit === 'grama' || normUnit === 'gramas') {
    return Math.max(1, Math.round(safeQty));
  }
  if (normUnit === 'kg' || normUnit === 'quilo' || normUnit === 'quilos' || normUnit === 'kilo') {
    return Math.max(1, Math.round(safeQty * 1000));
  }

  // 2. Explicit volume units: ALWAYS deterministic (oil 0.92 g/ml, milk 1.03, others ~1.0)
  const isOil = food?.key === 'azeite_oliva' || normName.includes('azeite') || normName.includes('oleo');
  const density = isOil ? 0.92 : normName.includes('mel') ? 1.4 : 1.0;

  if (normUnit === 'ml' || normUnit === 'mililitro' || normUnit === 'mililitros') {
    return Math.max(1, Math.round(safeQty * density));
  }
  if (normUnit === 'l' || normUnit === 'litro' || normUnit === 'litros') {
    return Math.max(1, Math.round(safeQty * 1000 * density));
  }

  // 3. Taste / pinch units
  if (
    normUnit.includes('gosto') ||
    normUnit.includes('pitada') ||
    normUnit.includes('fio') ||
    normName.includes('a gosto')
  ) {
    if (normUnit.includes('fio') || isOil) return Math.max(3, Math.round(safeQty * 5));
    if (food?.key === 'agua') return 100;
    if (food?.key === 'sal' || food?.key === 'pimenta_reino' || food?.category === 'temperos') {
      return Math.max(1, Math.round(safeQty * 2));
    }
    return Math.max(2, Math.round(safeQty * 5));
  }

  // 4. Garlic clove ("dente")
  if (normUnit.includes('dente')) {
    return Math.max(2, Math.round(safeQty * 5));
  }

  // 5. Spoons ("colher de sopa", "colher de chá", "colher de café", "colher")
  if (
    normUnit.includes('colher de cha') ||
    normUnit.includes('colher cha') ||
    normUnit.includes('colher de cafe') ||
    normUnit === 'cc' ||
    normUnit === 'c cha'
  ) {
    const perTeaspoon =
      food?.key === 'pimenta_reino' || food?.key === 'temperos_secos'
        ? 2
        : food?.key === 'sal'
          ? 5
          : isOil
            ? 4.5
            : 5;
    return Math.max(1, Math.round(safeQty * perTeaspoon));
  }

  if (
    normUnit.includes('colher') ||
    normUnit === 'cs' ||
    normUnit === 'c sopa'
  ) {
    let perTablespoon = 15;
    if (isOil) perTablespoon = 13;
    else if (food?.key === 'manteiga') perTablespoon = 12;
    else if (food?.key === 'mel' || food?.key === 'leite_condensado') perTablespoon = 20;
    else if (food?.key === 'requeijao' || food?.key === 'creme_leite') perTablespoon = 25;
    else if (food?.key === 'farinha_trigo' || food?.key === 'aveia_flocos' || food?.key === 'cacau_po') perTablespoon = 10;
    else if (food?.key === 'acucar') perTablespoon = 12;
    else if (food?.key === 'pimenta_reino' || food?.key === 'temperos_secos') perTablespoon = 5;
    else if (food?.key === 'sal') perTablespoon = 12;
    return Math.max(1, Math.round(safeQty * perTablespoon));
  }

  // 6. Slices ("fatia")
  if (normUnit.includes('fatia')) {
    let perSlice = 30;
    if (food?.key === 'bolo_cenoura' || food?.key === 'bolo_simples' || normName.includes('bolo')) perSlice = 70;
    else if (food?.key === 'pao_frances' || normName.includes('pao')) perSlice = 25;
    else if (food?.category === 'laticinios' || food?.key === 'presunto' || food?.key === 'peito_peru') perSlice = 20;
    else if (food?.category === 'frutas') perSlice = 80;
    return Math.max(5, Math.round(safeQty * perSlice * sizeMultiplier));
  }

  // 7. Cups ("xícara", "copo")
  if (normUnit.includes('xicara') || normUnit === 'xic' || normUnit.includes('copo')) {
    let perCup = 160;
    if (
      food?.key === 'agua' ||
      food?.key === 'leite_integral' ||
      food?.key === 'leite_coco' ||
      food?.key === 'caldo_legumes' ||
      food?.key === 'cafe_infusao' ||
      food?.key === 'molho_tomate'
    ) {
      perCup = 240;
    } else if (isOil) {
      perCup = 220;
    } else if (food?.key === 'farinha_trigo' || food?.key === 'amido_milho') {
      perCup = 120;
    } else if (food?.key === 'acucar') {
      perCup = 180;
    } else if (food?.key === 'aveia_flocos' || food?.key === 'granola') {
      perCup = 90;
    } else if (food?.key === 'milho_pipoca') {
      // Unpopped kernels vs popped
      perCup = normName.includes('estourada') ? 10 : 160;
    } else if (food?.category === 'verduras') {
      perCup = 130;
    }
    const deterministic = Math.max(5, Math.round(safeQty * perCup));
    if (hasModelG && modelG >= deterministic * 0.65 && modelG <= deterministic * 1.45) {
      return Math.round(modelG);
    }
    return deterministic;
  }

  // 8. Cans / Packages / Bunches / Pots
  if (normUnit.includes('lata') || normUnit.includes('caixinha') || normUnit.includes('pote')) {
    const perCan = food?.defaultGramsPerUnit ?? 170;
    return Math.max(10, Math.round(safeQty * perCan));
  }
  if (normUnit.includes('pacote')) {
    return Math.max(20, Math.round(safeQty * 500));
  }
  if (normUnit.includes('ramo') || normUnit.includes('folha')) {
    return Math.max(2, Math.round(safeQty * 5));
  }
  if (normUnit.includes('maco')) {
    return Math.max(15, Math.round(safeQty * 80));
  }

  // 9. Unit ("un", "unidade", "média", "peça", "file", etc.)
  if (
    normUnit === 'un' ||
    normUnit.startsWith('unidad') ||
    normUnit === 'u' ||
    normUnit.includes('medi') ||
    normUnit.includes('grand') ||
    normUnit.includes('pequen') ||
    normUnit.includes('file') ||
    normUnit.includes('posta') ||
    normUnit.includes('peca') ||
    normUnit.includes('bife')
  ) {
    const unitWeight = food?.defaultGramsPerUnit ?? 100;
    const deterministic = Math.max(1, Math.round(safeQty * unitWeight * sizeMultiplier));
    // Trust modelGramsEstimate ONLY if within reasonable bounds around deterministic unit weight
    if (hasModelG && modelG >= deterministic * 0.65 && modelG <= deterministic * 1.5) {
      return Math.round(modelG);
    }
    return deterministic;
  }

  // Fallback: if model gave a reasonable positive estimate, use it; otherwise default unit weight
  if (hasModelG) {
    return Math.max(1, Math.min(5000, Math.round(modelG)));
  }
  return Math.max(1, Math.round(safeQty * (food?.defaultGramsPerUnit ?? 100)));
}

/**
 * Deterministic TACO/TBCA nutrition calculator with automatic unit conversion
 * and biological/Atwater coherence validation (never outputs impossible values).
 */
export function calculateRecipeNutrition(
  ingredients: RecipeIngredient[],
  servings: number,
): { perServing: NutritionBreakdown; matchedCount: number; totalCount: number } {
  const safeServings = Math.max(1, Number(servings) || 1);
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let saturatedFatG = 0;
  let hasSatFat = false;
  let fiberG = 0;
  let sugarG = 0;
  let hasSugar = false;
  let sodiumMg = 0;
  let calciumMg = 0;
  let hasCalcium = false;
  let ironMg = 0;
  let hasIron = false;
  let vitaminCMg = 0;
  let hasVitC = false;
  let potassiumMg = 0;
  let hasPotassium = false;

  let matchedCount = 0;
  let nonZeroCalIngredientCount = 0;
  let edibleNonWaterGrams = 0;
  let estimatedDryWeightG = 0;
  let hasHighProteinIngredient = false;
  const sources = new Set<string>();

  for (const ing of ingredients) {
    const food = findTacoFood(ing.name);
    const grams = estimateIngredientGrams(ing.name, ing.quantity, ing.unit, ing.gramsEstimate, food);

    const isZeroCalStaple = food?.key === 'agua' || food?.key === 'sal';
    if (!isZeroCalStaple) {
      nonZeroCalIngredientCount++;
      edibleNonWaterGrams += grams;
    }

    if (food && grams > 0) {
      matchedCount++;
      sources.add(food.source);
      const factor = grams / 100;

      if (!isZeroCalStaple) {
        const solidPer100g = food.proteinG + food.carbsG + food.fatG + food.fiberG;
        const dryFraction = Math.min(1, Math.max(0.05, solidPer100g / 100));
        estimatedDryWeightG += grams * dryFraction;

        if (isProteinFoodEntry(food) || food.proteinG >= 15) {
          hasHighProteinIngredient = true;
        }
      }

      calories += food.calories * factor;
      proteinG += food.proteinG * factor;
      carbsG += food.carbsG * factor;
      fatG += food.fatG * factor;
      fiberG += food.fiberG * factor;
      sodiumMg += food.sodiumMg * factor;

      if (food.saturatedFatG !== null) {
        saturatedFatG += food.saturatedFatG * factor;
        hasSatFat = true;
      }
      if (food.sugarG !== null) {
        sugarG += food.sugarG * factor;
        hasSugar = true;
      }
      if (food.calciumMg !== null) {
        calciumMg += food.calciumMg * factor;
        hasCalcium = true;
      }
      if (food.ironMg !== null) {
        ironMg += food.ironMg * factor;
        hasIron = true;
      }
      if (food.vitaminCMg !== null) {
        vitaminCMg += food.vitaminCMg * factor;
        hasVitC = true;
      }
      if (food.potassiumMg !== null) {
        potassiumMg += food.potassiumMg * factor;
        hasPotassium = true;
      }
    } else if (!isZeroCalStaple) {
      // Unmatched edible ingredient contributes conservative dry weight estimate (25%)
      estimatedDryWeightG += grams * 0.25;
    }
  }

  let perServingCalories = Math.max(0, Math.round(calories / safeServings));
  let perServingProtein = Math.max(0, Number((proteinG / safeServings).toFixed(1)));
  const perServingCarbs = Math.max(0, Number((carbsG / safeServings).toFixed(1)));
  const perServingFat = Math.max(0, Number((fatG / safeServings).toFixed(1)));
  const perServingFiber = Math.max(0, Number((fiberG / safeServings).toFixed(1)));

  const ediblePerServing = edibleNonWaterGrams / safeServings;
  const dryPerServing = estimatedDryWeightG / safeServings;

  let needsReview = false;
  let coherenceWarning: string | undefined;

  // Coherence Rule 1: Protein sanity ceiling
  // - No home meal exceeds 35% protein by edible non-water weight (even grilled chicken breast is 32%).
  // - Non-meat/non-dairy plant recipes cannot exceed 35% of dry weight as protein.
  const maxProteinByWetWeight = ediblePerServing > 0 ? ediblePerServing * 0.35 : Number.POSITIVE_INFINITY;
  const maxProteinByDryWeight =
    !hasHighProteinIngredient && dryPerServing > 0 ? dryPerServing * 0.35 : Number.POSITIVE_INFINITY;
  const proteinCeiling = Math.min(maxProteinByWetWeight, maxProteinByDryWeight);

  if (ediblePerServing > 0 && perServingProtein > proteinCeiling + 0.5) {
    perServingProtein = Number(Math.max(0, proteinCeiling).toFixed(1));
    needsReview = true;
    coherenceWarning =
      'Proteína acima do limite fisiológico do peso dos ingredientes — valor ajustado automaticamente para revisão.';
  }

  // Coherence Rule 2: Atwater calorie check — (P*4 + C*4 + G*9) must not differ by >15% from kcal
  const atwaterKcal = perServingProtein * 4 + perServingCarbs * 4 + perServingFat * 9;
  const maxKcalRef = Math.max(perServingCalories, atwaterKcal);
  if (maxKcalRef >= 20) {
    const diffRatio = Math.abs(atwaterKcal - perServingCalories) / maxKcalRef;
    if (diffRatio > 0.15) {
      perServingCalories = Math.max(0, Math.round(atwaterKcal));
      needsReview = true;
      coherenceWarning =
        coherenceWarning ||
        'Calorias recalculadas a partir dos macronutrientes (P×4 + C×4 + G×9) pela verificação de coerência.';
    }
  } else if (perServingCalories === 0 && atwaterKcal > 0) {
    perServingCalories = Math.round(atwaterKcal);
  }

  // Never show 0 kcal for a recipe that has non-water matched ingredients with calories
  if (nonZeroCalIngredientCount > 0 && matchedCount === 0) {
    needsReview = true;
    coherenceWarning = 'Ingredientes não encontrados na base TACO/TBCA — valores para revisão.';
  }

  const totalCount = Math.max(1, ingredients.length);
  const matchedRatio = Number((matchedCount / totalCount).toFixed(2));
  const sourceList = Array.from(sources).join(' + ');

  const sourceLabel = needsReview
    ? `Base nutricional NUTRIX${sourceList ? ` (${sourceList})` : ''} · verificado automaticamente`
    : matchedCount === 0
      ? 'Estimativa nutricional aproximada'
      : matchedCount < ingredients.length
        ? `Base nutricional NUTRIX (parcial — ${matchedCount}/${ingredients.length} ingredientes)`
        : `Base nutricional NUTRIX (${sourceList || 'TACO/TBCA'} · cálculo proporcional por peso)`;

  const perServing: NutritionBreakdown = {
    calories: perServingCalories,
    proteinG: perServingProtein,
    carbsG: perServingCarbs,
    fatG: perServingFat,
    saturatedFatG: hasSatFat ? Number((saturatedFatG / safeServings).toFixed(1)) : null,
    fiberG: perServingFiber,
    sugarG: hasSugar ? Number((sugarG / safeServings).toFixed(1)) : null,
    sodiumMg: Math.round(sodiumMg / safeServings),
    calciumMg: hasCalcium ? Math.round(calciumMg / safeServings) : null,
    ironMg: hasIron ? Number((ironMg / safeServings).toFixed(1)) : null,
    vitaminCMg: hasVitC ? Number((vitaminCMg / safeServings).toFixed(1)) : null,
    potassiumMg: hasPotassium ? Math.round(potassiumMg / safeServings) : null,
    sourceLabel,
    isEstimate: matchedCount < ingredients.length || needsReview,
    matchedRatio,
    ...(needsReview ? { needsReview: true, coherenceWarning } : {}),
  };

  return { perServing, matchedCount, totalCount: ingredients.length };
}

export const MEAL_CALORIE_DISTRIBUTION = {
  breakfast: 0.25, // ~25%
  lunch: 0.35, // ~35%
  snack: 0.13, // ~10-15%
  dinner: 0.27, // ~25-30%
} as const;

export interface DailyCalorieTargetResult {
  targetKcal: number;
  minDayKcal: number;
  maxDayKcal: number;
  isDefault: boolean;
  bmrKcal: number | null;
  mealTargets: {
    breakfast: number;
    lunch: number;
    snack: number;
    dinner: number;
  };
}

/**
 * Calculates daily calorie target per person using the Mifflin-St Jeor equation
 * from profile (sex, age, weightKg, heightCm, activityLevel, goal).
 * Falls back to 2000 kcal/day whenever anthropometric data is incomplete.
 */
export function calculateDailyCalorieTarget(
  profile?: Partial<UserProfile> | null,
): DailyCalorieTargetResult {
  const DEFAULT_KCAL = 2000;
  const sex = profile?.sex;
  const age = Number(profile?.age) || 0;
  const weightKg = Number(profile?.weightKg) || 0;
  const heightCm = Number(profile?.heightCm) || 0;

  const isComplete =
    (sex === 'male' || sex === 'female') &&
    age >= 14 &&
    age <= 100 &&
    weightKg >= 30 &&
    weightKg <= 250 &&
    heightCm >= 120 &&
    heightCm <= 230;

  let targetKcal = DEFAULT_KCAL;
  let bmrKcal: number | null = null;
  let isDefault = true;

  if (isComplete) {
    isDefault = false;
    const sexOffset = sex === 'male' ? 5 : -161;
    const rawBmr = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
    bmrKcal = Math.round(rawBmr);

    const normActivity = normalizeText(profile?.activityLevel || 'moderado');
    let activityFactor = 1.55;
    if (normActivity.includes('muito ativo')) {
      activityFactor = 1.9;
    } else if (normActivity.includes('sedentar')) {
      activityFactor = 1.2;
    } else if (normActivity.includes('leve')) {
      activityFactor = 1.375;
    } else if (normActivity.includes('ativo')) {
      activityFactor = 1.725;
    } else if (normActivity.includes('moderad')) {
      activityFactor = 1.55;
    }

    const tdee = rawBmr * activityFactor;
    const normGoal = normalizeText(profile?.goal || '');
    let adjusted = tdee;
    if (
      normGoal.includes('controlar a ingestao calorica') ||
      normGoal.includes('emagrec') ||
      normGoal.includes('perder peso') ||
      normGoal.includes('deficit')
    ) {
      adjusted = Math.max(1400, tdee * 0.85);
    } else if (
      normGoal.includes('aumentar o consumo de proteinas') ||
      normGoal.includes('ganhar massa') ||
      normGoal.includes('hipertrofia')
    ) {
      adjusted = tdee * 1.08;
    }

    targetKcal = Math.max(1400, Math.min(3500, Math.round(adjusted / 10) * 10));
  }

  const breakfast = Math.round(targetKcal * MEAL_CALORIE_DISTRIBUTION.breakfast);
  const lunch = Math.round(targetKcal * MEAL_CALORIE_DISTRIBUTION.lunch);
  const snack = Math.round(targetKcal * MEAL_CALORIE_DISTRIBUTION.snack);
  const dinner = Math.max(300, targetKcal - breakfast - lunch - snack);

  // Enforce safe daily bounds: never < 1200 kcal (and close to target), never > target + 15%
  const minDayKcal = Math.max(1200, Math.round(targetKcal * 0.88));
  const maxDayKcal = Math.round(targetKcal * 1.15);

  return {
    targetKcal,
    minDayKcal,
    maxDayKcal,
    isDefault,
    bmrKcal,
    mealTargets: { breakfast, lunch, snack, dinner },
  };
}

