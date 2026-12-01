import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Palette, QrCode, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import LanguageToggle from '../../components/LanguageToggle';
import SetupNotice from '../../components/SetupNotice';
import { useLanguage } from '../../context/LanguageContext';
import { getPublishedBooks, isFirebaseConfigured } from '../../services/firebase';
import { buildImageKitUrl } from '../../services/imagekit';

export default function CatalogHomePage() {
  const { t } = useLanguage();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredBooks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title?.toLowerCase().includes(q) ||
        b.description?.toLowerCase().includes(q)
    );
  }, [books, searchTerm]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isFirebaseConfigured) {
        if (active) setLoading(false);
        return;
      }
      try {
        const list = await getPublishedBooks();
        if (active) setBooks(list);
      } catch (err) {
        console.error('Failed to load published books:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF7EC] via-[#FFFBF5] to-[#FFF2E2]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-sm">
              <Palette className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
                {t.appTitle}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">{t.appSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              <span>{t.adminPanel}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        <SetupNotice />

        {/* Hero Card */}
        <section className="relative overflow-hidden rounded-3xl border-2 border-amber-200/80 bg-gradient-to-br from-orange-500 via-rose-500 to-amber-500 p-6 text-white shadow-xl shadow-orange-200/60 sm:p-10">
          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3.5 py-1 text-xs font-bold backdrop-blur-xs">
              <QrCode className="h-4 w-4" />
              <span>{t.appSubtitle}</span>
            </div>
            <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl">
              {t.heroTitle}
            </h2>
            <p className="text-sm leading-relaxed text-white/90 sm:text-base">
              {t.heroSubtitle}
            </p>
          </div>
          <div className="pointer-events-none absolute -end-10 -bottom-10 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
        </section>

        {/* Published Books Grid */}
        <section className="mt-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl font-extrabold text-slate-900">
              {t.publishedBooksTitle}
            </h3>
            {books.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t.searchBooksPlaceholder}
                  className="w-full rounded-2xl border border-amber-200 bg-white py-2 pe-3.5 ps-10 text-xs font-semibold text-slate-800 shadow-2xs outline-hidden focus:border-orange-400"
                />
              </div>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-3xl border border-amber-100 bg-white p-4 shadow-sm"
                >
                  <div className="h-48 w-full rounded-2xl skeleton-shimmer" />
                  <div className="mt-3 h-5 w-2/3 rounded-lg skeleton-shimmer" />
                  <div className="mt-2 h-4 w-full rounded-lg skeleton-shimmer" />
                </div>
              ))}
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-amber-200 bg-white/80 p-12 text-center">
              <BookOpen className="mx-auto h-10 w-10 text-amber-400" />
              <p className="mt-3 text-sm font-bold text-slate-600">{t.noBooksYet}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBooks.map((book) => {
                const coverSrc = buildImageKitUrl(book.coverUrl, {
                  width: 650,
                  quality: 85,
                  format: 'auto',
                });

                return (
                  <article
                    key={book.id}
                    className="group flex flex-col overflow-hidden rounded-3xl border-2 border-amber-100 bg-white shadow-md shadow-orange-100/50 transition hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-xl"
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
                          <BookOpen className="h-14 w-14" />
                        </div>
                      )}
                      {typeof book.pageCount === 'number' && (
                        <span className="absolute bottom-3 start-3 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-bold text-white backdrop-blur-xs">
                          {t.pagesCount(book.pageCount)}
                        </span>
                      )}
                      {book.price && (
                        <span className="absolute top-3 end-3 rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white shadow-sm">
                          {book.price}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h4 className="text-lg font-extrabold text-slate-900">
                        {book.title}
                      </h4>
                      {book.description && (
                        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
                          {book.description}
                        </p>
                      )}

                      <div className="mt-5 flex items-center gap-2">
                        <Link
                          to={`/view?book=${encodeURIComponent(book.slug)}&page=1`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:from-orange-600 hover:to-rose-600"
                        >
                          <BookOpen className="h-4 w-4" />
                          <span>{t.startColoring}</span>
                        </Link>

                        {book.ctaUrl && (
                          <a
                            href={book.ctaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                          >
                            <span>{book.ctaText || t.defaultCta}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
