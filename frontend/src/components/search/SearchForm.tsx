import { IconSearch } from '@tabler/icons-react';
import { useEffect, useState, type FormEvent } from 'react';
import { EXAMPLE_INTERVAL_MS, EXAMPLE_QUERIES } from './examples';

// The backend accepts 1–1000 characters after trimming
const MAX_LENGTH = 1000;

interface SearchFormProps {
  initialQuery: string;
  onSearch: (query: string) => void;
}

/** One-line free-text search; the placeholder cycles through examples. Key it by the query to reset it. */
export const SearchForm = ({ initialQuery, onSearch }: SearchFormProps) => {
  const [draft, setDraft] = useState(initialQuery);
  const [example, setExample] = useState(0);
  const query = draft.trim();

  useEffect(() => {
    const timer = setInterval(() => setExample((index) => (index + 1) % EXAMPLE_QUERIES.length), EXAMPLE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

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
        placeholder={EXAMPLE_QUERIES[example]}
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
