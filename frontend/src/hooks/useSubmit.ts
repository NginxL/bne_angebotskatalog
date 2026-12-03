import { useState } from 'react';
import { errorText } from '../components/common/errorText';

/**
 * State of a form's submit: whether the user tried (show field errors from then on),
 * whether it is saving, and why the backend refused.
 */
export const useSubmit = () => {
  const [state, setState] = useState<{ attempted: boolean; saving: boolean; error: string | null }>({
    attempted: false,
    saving: false,
    error: null,
  });

  /** Run `save` if the form is valid; `save` navigates away on success. */
  const submit = async (valid: boolean, save: () => Promise<unknown>) => {
    if (!valid) {
      setState({ attempted: true, saving: false, error: null });
      return;
    }
    setState({ attempted: true, saving: true, error: null });
    try {
      await save();
    } catch (error) {
      setState({ attempted: true, saving: false, error: errorText(error) });
    }
  };

  return { ...state, submit };
};
