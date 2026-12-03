import { act, fireEvent, render, screen } from '@testing-library/react';
import { EXAMPLE_INTERVAL_MS, EXAMPLE_QUERIES, EXAMPLE_TYPING_MS } from '../examples';
import { SearchForm } from '../SearchForm';

const onSearch = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  onSearch.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const input = () => screen.getByRole('searchbox', { name: 'Angebote suchen' });
const submitButton = () => screen.getByRole('button', { name: 'Suchen' });

const typeOut = (example: string) => {
  for (let index = 0; index < example.length; index += 1) {
    act(() => jest.advanceTimersByTime(EXAMPLE_TYPING_MS));
  }
};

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

test('types the example into the placeholder one character at a time', () => {
  const { unmount } = render(<SearchForm initialQuery="" onSearch={onSearch} />);
  expect(input()).toHaveAttribute('placeholder', '');

  act(() => jest.advanceTimersByTime(EXAMPLE_TYPING_MS));
  expect(input()).toHaveAttribute('placeholder', EXAMPLE_QUERIES[0].slice(0, 1));
  act(() => jest.advanceTimersByTime(EXAMPLE_TYPING_MS));
  expect(input()).toHaveAttribute('placeholder', EXAMPLE_QUERIES[0].slice(0, 2));

  unmount();
  expect(jest.getTimerCount()).toBe(0);
});

test('starts with the first example, then picks a random one after each has been typed and paused', () => {
  // Math.random() values that pick these indices; the repeated 3 shows that the same pick is typed again.
  const picks = [3, 3, EXAMPLE_QUERIES.length - 1, 0];
  const random = jest.spyOn(Math, 'random');
  for (const pick of picks) random.mockReturnValueOnce((pick + 0.5) / EXAMPLE_QUERIES.length);
  const { unmount } = render(<SearchForm initialQuery="" onSearch={onSearch} />);

  for (const [step, index] of [0, ...picks].entries()) {
    if (step > 0) act(() => jest.advanceTimersByTime(EXAMPLE_INTERVAL_MS));
    const example = EXAMPLE_QUERIES[index];
    expect(input()).toHaveAttribute('placeholder', '');
    typeOut(example);
    expect(input()).toHaveAttribute('placeholder', example);
  }
  expect(random).toHaveBeenCalledTimes(picks.length);

  unmount();
  expect(jest.getTimerCount()).toBe(0);
});

test('limits the text to what the backend accepts', () => {
  render(<SearchForm initialQuery="" onSearch={onSearch} />);
  expect(input()).toHaveAttribute('maxLength', '1000');
});
