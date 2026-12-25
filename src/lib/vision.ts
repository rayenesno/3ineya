import type { ScanRow, ScanType } from './types';
import { DEFAULT_GEMINI_KEY } from './constants';

function demoRows(type: ScanType): ScanRow[] {
  switch (type) {
    case 'menu':
      return [
        { name: 'Express', qty: 1, price: 2.2 },
        { name: 'Capucin', qty: 1, price: 2.5 },
        { name: 'Thé à la menthe', qty: 1, price: 1.8 },
        { name: 'Jus d’orange', qty: 1, price: 3.5 },
        { name: 'Croissant', qty: 1, price: 1.2 },
      ];
    case 'cashier':
      return [
        { name: 'Café express x2', qty: 1, price: 4.4 },
        { name: 'Panini + soda', qty: 1, price: 12.4 },
        { name: 'Thé à la menthe', qty: 1, price: 1.8 },
        { name: 'Plat du jour x2', qty: 1, price: 30.6 },
      ];
    case 'invoice':
      return [
        { name: 'Café en grains', qty: 6 },
        { name: 'Lait', qty: 12 },
        { name: 'Sucre', qty: 4 },
      ];
    case 'stockscan':
      return [
        { name: 'Café en grains', qty: 2 },
        { name: 'Sucre', qty: 3 },
        { name: 'Gobelets', qty: 150 },
      ];
    case 'sortie':
      return [
        { name: 'Lait', qty: 2, price: 1.2 },
        { name: 'Café en grains', qty: 0.5, price: 12 },
      ];
    case 'count':
      return [
        { name: 'Gobelets', qty: 40 },
        { name: 'Boissons', qty: 24 },
        { name: 'Sandwichs', qty: 12 },
      ];
  }
}

export interface VisionResult {
  rows: ScanRow[];
  demo: boolean;
}

export function effectiveKey(savedKey: string): string {
  return savedKey.trim() || DEFAULT_GEMINI_KEY;
}

// Calls Google Gemini Vision (gemini-2.5-flash) when a key exists; otherwise demo rows.
export async function analyzePhoto(
  type: ScanType,
  dataUrl: string,
  savedKey: string,
): Promise<VisionResult> {
  const apiKey = effectiveKey(savedKey);
  if (!apiKey) {
    await new Promise((r) => setTimeout(r, 1200));
    return { rows: demoRows(type), demo: true };
  }
  const prompt = PROMPTS[type];
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] ?? '' } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                qty: { type: 'NUMBER' },
                price: { type: 'NUMBER' },
              },
              required: ['name', 'qty'],
            },
          },
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
  const rows = JSON.parse(text) as ScanRow[];
  return { rows, demo: false };
}

const PROMPTS: Record<ScanType, string> = {
  menu: 'Lis ce menu/photo de tarifs. Liste chaque produit avec son prix. Réponds en JSON.',
  cashier:
    'Lis cette feuille de caissier ou écran de caisse. Liste chaque ligne de vente avec le montant. Réponds en JSON.',
  invoice:
    'Lis cette facture fournisseur ou note d’achat. Liste chaque article et sa quantité. Réponds en JSON.',
  stockscan:
    'Lis cette photo de stock (feuille écrite, étagère, réserve). Liste chaque produit et sa quantité. Réponds en JSON.',
  sortie:
    'Lis cette photo de produits sortis pour utilisation aujourd’hui. Liste chaque produit et sa quantité. Réponds en JSON.',
  count: 'Compte les articles visibles sur cette photo. Liste chaque article et sa quantité. Réponds en JSON.',
};
