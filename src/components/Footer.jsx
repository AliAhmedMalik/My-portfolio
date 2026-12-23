import { fullName, profile } from '../data/profile';
import { useScroll } from '../hooks/useLenis';

export default function Footer() {
  const { scrollTo } = useScroll();
  return (
    <footer className="border-t border-line">
      <div className="container-page flex flex-col gap-3 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} {fullName} · {profile.location}
        </p>
        <button type="button" onClick={() => scrollTo(0)} className="w-fit hover:text-ink">
          Back to top ↑
        </button>
      </div>
    </footer>
  );
}
