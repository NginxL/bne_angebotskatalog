import type { Offer, OfferInput, OfferUpdate } from '../types';
import { fileForm, queryString, request, type Pagination } from './request';

export interface OfferFilter extends Pagination {
  institution_id?: string;
}

export const getOffers = (filter: OfferFilter = {}) => request<Offer[]>(`/offers/${queryString({ ...filter })}`);

export const getOffer = (id: string) => request<Offer>(`/offers/${id}`);

export const createOffer = (body: OfferInput, authToken: string) =>
  request<Offer>('/offers/', { method: 'POST', body: JSON.stringify(body) }, authToken);

export const updateOffer = (id: string, body: OfferUpdate, authToken: string) =>
  request<Offer>(`/offers/${id}`, { method: 'PUT', body: JSON.stringify(body) }, authToken);

export const deleteOffer = (id: string, authToken: string) =>
  request<void>(`/offers/${id}`, { method: 'DELETE' }, authToken);

export const uploadOfferImage = (id: string, file: File, authToken: string) =>
  request<Offer>(`/offers/${id}/image`, { method: 'PUT', body: fileForm(file) }, authToken);

export const deleteOfferImage = (id: string, authToken: string) =>
  request<void>(`/offers/${id}/image`, { method: 'DELETE' }, authToken);
