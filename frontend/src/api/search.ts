import type { SearchResponse } from '../types';
import { request } from './request';

/** Offers matching a free-text query, best first (POST /api/search/). */
export const searchCatalog = (query: string) =>
  request<SearchResponse>('/search/', { method: 'POST', body: JSON.stringify({ query }) });
