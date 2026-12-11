import { Calendar, CheckCircle2, Flag, MapPin, SearchCheck } from 'lucide-react';
import { formatRelativeDate, toMillis } from '../lib/firebase';
import type { ItemReport } from '../types/findquest';
import { ItemThumbnail } from './ItemThumbnail';

export function ReportCard({
  report,
  selected = false,
  isOwn = false,
  onClick,
}: {
  report: ItemReport;
  selected?: boolean;
  isOwn?: boolean;
  onClick: () => void;
}) {
  const createdMs = toMillis(report.createdAt) || report.eventDateMillis;

  const statusMeta =
    report.status === 'REUNITED'
      ? { label: 'Reunited', color: 'text-indigo-700', Icon: CheckCircle2 }
      : report.status === 'FLAGGED'
        ? { label: 'Flagged', color: 'text-amber-700', Icon: Flag }
        : report.type === 'LOST'
          ? { label: 'Lost Item', color: 'text-rose-700', Icon: SearchCheck }
          : { label: 'Found Item', color: 'text-emerald-700', Icon: CheckCircle2 };

  const StatusIcon = statusMeta.Icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left w-full prism-glass rounded-2xl overflow-hidden transition-all duration-150 cursor-pointer flex flex-col ${
        selected
          ? 'ring-2 ring-indigo-500 shadow-lg -translate-y-0.5'
          : 'hover:-translate-y-0.5 hover:shadow-md'
      }`}
    >
      <ItemThumbnail
        thumbnailBase64={report.thumbnailBase64}
        title={report.title}
        category={report.category}
        type={report.type}
        className="w-full h-40 shrink-0"
      />

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${statusMeta.color}`}>
              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{statusMeta.label}</span>
            </span>
            <span className="text-slate-500 font-mono-tabular truncate">
              {formatRelativeDate(createdMs)}
            </span>
          </div>

          <h3 className="font-display text-base font-semibold text-slate-900 line-clamp-1">
            {report.title}
          </h3>

          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {report.description}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{report.locationName}</span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 font-mono-tabular">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {new Date(report.eventDateMillis).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span>{report.category}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">
            {isOwn ? 'Your report' : `By ${report.reporterName}`}
          </span>
          {typeof report.latitude === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-700 font-medium">Pinned</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}
