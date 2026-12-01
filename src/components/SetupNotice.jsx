import { AlertTriangle } from 'lucide-react';
import { isFirebaseConfigured } from '../services/firebase';
import { isImageKitConfigured } from '../services/imagekit';

export default function SetupNotice({ checkImageKit = false }) {
  const missingFirebase = !isFirebaseConfigured;
  const missingImageKit = checkImageKit && !isImageKitConfigured;

  if (!missingFirebase && !missingImageKit) return null;

  return (
    <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 shadow-xs">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="space-y-1">
          <p className="font-bold">إعدادات البيئة المطلوبة (.env)</p>
          {missingFirebase && (
            <p className="text-xs leading-relaxed">
              متغيرات Firebase غير مكتملة في ملف <code className="rounded bg-amber-100 px-1">.env</code>.
              انسخ <code className="rounded bg-amber-100 px-1">.env.example</code> وأضف مفاتيح مشروع Firebase.
            </p>
          )}
          {missingImageKit && (
            <p className="text-xs leading-relaxed">
              متغيرات ImageKit (<code className="rounded bg-amber-100 px-1">VITE_IMAGEKIT_PUBLIC_KEY</code>،{' '}
              <code className="rounded bg-amber-100 px-1">VITE_IMAGEKIT_URL_ENDPOINT</code>،{' '}
              <code className="rounded bg-amber-100 px-1">VITE_IMAGEKIT_AUTH_ENDPOINT</code>) غير مكتملة لرفع الصور.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
