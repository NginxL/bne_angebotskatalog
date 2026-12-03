import type { Sdg } from '../../types';
import { SdgIcon } from './SdgIcon';

// The size of a goal's icon on detail pages and on cards
const SDG_TILE = 'h-28 w-28 rounded text-2xl';
const SDG_COMPACT = 'h-8 w-8 rounded-sm text-xs';

/** The goals as icons, sorted, named by their German titles in the alt text; `compact` for cards. */
export const SdgBadges = ({ sdgs, compact = false }: { sdgs: Sdg[]; compact?: boolean }) => {
  if (sdgs.length === 0) return null;
  return (
    <ul aria-label="Nachhaltigkeitsziele" className={`flex flex-wrap ${compact ? 'gap-1' : 'gap-4'}`}>
      {[...sdgs].sort((a, b) => a - b).map((sdg) => (
        <li key={sdg}>
          <SdgIcon sdg={sdg} className={compact ? SDG_COMPACT : SDG_TILE} />
        </li>
      ))}
    </ul>
  );
};
