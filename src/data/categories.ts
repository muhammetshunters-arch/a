import type { CategoryId, CategoryMeta } from '../types/arena';
import { CARTOONS } from './cartoons';
import { CHARACTERS } from './characters';
import { CITIES } from './cities';
import { FOODS } from './foods';
import { MOVIES } from './movies';
import { SNACKS } from './snacks';

export const CATEGORIES: CategoryMeta[] = [
  { id: 'food', label: 'Yemek', accent: '#F59E0B', items: FOODS },
  { id: 'movie', label: 'Film', accent: '#EAB308', items: MOVIES },
  { id: 'snack', label: 'Abur Cubur', accent: '#F97316', items: SNACKS },
  { id: 'city', label: 'Şehirler', accent: '#10B981', items: CITIES },
  { id: 'cartoon', label: 'Çizgi Film', accent: '#38BDF8', items: CARTOONS },
  { id: 'character', label: 'Karakter', accent: '#A855F7', items: CHARACTERS },
];

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}
