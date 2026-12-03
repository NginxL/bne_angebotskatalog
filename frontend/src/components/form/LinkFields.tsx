import { LINK_TYPE_LABELS, LINK_TYPES, type LinkType } from '../../types';
import { FieldSet, Select, TextField, type FieldSetVariant } from './Fields';
import type { LinkValues } from './values';

interface LinkFieldsProps {
  value: LinkValues;
  onChange: (value: LinkValues) => void;
  error?: string;
  variant?: FieldSetVariant;
}

const OPTIONS = LINK_TYPES.map((type) => ({ value: type, label: LINK_TYPE_LABELS[type] }));

/** An optional link: an empty address means none. */
export const LinkFields = ({ value, onChange, error, variant }: LinkFieldsProps) => (
  <FieldSet legend="Link" variant={variant}>
    <div className="grid grid-cols-[8rem_1fr] gap-2">
      <Select
        label="Art"
        hideLabel
        value={value.link_type}
        options={OPTIONS}
        onChange={(type) => onChange({ ...value, link_type: type as LinkType })}
      />
      <TextField
        label="Adresse"
        hideLabel
        type="url"
        inputMode="url"
        placeholder="https://…"
        value={value.value}
        onChange={(text) => onChange({ ...value, value: text })}
        error={error}
        hint="Leer lassen, wenn es keinen Link gibt."
      />
    </div>
  </FieldSet>
);
