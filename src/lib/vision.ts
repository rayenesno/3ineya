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

// Frigo : compte uniquement les articles modèles fournis en référence, ignore tout le reste.
export async function analyzeFridge(
  refNames: string[],
  refPhotos: string[],
  fridgePhotos: string[],
  savedKey: string,
): Promise<ScanRow[]> {
  const apiKey = effectiveKey(savedKey);
  if (!apiKey || refNames.length === 0 || fridgePhotos.length === 0) return [];

  const list = refNames.map((n, i) => `${i + 1}. ${n}`).join('\n');
  const prompt = [
    'Tu es un compteur d’articles dans un frigo/vitrine de commerce.',
    'Voici la liste EXACTE des articles modèles à compter (fournis en photos de référence) :',
    list,
    'Compte UNIQUEMENT ces articles dans les photos du frigo. IGNORE strictement tout autre objet (sacs, sachets, produits non demandés, autres marques).',
    'Pour chaque article de la liste, donne le nombre total trouvé sur toutes les photos.',
    'Ne rajoute AUCUN article qui n’est pas dans la liste. Réponds en JSON (tableau, un objet par article de la liste, qty = nombre total).',
  ].join('\n');

  const parts: unknown[] = [{ text: prompt }];
  for (const p of refPhotos) {
    parts.push({ inline_data: { mime_type: 'image/jpeg', data: p.split(',')[1] ?? '' } });
  }
  for (const p of fridgePhotos) {
    parts.push({ inline_data: { mime_type: 'image/jpeg', data: p.split(',')[1] ?? '' } });
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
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
  return JSON.parse(text) as ScanRow[];
}

// Rafale multi-photos : classe les articles visibles avec quantités et prix de vente éventuel.
// `knownNames` : catalogue déjà enregistré dans ce local ; `activity` : domaine du commerce.
// Répond soit avec les articles classés, soit avec `otherEstablishment: true` si la photo
// provient visiblement d'un autre établissement (autre enseigne, autre domaine).
export interface BurstResult {
  rows: ScanRow[];
  otherEstablishment: boolean;
}

export async function analyzeBurst(
  photos: string[],
  activity: string,
  knownNames: string[],
  savedKey: string,
): Promise<BurstResult> {
  const apiKey = effectiveKey(savedKey);
  if (!apiKey || photos.length === 0) return { rows: [], otherEstablishment: false };

  const prompt = [
    `Tu vérifies des photos prises DANS un commerce de type « ${activity} ».`,
    knownNames.length > 0
      ? `Catalogue déjà enregistré dans CE local : ${knownNames.slice(0, 60).join(', ')}.`
      : 'Aucun catalogue enregistré pour le moment.',
    'Classe tous les produits visibles (nom, quantité totale toutes photos confondues, prix de vente lu sur étiquette si visible sinon 0).',
    'Des articles NOUVEAUX mais cohérents avec ce type de commerce sont autorisés (ex: un nouveau jus dans un café).',
    `En revanche, si les photos montrent une ENSEIGNE avec un autre nom, un menu/tarif totalement différent du catalogue, ou des produits d'un AUTRE domaine d'activité, réponds autreEtablissement = true.`,
    'Réponds en JSON.',
  ].join('\n');

  const parts: unknown[] = [{ text: prompt }];
  for (const p of photos) {
    parts.push({ inline_data: { mime_type: 'image/jpeg', data: p.split(',')[1] ?? '' } });
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              autreEtablissement: { type: 'BOOLEAN' },
              articles: {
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
            required: ['autreEtablissement', 'articles'],
          },
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
  const parsed = JSON.parse(text) as { autreEtablissement?: boolean; articles?: ScanRow[] };
  return {
    rows: parsed.articles ?? [],
    otherEstablishment: parsed.autreEtablissement === true,
  };
}
