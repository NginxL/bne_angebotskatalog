import { Link } from 'react-router-dom';
import logo from '../../assets/logo.svg';
import { UserMenu } from '../auth/UserMenu';

export const Header = () => (
  <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--bg)]">
    <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-6 py-4">
      <div className="flex min-w-0 flex-col">
        <Link to="/" className="flex items-center gap-3">
          <img src={logo} alt="" className="h-8 w-8" />
          <span className="text-lg font-semibold tracking-tight text-[var(--text-h)]">BNE Angebotskatalog</span>
        </Link>
        <p className="ml-11 text-xs">Bildung für nachhaltige Entwicklung in Magdeburg.</p>
      </div>
      <UserMenu />
    </div>
  </header>
);
