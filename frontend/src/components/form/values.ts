// Form state is strings (what inputs hold); these turn it into request bodies and back.
import type { Address, AddressInput, Link, LinkInput, LinkType } from '../../types';

export type Errors<K extends string> = Partial<Record<K, string>>;

export const REQUIRED = 'Bitte ausfüllen.';

/** Trimmed text, or null when empty. */
export const optionalText = (value: string): string | null => value.trim() || null;

/** A whole number written as digits, or null. */
export const parseInteger = (value: string): number | null => {
  const text = value.trim();
  return /^\d{1,9}$/.test(text) ? Number(text) : null;
};

/** An amount like "3,50" or "3.5", or null. */
export const parseAmount = (value: string): number | null => {
  const text = value.trim().replace(',', '.');
  return /^\d{1,7}(\.\d{1,2})?$/.test(text) ? Number(text) : null;
};

/** "3,50" for 3.5; '' for null. */
export const amountText = (amount: number | null): string =>
  amount === null ? '' : amount.toFixed(2).replace('.', ',');

export interface AddressValues {
  address_recipient: string;
  address_recipient_addition: string;
  address_street: string;
  address_city: string;
  address_zip_code: string;
  address_accessible: boolean;
}

export const addressValues = (address: Address | null): AddressValues => ({
  address_recipient: address?.address_recipient ?? '',
  address_recipient_addition: address?.address_recipient_addition ?? '',
  address_street: address?.address_street ?? '',
  address_city: address?.address_city ?? 'Magdeburg',
  address_zip_code: address?.address_zip_code ?? '',
  address_accessible: address?.address_accessible ?? false,
});

export const addressInput = (values: AddressValues): AddressInput => ({
  address_recipient: optionalText(values.address_recipient),
  address_recipient_addition: optionalText(values.address_recipient_addition),
  address_street: values.address_street.trim(),
  address_city: values.address_city.trim(),
  address_zip_code: values.address_zip_code.trim(),
  address_accessible: values.address_accessible,
});

export type AddressErrors = Errors<'address_street' | 'address_city' | 'address_zip_code'>;

export const validateAddress = (values: AddressValues): AddressErrors => {
  const errors: AddressErrors = {};
  if (!values.address_street.trim()) errors.address_street = REQUIRED;
  if (!values.address_city.trim()) errors.address_city = REQUIRED;
  if (!/^\d{5}$/.test(values.address_zip_code.trim())) errors.address_zip_code = 'Bitte eine fünfstellige Postleitzahl angeben.';
  return errors;
};

export interface LinkValues {
  link_type: LinkType;
  value: string;
}

export const linkValues = (link: Link | null): LinkValues => ({
  link_type: link?.link_type ?? 'website',
  value: link?.value ?? '',
});

/** null when the address is empty: the form then has no link. */
export const linkInput = (values: LinkValues): LinkInput | null => {
  const value = values.value.trim();
  return value ? { link_type: values.link_type, value } : null;
};

export const validateLink = (values: LinkValues): string | undefined => {
  const value = values.value.trim();
  return value && !/^https?:\/\/\S+$/i.test(value) ? 'Bitte eine vollständige Adresse mit https:// angeben.' : undefined;
};

/** True if any error is set. */
export const hasErrors = (...groups: object[]): boolean =>
  groups.some((errors) => Object.values(errors).some(Boolean));
