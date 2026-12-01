import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Maximize2,
  Minimize2,
  Pipette,
  RefreshCw,
  RotateCcw,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../context/LanguageContext';
import { buildImageKitUrl } from '../services/imagekit';
import { getClosestColorInfo } from '../utils/colorHelper';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

/**
 * High-resolution colored reference viewer with ImageKit CDN optimization,
 * loading skeleton, zoom/pinch-to-view, fullscreen lightbox, screen wake-lock,
 * interactive color finder (eyedropper), and light artwork protection.
 */
export default function ProtectedArtwork({ imageUrl, altText }) {
  const { t, lang } = useLanguage();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [useCors, setUseCors] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Screen Wake Lock (keeps mobile screen awake while coloring)
  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef(null);

  // Interactive Color Finder
  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [pickedColor, setPickedColor] = useState(null);
  const imgRef = useRef(null);

  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });
  const pinchStateRef = useRef({
    active: false,
    initialDistance: 0,
    initialZoom: 1,
  });
  const lastTapRef = useRef(0);

  useEffect(() => {
    return () => {
      wakeLockRef.current?.release?.().catch(() => {});
    };
  }, []);

  const toggleWakeLock = async () => {
    if (!wakeLockSupported) return;
    if (wakeLockActive && wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // ignore release error
      }
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener('release', () => {
        setWakeLockActive(false);
        wakeLockRef.current = null;
      });
    } catch {
      toast.error(
        lang === 'ar'
          ? 'المتصفح لم يسمح بإبقاء الشاشة مضاءة'
          : 'Could not enable Keep Screen On'
      );
    }
  };

  const optimizedUrl = buildImageKitUrl(imageUrl, {
    width: zoom > 1.5 || isFullscreen ? 1600 : 1080,
    quality: 85,
    format: 'auto',
  });

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const stepZoom = useCallback((delta) => {
    setZoom((prev) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(prev + delta).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleDoubleTapOrClick = () => {
    if (eyedropperActive) return;
    setZoom((prev) => {
      if (prev > 1.05) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return 2;
    });
  };

  const sampleColorAtPoint = (clientX, clientY) => {
    const imgEl = imgRef.current;
    if (!imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return;

    const rect = imgEl.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return;
    }

    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    const px = Math.min(
      imgEl.naturalWidth - 1,
      Math.max(0, Math.floor(relX * imgEl.naturalWidth))
    );
    const py = Math.min(
      imgEl.naturalHeight - 1,
      Math.max(0, Math.floor(relY * imgEl.naturalHeight))
    );

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(imgEl, px, py, 1, 1, 0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      setPickedColor(getClosestColorInfo(r, g, b));
    } catch {
      toast.error(t.colorPickerUnavailable);
      setEyedropperActive(false);
    }
  };

  const handlePointerDown = (e) => {
    if (eyedropperActive) {
      sampleColorAtPoint(e.clientX, e.clientY);
      return;
    }
    if (zoom <= 1) return;
    if (e.pointerType === 'touch' && !e.isPrimary) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (eyedropperActive || !dragStateRef.current.active || zoom <= 1) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setPan({
      x: dragStateRef.current.originX + dx,
      y: dragStateRef.current.originY + dy,
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const getTouchDistance = (touches) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinchStateRef.current = {
        active: true,
        initialDistance: getTouchDistance(e.touches),
        initialZoom: zoom,
      };
    } else if (e.touches.length === 1 && !eyedropperActive) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        handleDoubleTapOrClick();
      }
      lastTapRef.current = now;
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchStateRef.current.active) {
      const dist = getTouchDistance(e.touches);
      const scale = dist / (pinchStateRef.current.initialDistance || 1);
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, +(pinchStateRef.current.initialZoom * scale).toFixed(2))
      );
      setZoom(nextZoom);
      if (nextZoom <= 1) setPan({ x: 0, y: 0 });
    }
  };

  const handleTouchEnd = () => {
    pinchStateRef.current.active = false;
  };

  const renderViewerSurface = (fullscreenMode) => (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`protected-artwork relative flex flex-col overflow-hidden ${
        fullscreenMode
          ? 'h-full w-full bg-slate-950/95'
          : 'rounded-3xl border-2 border-amber-200/80 bg-white shadow-xl shadow-orange-100/60'
      }`}
    >
      {/* Toolbar */}
      <div
        className={`z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4 ${
          fullscreenMode
            ? 'border-b border-white/10 bg-slate-900/80 text-white'
            : 'border-b border-amber-100 bg-gradient-to-r from-amber-50/90 via-orange-50/70 to-rose-50/70 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => stepZoom(-0.5)}
            disabled={zoom <= MIN_ZOOM}
            title={t.zoomOut}
            aria-label={t.zoomOut}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/70 bg-white/90 text-slate-700 shadow-2xs transition hover:bg-amber-50 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <span className="min-w-[3rem] text-center text-xs font-bold tabular-nums">
            {Math.round(zoom * 100)}%
          </span>

          <button
            type="button"
            onClick={() => stepZoom(0.5)}
            disabled={zoom >= MAX_ZOOM}
            title={t.zoomIn}
            aria-label={t.zoomIn}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/70 bg-white/90 text-slate-700 shadow-2xs transition hover:bg-amber-50 disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          {zoom > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              title={t.resetZoom}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-200/70 bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-amber-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.resetZoom}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Interactive Color Finder */}
          {loaded && !error && (
            <button
              type="button"
              onClick={() => setEyedropperActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-2xs transition ${
                eyedropperActive
                  ? 'border-orange-500 bg-orange-500 text-white'
                  : 'border-amber-200/70 bg-white/90 text-slate-700 hover:bg-amber-50'
              }`}
            >
              <Pipette className="h-3.5 w-3.5" />
              <span>{t.colorPickerTool}</span>
            </button>
          )}

          {/* Keep Screen Awake */}
          {wakeLockSupported && (
            <button
              type="button"
              onClick={toggleWakeLock}
              title={t.keepScreenAwake}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-2xs transition ${
                wakeLockActive
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-amber-200/70 bg-white/90 text-slate-700 hover:bg-amber-50'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {wakeLockActive ? t.screenAwakeOn : t.keepScreenAwake}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/70 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-amber-50"
          >
            {fullscreenMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 text-orange-500" />
                <span className="hidden sm:inline">{t.closeFullscreen}</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-orange-500" />
                <span className="hidden sm:inline">{t.fullscreen}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Picked Color Pill Bar */}
      {eyedropperActive && (
        <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-orange-200/70 bg-orange-50 px-4 py-2 text-xs">
          <span className="font-semibold text-orange-900">{t.colorPickerHint}</span>
          {pickedColor && (
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3 py-1 shadow-2xs">
              <span
                className="h-4 w-4 rounded-full border border-slate-300"
                style={{ backgroundColor: pickedColor.hex }}
              />
              <span className="font-extrabold text-slate-900">
                {lang === 'ar' ? pickedColor.nameAr : pickedColor.nameEn}
              </span>
              <span className="font-mono text-[11px] text-slate-500" dir="ltr">
                {pickedColor.hex}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Image Canvas */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={handleDoubleTapOrClick}
        style={{
          touchAction: zoom > 1 ? 'none' : 'pan-y',
        }}
        className={`relative flex flex-1 items-center justify-center overflow-hidden ${
          fullscreenMode ? 'min-h-0 p-2 sm:p-6' : 'min-h-[340px] sm:min-h-[480px] p-3 sm:p-6'
        } ${
          eyedropperActive
            ? 'cursor-crosshair'
            : zoom > 1
              ? 'cursor-grab active:cursor-grabbing'
              : 'cursor-zoom-in'
        }`}
      >
        {!loaded && !error && (
          <div className="absolute inset-4 flex flex-col items-center justify-center gap-3 rounded-2xl skeleton-shimmer">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-200 border-t-orange-500" />
            <p className="text-sm font-semibold text-slate-500">{t.loadingArtwork}</p>
          </div>
        )}

        {error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-500">
              <AlertCircle className="h-7 w-7" />
            </div>
            <p className="max-w-xs text-sm font-medium text-slate-600">{t.artworkError}</p>
            <button
              type="button"
              onClick={() => {
                setError(false);
                setLoaded(false);
                setRetryKey((k) => k + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-600"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.retry}</span>
            </button>
          </div>
        ) : (
          <div
            className="relative flex items-center justify-center transition-transform duration-150 ease-out"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
          >
            <img
              ref={imgRef}
              key={`${optimizedUrl}-${useCors}-${retryKey}`}
              src={optimizedUrl}
              alt={altText}
              crossOrigin={useCors ? 'anonymous' : undefined}
              draggable={false}
              onLoad={() => setLoaded(true)}
              onError={() => {
                if (useCors) {
                  setUseCors(false);
                  return;
                }
                setError(true);
                setLoaded(true);
              }}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              className={`protected-artwork max-h-[72vh] w-auto max-w-full rounded-2xl object-contain transition-opacity duration-300 ${
                loaded ? 'opacity-100' : 'opacity-0'
              } ${fullscreenMode ? 'max-h-[82vh]' : ''}`}
            />
            <div
              aria-hidden="true"
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              className="protected-artwork absolute inset-0"
            />
          </div>
        )}
      </div>

      {!fullscreenMode && loaded && !error && (
        <div className="border-t border-amber-100/80 bg-amber-50/40 px-4 py-2 text-center text-xs font-medium text-slate-500">
          {t.pinchHint}
        </div>
      )}
    </div>
  );

  return (
    <>
      {renderViewerSurface(false)}

      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-xs"
          onContextMenu={(e) => e.preventDefault()}
        >
          {renderViewerSurface(true)}
        </div>
      )}
    </>
  );
}
