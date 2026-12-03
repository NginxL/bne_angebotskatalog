import { IconBuildingCommunity } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { INSTITUTION_TYPE_LABELS, type Institution } from '../../types';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { Tag } from '../common/Tag';

interface InstitutionCardProps {
  institution: Institution;
  headingLevel?: 'h2' | 'h3';
  /** Below the description, e.g. why a search matched. */
  children?: ReactNode;
}

export const InstitutionCard = ({ institution, headingLevel: Heading = 'h3', children }: InstitutionCardProps) => (
  <article className="flex flex-col gap-3 rounded-lg border border-[var(--border)] p-4">
    <div className="flex items-start gap-3">
      <ImageWithFallback
        src={institution.logo_url}
        alt=""
        fallback={<IconBuildingCommunity size={28} stroke={1.5} />}
        className="h-14 w-14 shrink-0 rounded-md"
      />
      <div className="min-w-0">
        <Heading className="text-lg font-semibold leading-snug text-[var(--text-h)]">
          <Link to={`/institutionen/${institution.id}`} className="hover:underline">
            {institution.name}
          </Link>
        </Heading>
        <Tag>{INSTITUTION_TYPE_LABELS[institution.institution_type]}</Tag>
      </div>
    </div>
    <p className="line-clamp-3 text-sm">{institution.description}</p>
    {children}
  </article>
);
