import { IconWheelchair, IconWheelchairOff } from '@tabler/icons-react';
import type { Address } from '../../types';

export const AddressBlock = ({ address }: { address: Address }) => (
  <address className="not-italic">
    {address.address_recipient && <div>{address.address_recipient}</div>}
    {address.address_recipient_addition && <div>{address.address_recipient_addition}</div>}
    <div>{address.address_street}</div>
    <div>
      {address.address_zip_code} {address.address_city}
    </div>
    <div className="mt-1 flex items-center gap-1 text-sm">
      {address.address_accessible ? (
        <>
          <IconWheelchair size={16} aria-hidden="true" />
          Barrierefrei zugänglich
        </>
      ) : (
        <>
          <IconWheelchairOff size={16} aria-hidden="true" />
          Nicht barrierefrei zugänglich
        </>
      )}
    </div>
  </address>
);
