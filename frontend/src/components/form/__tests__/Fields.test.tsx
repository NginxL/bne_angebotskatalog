import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { Checkbox, CheckboxGroup, FieldSet, Select, TextArea, TextField } from '../Fields';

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

test('CheckboxGroup keeps the option order and shows an error', () => {
  const Group = () => {
    const [values, setValues] = useState<number[]>([3]);
    return (
      <>
        <CheckboxGroup
          legend="Ziele"
          options={[1, 2, 3].map((value) => ({ value, label: `Ziel ${value}` }))}
          values={values}
          onChange={setValues}
          error="Mindestens eins"
        />
        <output>{values.join(',')}</output>
      </>
    );
  };
  render(<Group />);
  const group = screen.getByRole('group', { name: 'Ziele' });
  expect(group).toHaveTextContent('Mindestens eins');

  fireEvent.click(within(group).getByRole('checkbox', { name: 'Ziel 1' }));
  expect(screen.getByRole('status')).toHaveTextContent('1,3');
  fireEvent.click(within(group).getByRole('checkbox', { name: 'Ziel 3' }));
  expect(screen.getByRole('status')).toHaveTextContent('1');
});

test('FieldSet', () => {
  render(
    <FieldSet legend="Kosten">
      <p>Inhalt</p>
    </FieldSet>,
  );
  expect(screen.getByRole('group', { name: 'Kosten' })).toHaveTextContent('Inhalt');
});
