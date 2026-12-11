import React, { useEffect, useState } from 'react';
import { ImagePlus, Lock, MapPin, Trash2, X } from 'lucide-react';
import { compressImageToBase64, formatBase64ImageSrc } from '../lib/imageUtils';
import {
  REPORT_CATEGORIES,
  RULES_LIMITS,
  type ItemReport,
  type ReportType,
} from '../types/findquest';
import { getPrivateReportSecret, type ReportFormPayload } from '../services/findquestService';
import { LeafletMap } from './LeafletMap';

interface ReportModalProps {
  open: boolean;
  uid: string;
  editingReport?: ItemReport | null;
  onClose: () => void;
  onSubmit: (payload: ReportFormPayload, editingReport?: ItemReport | null) => Promise<void>;
}

function toDateInputValue(millis: number): string {
  const d = new Date(millis);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function ReportModal({
  open,
  uid,
  editingReport,
  onClose,
  onSubmit,
}: ReportModalProps) {
  const [type, setType] = useState<ReportType>('LOST');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(REPORT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [eventDate, setEventDate] = useState(toDateInputValue(Date.now()));
  const [identifyingCharacteristics, setIdentifyingCharacteristics] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [thumbnailBase64, setThumbnailBase64] = useState<string | undefined>(undefined);
  const [privateSecret, setPrivateSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingReport) {
      setType(editingReport.type);
      setTitle(editingReport.title);
      setCategory(editingReport.category);
      setDescription(editingReport.description);
      setLocationName(editingReport.locationName);
      setEventDate(toDateInputValue(editingReport.eventDateMillis));
      setIdentifyingCharacteristics(editingReport.identifyingCharacteristics);
      if (
        typeof editingReport.latitude === 'number' &&
        typeof editingReport.longitude === 'number'
      ) {
        setCoords({ lat: editingReport.latitude, lng: editingReport.longitude });
        setShowMapPicker(true);
      } else {
        setCoords(null);
        setShowMapPicker(false);
      }
      setThumbnailBase64(editingReport.thumbnailBase64);
      getPrivateReportSecret(uid, editingReport.id)
        .then((s) => setPrivateSecret(s))
        .catch(() => setPrivateSecret(''));
    } else {
      setType('LOST');
      setTitle('');
      setCategory(REPORT_CATEGORIES[0]);
      setDescription('');
      setLocationName('');
      setEventDate(toDateInputValue(Date.now()));
      setIdentifyingCharacteristics('');
      setCoords(null);
      setShowMapPicker(false);
      setThumbnailBase64(undefined);
      setPrivateSecret('');
    }
  }, [open, editingReport, uid]);

  if (!open) return null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageToBase64(file);
      setThumbnailBase64(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < RULES_LIMITS.titleMin) {
      setError('Title must be at least 2 characters.');
      return;
    }
    if (description.trim().length < RULES_LIMITS.descriptionMin) {
      setError('Description must be at least 5 characters.');
      return;
    }
    if (locationName.trim().length < RULES_LIMITS.locationNameMin) {
      setError('Location name must be at least 2 characters.');
      return;
    }
    if (identifyingCharacteristics.trim().length < RULES_LIMITS.identifyingMin) {
      setError('Identifying characteristics must be at least 2 characters.');
      return;
    }

    const parsedDate = new Date(`${eventDate}T12:00:00`).getTime();
    const eventDateMillis = Number.isNaN(parsedDate) ? Date.now() : parsedDate;

    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          title,
          category,
          description,
          locationName,
          latitude: coords?.lat,
          longitude: coords?.lng,
          eventDateMillis,
          identifyingCharacteristics,
          thumbnailBase64,
          privateSecret,
        },
        editingReport,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewSrc = formatBase64ImageSrc(thumbnailBase64);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="prism-glass-strong prism-ring-border rounded-3xl max-w-2xl w-full my-8 p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="report-modal-title" className="font-display text-2xl font-bold text-slate-900">
              {editingReport ? 'Edit Item Report' : 'Report Lost or Found Item'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Synced immediately across the FindQuest Web &amp; Android community map.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white/80 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!editingReport && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setType('LOST')}
                className={`py-2.5 px-4 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  type === 'LOST'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                I Lost an Item
              </button>
              <button
                type="button"
                onClick={() => setType('FOUND')}
                className={`py-2.5 px-4 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  type === 'FOUND'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                I Found an Item
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Item Title ({title.length}/{RULES_LIMITS.titleMax})
              </span>
              <input
                type="text"
                required
                minLength={RULES_LIMITS.titleMin}
                maxLength={RULES_LIMITS.titleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Silver AirPods Pro Case"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              Description ({description.length}/{RULES_LIMITS.descriptionMax})
            </span>
            <textarea
              required
              rows={3}
              minLength={RULES_LIMITS.descriptionMin}
              maxLength={RULES_LIMITS.descriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe appearance, brand, condition, and where it was last seen or picked up..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">
              Identifying Characteristics ({identifyingCharacteristics.length}/{RULES_LIMITS.identifyingMax})
            </span>
            <input
              type="text"
              required
              minLength={RULES_LIMITS.identifyingMin}
              maxLength={RULES_LIMITS.identifyingMax}
              value={identifyingCharacteristics}
              onChange={(e) => setIdentifyingCharacteristics(e.target.value)}
              placeholder="e.g., Blue silicone sleeve, small scratch on corner, keychain ring"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Location Name ({locationName.length}/{RULES_LIMITS.locationNameMax})
              </span>
              <input
                type="text"
                required
                minLength={RULES_LIMITS.locationNameMin}
                maxLength={RULES_LIMITS.locationNameMax}
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g., Central Library 2nd Floor"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Date Lost / Found</span>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Map Pin (optional, boosts Smart Match accuracy)
              </span>
              <div className="flex items-center gap-2">
                {coords && (
                  <button
                    type="button"
                    onClick={() => setCoords(null)}
                    className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                  >
                    Clear pin
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMapPicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{showMapPicker ? 'Hide Map Picker' : 'Pin on Leaflet Map'}</span>
                </button>
              </div>
            </div>

            {coords && (
              <p className="text-xs font-mono-tabular text-slate-600">
                Pinned coordinates: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </p>
            )}

            {showMapPicker && (
              <div className="space-y-1.5">
                <LeafletMap
                  pickerMode
                  pickedCoords={coords}
                  onPickCoords={(lat, lng) => setCoords({ lat, lng })}
                  className="w-full h-56"
                />
                <p className="text-[11px] text-slate-500">
                  Click anywhere on the map or drag the pin to set exact coordinates.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                Photo Thumbnail (optional)
              </span>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-xs font-semibold text-slate-700 hover:text-indigo-700 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>{compressing ? 'Compressing...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
                {previewSrc && (
                  <button
                    type="button"
                    onClick={() => setThumbnailBase64('')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {previewSrc && (
                <img
                  src={previewSrc}
                  alt="Report preview"
                  referrerPolicy="no-referrer"
                  className="w-28 h-20 object-cover rounded-xl border border-slate-200"
                />
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="w-3.5 h-3.5 text-indigo-600" />
                <span>Private Verification Clue (owner-only)</span>
              </span>
              <input
                type="text"
                maxLength={RULES_LIMITS.privateSecretMax}
                value={privateSecret}
                onChange={(e) => setPrivateSecret(e.target.value)}
                placeholder="Hidden detail only you see when reviewing claims"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-[11px] text-slate-500 block">
                Stored isolated in your private record to verify claimants safely.
              </span>
            </label>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200/70">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || compressing}
              className="prism-cta px-6 py-2.5 rounded-xl text-sm font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Saving...'
                : editingReport
                  ? 'Save Changes'
                  : 'Publish Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
