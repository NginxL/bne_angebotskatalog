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

interface SdgIconProps {
  sdg: Sdg;
  /** Size, corners and the fallback's font size. */
  className: string;
  /** Without alt text, when a text next to it names the goal. */
  decorative?: boolean;
}

/** The official icon of a goal, named by its German title; its number on its colour if the icon doesn't load. */
export const SdgIcon = ({ sdg, className, decorative = false }: SdgIconProps) => (
  <ImageWithFallback
    src={sdgIconUrl(sdg)}
    alt={decorative ? '' : `SDG ${sdg}: ${SDG_LABELS[sdg]}`}
    fallback={
      <span
        className="flex h-full w-full items-center justify-center font-bold text-white"
        style={{ background: SDG_COLORS[sdg] }}
      >
        {sdg}
      </span>
    }
    className={className}
  />
);
