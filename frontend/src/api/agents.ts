import type { Agent, AgentInput, AgentPublic, AgentUpdate } from '../types';
import { fileForm, queryString, request, type Pagination } from './request';

export interface AgentFilter extends Pagination {
  institution_id?: string;
}

// Reads are public. With the token of an editor of the agent's institution the
// backend adds the phone number (`Agent`), otherwise it answers `AgentPublic`.

export const getAgents = (filter: AgentFilter = {}, authToken?: string) =>
  request<(Agent | AgentPublic)[]>(`/agents/${queryString({ ...filter })}`, undefined, authToken);

export const getAgent = (id: string, authToken?: string) =>
  request<Agent | AgentPublic>(`/agents/${id}`, undefined, authToken);

/** Redaktion only. */
export const createAgent = (body: AgentInput, authToken: string) =>
  request<Agent>('/agents/', { method: 'POST', body: JSON.stringify(body) }, authToken);

/** Redaktion, or the agent themself. */
export const updateAgent = (id: string, body: AgentUpdate, authToken: string) =>
  request<Agent>(`/agents/${id}`, { method: 'PUT', body: JSON.stringify(body) }, authToken);

/** Redaktion only. */
export const deleteAgent = (id: string, authToken: string) =>
  request<void>(`/agents/${id}`, { method: 'DELETE' }, authToken);

/** Redaktion, or the agent themself. */
export const uploadAgentImage = (id: string, file: File, authToken: string) =>
  request<Agent>(`/agents/${id}/image`, { method: 'PUT', body: fileForm(file) }, authToken);

export const deleteAgentImage = (id: string, authToken: string) =>
  request<void>(`/agents/${id}/image`, { method: 'DELETE' }, authToken);
