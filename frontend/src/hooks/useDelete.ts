import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorText } from '../components/common/errorText';
import { authSelector } from '../store';
import { useAppSelector } from './redux';

/**
 * Delete with the session's token, then go to `redirectTo`.
 * Without a session nothing happens: delete buttons only show for logged-in editors.
 */
export const useDelete = (run: (authToken: string) => Promise<unknown>, redirectTo: string) => {
  const token = useAppSelector(authSelector).session?.token;
  const navigate = useNavigate();
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });

  const remove = async () => {
    if (!token) return;
    setState({ busy: true, error: null });
    try {
      await run(token);
      navigate(redirectTo);
    } catch (error) {
      setState({ busy: false, error: errorText(error) });
    }
  };
  const reset = () => setState({ busy: false, error: null });

  return { ...state, remove, reset };
};
