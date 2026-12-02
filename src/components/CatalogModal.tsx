import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { CategoryMeta } from '../types/arena';
import { ItemImage } from './ItemImage';

interface CatalogModalProps {
  open: boolean;
  meta: CategoryMeta;
  onClose: () => void;
}

export function CatalogModal({ open, meta, onClose }: CatalogModalProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return meta.items;
    return meta.items.filter((item) => item.name.toLowerCase().includes(q));
  }, [meta.items, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[86vh] flex flex-col rounded-2xl bg-[#141720] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-lg font-bold text-white truncate">
              {meta.label}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {filtered.length} / {meta.items.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ara..."
                className="pl-9 pr-3 py-2 text-sm rounded-lg bg-[#0E1015] border border-white/10 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500 w-44 sm:w-64"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {filtered.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#1A1E29] border border-white/8 overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full relative">
                  <ItemImage item={item} className="w-full h-full" eager={false} />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[11px] font-mono tabular-nums text-slate-200">
                    {idx + 1}
                  </span>
                </div>
                <div className="px-2.5 py-2 text-xs font-medium text-slate-100 truncate">
                  {item.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
