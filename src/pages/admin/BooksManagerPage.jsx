import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BookCopy,
  Edit3,
  ExternalLink,
  Images,
  Loader2,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import BookFormModal from '../../components/admin/BookFormModal';
import { useLanguage } from '../../context/LanguageContext';
import {
  createBook,
  deleteBook,
  getAllBooks,
  isFirebaseConfigured,
  reorderBooks,
  saveBookPrivateAssets,
  updateBook,
} from '../../services/firebase';
import { buildImageKitUrl } from '../../services/imagekit';

export default function BooksManagerPage() {
  const { t, lang } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingBook, setDeletingBook] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | published | draft

  const filteredBooks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return books.filter((b) => {
      if (statusFilter === 'published' && !b.isPublished) return false;
      if (statusFilter === 'draft' && b.isPublished) return false;
      if (!q) return true;
      return (
        b.title?.toLowerCase().includes(q) || b.slug?.toLowerCase().includes(q)
      );
    });
  }, [books, searchTerm, statusFilter]);

  const loadBooks = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await getAllBooks();
      setBooks(list);
    } catch (err) {
      console.error('Failed to load books:', err);
      toast.error(err.message || 'Failed to load books');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingBook(null);
      setModalOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleSaveBook = async (formData) => {
    setSaving(true);
    const {
      uncoloredPdfUrl,
      uncoloredPdfFileId,
      uncoloredPdfName,
      ...bookPublicFields
    } = formData;

    try {
      let savedBookId = editingBook?.id;
      if (editingBook) {
        await updateBook(editingBook.id, {
          ...editingBook,
          ...bookPublicFields,
        });
        toast.success(lang === 'ar' ? 'تم تحديث الكتاب بنجاح' : 'Book updated');
      } else {
        savedBookId = await createBook({
          ...bookPublicFields,
          order: books.length,
        });
        toast.success(lang === 'ar' ? 'تم إنشاء الكتاب بنجاح' : 'Book created');
      }

      if (savedBookId && (uncoloredPdfUrl || editingBook)) {
        await saveBookPrivateAssets(savedBookId, {
          uncoloredPdfUrl,
          uncoloredPdfFileId,
          uncoloredPdfName,
        });
      }

      setModalOpen(false);
      setEditingBook(null);
      await loadBooks();
    } catch (err) {
      console.error('Save book failed:', err);
      if (err.message?.startsWith('SLUG_EXISTS:')) {
        toast.error(
          lang === 'ar'
            ? 'هذا المعرف (Slug) مستخدم بالفعل لكتاب آخر'
            : 'This URL slug is already in use by another book'
        );
      } else {
        toast.error(err.message || 'Failed to save book');
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleBookFlag = async (book, field, onMsg, offMsg) => {
    try {
      const nextVal = !book[field];
      await updateBook(book.id, {
        title: book.title,
        slug: book.slug,
        description: book.description || '',
        price: book.price || '',
        coverUrl: book.coverUrl || '',
        coverFileId: book.coverFileId || '',
        ctaText: book.ctaText || '',
        ctaUrl: book.ctaUrl || '',
        isPublished: field === 'isPublished' ? nextVal : Boolean(book.isPublished),
        showInPromotions: Boolean(book.showInPromotions),
        allowPageNav: field === 'allowPageNav' ? nextVal : Boolean(book.allowPageNav),
        order: Number(book.order) || 0,
        pageCount: Number(book.pageCount) || 0,
        uncoloredPageCount: Number(book.uncoloredPageCount) || 0,
      });
      setBooks((prev) =>
        prev.map((b) => (b.id === book.id ? { ...b, [field]: nextVal } : b))
      );
      toast.success(nextVal ? onMsg : offMsg);
    } catch (err) {
      toast.error(err.message || 'Failed to update setting');
    }
  };

  const handleTogglePublished = (book) =>
    toggleBookFlag(
      book,
      'isPublished',
      lang === 'ar' ? 'تم نشر الكتاب' : 'Book published',
      lang === 'ar' ? 'تم تحويل الكتاب لمسودة' : 'Book unpublished'
    );

  const handleTogglePageNav = (book) =>
    toggleBookFlag(
      book,
      'allowPageNav',
      lang === 'ar'
        ? 'تم تفعيل أزرار الصفحة السابقة والتالية'
        : 'Page navigation buttons enabled',
      lang === 'ar'
        ? 'تم إيقاف أزرار الصفحة السابقة والتالية'
        : 'Page navigation buttons disabled'
    );

  const handleMoveBook = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= books.length) return;

    const reordered = [...books];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setBooks(reordered);

    try {
      await reorderBooks(reordered);
      toast.success(lang === 'ar' ? 'تم تحديث الترتيب' : 'Order updated');
    } catch (err) {
      toast.error(err.message || 'Failed to reorder books');
      loadBooks();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBook) return;
    setDeletingBusy(true);
    try {
      await deleteBook(deletingBook.id);
      toast.success(lang === 'ar' ? 'تم حذف الكتاب وصفحاته' : 'Book deleted');
      setDeletingBook(null);
      await loadBooks();
    } catch (err) {
      console.error('Delete failed:', err);
      toast.error(err.message || 'Failed to delete book');
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.navBooks}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {lang === 'ar'
              ? 'إضافة، تعديل، ترتيب، ونشر كتب التلوين.'
              : 'Create, edit, reorder, and publish your coloring books.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingBook(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>{t.addNewBook}</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <BookCopy className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-600">{t.noBooksYet}</p>
          <button
            type="button"
            onClick={() => {
              setEditingBook(null);
              setModalOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>{t.addNewBook}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Status Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.searchBooksPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pe-3 ps-9 text-xs font-semibold outline-hidden focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', label: t.filterAll },
                { id: 'published', label: t.filterPublished },
                { id: 'draft', label: t.filterDraft },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    statusFilter === pill.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredBooks.map((book) => {
              const idx = books.findIndex((b) => b.id === book.id);
              return (
            <div
              key={book.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3.5 sm:items-center">
                {/* Reorder Controls */}
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveBook(idx, -1)}
                    className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === books.length - 1}
                    onClick={() => handleMoveBook(idx, 1)}
                    className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Cover Thumb */}
                {book.coverUrl ? (
                  <img
                    src={buildImageKitUrl(book.coverUrl, { width: 160, quality: 80 })}
                    alt={book.title}
                    className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-300">
                    <BookCopy className="h-6 w-6" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-slate-900">
                      {book.title}
                    </h2>
                    {book.price && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                        {book.price}
                      </span>
                    )}
                    {book.showInPromotions && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <Sparkles className="h-3 w-3" />
                        <span>{t.featured}</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-slate-500" dir="ltr">
                    /{book.slug} · {t.pagesCount(book.pageCount || 0)}
                    {typeof book.uncoloredPageCount === 'number' &&
                      book.uncoloredPageCount > 0 &&
                      ` · ${t.uncoloredPagesCount(book.uncoloredPageCount)}`}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePublished(book)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    book.isPublished
                      ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {book.isPublished ? t.published : t.draft}
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePageNav(book)}
                  title={t.allowPageNav}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    book.allowPageNav
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'ar'
                      ? book.allowPageNav
                        ? 'التنقل: مفعّل'
                        : 'التنقل: متوقف'
                      : book.allowPageNav
                        ? 'Prev/Next: ON'
                        : 'Prev/Next: OFF'}
                  </span>
                </button>

                <Link
                  to={`/admin/pages?bookId=${book.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Images className="h-3.5 w-3.5 text-amber-500" />
                  <span>{t.managePages}</span>
                </Link>

                <Link
                  to={`/admin/qr?bookId=${book.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <QrCode className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t.qrCodes}</span>
                </Link>

                <Link
                  to={`/view?book=${encodeURIComponent(book.slug)}&page=1`}
                  target="_blank"
                  className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  title={t.viewPublicSite}
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setEditingBook(book);
                    setModalOpen(true);
                  }}
                  className="rounded-xl border border-slate-200 p-1.5 text-indigo-600 hover:bg-indigo-50"
                  title={t.editBook}
                >
                  <Edit3 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setDeletingBook(book)}
                  className="rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  title={t.deleteBook}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
              );
            })}
          </div>
        </div>
      )}

      <BookFormModal
        isOpen={modalOpen}
        initialBook={editingBook}
        saving={saving}
        onClose={() => {
          setModalOpen(false);
          setEditingBook(null);
        }}
        onSubmit={handleSaveBook}
      />

      {/* Delete Confirmation Modal */}
      {deletingBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">{t.deleteBook}</h3>
            <p className="mt-2 text-sm text-slate-600">
              {lang === 'ar'
                ? `هل أنت متأكد من حذف "${deletingBook.title}"؟ سيتم حذف جميع صفحاته أيضاً ولا يمكن التراجع.`
                : `Are you sure you want to delete "${deletingBook.title}" and all of its pages? This action cannot be undone.`}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingBook(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.confirmDelete}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
