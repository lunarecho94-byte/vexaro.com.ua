import Link from 'next/link';

interface LinkCloudProps {
  title: string;
  links: { href: string; label: string; count?: number }[];
}

/** A plain list of crawlable links (brands, categories). */
export function LinkCloud({ title, links }: LinkCloudProps) {
  if (links.length === 0) return null;
  return (
    <nav className="mt-8" aria-label={title}>
      <h2 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors"
            >
              {l.label}
              {typeof l.count === 'number' && <span className="text-muted font-normal">{l.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
