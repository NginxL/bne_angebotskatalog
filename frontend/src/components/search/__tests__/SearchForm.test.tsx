import { act, fireEvent, render, screen } from '@testing-library/react';
import { EXAMPLE_INTERVAL_MS, EXAMPLE_QUERIES } from '../examples';
import { SearchForm } from '../SearchForm';

const onSearch = jest.fn();

beforeEach(() => onSearch.mockReset());

afterEach(() => jest.useRealTimers());

const input = () => screen.getByRole('searchbox', { name: 'Angebote suchen' });
const submitButton = () => screen.getByRole('button', { name: 'Suchen' });

test('is one round line with the search button right of it', () => {
  render(<SearchForm initialQuery="" onSearch={onSearch} />);
  expect(input().tagName).toBe('INPUT');
  expect(input()).toHaveClass('rounded-l-full');
  expect(submitButton()).toHaveClass('rounded-r-full');
  expect(input().nextElementSibling).toBe(submitButton());
});

test('starts with the given query and submits the trimmed text', () => {
  render(<SearchForm initialQuery="Kino" onSearch={onSearch} />);
  expect(input()).toHaveValue('Kino');

  fireEvent.change(input(), { target: { value: '  Ausflug mit der Klasse  ' } });
  fireEvent.click(submitButton());

  expect(onSearch).toHaveBeenCalledWith('Ausflug mit der Klasse');
});

test('Enter submits', () => {
  render(<SearchForm initialQuery="Zoo" onSearch={onSearch} />);
  fireEvent.submit(screen.getByRole('search'));
  expect(onSearch).toHaveBeenCalledWith('Zoo');
});

test('cannot submit blank text', () => {
  render(<SearchForm initialQuery="" onSearch={onSearch} />);
  expect(submitButton()).toBeDisabled();

  fireEvent.change(input(), { target: { value: '   ' } });
  expect(submitButton()).toBeDisabled();
  fireEvent.submit(screen.getByRole('search'));
  expect(onSearch).not.toHaveBeenCalled();
});

test('the placeholder cycles through the examples', () => {
  jest.useFakeTimers();
  const { unmount } = render(<SearchForm initialQuery="" onSearch={onSearch} />);
  const seen = [input().getAttribute('placeholder')];
  for (let step = 0; step < EXAMPLE_QUERIES.length; step += 1) {
    act(() => jest.advanceTimersByTime(EXAMPLE_INTERVAL_MS));
    seen.push(input().getAttribute('placeholder'));
  }

  expect(seen).toEqual([...EXAMPLE_QUERIES, EXAMPLE_QUERIES[0]]);
  unmount();
  expect(jest.getTimerCount()).toBe(0);
});

test('limits the text to what the backend accepts', () => {
  render(<SearchForm initialQuery="" onSearch={onSearch} />);
  expect(input()).toHaveAttribute('maxLength', '1000');
});
