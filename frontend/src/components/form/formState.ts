/** History state a form sets when it opens the next page. */
export interface FormState {
  /** The create form opened the edit form of the new row. */
  created?: boolean;
  /** The form saved its changes and stayed (its `savedTo`). */
  saved?: boolean;
}

/** The flags of a location's state (anything else counts as unset). */
export const formState = (state: unknown): Required<FormState> => {
  const flags = (state ?? {}) as FormState;
  return { created: flags.created === true, saved: flags.saved === true };
};
