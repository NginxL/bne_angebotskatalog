import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { getInstitution } from '../api/institutions';
import { getOffer } from '../api/offers';
import { RequireAuth } from '../components/auth/RequireAuth';
import { Forbidden } from '../components/common/Forbidden';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { FormPage } from '../components/form/FormPage';
import { OfferForm } from '../components/form/OfferForm';
import type { Session } from '../store/slices/authSlice';
import { canEditInstitution } from '../utils/permissions';
import { routeId } from '../utils/routeId';

/** `/institutions/:id/offers/new`: redaktion, or an agent of the institution. */
export const OfferCreatePage = () => {
  const institutionId = routeId(useParams().id);
  if (institutionId === null) return <NotFound message="Diese Institution gibt es nicht." />;
  return (
    <RequireAuth allowed={(me) => canEditInstitution(me, institutionId)}>
      {(session) => <OfferCreateLoader key={institutionId} institutionId={institutionId} session={session} />}
    </RequireAuth>
  );
};

const OfferCreateLoader = ({ institutionId, session }: { institutionId: string; session: Session }) => {
  const load = useCallback(() => getInstitution(institutionId), [institutionId]);
  return (
    <Loaded load={load} notFound="Diese Institution gibt es nicht." errorTitle="Die Institution konnte nicht geladen werden.">
      {(institution) => (
        <FormPage title="Neues Angebot">
          <OfferForm offer={null} institution={institution} session={session} />
        </FormPage>
      )}
    </Loaded>
  );
};

/** `/offers/:id/edit`: redaktion, or an agent of the offer's institution. */
export const OfferEditPage = () => {
  const id = routeId(useParams().id);
  if (id === null) return <NotFound message="Dieses Angebot gibt es nicht." />;
  return <RequireAuth>{(session) => <OfferEditLoader key={id} id={id} session={session} />}</RequireAuth>;
};

const OfferEditLoader = ({ id, session }: { id: string; session: Session }) => {
  const load = useCallback(
    async () => {
      const offer = await getOffer(id);
      return { offer, institution: await getInstitution(offer.institution_id) };
    },
    [id],
  );
  return (
    <Loaded load={load} notFound="Dieses Angebot gibt es nicht." errorTitle="Das Angebot konnte nicht geladen werden.">
      {({ offer, institution }) =>
        canEditInstitution(session.user, offer.institution_id) ? (
          <FormPage title="Angebot bearbeiten">
            <OfferForm offer={offer} institution={institution} session={session} />
          </FormPage>
        ) : (
          <Forbidden />
        )
      }
    </Loaded>
  );
};
