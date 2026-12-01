import { useCallback, useRef, useState } from 'react';
import {
  AlertCircle,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildImageKitUrl } from '../services/imagekit';
import { useLanguage } from '../context/LanguageContext';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

/**
 * High-resolution colored reference viewer with ImageKit CDN optimization,
 * loading skeleton, zoom/pinch-to-view, fullscreen lightbox, and light artwork
 * protection (disabled right-click, drag, and text selection without breaking mobile scroll).
 */
export default function ProtectedArtwork({ imageUrl, altText }) {
  const { t } = useLanguage();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef(null);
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
    setZoom((prev) => {
      if (prev > 1.05) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return 2;
    });
  };

  // Pointer drag when zoomed in
  const handlePointerDown = (e) => {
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
    if (!dragStateRef.current.active || zoom <= 1) return;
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

  // Native two-finger pinch zoom while keeping normal single-finger vertical scroll at zoom === 1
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
    } else if (e.touches.length === 1) {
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
      ref={fullscreenMode ? undefined : containerRef}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`protected-artwork relative flex flex-col overflow-hidden ${
        fullscreenMode
          ? 'h-full w-full bg-slate-950/95'
          : 'rounded-3xl border-2 border-amber-200/80 bg-white shadow-xl shadow-orange-100/60'
      }`}
    >
      {/* Zoom Toolbar */}
      <div
        className={`z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 ${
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

          <span className="min-w-[3.5rem] text-center text-xs font-bold tabular-nums">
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

        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/70 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-amber-50"
        >
          {fullscreenMode ? (
            <>
              <Minimize2 className="h-3.5 w-3.5 text-orange-500" />
              <span>{t.closeFullscreen}</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5 text-orange-500" />
              <span>{t.fullscreen}</span>
            </>
          )}
        </button>
      </div>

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
        } ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
      >
        {/* Loading Skeleton */}
        {!loaded && !error && (
          <div className="absolute inset-4 flex flex-col items-center justify-center gap-3 rounded-2xl skeleton-shimmer">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-200 border-t-orange-500" />
            <p className="text-sm font-semibold text-slate-500">{t.loadingArtwork}</p>
          </div>
        )}

        {/* Error State */}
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
              key={`${optimizedUrl}-${retryKey}`}
              src={optimizedUrl}
              alt={altText}
              draggable={false}
              onLoad={() => setLoaded(true)}
              onError={() => {
                setError(true);
                setLoaded(true);
              }}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              className={`protected-artwork max-h-[72vh] w-auto max-w-full rounded-2xl object-contain transition-opacity duration-300 ${
                loaded ? 'opacity-100' : 'opacity-0'
              } ${fullscreenMode ? 'max-h-[82vh]' : ''}`}
            />
            {/* Transparent protective shield preventing long-press/drag on image element */}
            <div
              aria-hidden="true"
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              className="protected-artwork absolute inset-0"
            />
          </div>
        )}
      </div>

      {/* Subtle mobile hint */}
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
