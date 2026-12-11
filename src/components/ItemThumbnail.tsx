import { useState } from 'react';
import {
  Briefcase,
  Gem,
  HelpCircle,
  IdCard,
  KeyRound,
  PawPrint,
  Shirt,
  Smartphone,
} from 'lucide-react';
import { formatBase64ImageSrc } from '../lib/imageUtils';
import type { ReportType } from '../types/findquest';

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('electron')) return Smartphone;
  if (lower.includes('key') || lower.includes('card')) return KeyRound;
  if (lower.includes('bag') || lower.includes('wallet')) return Briefcase;
  if (lower.includes('doc') || lower.includes('id')) return IdCard;
  if (lower.includes('jewel') || lower.includes('watch')) return Gem;
  if (lower.includes('pet')) return PawPrint;
  if (lower.includes('cloth')) return Shirt;
  return HelpCircle;
}

export function ItemThumbnail({
  thumbnailBase64,
  title,
  category,
  type,
  className = 'w-full h-44',
}: {
  thumbnailBase64?: string;
  title: string;
  category: string;
  type: ReportType;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = !imgFailed ? formatBase64ImageSrc(thumbnailBase64) : null;
  const Icon = getCategoryIcon(category);

  const gradientClass =
    type === 'LOST'
      ? 'from-rose-500/15 via-fuchsia-500/10 to-amber-400/15 text-rose-700'
      : 'from-emerald-500/15 via-cyan-500/12 to-indigo-500/15 text-emerald-700';

  if (src) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${gradientClass} flex flex-col items-center justify-center gap-2 p-4 ${className}`}
    >
      <div className="w-11 h-11 rounded-2xl bg-white/75 backdrop-blur-md border border-white/90 flex items-center justify-center shadow-sm">
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-xs font-medium text-slate-600 truncate max-w-full px-2">
        {category}
      </span>
    </div>
  );
}
