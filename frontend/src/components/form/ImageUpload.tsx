import { IconPencil, IconPhoto, IconTrash } from '@tabler/icons-react';
import { useId, useState, type ChangeEvent, type ReactNode } from 'react';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { errorText } from '../common/errorText';

// The backend's limits (app/images.py)
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const LIMITS = 'PNG, JPEG oder WebP, höchstens 5 MB.';

interface ImageUploadProps {
  /** What the image is ("Logo", "Foto", "Bild"); names the controls. */
  label: string;
  imageUrl: string | null;
  /** Stores the file on the entity's endpoint; the parent shows the new URL. */
  onUpload: (file: File) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  round?: boolean;
  /** Size of the image, as the detail page shows it (default: a small square). */
  previewClassName?: string;
  /** Shown without an image, e.g. the entity's icon (default: a photo icon). */
  fallback?: ReactNode;
}

/**
 * The image as the detail page shows it, with a pencil in the middle that picks a new file and a
 * bin at the bottom right that removes it. Checks type and size before sending.
 */
export const ImageUpload = ({
  label,
  imageUrl,
  onUpload,
  onRemove,
  round = false,
  previewClassName = 'h-24 w-24',
  fallback = <IconPhoto size={32} stroke={1.5} />,
}: ImageUploadProps) => {
  const inputId = useId();
  const limitsId = useId();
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

  const shape = round ? 'rounded-full' : 'rounded-md';
  return (
    <div className="flex flex-col gap-2">
      <div className={`relative shrink-0 ${previewClassName}`}>
        <ImageWithFallback
          src={imageUrl}
          alt={imageUrl ? `${label}: aktuelles Bild` : `${label}: kein Bild`}
          fallback={fallback}
          className={`h-full w-full ${shape}`}
        />
        <input
          id={inputId}
          type="file"
          accept={TYPES.join(',')}
          onChange={pick}
          disabled={busy}
          aria-describedby={limitsId}
          className="peer sr-only"
        />
        <label
          htmlFor={inputId}
          title={LIMITS}
          className={`absolute inset-0 flex cursor-pointer items-center justify-center bg-black/25 text-white transition-colors hover:bg-black/45 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent)] peer-disabled:cursor-wait ${shape}`}
        >
          <span className="rounded-full bg-black/40 p-2">
            <IconPencil size={24} aria-hidden="true" />
          </span>
          <span className="sr-only">{imageUrl ? `${label} ändern` : `${label} hochladen`}</span>
        </label>
        {imageUrl && (
          <button
            type="button"
            onClick={() => void run(onRemove)}
            disabled={busy}
            aria-label={`${label} entfernen`}
            title={`${label} entfernen`}
            className="absolute bottom-1 right-1 rounded-full bg-white/90 p-1.5 text-red-700 shadow hover:bg-white disabled:opacity-50"
          >
            <IconTrash size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <span id={limitsId} className="sr-only">
        {LIMITS}
      </span>
      {busy && <p role="status">Wird gespeichert …</p>}
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};
