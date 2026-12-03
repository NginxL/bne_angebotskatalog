import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { ChoicePicker } from '../ChoicePicker';

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
];
const NOUN = { one: 'Buchstabe', many: 'Buchstaben' };
const labelOf = (value: string) => OPTIONS.find((option) => option.value === value)?.label ?? value.toUpperCase();

interface PickerProps {
  initial?: string[];
  custom?: boolean;
  tile?: boolean;
}

const Picker = ({ initial = [], custom = false, tile = false }: PickerProps) => {
  const [values, setValues] = useState<string[]>(initial);
  return (
    <>
      <ChoicePicker
        noun={NOUN}
        options={OPTIONS}
        values={values}
        onChange={setValues}
        labelOf={labelOf}
        tile={tile ? (value) => <span>Kachel {value}</span> : undefined}
        optionIcon={tile ? (value) => <span aria-hidden="true">[{value}]</span> : undefined}
        custom={custom ? { label: 'Anderer Buchstabe', maxLength: 3, add: (text) => setValues([...values, text]) } : undefined}
      />
      <output>{values.join(',')}</output>
      <button type="button">Außerhalb</button>
    </>
  );
};

const toggle = () => screen.getByRole('button', { name: 'Buchstabe hinzufügen' });
const options = () => screen.queryByRole('list', { name: 'Weitere Buchstaben' });
const chosen = () =>
  within(screen.getByRole('list', { name: 'Gewählte Buchstaben' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
    .filter(Boolean);

test('chips in option order, own entries last, each removable', () => {
  render(<Picker initial={['x', 'c', 'a']} />);
  expect(chosen()).toEqual(['Alpha', 'Gamma', 'X']);
  fireEvent.click(screen.getByRole('button', { name: 'Gamma entfernen' }));
  expect(screen.getByRole('status')).toHaveTextContent(/^x,a$/);
});

test('the "+" lists the other options; choosing one adds it in order and closes the list', () => {
  render(<Picker initial={['c', 'x']} />);
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle());
  expect(toggle()).toHaveAttribute('aria-expanded', 'true');
  const list = within(options()!);
  expect(list.getAllByRole('button').map((button) => button.textContent)).toEqual(['Alpha', 'Beta']);
  expect(list.getAllByRole('button')[0]).toHaveFocus();

  fireEvent.click(list.getByRole('button', { name: 'Beta' }));
  expect(screen.getByRole('status')).toHaveTextContent(/^b,c,x$/);
  expect(options()).not.toBeInTheDocument();
  expect(toggle()).toHaveFocus();
});

test('Escape, a second click and a click outside close the list; clicks inside keep it', () => {
  render(<Picker />);
  fireEvent.click(toggle());
  fireEvent.keyDown(options()!, { key: 'Escape' });
  expect(options()).not.toBeInTheDocument();
  expect(toggle()).toHaveFocus();

  fireEvent.keyDown(toggle(), { key: 'Escape' });
  fireEvent.click(toggle());
  fireEvent.keyDown(options()!, { key: 'ArrowDown' });
  fireEvent.mouseDown(options()!);
  expect(options()).toBeInTheDocument();
  fireEvent.click(toggle());
  expect(options()).not.toBeInTheDocument();

  fireEvent.click(toggle());
  fireEvent.mouseDown(screen.getByRole('button', { name: 'Außerhalb' }));
  expect(options()).not.toBeInTheDocument();
});

test('with every option chosen and no own entries there is no "+"', () => {
  render(<Picker initial={['a', 'b', 'c']} />);
  expect(screen.queryByRole('button', { name: 'Buchstabe hinzufügen' })).not.toBeInTheDocument();
});

test('an own entry is added with Enter or the button; blank text adds nothing', () => {
  render(<Picker custom />);
  fireEvent.click(toggle());
  const input = screen.getByRole('textbox', { name: 'Anderer Buchstabe' });
  expect(input).toHaveAttribute('maxLength', '3');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('button', { name: 'Hinzufügen' })).toBeDisabled();
  fireEvent.change(input, { target: { value: '  ' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'a' });
  expect(options()).toBeInTheDocument();

  fireEvent.change(input, { target: { value: ' x ' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('status')).toHaveTextContent(/^x$/);
  expect(options()).not.toBeInTheDocument();

  fireEvent.click(toggle());
  fireEvent.change(screen.getByRole('textbox', { name: 'Anderer Buchstabe' }), { target: { value: 'y' } });
  fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
  expect(screen.getByRole('status')).toHaveTextContent(/^x,y$/);
});

test('with every option chosen, the "+" still offers an own entry, focused', () => {
  render(<Picker initial={['a', 'b', 'c']} custom />);
  fireEvent.click(toggle());
  expect(options()).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Anderer Buchstabe' })).toHaveFocus();
});

test('tiles show each chosen value large, and options with their icon', () => {
  render(<Picker initial={['b']} tile />);
  expect(screen.getByText('Kachel b')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Beta entfernen' }));
  expect(screen.queryByText('Kachel b')).not.toBeInTheDocument();
  fireEvent.click(toggle());
  expect(within(options()!).getByRole('button', { name: 'Alpha' })).toHaveTextContent('[a]Alpha');
});
