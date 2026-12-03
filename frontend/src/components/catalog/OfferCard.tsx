import { IconBuildingCommunity, IconClock, IconCoin, IconPhoto } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { OFFER_TYPE_LABELS, type Institution, type Offer } from '../../types';
import { costLabel, durationLabel } from '../../utils/format';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { Tag } from '../common/Tag';
import { SdgBadges } from './SdgBadges';

interface OfferCardProps {
  offer: Offer;
  headingLevel?: 'h2' | 'h3' | 'h4';
  /** Shown with its logo above the name, e.g. in search results. */
  institution?: Pick<Institution, 'name' | 'logo_url'>;
  /** Below the facts, e.g. why a search matched. */
  children?: ReactNode;
}

/** A list of offer cards: columns of the card's width, as many as fit, spread to both edges (one column: centred). */
export const OFFER_GRID = 'grid grid-cols-[repeat(auto-fill,18rem)] justify-center gap-4';

/** A card of fixed width (18rem); the whole card is clickable, the heading's link is stretched over it. */
export const OfferCard = ({ offer, headingLevel: Heading = 'h3', institution, children }: OfferCardProps) => (
  <article className="relative flex w-72 flex-col overflow-hidden rounded-lg border border-[var(--border)] hover:border-[var(--accent)]">
    <ImageWithFallback
      src={offer.image_url}
      alt=""
      fallback={<IconPhoto size={32} stroke={1.5} />}
      className="aspect-video w-full"
    />
    <div className="flex flex-1 flex-col gap-2 p-4">
      <div>
        <Tag>{OFFER_TYPE_LABELS[offer.offer_type]}</Tag>
      </div>
      {institution && (
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <ImageWithFallback
            src={institution.logo_url}
            alt=""
            fallback={<IconBuildingCommunity size={14} stroke={1.5} />}
            className="h-6 w-6 shrink-0 rounded"
          />
          <span className="truncate">{institution.name}</span>
        </div>
      )}
      <Heading className="font-semibold leading-snug text-[var(--text-h)]">
        <Link to={`/angebote/${offer.id}`} className="after:absolute after:inset-0">
          {offer.name}
        </Link>
      </Heading>
      <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1">
          <IconClock size={16} aria-hidden="true" />
          {durationLabel(offer.timeframe_duration_minutes)}
        </span>
        <span className="inline-flex items-center gap-1">
          <IconCoin size={16} aria-hidden="true" />
          {costLabel(offer)}
        </span>
      </p>
      <SdgBadges sdgs={offer.sdgs} compact />
      {children}
    </div>
  </article>
);
