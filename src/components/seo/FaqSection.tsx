import { FaqItem, faqJsonLd, jsonLdString } from '@/lib/seo';

interface FaqSectionProps {
  items: FaqItem[];
  title?: string;
  id?: string;
}

/** Visible questions and answers plus FAQPage structured data with the same text. */
export function FaqSection({ items, title = 'Часті питання', id = 'faq' }: FaqSectionProps) {
  if (items.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby={id}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd(items)) }}
      />
      <h2 id={id} className="text-base font-black uppercase tracking-tight text-foreground sm:text-lg mb-4">
        {title}
      </h2>
      <div className="divide-y divide-border rounded-xl border border-border bg-surface">
        {items.map((it) => (
          <details key={it.q} className="group px-4 py-3">
            <summary className="cursor-pointer list-none text-sm font-semibold text-foreground flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">{it.q}</h3>
              <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-muted">{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
