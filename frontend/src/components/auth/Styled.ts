import styled from "styled-components";

export const HeaderButton = styled.button`
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: transparent;
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 14px;
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;

  &:hover {
    color: var(--text-h);
    border-color: var(--text-h);
  }

  &:focus-visible {
    outline: 2px solid var(--text-h);
    outline-offset: 2px;
  }
`;
