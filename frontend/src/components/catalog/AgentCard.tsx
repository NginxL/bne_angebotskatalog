import { IconMail, IconPhone, IconUser } from '@tabler/icons-react';
import type { Agent, AgentPublic } from '../../types';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { LinkAnchor } from './LinkAnchor';

interface AgentCardProps {
  /** With `phone` only for editors of the agent's institution. */
  agent: Agent | AgentPublic;
  headingLevel?: 'h2' | 'h3';
}

export const AgentCard = ({ agent, headingLevel: Heading = 'h3' }: AgentCardProps) => {
  const name = `${agent.first_name} ${agent.last_name}`;
  const phone = 'phone' in agent ? agent.phone : null;
  return (
    <article className="flex items-start gap-3 rounded-lg border border-[var(--border)] p-4">
      <ImageWithFallback
        src={agent.image_url}
        alt={`Foto von ${name}`}
        fallback={<IconUser size={28} stroke={1.5} />}
        className="h-16 w-16 shrink-0 rounded-full"
      />
      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <Heading className="text-base font-semibold text-[var(--text-h)]">{name}</Heading>
        <span className="inline-flex items-center gap-1 break-all">
          <IconMail size={16} aria-hidden="true" className="shrink-0" />
          <a href={`mailto:${agent.email}`} className="text-[var(--accent)] underline">
            {agent.email}
          </a>
        </span>
        {phone && (
          <span className="inline-flex items-center gap-1">
            <IconPhone size={16} aria-hidden="true" className="shrink-0" />
            <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="text-[var(--accent)] underline">
              {phone}
            </a>
          </span>
        )}
        {agent.link && <LinkAnchor link={agent.link} />}
      </div>
    </article>
  );
};
