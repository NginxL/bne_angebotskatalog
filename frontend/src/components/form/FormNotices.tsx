import { useLocation } from 'react-router-dom';
import { Notice } from '../common/Notice';
import { formState } from './formState';

interface FormNoticesProps {
  /** Shown after the create form opened this edit form, e.g. that an image can be uploaded now. */
  created: string;
}

/** The success message of the step before: created, or saved and stayed. */
export const FormNotices = ({ created }: FormNoticesProps) => {
  const flags = formState(useLocation().state);
  if (!flags.created && !flags.saved) return null;
  return (
    <div className="mb-6">
      <Notice>{flags.created ? created : 'Die Änderungen sind gespeichert.'}</Notice>
    </div>
  );
};
