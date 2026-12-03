import { Checkbox, FieldSet, TextField } from './Fields';
import type { AddressErrors, AddressValues } from './values';

interface AddressFieldsProps {
  legend?: string;
  value: AddressValues;
  onChange: (value: AddressValues) => void;
  errors?: AddressErrors;
}

export const AddressFields = ({ legend = 'Adresse', value, onChange, errors = {} }: AddressFieldsProps) => {
  const set = <K extends keyof AddressValues>(key: K) => (next: AddressValues[K]) => onChange({ ...value, [key]: next });
  return (
    <FieldSet legend={legend}>
      <TextField label="Empfänger" value={value.address_recipient} onChange={set('address_recipient')} />
      <TextField
        label="Adresszusatz"
        value={value.address_recipient_addition}
        onChange={set('address_recipient_addition')}
      />
      <TextField
        label="Straße und Hausnummer"
        required
        value={value.address_street}
        onChange={set('address_street')}
        error={errors.address_street}
        autoComplete="street-address"
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <TextField
          label="Postleitzahl"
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
          required
          value={value.address_city}
          onChange={set('address_city')}
          error={errors.address_city}
          autoComplete="address-level2"
        />
      </div>
      <Checkbox label="Barrierefrei zugänglich" checked={value.address_accessible} onChange={set('address_accessible')} />
    </FieldSet>
  );
};
