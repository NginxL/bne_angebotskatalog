import type { ReactNode } from 'react';
import { ApiError } from '../../api/request';
import { useAsync } from '../../hooks/useAsync';
import { Page } from '../layout/Page';
import { Loading } from '../loading/Loading';
import { ErrorMessage } from './ErrorMessage';
import { errorText } from './errorText';
import { NotFound } from './NotFound';

interface LoadedProps<T> {
  /** Memoized (`useCallback`); key the component by what it loads. */
  load: () => Promise<T>;
  /** Message of the 404 page. */
  notFound: string;
  /** Title of the error box for other failures. */
  errorTitle: string;
  children: (data: T) => ReactNode;
  /** Inside a page (e.g. a settings tab): spinner and errors without a page of their own. */
  inline?: boolean;
}

/** A whole page while loading or when loading failed; the children once the data is there. */
export const Loaded = <T,>({ load, notFound, errorTitle, children, inline = false }: LoadedProps<T>) => {
  const { data, error, failed } = useAsync(load);
  const notFoundError = failed && error instanceof ApiError && error.status === 404;

  if (inline) {
    if (failed) return <ErrorMessage title={errorTitle} message={notFoundError ? notFound : errorText(error)} />;
    if (data === undefined) return <Loading />;
    return children(data);
  }
  if (failed) {
    if (notFoundError) return <NotFound message={notFound} />;
    return (
      <Page title="BNE Angebotskatalog">
        <ErrorMessage title={errorTitle} message={errorText(error)} />
      </Page>
    );
  }
  if (data === undefined) {
    return (
      <Page title="BNE Angebotskatalog">
        <Loading />
      </Page>
    );
  }
  return children(data);
};
