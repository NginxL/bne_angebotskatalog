import type { Option } from '../form/Fields';
import { Select, TextField } from '../form/Fields';
import { hasFilters, invalidPrice, type FilterKey, type FilterValues } from '../../utils/offerFilters';

interface OfferFiltersProps {
  values: FilterValues;
  onChange: (key: FilterKey, value: string) => void;
  onReset: () => void;
  institutions: Option<string>[];
  types: Option<string>[];
  locations: Option<string>[];
}

const PRICE_ERROR = 'Bitte einen Betrag angeben, z. B. 5 oder 3,50.';

/** Narrow the search results by institution, type, place and price. */
export const OfferFilters = ({ values, onChange, onReset, institutions, types, locations }: OfferFiltersProps) => {
  const set = (key: FilterKey) => (value: string) => onChange(key, value);
  return (
    <div role="group" aria-label="Filter" className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <Select label="Institution" value={values.institution} onChange={set('institution')} options={institutions} emptyLabel="Alle" />
        </div>
        <Select label="Art" value={values.type} onChange={set('type')} options={types} emptyLabel="Alle" />
        <Select label="Ort" value={values.location} onChange={set('location')} options={locations} emptyLabel="Alle" />
        <TextField
          label="Preis ab (€)"
          inputMode="decimal"
          value={values.priceFrom}
          onChange={set('priceFrom')}
          error={invalidPrice(values.priceFrom) ? PRICE_ERROR : undefined}
        />
        <TextField
          label="Preis bis (€)"
          inputMode="decimal"
          value={values.priceTo}
          onChange={set('priceTo')}
          error={invalidPrice(values.priceTo) ? PRICE_ERROR : undefined}
        />
      </div>
      {hasFilters(values) && (
        <button type="button" onClick={onReset} className="self-start text-sm underline">
          Filter zurücksetzen
        </button>
      )}
    </div>
  );
};
