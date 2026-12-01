import { BookOpen, ExternalLink, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buildImageKitUrl } from '../services/imagekit';
import { useLanguage } from '../context/LanguageContext';

/**
 * Cross-promotion grid/carousel displaying other published coloring books
 * with cover image, title, description, page count, and customizable CTA button.
 */
export default function DiscoverMoreBooks({ books = [], loading = false }) {
  const { t } = useLanguage();

  if (!loading && books.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 sm:mt-14">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            <Sparkles className="h-3.5 w-3.5 text-orange-500" />
            <span>{t.discoverMoreBooks}</span>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">{t.discoverMoreSubtitle}</p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-72 rounded-3xl border border-amber-100 bg-white p-4 shadow-sm"
            >
              <div className="h-40 w-full rounded-2xl skeleton-shimmer" />
              <div className="mt-3 h-5 w-2/3 rounded-lg skeleton-shimmer" />
              <div className="mt-2 h-4 w-full rounded-lg skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : (
        <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
          {books.map((book) => {
            const coverSrc = buildImageKitUrl(book.coverUrl, {
              width: 600,
              quality: 80,
              format: 'auto',
            });
            const hasExternalCta = Boolean(book.ctaUrl);
            const ctaLabel = book.ctaText || (hasExternalCta ? t.defaultCta : t.browseBook);

            return (
              <article
                key={book.id}
                className="group flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border-2 border-amber-100 bg-white shadow-md shadow-orange-100/40 transition hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-lg sm:w-auto sm:max-w-none"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-amber-50 to-orange-100">
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={book.title}
                      draggable={false}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-orange-300">
                      <BookOpen className="h-12 w-12" />
                    </div>
                  )}

                  {typeof book.pageCount === 'number' && book.pageCount > 0 && (
                    <span className="absolute bottom-2.5 start-2.5 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      {t.pagesCount(book.pageCount)}
                    </span>
                  )}
                  {book.price && (
                    <span className="absolute top-2.5 end-2.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm">
                      {book.price}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h3 className="line-clamp-1 text-base font-extrabold text-slate-800">
                    {book.title}
                  </h3>
                  {book.description && (
                    <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
                      {book.description}
                    </p>
                  )}

                  <div className="mt-4 flex items-center gap-2">
                    {hasExternalCta ? (
                      <a
                        href={book.ctaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-orange-600 hover:to-rose-600"
                      >
                        <span>{ctaLabel}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <Link
                        to={`/view?book=${encodeURIComponent(book.slug)}&page=1`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-orange-600 hover:to-rose-600"
                      >
                        <span>{ctaLabel}</span>
                      </Link>
                    )}

                    <Link
                      to={`/view?book=${encodeURIComponent(book.slug)}&page=1`}
                      className="inline-flex items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                    >
                      <BookOpen className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
