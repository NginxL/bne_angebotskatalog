import { Checkbox, FieldSet, TextField, type FieldSetVariant } from './Fields';
import type { AddressErrors, AddressValues } from './values';

interface AddressFieldsProps {
  legend?: string;
  value: AddressValues;
  onChange: (value: AddressValues) => void;
  errors?: AddressErrors;
  variant?: FieldSetVariant;
}

/** The address lines in the order the pages show them (`AddressBlock`); the placeholders say what goes where. */
export const AddressFields = ({ legend = 'Adresse', value, onChange, errors = {}, variant }: AddressFieldsProps) => {
  const set = <K extends keyof AddressValues>(key: K) => (next: AddressValues[K]) => onChange({ ...value, [key]: next });
  return (
    <FieldSet legend={legend} variant={variant}>
      <div className="flex flex-col gap-2">
        <TextField
          label="Empfänger"
          hideLabel
          placeholder="Empfänger (optional)"
          value={value.address_recipient}
          onChange={set('address_recipient')}
        />
        <TextField
          label="Adresszusatz"
          hideLabel
          placeholder="Adresszusatz (optional)"
          value={value.address_recipient_addition}
          onChange={set('address_recipient_addition')}
        />
        <TextField
          label="Straße und Hausnummer"
          hideLabel
          placeholder="Straße und Hausnummer"
          required
          value={value.address_street}
          onChange={set('address_street')}
          error={errors.address_street}
          autoComplete="street-address"
        />
        <div className="grid grid-cols-[6rem_1fr] gap-2">
          <TextField
            label="Postleitzahl"
            hideLabel
            placeholder="PLZ"
            required
            value={value.address_zip_code}
            onChange={set('address_zip_code')}
            error={errors.address_zip_code}
            inputMode="numeric"
            maxLength={5}
            autoComplete="postal-code"
          />
          <TextField
            label="Ort"
            hideLabel
            placeholder="Ort"
            required
            value={value.address_city}
            onChange={set('address_city')}
            error={errors.address_city}
            autoComplete="address-level2"
          />
        </div>
      </div>
      <Checkbox label="Barrierefrei zugänglich" checked={value.address_accessible} onChange={set('address_accessible')} />
    </FieldSet>
  );
};
