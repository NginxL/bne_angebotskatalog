import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { getInstitution } from '../api/institutions';
import { RequireAuth } from '../components/auth/RequireAuth';
import { Forbidden } from '../components/common/Forbidden';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { FormPage } from '../components/form/FormPage';
import { InstitutionForm } from '../components/form/InstitutionForm';
import type { Session } from '../store/slices/authSlice';
import { canEditInstitution, isRedaktion } from '../utils/permissions';
import { routeId } from '../utils/routeId';

/** `/institutions/new`: redaktion only. */
export const InstitutionCreatePage = () => (
  <RequireAuth allowed={isRedaktion}>
    {(session) => (
      <FormPage title="Neue Institution">
        <InstitutionForm institution={null} session={session} />
      </FormPage>
    )}
  </RequireAuth>
);

/** `/institutions/:id/edit`: redaktion, or an agent of the institution. */
export const InstitutionEditPage = () => {
  const id = routeId(useParams().id);
  if (id === null) return <NotFound message="Diese Institution gibt es nicht." />;
  return <RequireAuth>{(session) => <InstitutionEditLoader key={id} id={id} session={session} />}</RequireAuth>;
};

const InstitutionEditLoader = ({ id, session }: { id: string; session: Session }) => {
  const load = useCallback(() => getInstitution(id), [id]);
  if (!canEditInstitution(session.user, id)) return <Forbidden />;
  return (
    <Loaded load={load} notFound="Diese Institution gibt es nicht." errorTitle="Die Institution konnte nicht geladen werden.">
      {(institution) => (
        <FormPage title="Institution bearbeiten">
          <InstitutionForm institution={institution} session={session} />
        </FormPage>
      )}
    </Loaded>
  );
};
