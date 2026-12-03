import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandMastodon,
  IconBrandX,
  IconWorld,
  type Icon,
} from '@tabler/icons-react';
import { LINK_TYPE_LABELS, type Link, type LinkType } from '../../types';

const ICONS: Record<LinkType, Icon> = {
  website: IconWorld,
  instagram: IconBrandInstagram,
  mastodon: IconBrandMastodon,
  facebook: IconBrandFacebook,
  twitter: IconBrandX,
};

const WEB_URL = /^https?:\/\//i;

/** The URL without protocol, "www." and trailing slash. */
const shortUrl = (url: string) => url.replace(WEB_URL, '').replace(/^www\./i, '').replace(/\/$/, '');

/** An external link; values that aren't http(s) URLs are shown as text, never as `href`. */
export const LinkAnchor = ({ link }: { link: Link }) => {
  const LinkIcon = ICONS[link.link_type];
  const isUrl = WEB_URL.test(link.value);
  const text = isUrl ? shortUrl(link.value) : link.value;
  const label = link.link_type === 'website' ? text : `${LINK_TYPE_LABELS[link.link_type]}: ${text}`;
  return (
    <span className="inline-flex items-center gap-1 break-all">
      <LinkIcon size={16} aria-hidden="true" className="shrink-0" />
      {isUrl ? (
        <a href={link.value} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline">
          {label}
        </a>
      ) : (
        label
      )}
    </span>
  );
};
