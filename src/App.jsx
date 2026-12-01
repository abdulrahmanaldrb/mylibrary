import { Suspense, lazy } from 'react';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import BookViewerPage from './pages/viewer/BookViewerPage';
import CatalogHomePage from './pages/viewer/CatalogHomePage';

// Lazy-load Admin bundle so mobile QR viewers stay lightweight and fast
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const BooksManagerPage = lazy(() => import('./pages/admin/BooksManagerPage'));
const PagesManagerPage = lazy(() => import('./pages/admin/PagesManagerPage'));
const QrExportCenterPage = lazy(() => import('./pages/admin/QrExportCenterPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF9F2]">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-200 border-t-orange-500" />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 3500,
              style: {
                borderRadius: '14px',
                fontSize: '13px',
                fontWeight: 600,
              },
            }}
          />

          <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Public Viewer Routes */}
              <Route path="/" element={<CatalogHomePage />} />
              <Route path="/view" element={<BookViewerPage />} />
              <Route path="/book/:bookSlug" element={<BookViewerPage />} />
              <Route path="/book/:bookSlug/:pageNumber" element={<BookViewerPage />} />

              {/* Admin Auth & Dashboard Routes */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="books" element={<BooksManagerPage />} />
                <Route path="pages" element={<PagesManagerPage />} />
                <Route path="qr" element={<QrExportCenterPage />} />
              </Route>

              {/* Graceful Fallback */}
              <Route path="*" element={<BookViewerPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
