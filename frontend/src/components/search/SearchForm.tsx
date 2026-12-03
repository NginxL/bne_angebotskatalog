import { IconSearch } from '@tabler/icons-react';
import { useEffect, useState, type FormEvent } from 'react';
import { EXAMPLE_INTERVAL_MS, EXAMPLE_QUERIES, EXAMPLE_TYPING_MS } from './examples';

// The backend accepts 1–1000 characters after trimming
const MAX_LENGTH = 1000;

interface SearchFormProps {
  initialQuery: string;
  onSearch: (query: string) => void;
}

/** One-line free-text search; the placeholder types out the first example, then random ones. Key it by the query to reset it. */
export const SearchForm = ({ initialQuery, onSearch }: SearchFormProps) => {
  const [draft, setDraft] = useState(initialQuery);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [typedLength, setTypedLength] = useState(0);
  const query = draft.trim();
  const example = EXAMPLE_QUERIES[exampleIndex];

  useEffect(() => {
    if (typedLength < example.length) {
      const timer = setTimeout(() => setTypedLength((length) => length + 1), EXAMPLE_TYPING_MS);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      setExampleIndex(Math.floor(Math.random() * EXAMPLE_QUERIES.length));
      setTypedLength(0);
    }, EXAMPLE_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [example, typedLength]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (query) onSearch(query);
  };

  return (
    <form role="search" onSubmit={submit} className="flex w-full">
      <input
        type="search"
        aria-label="Angebote suchen"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={MAX_LENGTH}
        placeholder={example.slice(0, typedLength)}
        className="min-w-0 flex-1 rounded-l-full border border-r-0 border-[var(--border)] bg-transparent py-3 pl-6 pr-4 text-[var(--text-h)] focus:border-[var(--accent)] focus:outline-none"
      />
      <button
        type="submit"
        aria-label="Suchen"
        disabled={!query}
        className="inline-flex items-center justify-center rounded-r-full border border-[var(--accent)] bg-[var(--accent)] pl-5 pr-6 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-h)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <IconSearch size={20} aria-hidden="true" />
      </button>
    </form>
  );
};
