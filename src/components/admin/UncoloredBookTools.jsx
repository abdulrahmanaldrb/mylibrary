import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileText,
  Loader2,
  Printer,
  UploadCloud,
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext';
import {
  getBookPrivateAssets,
  saveBookPrivateAssets,
} from '../../services/firebase';
import {
  buildImageKitFolder,
  buildImageKitUrl,
  uploadToImageKit,
} from '../../services/imagekit';
import {
  buildViewerUrl,
  formatPageCode,
  generateQrPngDataUrl,
} from '../../utils/qrGenerator';

export default function UncoloredBookTools({ book, pages }) {
  const { t, lang } = useLanguage();
  const [privateAssets, setPrivateAssets] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [exportingZip, setExportingZip] = useState(false);
  const [includeQrOnPrint, setIncludeQrOnPrint] = useState(true);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [printPages, setPrintPages] = useState([]);

  useEffect(() => {
    let active = true;
    if (!book?.id) return undefined;
    getBookPrivateAssets(book.id)
      .then((data) => {
        if (active) setPrivateAssets(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [book?.id]);

  const handleUploadPdf = async (file) => {
    if (!file || !book) return;
    setUploadingPdf(true);
    setPdfProgress(0);
    try {
      const uploaded = await uploadToImageKit({
        file,
        folder: buildImageKitFolder(book.slug, 'uncolored-pdf'),
        onProgress: setPdfProgress,
      });
      const nextAssets = {
        uncoloredPdfUrl: uploaded.url,
        uncoloredPdfFileId: uploaded.fileId,
        uncoloredPdfName: file.name,
      };
      await saveBookPrivateAssets(book.id, nextAssets);
      setPrivateAssets(nextAssets);
      toast.success(
        lang === 'ar'
          ? 'تم رفع وحفظ ملف الكتاب غير الملون (PDF)'
          : 'Uncolored book PDF saved'
      );
    } catch (err) {
      toast.error(err.message || 'PDF upload failed');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleDownloadUncoloredZip = async () => {
    if (!book || pages.length === 0) return;
    setExportingZip(true);
    try {
      const zip = new JSZip();
      const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
      for (const page of sorted) {
        const res = await fetch(page.imageUrl);
        if (!res.ok) continue;
        const blob = await res.blob();
        const ext = blob.type.includes('png')
          ? 'png'
          : blob.type.includes('webp')
            ? 'webp'
            : 'jpg';
        const padded = String(page.pageNumber).padStart(2, '0');
        zip.file(`uncolored-${padded}.${ext}`, blob);
      }
      const archive = await zip.generateAsync({ type: 'blob' });
      saveAs(archive, `${book.slug}-uncolored-pages.zip`);
      toast.success(
        lang === 'ar'
          ? 'تم تحميل ملف الصفحات غير الملونة (ZIP)'
          : 'Uncolored pages ZIP downloaded'
      );
    } catch (err) {
      toast.error(err.message || 'ZIP export failed');
    } finally {
      setExportingZip(false);
    }
  };

  const handlePrintFullBook = async () => {
    if (!book || pages.length === 0) return;
    setPreparingPrint(true);
    try {
      const envUrl = import.meta.env.VITE_PUBLIC_SITE_URL;
      const baseOrigin =
        envUrl && !envUrl.includes('localhost') ? envUrl : window.location.origin;

      const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
      const prepared = await Promise.all(
        sorted.map(async (page) => {
          let qrDataUrl = '';
          if (includeQrOnPrint) {
            const viewerUrl = buildViewerUrl(baseOrigin, book.slug, page.pageNumber);
            qrDataUrl = await generateQrPngDataUrl({
              url: viewerUrl,
              size: 220,
              errorCorrectionLevel: 'H',
              label: formatPageCode(page.pageNumber, 'P.'),
            });
          }
          return {
            id: page.id,
            pageNumber: page.pageNumber,
            title: page.title || '',
            imageUrl: buildImageKitUrl(page.imageUrl, {
              width: 1400,
              quality: 90,
              format: 'auto',
            }),
            qrDataUrl,
          };
        })
      );
      setPrintPages(prepared);
      setTimeout(() => {
        window.print();
      }, 250);
    } catch (err) {
      toast.error(err.message || 'Could not prepare printable book');
    } finally {
      setPreparingPrint(false);
    }
  };

  return (
    <>
      <div className="no-print space-y-4 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/70 to-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-amber-700" />
              <h2 className="text-sm font-extrabold text-slate-900">
                {t.uncoloredPdfTitle}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {lang === 'ar'
                ? 'هذا القسم خاص بك كمشرف لإدارة النسخة الأصلية غير الملونة المخصصة للبيع والطباعة (لا يظهر للزوار).'
                : 'Admin-only workspace for managing the original uncolored coloring book sold to customers.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 shadow-2xs transition hover:bg-amber-100">
              {uploadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UploadCloud className="h-4 w-4 text-amber-600" />
              )}
              <span>{uploadingPdf ? `${pdfProgress}%` : t.uploadUncoloredPdf}</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                disabled={uploadingPdf}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  handleUploadPdf(file);
                }}
              />
            </label>

            {privateAssets?.uncoloredPdfUrl && (
              <a
                href={privateAssets.uncoloredPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>{privateAssets.uncoloredPdfName || t.downloadPdf}</span>
              </a>
            )}
          </div>
        </div>

        {/* Compile / Export Uncolored Pages Tools */}
        {pages.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200/70 pt-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={includeQrOnPrint}
                onChange={(e) => setIncludeQrOnPrint(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>{t.includeQrOnPrint}</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingZip}
                onClick={handleDownloadUncoloredZip}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs hover:bg-slate-50 disabled:opacity-60"
              >
                {exportingZip ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileArchive className="h-4 w-4 text-emerald-600" />
                )}
                <span>{t.downloadUncoloredZip}</span>
              </button>

              <button
                type="button"
                disabled={preparingPrint}
                onClick={handlePrintFullBook}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-60"
              >
                {preparingPrint ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                <span>{t.printFullBookWithQr}</span>
              </button>
            </div>
          </div>
        )}

        {privateAssets?.uncoloredPdfUrl && (
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {lang === 'ar'
                ? 'ملف PDF الكامل محفوظ ومؤمّن للمشرف فقط.'
                : 'Complete PDF is stored securely for admin access only.'}
            </span>
          </div>
        )}
      </div>

      {/* Print-Only Full Uncolored Book Layout (A4 pages + optional QR corner) */}
      {printPages.length > 0 && (
        <div className="print-only hidden bg-white text-slate-900">
          {printPages.map((p) => (
            <div
              key={p.id}
              className="print-avoid-break relative flex h-[96vh] flex-col items-center justify-between border border-slate-200 p-6"
              style={{ pageBreakAfter: 'always' }}
            >
              <div className="flex w-full items-center justify-between border-b border-slate-200 pb-2 text-xs font-bold text-slate-500">
                <span>{book.title}</span>
                <span>{p.title || `#${p.pageNumber}`}</span>
              </div>

              <div className="relative flex min-h-0 flex-1 items-center justify-center py-4">
                <img
                  src={p.imageUrl}
                  alt={p.title || `Page ${p.pageNumber}`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="flex w-full items-end justify-between">
                <span className="text-xs font-bold text-slate-500">
                  {p.pageNumber}
                </span>
                {p.qrDataUrl && (
                  <div className="flex flex-col items-center rounded-lg border border-slate-300 bg-white p-1">
                    <img
                      src={p.qrDataUrl}
                      alt={`QR ${p.pageNumber}`}
                      className="h-20 w-20 object-contain"
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
