import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookCopy,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Hash,
  ImagePlus,
  Images,
  Loader2,
  Palette,
  PenTool,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import UncoloredBookTools from '../../components/admin/UncoloredBookTools';
import { useLanguage } from '../../context/LanguageContext';
import {
  batchCreatePages,
  batchDeletePages,
  deletePage,
  getAllBooks,
  getBookPages,
  isFirebaseConfigured,
  reorderPages,
  savePage,
} from '../../services/firebase';
import {
  buildImageKitFolder,
  buildImageKitUrl,
  uploadToImageKit,
} from '../../services/imagekit';
import {
  extractPageNumberFromFilename,
  titleFromFilename,
} from '../../utils/slugify';

export default function PagesManagerPage() {
  const { t, lang, isRtl } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedBookId = searchParams.get('bookId') || '';
  const [activeTab, setActiveTab] = useState('colored'); // 'colored' | 'uncolored'
  const [books, setBooks] = useState([]);
  const [pages, setPages] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingPages, setLoadingPages] = useState(false);

  // Bulk upload queue
  const [dragActive, setDragActive] = useState(false);
  const [uploadQueue, setUploadQueue] = useState([]);
  const [bulkUploading, setBulkUploading] = useState(false);

  // Single page edit/add modal
  const [pageModalOpen, setPageModalOpen] = useState(false);
  const [editingPage, setEditingPage] = useState(null);
  const [pageForm, setPageForm] = useState({
    pageNumber: 1,
    title: '',
    imageUrl: '',
    imageFileId: '',
  });
  const [singleUploading, setSingleUploading] = useState(false);
  const [savingSingle, setSavingSingle] = useState(false);

  // Page search & bulk selection
  const [pageSearch, setPageSearch] = useState('');
  const [selectedPageIds, setSelectedPageIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const filteredPages = useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) =>
        String(p.pageNumber).includes(q) ||
        (p.title && p.title.toLowerCase().includes(q))
    );
  }, [pages, pageSearch]);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) || null,
    [books, selectedBookId]
  );

  const loadBooksList = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setLoadingBooks(false);
      return;
    }
    try {
      const list = await getAllBooks();
      setBooks(list);
    } catch (err) {
      toast.error(err.message || 'Failed to load books');
    } finally {
      setLoadingBooks(false);
    }
  }, []);

  useEffect(() => {
    loadBooksList();
  }, [loadBooksList]);

  const loadPages = useCallback(
    async (bookId, variant = activeTab) => {
      if (!bookId || !isFirebaseConfigured) {
        setPages([]);
        return;
      }
      setLoadingPages(true);
      try {
        const list = await getBookPages(bookId, variant);
        setPages(list);
        const countField =
          variant === 'uncolored' ? 'uncoloredPageCount' : 'pageCount';
        setBooks((prev) =>
          prev.map((b) =>
            b.id === bookId ? { ...b, [countField]: list.length } : b
          )
        );
      } catch (err) {
        toast.error(err.message || 'Failed to load pages');
      } finally {
        setLoadingPages(false);
      }
    },
    [activeTab]
  );

  useEffect(() => {
    if (selectedBookId) {
      loadPages(selectedBookId, activeTab);
      setSelectedPageIds([]);
      setUploadQueue([]);
    } else {
      setPages([]);
      setUploadQueue([]);
      setSelectedPageIds([]);
    }
  }, [selectedBookId, activeTab, loadPages]);

  const selectBook = (bookId) => {
    if (bookId) {
      setSearchParams({ bookId });
    } else {
      setSearchParams({});
    }
  };

  const handleSelectFiles = (fileList) => {
    const imageFiles = Array.from(fileList || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (imageFiles.length === 0) return;

    const highestExisting = pages.reduce(
      (max, p) => Math.max(max, Number(p.pageNumber) || 0),
      0
    );

    let fallbackCounter = highestExisting + 1;
    const prepared = imageFiles.map((file) => {
      const parsedNum = extractPageNumberFromFilename(file.name);
      return {
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        parsedNum,
        title: titleFromFilename(file.name),
        progress: 0,
        status: 'pending', // pending | uploading | done | error
        error: '',
      };
    });

    // Sort files with extracted numbers numerically first, others alphabetically
    prepared.sort((a, b) => {
      if (a.parsedNum !== null && b.parsedNum !== null) {
        return a.parsedNum - b.parsedNum;
      }
      if (a.parsedNum !== null) return -1;
      if (b.parsedNum !== null) return 1;
      return a.file.name.localeCompare(b.file.name, undefined, { numeric: true });
    });

    const finalized = prepared.map((item) => {
      const assignedNum = item.parsedNum ?? fallbackCounter++;
      if (item.parsedNum !== null) {
        fallbackCounter = Math.max(fallbackCounter, item.parsedNum + 1);
      }
      return {
        ...item,
        pageNumber: assignedNum,
      };
    });

    setUploadQueue((prev) => [...prev, ...finalized]);
  };

  const removeQueueItem = (id) => {
    setUploadQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleStartBulkUpload = async () => {
    if (!selectedBook || uploadQueue.length === 0) return;
    setBulkUploading(true);

    const createdPages = [];
    let errorCount = 0;

    for (const item of uploadQueue) {
      if (item.status === 'done') continue;

      setUploadQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', error: '' } : q))
      );

      try {
        const folderSub = activeTab === 'uncolored' ? 'uncolored-pages' : 'pages';
        const uploaded = await uploadToImageKit({
          file: item.file,
          folder: buildImageKitFolder(selectedBook.slug, folderSub),
          onProgress: (pct) => {
            setUploadQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
            );
          },
        });

        createdPages.push({
          pageNumber: Math.max(1, Math.floor(Number(item.pageNumber) || 1)),
          title: item.title || '',
          imageUrl: uploaded.url,
          imageFileId: uploaded.fileId,
        });

        setUploadQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'done', progress: 100 } : q
          )
        );
      } catch (err) {
        errorCount += 1;
        setUploadQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'error', error: err.message || 'Upload failed' }
              : q
          )
        );
      }
    }

    if (createdPages.length > 0) {
      try {
        await batchCreatePages(selectedBook.id, createdPages, activeTab);
        toast.success(
          lang === 'ar'
            ? `تم رفع وحفظ ${createdPages.length} صفحة بنجاح`
            : `Uploaded and saved ${createdPages.length} pages`
        );
        await loadPages(selectedBook.id, activeTab);
        setUploadQueue((prev) => prev.filter((q) => q.status !== 'done'));
      } catch (err) {
        toast.error(err.message || 'Failed to save uploaded pages to Firestore');
      }
    }

    if (errorCount > 0) {
      toast.error(
        lang === 'ar'
          ? `فشل رفع ${errorCount} ملفات`
          : `${errorCount} file(s) failed to upload`
      );
    }

    setBulkUploading(false);
  };

  const openSingleModal = (page = null) => {
    if (page) {
      setEditingPage(page);
      setPageForm({
        pageNumber: page.pageNumber,
        title: page.title || '',
        imageUrl: page.imageUrl || '',
        imageFileId: page.imageFileId || '',
      });
    } else {
      const nextNum =
        pages.reduce((m, p) => Math.max(m, Number(p.pageNumber) || 0), 0) + 1;
      setEditingPage(null);
      setPageForm({
        pageNumber: nextNum,
        title: '',
        imageUrl: '',
        imageFileId: '',
      });
    }
    setPageModalOpen(true);
  };

  const handleSingleImageUpload = async (file) => {
    if (!file || !selectedBook) return;
    setSingleUploading(true);
    try {
      const folderSub = activeTab === 'uncolored' ? 'uncolored-pages' : 'pages';
      const uploaded = await uploadToImageKit({
        file,
        folder: buildImageKitFolder(selectedBook.slug, folderSub),
      });
      setPageForm((prev) => ({
        ...prev,
        imageUrl: uploaded.url,
        imageFileId: uploaded.fileId,
      }));
      toast.success(lang === 'ar' ? 'تم رفع الصورة' : 'Image uploaded');
    } catch (err) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setSingleUploading(false);
    }
  };

  const handleSaveSinglePage = async (e) => {
    e.preventDefault();
    if (!selectedBook) return;
    const num = Math.floor(Number(pageForm.pageNumber));
    if (!Number.isFinite(num) || num < 1) {
      toast.error(lang === 'ar' ? 'رقم الصفحة يجب أن يكون 1 أو أكبر' : 'Page number must be >= 1');
      return;
    }
    if (!/^https?:\/\/.+/.test(pageForm.imageUrl.trim())) {
      toast.error(lang === 'ar' ? 'يرجى رفع صورة صالحة' : 'Valid image URL is required');
      return;
    }

    setSavingSingle(true);
    try {
      await savePage(
        selectedBook.id,
        {
          pageNumber: num,
          title: pageForm.title,
          imageUrl: pageForm.imageUrl.trim(),
          imageFileId: pageForm.imageFileId,
        },
        editingPage?.id || null,
        activeTab
      );
      toast.success(lang === 'ar' ? 'تم حفظ الصفحة' : 'Page saved');
      setPageModalOpen(false);
      await loadPages(selectedBook.id, activeTab);
    } catch (err) {
      toast.error(err.message || 'Failed to save page');
    } finally {
      setSavingSingle(false);
    }
  };

  const handleMovePage = async (index, direction) => {
    if (!selectedBook) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= pages.length) return;

    const reordered = [...pages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const renumbered = reordered.map((p, i) => ({ ...p, pageNumber: i + 1 }));
    setPages(renumbered);

    try {
      await reorderPages(selectedBook.id, renumbered, activeTab);
      toast.success(lang === 'ar' ? 'تم إعادة ترتيب الصفحات' : 'Pages reordered');
    } catch (err) {
      toast.error(err.message || 'Reorder failed');
      loadPages(selectedBook.id, activeTab);
    }
  };

  const handleAutoRenumber = async () => {
    if (!selectedBook || pages.length === 0) return;
    try {
      await reorderPages(selectedBook.id, pages, activeTab);
      toast.success(lang === 'ar' ? 'تم ترقيم الصفحات من 1 إلى ' + pages.length : 'Pages renumbered');
      await loadPages(selectedBook.id, activeTab);
    } catch (err) {
      toast.error(err.message || 'Auto-renumber failed');
    }
  };

  const handleDeletePage = async (page) => {
    if (!selectedBook) return;
    try {
      await deletePage(selectedBook.id, page.id, activeTab);
      setSelectedPageIds((prev) => prev.filter((id) => id !== page.id));
      toast.success(lang === 'ar' ? 'تم حذف الصفحة' : 'Page deleted');
      await loadPages(selectedBook.id, activeTab);
    } catch (err) {
      toast.error(err.message || 'Delete failed');
    }
  };

  const toggleSelectPage = (pageId) => {
    setSelectedPageIds((prev) =>
      prev.includes(pageId)
        ? prev.filter((id) => id !== pageId)
        : [...prev, pageId]
    );
  };

  const handleBulkDeleteSelected = async () => {
    if (!selectedBook || selectedPageIds.length === 0) return;
    setBulkDeleting(true);
    try {
      await batchDeletePages(selectedBook.id, selectedPageIds, activeTab);
      toast.success(
        lang === 'ar'
          ? `تم حذف ${selectedPageIds.length} صفحة`
          : `Deleted ${selectedPageIds.length} pages`
      );
      setSelectedPageIds([]);
      await loadPages(selectedBook.id, activeTab);
    } catch (err) {
      toast.error(err.message || 'Bulk delete failed');
    } finally {
      setBulkDeleting(false);
    }
  };

  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="space-y-6">
      {/* Header & Book Selector */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          {selectedBook && (
            <button
              type="button"
              onClick={() => selectBook('')}
              className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <BackArrow className="h-3.5 w-3.5 text-indigo-600" />
              <span>{lang === 'ar' ? 'جميع الكتب' : 'All Books'}</span>
            </button>
          )}
          <h1 className="text-2xl font-extrabold text-slate-900">
            {selectedBook ? selectedBook.title : t.navPages}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {selectedBook
              ? lang === 'ar'
                ? 'ارفع صفحات هذا الكتاب جماعياً أو فردياً وقم بترتيبها.'
                : 'Upload, edit, and reorder artwork pages for this book.'
              : lang === 'ar'
                ? 'اختر الكتاب الذي تريد إدارة صفحاته وصوره.'
                : 'Select a book below to manage its artwork pages.'}
          </p>
        </div>

        {selectedBook && (
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedBookId}
              disabled={loadingBooks}
              onChange={(e) => selectBook(e.target.value)}
              className="min-w-[200px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-2xs outline-hidden focus:border-indigo-500"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.pageCount || 0})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => openSingleModal(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>{t.addSinglePage}</span>
            </button>
          </div>
        )}
      </div>

      {loadingBooks ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <BookCopy className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-600">{t.noBooksYet}</p>
          <Link
            to="/admin/books?new=1"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>{t.addNewBook}</span>
          </Link>
        </div>
      ) : !selectedBook ? (
        /* Books Picker Grid */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => selectBook(book.id)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-start shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                {book.coverUrl ? (
                  <img
                    src={buildImageKitUrl(book.coverUrl, { width: 520, quality: 80 })}
                    alt={book.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-300">
                    <BookCopy className="h-12 w-12" />
                  </div>
                )}
                <span
                  className={`absolute top-3 start-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    book.isPublished
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800/80 text-white'
                  }`}
                >
                  {book.isPublished ? t.published : t.draft}
                </span>
                <span className="absolute bottom-3 end-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                  {t.pagesCount(book.pageCount || 0)}
                </span>
              </div>

              <div className="flex w-full items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                    {book.title}
                  </h2>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-400" dir="ltr">
                    /{book.slug}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white">
                  <Images className="h-3.5 w-3.5" />
                  <span>{t.managePages}</span>
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <>
          {/* Colored Showcase vs Uncolored Original Book Tabs */}
          <div className="no-print flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab('colored')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:flex-none ${
                activeTab === 'colored'
                  ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Palette className="h-4 w-4" />
              <span>{t.coloredTabTitle}</span>
              <span className="rounded-full bg-black/15 px-2 py-0.5 text-[10px]">
                {selectedBook.pageCount || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('uncolored')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:flex-none ${
                activeTab === 'uncolored'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PenTool className="h-4 w-4" />
              <span>{t.uncoloredTabTitle}</span>
              <span className="rounded-full bg-black/15 px-2 py-0.5 text-[10px]">
                {selectedBook.uncoloredPageCount || 0}
              </span>
            </button>
          </div>

          {/* Uncolored Commercial Book Tools (PDF Upload, ZIP, Print Book + QR) */}
          {activeTab === 'uncolored' && (
            <UncoloredBookTools book={selectedBook} pages={pages} />
          )}

          {/* Drag-and-Drop Bulk Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleSelectFiles(e.dataTransfer.files);
            }}
            className={`no-print rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-300 bg-white hover:border-indigo-300'
            }`}
          >
            <UploadCloud className="mx-auto h-10 w-10 text-indigo-500" />
            <h2 className="mt-3 text-base font-extrabold text-slate-900">
              {t.bulkDropTitle}
            </h2>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-slate-500">
              {t.bulkDropSubtitle}
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100">
              <ImagePlus className="h-4 w-4" />
              <span>{t.selectFiles}</span>
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleSelectFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {/* Staged Bulk Queue */}
          {uploadQueue.length > 0 && (
            <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {lang === 'ar'
                    ? `ملفات جاهزة للرفع (${uploadQueue.length})`
                    : `Upload Queue (${uploadQueue.length})`}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={bulkUploading}
                    onClick={() => setUploadQueue([])}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={bulkUploading}
                    onClick={handleStartBulkUpload}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {bulkUploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{bulkUploading ? t.uploading : t.startUpload}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {uploadQueue.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          disabled={bulkUploading}
                          value={item.pageNumber}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value, 10) || 1;
                            setUploadQueue((prev) =>
                              prev.map((q) =>
                                q.id === item.id ? { ...q, pageNumber: val } : q
                              )
                            );
                          }}
                          className="w-16 rounded-lg border border-slate-200 px-2 py-0.5 text-xs font-bold"
                        />
                        <input
                          type="text"
                          disabled={bulkUploading}
                          value={item.title}
                          placeholder={t.characterTitle}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUploadQueue((prev) =>
                              prev.map((q) =>
                                q.id === item.id ? { ...q, title: val } : q
                              )
                            );
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-0.5 text-xs"
                        />
                      </div>

                      {item.status === 'uploading' && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-indigo-600 transition-all"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      )}
                      {item.status === 'done' && (
                        <p className="flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>100%</span>
                        </p>
                      )}
                      {item.status === 'error' && (
                        <p className="truncate text-[11px] font-semibold text-rose-600">
                          {item.error}
                        </p>
                      )}
                    </div>

                    {!bulkUploading && (
                      <button
                        type="button"
                        onClick={() => removeQueueItem(item.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Existing Pages List */}
          <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                {selectedBook?.title} —{' '}
                {activeTab === 'uncolored'
                  ? t.uncoloredPagesCount(pages.length)
                  : t.pagesCount(pages.length)}
              </h3>
              {pages.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={pageSearch}
                      onChange={(e) => setPageSearch(e.target.value)}
                      placeholder={t.searchPagesPlaceholder}
                      className="w-44 rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pe-2.5 ps-8 text-xs outline-hidden focus:border-indigo-500 focus:bg-white sm:w-52"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPageIds((prev) =>
                        prev.length === filteredPages.length
                          ? []
                          : filteredPages.map((p) => p.id)
                      )
                    }
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {selectedPageIds.length === filteredPages.length &&
                    filteredPages.length > 0
                      ? t.clearSelection
                      : t.selectAll}
                  </button>

                  {selectedPageIds.length > 0 && (
                    <button
                      type="button"
                      disabled={bulkDeleting}
                      onClick={handleBulkDeleteSelected}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      {bulkDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {t.deleteSelected} ({selectedPageIds.length})
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAutoRenumber}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Hash className="h-3.5 w-3.5 text-indigo-600" />
                    <span>{t.autoRenumber}</span>
                  </button>
                </div>
              )}
            </div>

            {loadingPages ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-56 rounded-xl skeleton-shimmer" />
                ))}
              </div>
            ) : pages.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                {lang === 'ar'
                  ? 'لا توجد صفحات في هذا الكتاب بعد. اسحب الصور للأعلى لرفعها.'
                  : 'No pages in this book yet. Drag & drop images above to get started.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {filteredPages.map((page) => {
                  const idx = pages.findIndex((p) => p.id === page.id);
                  const isSelected = selectedPageIds.includes(page.id);
                  return (
                  <div
                    key={page.id}
                    className={`flex flex-col overflow-hidden rounded-xl border transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/30 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="relative aspect-square bg-white">
                      <img
                        src={buildImageKitUrl(page.imageUrl, { width: 420, quality: 80 })}
                        alt={page.title || `Page ${page.pageNumber}`}
                        className="h-full w-full object-contain p-2"
                      />
                      <span className="absolute top-2 start-2 rounded-lg bg-slate-900/80 px-2 py-0.5 text-xs font-extrabold text-white">
                        #{page.pageNumber}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectPage(page.id)}
                        aria-label={`Select page ${page.pageNumber}`}
                        className="absolute top-2 end-2 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 border-t border-slate-200 bg-white p-3">
                      <p className="line-clamp-1 text-xs font-bold text-slate-800">
                        {page.title || `Page ${page.pageNumber}`}
                      </p>

                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMovePage(idx, -1)}
                            className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pages.length - 1}
                            onClick={() => handleMovePage(idx, 1)}
                            className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          {activeTab === 'colored' && (
                            <Link
                              to={`/view?book=${encodeURIComponent(selectedBook.slug)}&page=${page.pageNumber}`}
                              target="_blank"
                              title={t.openInViewer}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => openSingleModal(page)}
                            className="rounded-lg border border-slate-200 p-1.5 text-indigo-600 hover:bg-indigo-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePage(page)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Single Page Add/Edit Modal */}
      {pageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingPage ? t.editBook.replace(t.bookTitle, '') : t.addSinglePage}
              </h3>
              <button
                type="button"
                onClick={() => setPageModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSinglePage} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {t.pageNumber}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pageForm.pageNumber}
                  onChange={(e) =>
                    setPageForm((prev) => ({
                      ...prev,
                      pageNumber: Number.parseInt(e.target.value, 10) || 1,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-hidden focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {t.characterTitle}
                </label>
                <input
                  type="text"
                  value={pageForm.title}
                  onChange={(e) =>
                    setPageForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-hidden focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  ImageKit Artwork
                </label>
                <div className="flex items-center gap-3">
                  {pageForm.imageUrl && (
                    <img
                      src={buildImageKitUrl(pageForm.imageUrl, { width: 160 })}
                      alt="Preview"
                      className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100">
                    {singleUploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UploadCloud className="h-4 w-4" />
                    )}
                    <span>
                      {lang === 'ar' ? 'رفع / استبدال الصورة' : 'Upload / Replace Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={singleUploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleSingleImageUpload(file);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="url"
                  dir="ltr"
                  required
                  value={pageForm.imageUrl}
                  onChange={(e) =>
                    setPageForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="https://ik.imagekit.io/..."
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono text-xs outline-hidden focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPageModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingSingle || singleUploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingSingle && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.saveBook}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
