import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '../../../test/utils';
import { FormActions } from '../FormActions';
import { FormFooter } from '../FormFooter';
import { FormNotices } from '../FormNotices';
import { FormPage } from '../FormPage';
import { FormRow } from '../FormRow';
import { formState } from '../formState';

describe('formState', () => {
  test.each([
    [null, { created: false, saved: false }],
    ['text', { created: false, saved: false }],
    [{ created: true }, { created: true, saved: false }],
    [{ saved: true }, { created: false, saved: true }],
    [{ created: 'yes', saved: 1 }, { created: false, saved: false }],
  ])('%j', (state, expected) => {
    expect(formState(state)).toEqual(expected);
  });
});

describe('FormNotices', () => {
  const renderWith = (state: unknown) =>
    render(
      <MemoryRouter initialEntries={[{ pathname: '/', state }]}>
        <FormNotices created="Angelegt." />
      </MemoryRouter>,
    );

  test('says nothing without a flag', () => {
    renderWith(null);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('confirms a creation', () => {
    renderWith({ created: true });
    expect(screen.getByRole('status')).toHaveTextContent('Angelegt.');
  });

  test('confirms saved changes', () => {
    renderWith({ saved: true });
    expect(screen.getByRole('status')).toHaveTextContent('Die Änderungen sind gespeichert.');
  });
});

test('FormPage sets the title and names the page for screen readers', () => {
  renderWithProviders(
    <FormPage title="Neues Angebot">
      <form aria-label="Formular" />
    </FormPage>,
  );
  expect(document.title).toBe('Neues Angebot – BNE Angebotskatalog');
  // The form explains itself; the heading is only for screen readers
  expect(screen.getByRole('heading', { level: 1, name: 'Neues Angebot' })).toHaveClass('sr-only');
  expect(screen.getByRole('form', { name: 'Formular' })).toBeInTheDocument();
});

test('FormRow shows its title next to the fields', () => {
  render(
    <FormRow title="Dauer">
      <input aria-label="Minuten" />
    </FormRow>,
  );
  expect(screen.getByText('Dauer')).toHaveTextContent(/^Dauer$/);
  expect(screen.getByRole('textbox', { name: 'Minuten' })).toBeInTheDocument();
});

test('FormActions puts further actions first and the main button last', () => {
  renderWithProviders(
    <FormActions saving={false} cancelTo="/offers" submitLabel="Speichern">
      <button type="button">Löschen</button>
    </FormActions>,
  );
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Löschen', 'Speichern']);
  expect(screen.getByRole('link', { name: 'Abbrechen' })).toHaveAttribute('href', '/offers');
});

describe('FormFooter', () => {
  test('the required note left, the buttons right, no error while all is well', () => {
    renderWithProviders(
      <FormFooter saving={false} cancelTo="/offers" submitLabel="Anlegen" invalid={false} submitError={null}>
        <button type="button">Löschen</button>
      </FormFooter>,
    );
    expect(screen.getByText('Felder mit farbigem Rahmen müssen ausgefüllt werden.')).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Löschen', 'Anlegen']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('shows why saving failed', () => {
    renderWithProviders(<FormFooter saving cancelTo="/" submitLabel="Speichern" invalid submitError={null} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte die markierten Felder prüfen.');
    expect(screen.getByRole('button', { name: 'Wird gespeichert …' })).toBeDisabled();
  });
});
