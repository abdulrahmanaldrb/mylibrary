import { useEffect, useState } from 'react';
import {
  BookCopy,
  Eye,
  Images,
  Plus,
  QrCode,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getAllBooks, isFirebaseConfigured } from '../../services/firebase';
import { buildImageKitUrl } from '../../services/imagekit';

export default function AdminDashboardPage() {
  const { t, lang } = useLanguage();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isFirebaseConfigured) {
        if (active) setLoading(false);
        return;
      }
      try {
        const list = await getAllBooks();
        if (active) setBooks(list);
      } catch (err) {
        console.error('Failed to fetch dashboard books:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const totalBooks = books.length;
  const publishedCount = books.filter((b) => b.isPublished).length;
  const featuredCount = books.filter((b) => b.showInPromotions).length;
  const totalPages = books.reduce((sum, b) => sum + (Number(b.pageCount) || 0), 0);

  const stats = [
    {
      label: t.totalBooks,
      value: totalBooks,
      icon: BookCopy,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: t.publishedBooks,
      value: publishedCount,
      icon: Eye,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: t.totalPages,
      value: totalPages,
      icon: Images,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: t.featuredBooks,
      value: featuredCount,
      icon: Sparkles,
      color: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t.navOverview}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {lang === 'ar'
            ? 'ملخص سريع لكتب التلوين والصفحات ورموز QR.'
            : 'Quick overview of your coloring books, artwork pages, and QR codes.'}
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{stat.label}</span>
                <span className={`rounded-xl p-2 ${stat.color}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl">
                {loading ? '—' : stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="mb-4 text-sm font-extrabold text-slate-800">{t.quickActions}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            to="/admin/books?new=1"
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Plus className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t.addNewBook}</p>
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'إنشاء كتاب جديد مع الغلاف' : 'Create a book with cover'}
              </p>
            </div>
          </Link>

          <Link
            to="/admin/pages"
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-amber-300 hover:bg-amber-50/40"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white">
              <UploadCloud className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t.uploadPages}</p>
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'رفع جماعي لصفحات التلوين' : 'Bulk upload artwork pages'}
              </p>
            </div>
          </Link>

          <Link
            to="/admin/qr"
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/40"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t.generateQrCodes}</p>
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'تصدير رموز QR جاهزة للطباعة' : 'Export print-ready QR ZIP'}
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* Recent Books */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800">{t.recentBooks}</h2>
          <Link
            to="/admin/books"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
          >
            {t.navBooks}
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : books.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">{t.noBooksYet}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {books.slice(0, 5).map((book) => (
              <div
                key={book.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  {book.coverUrl ? (
                    <img
                      src={buildImageKitUrl(book.coverUrl, { width: 120, quality: 75 })}
                      alt={book.title}
                      className="h-11 w-11 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                      <BookCopy className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-bold text-slate-900">{book.title}</p>
                    <p className="text-xs text-slate-500">
                      /{book.slug} · {t.pagesCount(book.pageCount || 0)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      book.isPublished
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {book.isPublished ? t.published : t.draft}
                  </span>
                  <Link
                    to={`/admin/pages?bookId=${book.id}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t.managePages}
                  </Link>
                  <Link
                    to={`/admin/qr?bookId=${book.id}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t.qrCodes}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
