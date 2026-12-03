import { useLocation } from 'react-router-dom';

/** Shows the current path and the `created` flag of the history state, for navigation asserts. */
export const LocationProbe = () => {
  const location = useLocation();
  const created = (location.state as { created?: boolean } | null)?.created ? ' (created)' : '';
  return <output aria-label="location">{location.pathname + location.search + created}</output>;
};
