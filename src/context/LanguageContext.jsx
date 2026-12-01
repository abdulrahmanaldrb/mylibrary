import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const TRANSLATIONS = {
  ar: {
    appTitle: 'مكتبة التلوين التفاعلية',
    appSubtitle: 'المرجع اللوني السريع لكتب التلوين',
    switchLang: 'English',
    adminPanel: 'لوحة التحكم',
    backToHome: 'الصفحة الرئيسية',
    pageIndicator: (current, total) =>
      total > 0 ? `صفحة ${current} من ${total}` : `صفحة ${current}`,
    pagesCount: (count) => `${count} صفحة`,
    prevPage: 'الصفحة السابقة',
    nextPage: 'الصفحة التالية',
    zoomIn: 'تكبير',
    zoomOut: 'تصغير',
    resetZoom: 'إعادة ضبط',
    fullscreen: 'عرض كامل',
    closeFullscreen: 'إغلاق',
    pinchHint: 'اسحب بإصبعين للتكبير أو انقر مرتين',
    keepScreenAwake: 'إبقاء الشاشة مضاءة',
    screenAwakeOn: 'الشاشة مضاءة',
    colorPickerTool: 'معرفة اللون',
    colorPickerHint: 'اضغط على أي جزء في الرسمة لمعرفة اسمه اللوني',
    colorPickerUnavailable: 'تعذر قراءة اللون لهذه الصورة الخارجية',
    sharePage: 'مشاركة',
    linkCopied: 'تم نسخ رابط الصفحة',
    searchBooksPlaceholder: 'ابحث عن كتاب...',
    filterAll: 'الكل',
    filterPublished: 'منشور',
    filterDraft: 'مسودة',
    printQrSheet: 'طباعة ورقة ملصقات (A4)',
    selectAll: 'تحديد الكل',
    clearSelection: 'إلغاء التحديد',
    deleteSelected: 'حذف المحدد',
    openInViewer: 'فتح في العارض',
    searchPagesPlaceholder: 'بحث برقم الصفحة أو الاسم...',
    loadingArtwork: 'جاري تحميل الرسمة الملونة...',
    artworkError: 'تعذر تحميل الصورة. تأكد من الاتصال بالإنترنت.',
    retry: 'إعادة المحاولة',
    discoverMoreBooks: 'اكتشف باقي كتبنا',
    discoverMoreSubtitle: 'مجموعة مميزة من كتب التلوين التفاعلية للأطفال والكبار',
    defaultCta: 'اطلب الكتاب',
    browseBook: 'تصفح الكتاب',
    notFoundTitle: 'عذراً، لم نجد هذه الصفحة!',
    notFoundSubtitle:
      'يبدو أن رمز QR غير مكتمل أو أن هذا الكتاب غير منشور حالياً. يمكنك تصفح باقي كتبنا بالأسفل.',
    goHomeBtn: 'العودة إلى المكتبة',
    heroTitle: 'مرحباً بك في عالم الألوان!',
    heroSubtitle:
      'امسح رمز QR الموجود في صفحة التلوين لعرض الرسمة الملونة كمرجع سريع أثناء التلوين.',
    publishedBooksTitle: 'كتب التلوين المتاحة',
    noBooksYet: 'لا توجد كتب منشورة حالياً.',
    startColoring: 'عرض الصفحة الأولى',
    // Admin
    adminLoginTitle: 'تسجيل دخول المشرف',
    adminLoginSubtitle: 'أدخل البريد الإلكتروني وكلمة المرور لإدارة الكتب والصفحات',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    signIn: 'تسجيل الدخول',
    signingIn: 'جاري التحقق...',
    signOut: 'تسجيل الخروج',
    navOverview: 'نظرة عامة',
    navBooks: 'إدارة الكتب',
    navPages: 'إدارة الصفحات والصور',
    navQrCenter: 'مركز رموز QR',
    viewPublicSite: 'عرض الموقع',
    totalBooks: 'إجمالي الكتب',
    publishedBooks: 'الكتب المنشورة',
    totalPages: 'إجمالي الصفحات',
    featuredBooks: 'الكتب المروّجة',
    quickActions: 'إجراءات سريعة',
    addNewBook: 'إضافة كتاب جديد',
    uploadPages: 'رفع صفحات',
    generateQrCodes: 'تصدير رموز QR',
    recentBooks: 'الكتب المضافة حديثاً',
    bookTitle: 'عنوان الكتاب',
    bookSlug: 'المعرف الرابط (Slug)',
    bookDescription: 'وصف قصير',
    coverImage: 'صورة الغلاف',
    uploadCover: 'رفع الغلاف عبر ImageKit',
    ctaText: 'نص زر الطلب (CTA)',
    ctaUrl: 'رابط المتجر / الواتساب',
    isPublished: 'منشور للعامة',
    showInPromotions: 'إظهار في قسم "اكتشف باقي كتبنا"',
    allowPageNav: 'تفعيل أزرار "الصفحة السابقة" و"الصفحة التالية"',
    saveBook: 'حفظ الكتاب',
    editBook: 'تعديل الكتاب',
    deleteBook: 'حذف الكتاب',
    cancel: 'إلغاء',
    confirmDelete: 'تأكيد الحذف',
    published: 'منشور',
    draft: 'مسودة',
    featured: 'مروّج',
    managePages: 'إدارة الصفحات',
    qrCodes: 'رموز QR',
    bulkDropTitle: 'اسحب وأفلت صور الصفحات هنا للرفع الجماعي',
    bulkDropSubtitle:
      'سيتم قراءة أرقام الصفحات تلقائياً من أسماء الملفات (مثل 1.jpg، 02.png) وترتيبها عبر ImageKit.',
    selectFiles: 'اختيار ملفات الصور',
    startUpload: 'بدء الرفع وحفظ الصفحات',
    uploading: 'جاري الرفع...',
    addSinglePage: 'إضافة صفحة واحدة',
    pageNumber: 'رقم الصفحة',
    characterTitle: 'اسم الشخصية / المشهد',
    autoRenumber: 'إعادة ترقيم تلقائي (1..N)',
    downloadPng: 'تحميل PNG',
    downloadSvg: 'تحميل SVG',
    downloadAllZip: 'تحميل جميع الرموز (ZIP)',
    qrDomain: 'رابط الموقع الأساسي للرموز',
    qrSize: 'حجم الرمز (بالبكسل)',
    qrCorrection: 'مستوى تصحيح الأخطاء',
    qrIncludeLabel: 'إظهار رقم الصفحة أسفل الرمز',
    qrLabelPrefix: 'بادئة التسمية',
    qrFormat: 'صيغة ملفات الـ ZIP',
    copyUrl: 'نسخ الرابط',
  },
  en: {
    appTitle: 'Interactive Coloring Library',
    appSubtitle: 'Instant Colored Reference Companion',
    switchLang: 'العربية',
    adminPanel: 'Admin Dashboard',
    backToHome: 'Home',
    pageIndicator: (current, total) =>
      total > 0 ? `Page ${current} of ${total}` : `Page ${current}`,
    pagesCount: (count) => `${count} pages`,
    prevPage: 'Previous Page',
    nextPage: 'Next Page',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    resetZoom: 'Reset',
    fullscreen: 'Fullscreen',
    closeFullscreen: 'Close',
    pinchHint: 'Pinch with two fingers or double-tap to zoom',
    keepScreenAwake: 'Keep Screen On',
    screenAwakeOn: 'Screen On',
    colorPickerTool: 'Color Finder',
    colorPickerHint: 'Tap anywhere on the artwork to see its color name',
    colorPickerUnavailable: 'Color sampling unavailable for this external image',
    sharePage: 'Share',
    linkCopied: 'Page link copied',
    searchBooksPlaceholder: 'Search books...',
    filterAll: 'All',
    filterPublished: 'Published',
    filterDraft: 'Draft',
    printQrSheet: 'Print A4 Sticker Sheet',
    selectAll: 'Select All',
    clearSelection: 'Clear Selection',
    deleteSelected: 'Delete Selected',
    openInViewer: 'Open in Viewer',
    searchPagesPlaceholder: 'Search by page # or title...',
    loadingArtwork: 'Loading colored artwork...',
    artworkError: 'Could not load image. Please check your connection.',
    retry: 'Retry',
    discoverMoreBooks: 'Discover More Books',
    discoverMoreSubtitle: 'Explore our collection of interactive coloring books',
    defaultCta: 'Order Book',
    browseBook: 'Browse Book',
    notFoundTitle: 'Oops! Page Not Found',
    notFoundSubtitle:
      'This QR link may be invalid or the book is currently unpublished. Check out our other books below.',
    goHomeBtn: 'Back to Library',
    heroTitle: 'Welcome to the World of Colors!',
    heroSubtitle:
      'Scan the QR code on any coloring page to view the high-resolution colored reference right on your phone.',
    publishedBooksTitle: 'Available Coloring Books',
    noBooksYet: 'No published coloring books yet.',
    startColoring: 'View Page 1',
    // Admin
    adminLoginTitle: 'Admin Sign In',
    adminLoginSubtitle: 'Sign in with your Firebase Email & Password to manage books and pages',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    signIn: 'Sign In',
    signingIn: 'Signing in...',
    signOut: 'Sign Out',
    navOverview: 'Overview',
    navBooks: 'Books Manager',
    navPages: 'Pages & Artwork',
    navQrCenter: 'QR Export Center',
    viewPublicSite: 'Public Site',
    totalBooks: 'Total Books',
    publishedBooks: 'Published Books',
    totalPages: 'Total Pages',
    featuredBooks: 'Promoted Books',
    quickActions: 'Quick Actions',
    addNewBook: 'Add New Book',
    uploadPages: 'Upload Pages',
    generateQrCodes: 'Export QR Codes',
    recentBooks: 'Recent Books',
    bookTitle: 'Book Title',
    bookSlug: 'URL Slug',
    bookDescription: 'Short Description',
    coverImage: 'Cover Image',
    uploadCover: 'Upload Cover via ImageKit',
    ctaText: 'CTA Button Label',
    ctaUrl: 'Store / WhatsApp URL',
    isPublished: 'Published publicly',
    showInPromotions: 'Show in "Discover More Books"',
    allowPageNav: 'Enable "Previous Page" & "Next Page" buttons',
    saveBook: 'Save Book',
    editBook: 'Edit Book',
    deleteBook: 'Delete Book',
    cancel: 'Cancel',
    confirmDelete: 'Confirm Delete',
    published: 'Published',
    draft: 'Draft',
    featured: 'Featured',
    managePages: 'Manage Pages',
    qrCodes: 'QR Codes',
    bulkDropTitle: 'Drag & drop page images here for bulk upload',
    bulkDropSubtitle:
      'Page numbers are parsed automatically from filenames (e.g., 1.jpg, 02.png) and uploaded via ImageKit.',
    selectFiles: 'Select Image Files',
    startUpload: 'Upload & Save Pages',
    uploading: 'Uploading...',
    addSinglePage: 'Add Single Page',
    pageNumber: 'Page Number',
    characterTitle: 'Character / Episode Name',
    autoRenumber: 'Auto-renumber (1..N)',
    downloadPng: 'Download PNG',
    downloadSvg: 'Download SVG',
    downloadAllZip: 'Download All QR Codes (ZIP)',
    qrDomain: 'Base Domain for QR URLs',
    qrSize: 'QR Size (px)',
    qrCorrection: 'Error Correction Level',
    qrIncludeLabel: 'Show page label below QR',
    qrLabelPrefix: 'Label Prefix',
    qrFormat: 'ZIP Export Format',
    copyUrl: 'Copy URL',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('coloring_lang') || 'ar';
    } catch {
      return 'ar';
    }
  });

  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem('coloring_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, dir]);

  const value = useMemo(
    () => ({
      lang,
      dir,
      isRtl: dir === 'rtl',
      setLang,
      toggleLanguage: () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar')),
      t: TRANSLATIONS[lang] || TRANSLATIONS.ar,
    }),
    [lang, dir]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
