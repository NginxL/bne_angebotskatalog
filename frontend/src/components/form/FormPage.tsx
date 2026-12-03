import type { ReactNode } from 'react';
import { Page } from '../layout/Page';

/** A page around a form; its title ("Neues Angebot") names the window and, for screen readers, the page. */
export const FormPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <Page title={`${title} – BNE Angebotskatalog`}>
    <h1 className="sr-only">{title}</h1>
    {children}
  </Page>
);
