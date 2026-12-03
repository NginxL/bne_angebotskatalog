const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The id in a route like `/angebote/:id` (lower case), or null if it isn't a UUID. */
export const routeId = (value: string | undefined): string | null =>
  value && UUID.test(value) ? value.toLowerCase() : null;
