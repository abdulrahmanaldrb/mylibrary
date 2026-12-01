import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  ImagePlus,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext';
import { getBookPrivateAssets } from '../../services/firebase';
import {
  buildImageKitFolder,
  buildImageKitUrl,
  uploadToImageKit,
} from '../../services/imagekit';
import { slugify } from '../../utils/slugify';

const EMPTY_FORM = {
  title: '',
  slug: '',
  description: '',
  price: '',
  coverUrl: '',
  coverFileId: '',
  uncoloredPdfUrl: '',
  uncoloredPdfFileId: '',
  uncoloredPdfName: '',
  ctaText: '',
  ctaUrl: '',
  isPublished: true,
  showInPromotions: true,
  allowPageNav: false,
};

export default function BookFormModal({
  isOpen,
  initialBook,
  onClose,
  onSubmit,
  saving,
}) {
  const { t, lang } = useLanguage();
  const [form, setForm] = useState(EMPTY_FORM);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showManualCoverUrl, setShowManualCoverUrl] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfPercent, setPdfPercent] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    if (initialBook) {
      setForm({
        ...EMPTY_FORM,
        title: initialBook.title || '',
        slug: initialBook.slug || '',
        description: initialBook.description || '',
        price: initialBook.price || '',
        coverUrl: initialBook.coverUrl || '',
        coverFileId: initialBook.coverFileId || '',
        ctaText: initialBook.ctaText || '',
        ctaUrl: initialBook.ctaUrl || '',
        isPublished: Boolean(initialBook.isPublished),
        showInPromotions: Boolean(initialBook.showInPromotions),
        allowPageNav: Boolean(initialBook.allowPageNav),
      });
      setSlugManuallyEdited(true);
      setShowAdvanced(
        Boolean(initialBook.ctaText || initialBook.ctaUrl || initialBook.price)
      );
      getBookPrivateAssets(initialBook.id)
        .then((assets) => {
          if (!assets) return;
          setForm((prev) => ({
            ...prev,
            uncoloredPdfUrl: assets.uncoloredPdfUrl || '',
            uncoloredPdfFileId: assets.uncoloredPdfFileId || '',
            uncoloredPdfName: assets.uncoloredPdfName || '',
          }));
        })
        .catch(() => {});
    } else {
      setForm(EMPTY_FORM);
      setSlugManuallyEdited(false);
      setShowAdvanced(false);
    }
    setShowManualCoverUrl(false);
    setUploadPercent(0);
    setPdfPercent(0);
  }, [isOpen, initialBook]);

  if (!isOpen) return null;

  const autoSlug = form.slug || slugify(form.title);

  const handleTitleChange = (val) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: slugManuallyEdited ? prev.slug : slugify(val),
    }));
  };

  const handleCoverUpload = async (file) => {
    if (!file) return;
    setUploadingCover(true);
    setUploadPercent(0);
    try {
      const targetSlug = autoSlug || `book-${Date.now().toString(36)}`;
      const uploaded = await uploadToImageKit({
        file,
        folder: buildImageKitFolder(targetSlug, 'cover'),
        onProgress: setUploadPercent,
      });
      setForm((prev) => ({
        ...prev,
        coverUrl: uploaded.url,
        coverFileId: uploaded.fileId,
      }));
      toast.success(
        lang === 'ar' ? 'تم رفع صورة الغلاف بنجاح' : 'Cover image uploaded'
      );
    } catch (err) {
      console.error('Cover upload error:', err);
      toast.error(err.message || 'Cover upload failed');
    } finally {
      setUploadingCover(false);
    }
  };

  const handlePdfUpload = async (file) => {
    if (!file) return;
    setUploadingPdf(true);
    setPdfPercent(0);
    try {
      const targetSlug = autoSlug || `book-${Date.now().toString(36)}`;
      const uploaded = await uploadToImageKit({
        file,
        folder: buildImageKitFolder(targetSlug, 'uncolored-pdf'),
        onProgress: setPdfPercent,
      });
      setForm((prev) => ({
        ...prev,
        uncoloredPdfUrl: uploaded.url,
        uncoloredPdfFileId: uploaded.fileId,
        uncoloredPdfName: file.name,
      }));
      toast.success(
        lang === 'ar'
          ? 'تم رفع ملف الكتاب غير الملون (PDF) بنجاح'
          : 'Uncolored book PDF uploaded'
      );
    } catch (err) {
      console.error('PDF upload error:', err);
      toast.error(err.message || 'PDF upload failed');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = form.title.trim();
    const cleanSlug =
      slugify(form.slug || form.title) || `book-${Date.now().toString(36)}`;
    const cleanCoverUrl = form.coverUrl.trim();
    const cleanCtaUrl = form.ctaUrl.trim();
    const cleanPdfUrl = form.uncoloredPdfUrl.trim();

    if (!cleanTitle) {
      toast.error(lang === 'ar' ? 'يرجى إدخال عنوان الكتاب' : 'Book title is required');
      return;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(cleanSlug)) {
      toast.error(
        lang === 'ar'
          ? 'المعرف (Slug) يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط'
          : 'Slug must contain lowercase letters, numbers, and hyphens only'
      );
      return;
    }
    if (cleanCoverUrl && !/^https?:\/\/.+/.test(cleanCoverUrl)) {
      toast.error(
        lang === 'ar'
          ? 'رابط الغلاف يجب أن يبدأ بـ http:// أو https://'
          : 'Cover URL must start with http:// or https://'
      );
      return;
    }
    if (cleanCtaUrl && !/^https?:\/\/.+/.test(cleanCtaUrl)) {
      toast.error(
        lang === 'ar'
          ? 'رابط المتجر يجب أن يبدأ بـ http:// أو https://'
          : 'Store URL must start with http:// or https://'
      );
      return;
    }
    if (cleanPdfUrl && !/^https?:\/\/.+/.test(cleanPdfUrl)) {
      toast.error(
        lang === 'ar'
          ? 'رابط ملف الـ PDF يجب أن يبدأ بـ http:// أو https://'
          : 'PDF URL must start with http:// or https://'
      );
      return;
    }

    onSubmit({
      ...form,
      title: cleanTitle,
      slug: cleanSlug,
      price: form.price.trim(),
      coverUrl: cleanCoverUrl,
      ctaUrl: cleanCtaUrl,
      uncoloredPdfUrl: cleanPdfUrl,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            {initialBook ? t.editBook : t.addNewBook}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* Book Title */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              {t.bookTitle} *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: مغامرات الفضاء' : 'Kids Cartoons Vol. 1'}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
            {autoSlug && (
              <p className="mt-1.5 text-[11px] text-slate-400" dir="ltr">
                {lang === 'ar' ? 'رابط الكتاب التلقائي: ' : 'Auto link: '}
                <span className="font-mono text-slate-500">/view?book={autoSlug}</span>
              </p>
            )}
          </div>

          {/* Short Description */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              {t.bookDescription}{' '}
              <span className="font-normal text-slate-400">
                ({lang === 'ar' ? 'اختياري' : 'optional'})
              </span>
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder={
                lang === 'ar'
                  ? 'وصف مختصر يظهر أسفل الكتاب في قسم اكتشف باقي كتبنا...'
                  : 'Short description shown in Discover More Books...'
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          {/* Cover Upload via ImageKit */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              {t.coverImage}{' '}
              <span className="font-normal text-slate-400">
                ({lang === 'ar' ? 'اختياري' : 'optional'})
              </span>
            </label>
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {form.coverUrl ? (
                  <img
                    src={buildImageKitUrl(form.coverUrl, { width: 300, quality: 80 })}
                    alt="Cover preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlus className="h-6 w-6 text-slate-300" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100">
                    {uploadingCover ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UploadCloud className="h-4 w-4" />
                    )}
                    <span>
                      {uploadingCover ? `${uploadPercent}%` : t.uploadCover}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingCover}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleCoverUpload(file);
                      }}
                    />
                  </label>

                  {form.coverUrl && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'تم الحفظ' : 'Uploaded'}</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowManualCoverUrl((v) => !v)}
                  className="text-[11px] font-semibold text-slate-500 underline-offset-2 hover:text-indigo-600 hover:underline"
                >
                  {lang === 'ar'
                    ? 'أو لصق رابط صورة خارجي يدوياً'
                    : 'Or paste an external image URL'}
                </button>

                {showManualCoverUrl && (
                  <input
                    type="url"
                    dir="ltr"
                    value={form.coverUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, coverUrl: e.target.value }))
                    }
                    placeholder="https://ik.imagekit.io/gbod3vp6z/..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 font-mono text-xs outline-hidden focus:border-indigo-500"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Uncolored Commercial Book PDF (Admin-only protected asset) */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-amber-700" />
                <span className="text-xs font-extrabold text-slate-800">
                  {t.uncoloredPdfTitle}
                </span>
              </div>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                {lang === 'ar' ? 'خاص بالمشرف فقط' : 'Admin Only'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 shadow-2xs transition hover:bg-amber-100">
                {uploadingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UploadCloud className="h-4 w-4 text-amber-600" />
                )}
                <span>{uploadingPdf ? `${pdfPercent}%` : t.uploadUncoloredPdf}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  disabled={uploadingPdf}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    handlePdfUpload(file);
                  }}
                />
              </label>

              {form.uncoloredPdfUrl && (
                <a
                  href={form.uncoloredPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{form.uncoloredPdfName || t.downloadPdf}</span>
                </a>
              )}
            </div>
          </div>

          {/* Boolean Flags */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isPublished: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>{t.isPublished}</span>
            </label>

            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.showInPromotions}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, showInPromotions: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>{t.showInPromotions}</span>
            </label>

            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.allowPageNav}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, allowPageNav: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>{t.allowPageNav}</span>
            </label>
          </div>

          {/* Collapsible Optional Advanced Settings */}
          <div className="rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <span>
                {lang === 'ar'
                  ? 'بيانات البيع والمتجر (السعر / رابط الشراء / تعديل الرابط)'
                  : 'Sales & Store Settings (Price / Store Link / Custom Slug)'}
              </span>
              {showAdvanced ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showAdvanced && (
              <div className="space-y-4 border-t border-slate-200 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {t.bookPrice}
                    </label>
                    <input
                      type="text"
                      value={form.price}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, price: e.target.value }))
                      }
                      placeholder={lang === 'ar' ? '25 ر.س' : '$9.99'}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-hidden focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {t.ctaText}
                    </label>
                    <input
                      type="text"
                      value={form.ctaText}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, ctaText: e.target.value }))
                      }
                      placeholder={lang === 'ar' ? 'اطلب الكتاب الآن' : 'Order Now'}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-hidden focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      {t.ctaUrl}
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={form.ctaUrl}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, ctaUrl: e.target.value }))
                      }
                      placeholder="https://wa.me/..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-hidden focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {t.bookSlug}{' '}
                    <span className="font-normal text-slate-400">
                      ({lang === 'ar' ? 'يُنشأ تلقائياً بالإنجليزية للرابط' : 'URL identifier'})
                    </span>
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setForm((prev) => ({
                        ...prev,
                        slug: e.target.value.toLowerCase(),
                      }));
                    }}
                    placeholder="kids-cartoons-vol1"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-hidden focus:border-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingCover || uploadingPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.saveBook}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
