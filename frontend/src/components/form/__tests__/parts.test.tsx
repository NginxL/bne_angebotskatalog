import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ApiError } from '../../../api/request';
import { renderWithProviders, session } from '../../../test/utils';
import { AddressFields } from '../AddressFields';
import { ConfirmDialog } from '../ConfirmDialog';
import { DeleteButton } from '../DeleteButton';
import { FormErrors } from '../FormErrors';
import { ImageUpload } from '../ImageUpload';
import { LinkFields } from '../LinkFields';
import { addressValues, linkValues, type AddressValues, type LinkValues } from '../values';

describe('AddressFields', () => {
  const Form = ({ errors }: { errors?: object }) => {
    const [value, setValue] = useState<AddressValues>(addressValues(null));
    return (
      <>
        <AddressFields value={value} onChange={setValue} errors={errors} />
        <output>{JSON.stringify(value)}</output>
      </>
    );
  };

  test('edits every field', () => {
    render(<Form />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Empfänger' }), { target: { value: 'Verein' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Adresszusatz' }), { target: { value: 'Hof' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Straße und Hausnummer' }), { target: { value: 'Weg 1' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Postleitzahl' }), { target: { value: '39104' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Ort' }), { target: { value: 'Halle' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Barrierefrei zugänglich' }));

    expect(JSON.parse(screen.getByRole('status').textContent!)).toEqual({
      address_recipient: 'Verein',
      address_recipient_addition: 'Hof',
      address_street: 'Weg 1',
      address_city: 'Halle',
      address_zip_code: '39104',
      address_accessible: true,
    });
    expect(screen.getByRole('group', { name: 'Adresse' })).toBeInTheDocument();
  });

  test('shows errors at their fields', () => {
    render(<Form errors={{ address_street: 'Bitte ausfüllen.', address_zip_code: 'PLZ falsch' }} />);
    expect(screen.getByRole('textbox', { name: 'Straße und Hausnummer' })).toHaveAccessibleDescription('Bitte ausfüllen.');
    expect(screen.getByRole('textbox', { name: 'Postleitzahl' })).toHaveAccessibleDescription('PLZ falsch');
    expect(screen.getByRole('textbox', { name: 'Ort' })).not.toHaveAttribute('aria-invalid');
  });
});

test('LinkFields edits type and address', () => {
  const Form = () => {
    const [value, setValue] = useState<LinkValues>(linkValues(null));
    return (
      <>
        <LinkFields value={value} onChange={setValue} error="Falsch" />
        <output>{JSON.stringify(value)}</output>
      </>
    );
  };
  render(<Form />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Art' }), { target: { value: 'instagram' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Adresse' }), { target: { value: 'https://i.example/a' } });
  expect(JSON.parse(screen.getByRole('status').textContent!)).toEqual({ link_type: 'instagram', value: 'https://i.example/a' });
  expect(screen.getByRole('textbox', { name: 'Adresse' })).toHaveAccessibleDescription(
    'Leer lassen, wenn es keinen Link gibt. Falsch',
  );
});

describe('FormErrors', () => {
  test('nothing without errors', () => {
    const { container } = render(<FormErrors invalid={false} submitError={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('invalid fields', () => {
    render(<FormErrors invalid submitError={null} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte die markierten Felder prüfen.');
  });

  test('a backend error wins', () => {
    render(<FormErrors invalid submitError="E-Mail schon vergeben" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Speichern fehlgeschlagen.E-Mail schon vergeben');
  });
});

describe('ConfirmDialog', () => {
  const props = { title: 'Löschen?', confirmLabel: 'Löschen', onConfirm: jest.fn(), onCancel: jest.fn() };

  beforeEach(() => jest.clearAllMocks());

  test('closed, it renders nothing', () => {
    const { container } = render(<ConfirmDialog {...props} open={false}>Text</ConfirmDialog>);
    expect(container).toBeEmptyDOMElement();
  });

  test('open, it focuses "Abbrechen" and answers both buttons and Escape', () => {
    render(<ConfirmDialog {...props} open>Wirklich?</ConfirmDialog>);
    const dialog = screen.getByRole('alertdialog', { name: 'Löschen?' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent('Wirklich?');
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(props.onCancel).toHaveBeenCalledTimes(2);
  });

  test('busy, it disables the buttons and ignores Escape; it shows an error', () => {
    render(
      <ConfirmDialog {...props} open busy error="Kaputt">
        Text
      </ConfirmDialog>,
    );
    expect(screen.getByRole('button', { name: 'Löschen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(props.onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Kaputt');
  });
});

test('DeleteButton: cancelling after a failure starts over without the error', async () => {
  const run = jest.fn().mockRejectedValue(new ApiError(500, 'Error'));
  renderWithProviders(
    <Routes>
      <Route path="/" element={<DeleteButton label="Weg" question="Wirklich?" run={run} redirectTo="/ziel" />} />
    </Routes>,
    { preloadedState: { auth: { config: null, session: session() } } },
  );

  fireEvent.click(screen.getByRole('button', { name: 'Weg' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Weg' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Weg' }));
  expect(within(screen.getByRole('alertdialog')).queryByRole('alert')).not.toBeInTheDocument();
  expect(run).toHaveBeenCalledWith('access-token');
});

describe('ImageUpload', () => {
  const png = (size = 10) => new File([new Uint8Array(size)], 'bild.png', { type: 'image/png' });
  const pick = (file: File) =>
    fireEvent.change(screen.getByLabelText(/^(Logo|Foto) (hochladen|ändern)$/), { target: { files: [file] } });

  test('without an image: a placeholder and no remove button', () => {
    render(<ImageUpload label="Logo" imageUrl={null} onUpload={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByRole('img', { name: 'Logo: kein Bild' })).toBeInTheDocument();
    const input = screen.getByLabelText('Logo hochladen');
    expect(input).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp');
    expect(input).toHaveAccessibleDescription('PNG, JPEG oder WebP, höchstens 5 MB.');
    expect(screen.queryByRole('button', { name: 'Logo entfernen' })).not.toBeInTheDocument();
  });

  test('uploads a valid file and is busy meanwhile', async () => {
    let finish!: () => void;
    const onUpload = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<ImageUpload label="Foto" imageUrl="/public/a.png" onUpload={onUpload} onRemove={jest.fn()} round />);
    expect(screen.getByRole('img', { name: 'Foto: aktuelles Bild' })).toHaveClass('rounded-full');

    const file = png();
    pick(file);

    expect(onUpload).toHaveBeenCalledWith(file);
    expect(screen.getByRole('status')).toHaveTextContent('Wird gespeichert');
    expect(screen.getByLabelText('Foto ändern')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Foto entfernen' })).toBeDisabled();
    await act(async () => finish());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test.each([
    ['a wrong type', new File(['gif'], 'a.gif', { type: 'image/gif' }), 'Nur PNG-, JPEG- und WebP-Bilder sind erlaubt.'],
    ['a too large file', png(5 * 1024 * 1024 + 1), 'Die Datei ist zu groß (höchstens 5 MB).'],
  ])('rejects %s before sending', (_name, file, message) => {
    const onUpload = jest.fn();
    render(<ImageUpload label="Logo" imageUrl={null} onUpload={onUpload} onRemove={jest.fn()} />);
    pick(file);
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(onUpload).not.toHaveBeenCalled();
  });

  test('a cancelled file dialog does nothing', () => {
    const onUpload = jest.fn();
    render(<ImageUpload label="Logo" imageUrl={null} onUpload={onUpload} onRemove={jest.fn()} />);
    fireEvent.change(screen.getByLabelText('Logo hochladen'), { target: { files: [] } });
    expect(onUpload).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('shows a failed upload in German', async () => {
    const onUpload = jest.fn().mockRejectedValue(new ApiError(415, 'Unsupported', 'Only PNG, JPEG and WebP images are allowed'));
    render(<ImageUpload label="Logo" imageUrl={null} onUpload={onUpload} onRemove={jest.fn()} />);
    pick(png());
    expect(await screen.findByRole('alert')).toHaveTextContent('Nur PNG-, JPEG- und WebP-Bilder sind erlaubt.');
  });

  test('shows the fallback it gets', () => {
    render(<ImageUpload label="Logo" imageUrl={null} fallback="F" onUpload={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByRole('img', { name: 'Logo: kein Bild' })).toHaveTextContent('F');
  });

  test('removes the image', async () => {
    const onRemove = jest.fn().mockResolvedValue(undefined);
    render(<ImageUpload label="Logo" imageUrl="/public/a.png" onUpload={jest.fn()} onRemove={onRemove} />);
    expect(screen.getByLabelText('Logo ändern')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Logo entfernen' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Logo entfernen' })).toBeEnabled());
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
