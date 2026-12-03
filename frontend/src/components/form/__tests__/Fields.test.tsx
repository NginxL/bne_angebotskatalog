import { fireEvent, render, screen, within } from '@testing-library/react';
import { Checkbox, FieldSet, Select, TextArea, TextField } from '../Fields';

test('TextField: label, value, change, hint and error', () => {
  const onChange = jest.fn();
  render(<TextField label="Name" required value="Zoo" onChange={onChange} hint="Wie er heißt" error="Zu kurz" />);
  const input = screen.getByRole('textbox', { name: 'Name' });
  expect(input).toHaveValue('Zoo');
  expect(input).toBeRequired();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Wie er heißt Zu kurz');

  fireEvent.change(input, { target: { value: 'Zoo Magdeburg' } });
  expect(onChange).toHaveBeenCalledWith('Zoo Magdeburg');
});

test('TextField without hint and error is valid and undescribed', () => {
  render(<TextField label="E-Mail" type="email" value="" onChange={jest.fn()} readOnly maxLength={10} />);
  const input = screen.getByRole('textbox', { name: 'E-Mail' });
  expect(input).not.toHaveAttribute('aria-invalid');
  expect(input).not.toHaveAttribute('aria-describedby');
  expect(input).toHaveAttribute('readonly');
  expect(input).toHaveAttribute('maxLength', '10');
});

test('TextArea', () => {
  const onChange = jest.fn();
  render(<TextArea label="Beschreibung" value="" onChange={onChange} rows={3} />);
  const area = screen.getByRole('textbox', { name: 'Beschreibung' });
  expect(area).toHaveAttribute('rows', '3');
  fireEvent.change(area, { target: { value: 'Text' } });
  expect(onChange).toHaveBeenCalledWith('Text');
});

test('TextArea has five rows by default', () => {
  render(<TextArea label="Notiz" value="" onChange={jest.fn()} />);
  expect(screen.getByRole('textbox', { name: 'Notiz' })).toHaveAttribute('rows', '5');
});

test('Select with an empty option', () => {
  const onChange = jest.fn();
  render(
    <Select
      label="Art"
      value=""
      emptyLabel="Bitte wählen"
      options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}
      onChange={onChange}
      disabled
    />,
  );
  const select = screen.getByRole('combobox', { name: 'Art' });
  expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['Bitte wählen', 'A', 'B']);
  expect(select).toBeDisabled();
  fireEvent.change(select, { target: { value: 'b' } });
  expect(onChange).toHaveBeenCalledWith('b');
});

test('Select without an empty option', () => {
  render(<Select label="Art" value="a" options={[{ value: 'a', label: 'A' }]} onChange={jest.fn()} />);
  expect(screen.getAllByRole('option')).toHaveLength(1);
});

test('Checkbox', () => {
  const onChange = jest.fn();
  render(<Checkbox label="Barrierefrei" checked={false} onChange={onChange} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Barrierefrei' }));
  expect(onChange).toHaveBeenCalledWith(true);
});

test('FieldSet', () => {
  render(
    <FieldSet legend="Kosten">
      <p>Inhalt</p>
    </FieldSet>,
  );
  expect(screen.getByRole('group', { name: 'Kosten' })).toHaveTextContent('Inhalt');
});

test('a hidden label still names the control', () => {
  render(<TextField label="Zeitlicher Hinweis" hideLabel value="" onChange={() => {}} />);
  expect(screen.getByRole('textbox', { name: 'Zeitlicher Hinweis' })).toBeInTheDocument();
  expect(screen.getByText('Zeitlicher Hinweis')).toHaveClass('sr-only');
});

test.each([
  ['section', 'text-xl'],
  ['small', 'font-semibold'],
  ['hidden', 'sr-only'],
] as const)('FieldSet with the %s legend', (variant, className) => {
  render(
    <FieldSet legend="Adresse" variant={variant}>
      <p>Inhalt</p>
    </FieldSet>,
  );
  expect(screen.getByRole('group', { name: 'Adresse' })).toHaveTextContent('Inhalt');
  expect(screen.getByText('Adresse')).toHaveClass(className);
});

test('a required field is amber while empty, red when invalid, neutral when filled', () => {
  const { rerender } = render(<TextField label="Name" required value=" " onChange={() => {}} />);
  const input = screen.getByRole('textbox', { name: 'Name' });
  expect(input).toHaveClass('border-amber-500');
  rerender(<TextField label="Name" required value=" " onChange={() => {}} error="Bitte ausfüllen." />);
  expect(input).toHaveClass('border-red-600');
  expect(input).not.toHaveClass('border-amber-500');
  rerender(<TextField label="Name" required value="Zoo" onChange={() => {}} />);
  expect(input).toHaveClass('border-[var(--border)]');
  expect(screen.getByText('Name')).not.toHaveTextContent('*');
});

test('placeholders and own control classes', () => {
  render(
    <>
      <TextField label="Name" hideLabel placeholder="Neues Angebot" controlClassName="text-3xl" value="" onChange={() => {}} />
      <TextArea label="Text" placeholder="Worum geht es?" value="" onChange={() => {}} />
      <Select label="Art" required controlClassName="rounded-full" value="" emptyLabel="Art wählen" options={[]} onChange={() => {}} />
    </>,
  );
  const name = screen.getByRole('textbox', { name: 'Name' });
  expect(name).toHaveAttribute('placeholder', 'Neues Angebot');
  expect(name).toHaveClass('text-3xl');
  expect(name).not.toHaveClass('h-11');
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveAttribute('placeholder', 'Worum geht es?');
  const select = screen.getByRole('combobox', { name: 'Art' });
  expect(select).toHaveClass('rounded-full', 'border-amber-500', 'appearance-none');
  expect(select).not.toHaveClass('pr-9');
});
