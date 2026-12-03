import type { Institution, InstitutionInput, InstitutionUpdate } from '../types';
import { fileForm, queryString, request, type Pagination } from './request';

export const getInstitutions = (pagination: Pagination = {}) =>
  request<Institution[]>(`/institutions/${queryString({ ...pagination })}`);

export const getInstitution = (id: string) => request<Institution>(`/institutions/${id}`);

/** Redaktion only. */
export const createInstitution = (body: InstitutionInput, authToken: string) =>
  request<Institution>('/institutions/', { method: 'POST', body: JSON.stringify(body) }, authToken);

export const updateInstitution = (id: string, body: InstitutionUpdate, authToken: string) =>
  request<Institution>(`/institutions/${id}`, { method: 'PUT', body: JSON.stringify(body) }, authToken);

/** Redaktion only; deletes the institution's offers and agents too. */
export const deleteInstitution = (id: string, authToken: string) =>
  request<void>(`/institutions/${id}`, { method: 'DELETE' }, authToken);

/** Redaktion only. */
export const uploadInstitutionLogo = (id: string, file: File, authToken: string) =>
  request<Institution>(`/institutions/${id}/logo`, { method: 'PUT', body: fileForm(file) }, authToken);

export const deleteInstitutionLogo = (id: string, authToken: string) =>
  request<void>(`/institutions/${id}/logo`, { method: 'DELETE' }, authToken);
