import { SDG_LABELS, type Sdg } from '../../types';
import { ImageWithFallback } from '../common/ImageWithFallback';

// The official SDG colours, for the fallback when an icon does not load
const SDG_COLORS: Record<Sdg, string> = {
  1: '#E5243B', 2: '#DDA63A', 3: '#4C9F38', 4: '#C5192D', 5: '#FF3A21', 6: '#26BDE2',
  7: '#FCC30B', 8: '#A21942', 9: '#FD6925', 10: '#DD1367', 11: '#FD9D24', 12: '#BF8B2E',
  13: '#3F7E44', 14: '#0A97D9', 15: '#56C02B', 16: '#00689D', 17: '#19486A',
};

// The official icons, from frontend/public/sdg
const sdgIconUrl = (sdg: Sdg) => `/sdg/sdg-${String(sdg).padStart(2, '0')}.png`;

/** The goals as icons, sorted, named by their German titles in the alt text; `compact` for cards. */
export const SdgBadges = ({ sdgs, compact = false }: { sdgs: Sdg[]; compact?: boolean }) => {
  if (sdgs.length === 0) return null;
  return (
    <ul aria-label="Nachhaltigkeitsziele" className={`flex flex-wrap ${compact ? 'gap-1' : 'gap-4'}`}>
      {[...sdgs].sort((a, b) => a - b).map((sdg) => (
        <li key={sdg}>
          <ImageWithFallback
            src={sdgIconUrl(sdg)}
            alt={`SDG ${sdg}: ${SDG_LABELS[sdg]}`}
            fallback={
              <span
                className="flex h-full w-full items-center justify-center font-bold text-white"
                style={{ background: SDG_COLORS[sdg] }}
              >
                {sdg}
              </span>
            }
            className={compact ? 'h-8 w-8 rounded-sm text-xs' : 'h-28 w-28 rounded text-2xl'}
          />
        </li>
      ))}
    </ul>
  );
};
