import { IconPhoto } from '@tabler/icons-react';
import { useId, useState, type ChangeEvent } from 'react';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { errorText } from '../common/errorText';

// The backend's limits (app/images.py)
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

interface ImageUploadProps {
  label: string;
  imageUrl: string | null;
  /** Stores the file on the entity's endpoint; the parent shows the new URL. */
  onUpload: (file: File) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  round?: boolean;
}

/** Upload or remove an image of an existing entity; checks type and size before sending. */
export const ImageUpload = ({ label, imageUrl, onUpload, onRemove, round = false }: ImageUploadProps) => {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setError('Nur PNG-, JPEG- und WebP-Bilder sind erlaubt.');
    } else if (file.size > MAX_BYTES) {
      setError('Die Datei ist zu groß (höchstens 5 MB).');
    } else {
      void run(() => onUpload(file));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-[var(--text-h)]">{label}</span>
      <div className="flex flex-wrap items-center gap-4">
        <ImageWithFallback
          src={imageUrl}
          alt={imageUrl ? `${label}: aktuelles Bild` : `${label}: kein Bild`}
          fallback={<IconPhoto size={32} stroke={1.5} />}
          className={`h-24 w-24 shrink-0 ${round ? 'rounded-full' : 'rounded-md'}`}
        />
        <div className="flex flex-col items-start gap-2 text-sm">
          <label htmlFor={inputId} className="cursor-pointer rounded-md border border-[var(--border)] px-3 py-1.5 hover:border-[var(--accent)]">
            {imageUrl ? 'Anderes Bild wählen' : 'Bild wählen'}
          </label>
          <input
            id={inputId}
            type="file"
            accept={TYPES.join(',')}
            onChange={pick}
            disabled={busy}
            className="sr-only"
          />
          {imageUrl && (
            <button
              type="button"
              onClick={() => void run(onRemove)}
              disabled={busy}
              className="text-red-700 underline disabled:opacity-50 dark:text-red-400"
            >
              Bild entfernen
            </button>
          )}
          <span className="text-xs">PNG, JPEG oder WebP, höchstens 5 MB.</span>
        </div>
      </div>
      {busy && <p role="status">Wird gespeichert …</p>}
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};
