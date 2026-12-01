import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Home,
  Palette,
  SearchX,
  Share2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import DiscoverMoreBooks from '../../components/DiscoverMoreBooks';
import LanguageToggle from '../../components/LanguageToggle';
import ProtectedArtwork from '../../components/ProtectedArtwork';
import SetupNotice from '../../components/SetupNotice';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  getBookPages,
  getPromotedBooks,
  getPublishedBookBySlug,
  isFirebaseConfigured,
} from '../../services/firebase';

export default function BookViewerPage() {
  const { t, isRtl } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();

  const bookSlug = (params.bookSlug || searchParams.get('book') || '').trim().toLowerCase();
  const rawPage = params.pageNumber || searchParams.get('page') || '1';
  const pageNumber = Number.parseInt(rawPage, 10);

  const [loading, setLoading] = useState(true);
  const [book, setBook] = useState(null);
  const [pages, setPages] = useState([]);
  const [promotedBooks, setPromotedBooks] = useState([]);
  const [promoLoading, setPromoLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadViewerData() {
      if (!isFirebaseConfigured) {
        if (active) {
          setLoading(false);
          setPromoLoading(false);
        }
        return;
      }

      setLoading(true);
      setPromoLoading(true);

      try {
        const fetchedBook = bookSlug ? await getPublishedBookBySlug(bookSlug) : null;
        if (!active) return;

        setBook(fetchedBook);

        if (fetchedBook) {
          const bookPages = await getBookPages(fetchedBook.id);
          if (!active) return;
          setPages(bookPages);
        } else {
          setPages([]);
        }
      } catch (err) {
        console.error('Error loading viewer book/pages:', err);
        if (active) {
          setBook(null);
          setPages([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }

      // Load cross-promotions independently so an error never blocks the main book page
      try {
        const promos = await getPromotedBooks();
        if (active) {
          setPromotedBooks(promos.filter((p) => p.slug !== bookSlug));
        }
      } catch (err) {
        console.error('Error loading promoted books:', err);
      } finally {
        if (active) {
          setPromoLoading(false);
        }
      }
    }

    loadViewerData();
    return () => {
      active = false;
    };
  }, [bookSlug, user?.uid]);

  const currentPageIndex = useMemo(() => {
    if (!Number.isFinite(pageNumber) || pageNumber < 1) return -1;
    return pages.findIndex((p) => Number(p.pageNumber) === pageNumber);
  }, [pages, pageNumber]);

  const currentPage = currentPageIndex >= 0 ? pages[currentPageIndex] : null;
  const prevPage = currentPageIndex > 0 ? pages[currentPageIndex - 1] : null;
  const nextPage =
    currentPageIndex >= 0 && currentPageIndex < pages.length - 1
      ? pages[currentPageIndex + 1]
      : null;

  const totalPagesCount = pages.length || book?.pageCount || 0;

  const goToPage = (targetNum) => {
    if (!book) return;
    if (location.pathname.startsWith('/book/')) {
      navigate(`/book/${encodeURIComponent(book.slug)}/${targetNum}`);
    } else {
      navigate(`/view?book=${encodeURIComponent(book.slug)}&page=${targetNum}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Keyboard arrow navigation when allowed
  useEffect(() => {
    if (!book?.allowPageNav) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        const target = isRtl ? prevPage : nextPage;
        if (target) goToPage(target.pageNumber);
      } else if (e.key === 'ArrowLeft') {
        const target = isRtl ? nextPage : prevPage;
        if (target) goToPage(target.pageNumber);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const handleSharePage = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: book?.title || t.appTitle,
          text: currentPage?.title || book?.title || '',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported -> fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(t.linkCopied);
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF7EC] via-[#FFFBF5] to-[#FFF2E2]">
      {/* Playful Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-2xl px-2 py-1 text-slate-800 transition hover:bg-amber-50"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-sm">
              <Palette className="h-5 w-5" />
            </span>
            <span className="hidden text-sm font-extrabold sm:inline">{t.appTitle}</span>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.backToHome}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
        <SetupNotice />

        {loading ? (
          <div className="space-y-5">
            <div className="rounded-3xl border border-amber-100 bg-white p-5 shadow-sm">
              <div className="h-5 w-32 rounded-lg skeleton-shimmer" />
              <div className="mt-2 h-8 w-64 rounded-xl skeleton-shimmer" />
            </div>
            <div className="h-[460px] w-full rounded-3xl border border-amber-100 bg-white p-4 shadow-sm">
              <div className="h-full w-full rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        ) : book && currentPage ? (
          <>
            {/* Book & Character Header */}
            <section className="mb-5 rounded-3xl border-2 border-amber-200/70 bg-white/95 p-4 shadow-md shadow-orange-100/50 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-extrabold text-orange-700">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{book.title}</span>
                  </div>
                  <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {currentPage.title || `${book.title} — ${t.pageIndicator(currentPage.pageNumber, totalPagesCount)}`}
                  </h1>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-2xl bg-gradient-to-r from-amber-100 to-orange-100 px-4 py-2 text-sm font-extrabold text-orange-900 shadow-2xs">
                    {t.pageIndicator(currentPage.pageNumber, totalPagesCount)}
                  </div>
                  <button
                    type="button"
                    onClick={handleSharePage}
                    title={t.sharePage}
                    aria-label={t.sharePage}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* Protected High-Res Colored Artwork Viewer */}
            <ProtectedArtwork
              key={currentPage.id || currentPage.imageUrl}
              imageUrl={currentPage.imageUrl}
              altText={`${book.title} - ${currentPage.title || currentPage.pageNumber}`}
            />

            {/* Quick Prev / Next Navigation (when enabled by Admin) */}
            {book.allowPageNav && pages.length > 1 && (
              <nav
                aria-label="Page navigation"
                className="mt-5 flex items-center justify-between gap-3 rounded-3xl border border-amber-200/70 bg-white p-3 shadow-sm sm:p-4"
              >
                <button
                  type="button"
                  disabled={!prevPage}
                  onClick={() => prevPage && goToPage(prevPage.pageNumber)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-amber-200 bg-amber-50/70 px-4 py-3 text-sm font-extrabold text-slate-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:min-w-[160px]"
                >
                  <PrevIcon className="h-4 w-4 text-orange-600" />
                  <span>{t.prevPage}</span>
                </button>

                <span className="hidden text-xs font-bold text-slate-500 sm:inline">
                  {t.pageIndicator(currentPage.pageNumber, totalPagesCount)}
                </span>

                <button
                  type="button"
                  disabled={!nextPage}
                  onClick={() => nextPage && goToPage(nextPage.pageNumber)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:from-orange-600 hover:to-rose-600 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:min-w-[160px]"
                >
                  <span>{t.nextPage}</span>
                  <NextIcon className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        ) : (
          /* Graceful Fallback if book or page does not exist */
          <section className="rounded-3xl border-2 border-amber-200/80 bg-white px-6 py-12 text-center shadow-lg shadow-orange-100/50">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-orange-500">
              <SearchX className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-xl font-extrabold text-slate-900 sm:text-2xl">
              {t.notFoundTitle}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              {t.notFoundSubtitle}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:from-orange-600 hover:to-rose-600"
              >
                <BackArrow className="h-4 w-4" />
                <span>{t.goHomeBtn}</span>
              </Link>
              {book && pages.length > 0 && (
                <button
                  type="button"
                  onClick={() => goToPage(pages[0].pageNumber)}
                  className="inline-flex items-center gap-2 rounded-2xl border-2 border-amber-200 bg-amber-50 px-5 py-3 text-sm font-extrabold text-amber-900 transition hover:bg-amber-100"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>{t.startColoring}</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Cross-Promotion Section */}
        <DiscoverMoreBooks books={promotedBooks} loading={promoLoading} />
      </main>
    </div>
  );
}
