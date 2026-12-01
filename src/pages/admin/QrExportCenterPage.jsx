import { useEffect, useMemo, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileArchive,
  FileText,
  Link2,
  Loader2,
  Printer,
  QrCode,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  getAllBooks,
  getBookPages,
  isFirebaseConfigured,
} from '../../services/firebase';
import {
  buildViewerUrl,
  downloadSingleQrPng,
  downloadSingleQrSvg,
  exportAllQrCodesAsZip,
  formatPageCode,
  generateQrPngDataUrl,
} from '../../utils/qrGenerator';

function QrPreviewCard({
  bookSlug,
  page,
  baseOrigin,
  size,
  errorCorrectionLevel,
  includeLabel,
  labelPrefix,
}) {
  const { t, lang } = useLanguage();
  const [previewSrc, setPreviewSrc] = useState('');
  const [copied, setCopied] = useState(false);

  const targetUrl = useMemo(
    () => buildViewerUrl(baseOrigin, bookSlug, page.pageNumber),
    [baseOrigin, bookSlug, page.pageNumber]
  );

  const label = includeLabel ? formatPageCode(page.pageNumber, labelPrefix) : '';
  const paddedNum = String(page.pageNumber).padStart(2, '0');

  useEffect(() => {
    let active = true;
    generateQrPngDataUrl({
      url: targetUrl,
      size: 240,
      errorCorrectionLevel,
      label,
    })
      .then((src) => {
        if (active) setPreviewSrc(src);
      })
      .catch((err) => console.error('QR preview error:', err));

    return () => {
      active = false;
    };
  }, [targetUrl, errorCorrectionLevel, label]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      toast.success(lang === 'ar' ? 'تم نسخ الرابط' : 'URL copied');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-extrabold text-slate-800">
          #{page.pageNumber}
        </span>
        <span className="truncate text-xs font-semibold text-slate-500">
          {page.title || `Page ${page.pageNumber}`}
        </span>
      </div>

      <div className="my-3 flex items-center justify-center rounded-xl border border-slate-100 bg-slate-50/70 p-3">
        {previewSrc ? (
          <img
            src={previewSrc}
            alt={`QR Page ${page.pageNumber}`}
            className="h-40 w-40 object-contain"
          />
        ) : (
          <div className="h-40 w-40 rounded-lg skeleton-shimmer" />
        )}
      </div>

      <div className="mb-3 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
        <span className="truncate font-mono text-[10px] text-slate-600" dir="ltr">
          {targetUrl}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          title={t.copyUrl}
          className="ms-auto shrink-0 text-slate-500 hover:text-indigo-600"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            downloadSingleQrPng(
              { url: targetUrl, size, errorCorrectionLevel, label },
              `page-${paddedNum}.png`
            )
          }
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5 text-indigo-600" />
          <span>PNG</span>
        </button>

        <button
          type="button"
          onClick={() =>
            downloadSingleQrSvg(
              { url: targetUrl, size, errorCorrectionLevel, label },
              `page-${paddedNum}.svg`
            )
          }
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5 text-emerald-600" />
          <span>SVG</span>
        </button>
      </div>
    </div>
  );
}

export default function QrExportCenterPage() {
  const { t, lang } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [books, setBooks] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState(
    searchParams.get('bookId') || ''
  );
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);

  // QR Settings - automatically defaults to current site origin unless overridden by a non-localhost env URL
  const [baseOrigin, setBaseOrigin] = useState(() => {
    const envUrl = import.meta.env.VITE_PUBLIC_SITE_URL;
    if (envUrl && !envUrl.includes('localhost')) return envUrl;
    return window.location.origin;
  });
  const [size, setSize] = useState(512);
  const [errorCorrectionLevel, setErrorCorrectionLevel] = useState('H');
  const [includeLabel, setIncludeLabel] = useState(true);
  const [labelPrefix, setLabelPrefix] = useState('P.');
  const [zipFormat, setZipFormat] = useState('png');

  const [exportingZip, setExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState({ current: 0, total: 0 });
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [printItems, setPrintItems] = useState([]);
  const [copiedAllLinks, setCopiedAllLinks] = useState(false);
  const [showLinksPanel, setShowLinksPanel] = useState(false);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) || null,
    [books, selectedBookId]
  );

  const allLinksText = useMemo(() => {
    if (!selectedBook || pages.length === 0) return '';
    return [...pages]
      .sort((a, b) => a.pageNumber - b.pageNumber)
      .map((p) => {
        const url = buildViewerUrl(baseOrigin, selectedBook.slug, p.pageNumber);
        return `page ${p.pageNumber}\n${url}`;
      })
      .join('\n\n');
  }, [selectedBook, pages, baseOrigin]);

  useEffect(() => {
    let active = true;
    async function loadBooks() {
      if (!isFirebaseConfigured) {
        if (active) setLoading(false);
        return;
      }
      try {
        const list = await getAllBooks();
        if (!active) return;
        setBooks(list);
        if (!selectedBookId && list.length > 0) {
          setSelectedBookId(list[0].id);
        }
      } catch (err) {
        toast.error(err.message || 'Failed to load books');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBooks();
    return () => {
      active = false;
    };
  }, [selectedBookId]);

  useEffect(() => {
    let active = true;
    async function loadPages() {
      if (!selectedBookId || !isFirebaseConfigured) {
        setPages([]);
        return;
      }
      setLoading(true);
      try {
        const list = await getBookPages(selectedBookId);
        if (active) setPages(list);
      } catch (err) {
        toast.error(err.message || 'Failed to load pages');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (selectedBookId) {
      if (searchParams.get('bookId') !== selectedBookId) {
        setSearchParams({ bookId: selectedBookId }, { replace: true });
      }
      loadPages();
    }
    return () => {
      active = false;
    };
  }, [selectedBookId, searchParams, setSearchParams]);

  const handleDownloadAllZip = async () => {
    if (!selectedBook || pages.length === 0) return;
    setExportingZip(true);
    setZipProgress({ current: 0, total: pages.length });
    try {
      await exportAllQrCodesAsZip({
        bookSlug: selectedBook.slug,
        pages,
        baseOrigin,
        size,
        errorCorrectionLevel,
        includeLabel,
        labelPrefix,
        format: zipFormat,
        onProgress: (current, total) => setZipProgress({ current, total }),
      });
      toast.success(
        lang === 'ar'
          ? `تم تصدير ${pages.length} رمز QR في ملف ZIP`
          : `Exported ${pages.length} QR codes as ZIP`
      );
    } catch (err) {
      toast.error(err.message || 'ZIP export failed');
    } finally {
      setExportingZip(false);
    }
  };

  const handlePrintSheet = async () => {
    if (!selectedBook || pages.length === 0) return;
    setPreparingPrint(true);
    try {
      const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
      const generated = await Promise.all(
        sorted.map(async (page) => {
          const url = buildViewerUrl(baseOrigin, selectedBook.slug, page.pageNumber);
          const label = includeLabel
            ? formatPageCode(page.pageNumber, labelPrefix)
            : '';
          const dataUrl = await generateQrPngDataUrl({
            url,
            size: 360,
            errorCorrectionLevel,
            label,
          });
          return {
            id: page.id,
            pageNumber: page.pageNumber,
            title: page.title || '',
            dataUrl,
          };
        })
      );
      setPrintItems(generated);
      setTimeout(() => {
        window.print();
      }, 150);
    } catch (err) {
      toast.error(err.message || 'Could not prepare print sheet');
    } finally {
      setPreparingPrint(false);
    }
  };

  const handleCopyAllLinks = async () => {
    if (!allLinksText) return;
    try {
      await navigator.clipboard.writeText(allLinksText);
      setCopiedAllLinks(true);
      toast.success(
        lang === 'ar'
          ? `تم نسخ روابط ${pages.length} صفحة`
          : `Copied ${pages.length} page links`
      );
      setTimeout(() => setCopiedAllLinks(false), 2000);
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleExportLinksTxt = () => {
    if (!selectedBook || !allLinksText) return;
    const blob = new Blob([allLinksText], { type: 'text/plain;charset=utf-8' });
    saveAs(blob, `${selectedBook.slug}-qr-links.txt`);
    toast.success(
      lang === 'ar'
        ? 'تم تصدير ملف الروابط النصي'
        : 'Links TXT file exported'
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.navQrCenter}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {lang === 'ar'
              ? 'إنشاء وتصدير رموز QR عالية الدقة جاهزة للطباعة في ملفات التصميم.'
              : 'Generate and batch-export print-ready QR codes pointing to every coloring page.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedBookId}
            onChange={(e) => setSelectedBookId(e.target.value)}
            className="min-w-[220px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-2xs outline-hidden focus:border-indigo-500"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title} ({b.pageCount || 0})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedBook || pages.length === 0 || preparingPrint}
            onClick={handlePrintSheet}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            {preparingPrint ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            ) : (
              <Printer className="h-4 w-4 text-indigo-600" />
            )}
            <span>{t.printQrSheet}</span>
          </button>

          <button
            type="button"
            disabled={!selectedBook || pages.length === 0 || exportingZip}
            onClick={handleDownloadAllZip}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {exportingZip ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileArchive className="h-4 w-4" />
            )}
            <span>
              {exportingZip
                ? `${zipProgress.current}/${zipProgress.total}`
                : t.downloadAllZip}
            </span>
          </button>
        </div>
      </div>

      {/* QR Customization Panel */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {t.qrDomain}
          </label>
          <input
            type="url"
            dir="ltr"
            value={baseOrigin}
            onChange={(e) => setBaseOrigin(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-hidden focus:border-indigo-500"
          />
          {(baseOrigin.includes('localhost') || baseOrigin.includes('127.0.0.1')) && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-amber-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                {lang === 'ar'
                  ? 'رابط localhost يعمل على اللابتوب فقط ولن يفتح من الجوال! للتجربة من الجوال على نفس الشبكة ضع عنوان IP اللابتوب (مثل http://192.168.1.5:5173) أو انشر الموقع على Vercel واستخدم رابطه.'
                  : 'localhost only works on this PC and cannot be scanned from a phone! Use your LAN IP (e.g. http://192.168.1.5:5173) or your deployed Vercel URL.'}
              </span>
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {t.qrSize}
          </label>
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-hidden focus:border-indigo-500"
          >
            <option value={256}>256 × 256 px</option>
            <option value={512}>512 × 512 px</option>
            <option value={1024}>1024 × 1024 px</option>
            <option value={2048}>2048 × 2048 px (Print)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {t.qrCorrection}
          </label>
          <select
            value={errorCorrectionLevel}
            onChange={(e) => setErrorCorrectionLevel(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-hidden focus:border-indigo-500"
          >
            <option value="H">H (30% - Recommended)</option>
            <option value="Q">Q (25%)</option>
            <option value="M">M (15%)</option>
            <option value="L">L (7%)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {t.qrFormat}
          </label>
          <select
            value={zipFormat}
            onChange={(e) => setZipFormat(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-hidden focus:border-indigo-500"
          >
            <option value="png">PNG (page-01.png)</option>
            <option value="svg">SVG (page-01.svg)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-5">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={includeLabel}
              onChange={(e) => setIncludeLabel(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>{t.qrIncludeLabel}</span>
          </label>

          {includeLabel && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {t.qrLabelPrefix}:
              </span>
              <input
                type="text"
                dir="ltr"
                value={labelPrefix}
                onChange={(e) => setLabelPrefix(e.target.value)}
                className="w-20 rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Batch Links Export & Copy Bar */}
      {selectedBook && pages.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-indigo-600" />
              <span className="text-xs font-extrabold text-slate-800">
                {lang === 'ar'
                  ? `روابط جميع الصفحات (${pages.length})`
                  : `All Page Links (${pages.length})`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAllLinks}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-indigo-700"
              >
                {copiedAllLinks ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{t.copyAllLinks}</span>
              </button>

              <button
                type="button"
                onClick={handleExportLinksTxt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t.exportLinksTxt}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLinksPanel((v) => !v)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
              >
                {t.showLinksList}
              </button>
            </div>
          </div>

          {showLinksPanel && (
            <textarea
              readOnly
              dir="ltr"
              rows={Math.min(14, Math.max(5, pages.length * 2))}
              value={allLinksText}
              onClick={(e) => e.currentTarget.select()}
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 outline-hidden focus:border-indigo-400"
            />
          )}
        </div>
      )}

      {/* QR Codes Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-72 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : !selectedBook || pages.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <QrCode className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-600">
            {lang === 'ar'
              ? 'لا توجد صفحات لهذا الكتاب لتوليد رموز QR.'
              : 'No pages found for this book yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {pages.map((page) => (
            <QrPreviewCard
              key={page.id}
              bookSlug={selectedBook.slug}
              page={page}
              baseOrigin={baseOrigin}
              size={size}
              errorCorrectionLevel={errorCorrectionLevel}
              includeLabel={includeLabel}
              labelPrefix={labelPrefix}
            />
          ))}
        </div>
      )}
      </div>

      {/* Print-Only A4 Sticker Sheet */}
      {selectedBook && printItems.length > 0 && (
        <div className="print-only hidden bg-white p-4 text-slate-900">
          <div className="mb-4 border-b border-slate-300 pb-2 text-center">
            <h2 className="text-lg font-extrabold">{selectedBook.title}</h2>
            <p className="text-xs text-slate-500" dir="ltr">
              {baseOrigin} · /{selectedBook.slug}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {printItems.map((item) => (
              <div
                key={item.id}
                className="print-avoid-break flex flex-col items-center rounded-xl border border-dashed border-slate-300 p-2 text-center"
              >
                <img
                  src={item.dataUrl}
                  alt={`QR ${item.pageNumber}`}
                  className="h-32 w-32 object-contain"
                />
                <p className="mt-1 line-clamp-1 text-[11px] font-bold text-slate-700">
                  {item.title || `#${item.pageNumber}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
