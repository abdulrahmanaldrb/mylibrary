# Interactive Coloring Book Web Application & Admin Dashboard

A production-ready, mobile-first **Interactive Coloring Book QR Companion & Admin Dashboard** built with **React (Vite + Tailwind CSS)**, **Firebase (Auth & Cloud Firestore)**, and **ImageKit.io** CDN & uploads.

## Features
- **Public QR Viewer (`/view?book=<slug>&page=<num>` & `/book/:slug/:num`):**
  - RTL Arabic default (`Cairo` / `Tajawal`) with instant `AR / EN` toggle.
  - High-resolution colored reference viewer via ImageKit CDN (`?tr=w-1080,q-85,f-auto`).
  - Smooth loading skeleton, pinch-to-zoom, pan, double-tap zoom, and fullscreen mode.
  - Light artwork protection (disabled right-click, drag-and-drop, and text selection without breaking mobile scroll).
  - Toggleable Previous / Next page navigation and "Discover More Books" cross-promotion carousel.
  - Friendly fallback screen for missing books or pages.
- **Admin Dashboard (`/admin`):**
  - Protected by Firebase Authentication (Email & Password).
  - Full Books CRUD with cover upload via ImageKit, ordering, publish toggle, and CTA settings.
  - Drag-and-drop bulk page upload with automatic filename page-number parsing (`1.jpg`, `02.png`, etc.) and live progress bars.
  - Built-in QR Code Generator & Export Center with customizable size, error correction (`H`), optional page labels (`P.01`), single PNG/SVG downloads, and batch ZIP export (`jszip` + `file-saver`).

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Environment files:**
   - Copy `.env.example` to `.env` and fill in your `VITE_*` variables.
   - Put `IMAGEKIT_PRIVATE_KEY=private_...` inside `.env.server` (never exposed to the frontend).
3. **Run locally:**
   ```bash
   npm run dev
   ```
   Vite automatically serves `/api/imagekit-auth` during local development using `.env.server`.

## Deploying to Vercel via GitHub

1. Push the repository to GitHub (`.env` and `.env.server` are gitignored automatically).
2. Import the repository in **Vercel** (`Framework Preset: Vite`).
3. Add these **Environment Variables** in Vercel Project Settings:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_IMAGEKIT_PUBLIC_KEY`
   - `VITE_IMAGEKIT_URL_ENDPOINT`
   - `VITE_IMAGEKIT_AUTH_ENDPOINT` = `/api/imagekit-auth`
   - `VITE_IMAGEKIT_BASE_FOLDER` = `/Mylibrary`
   - `IMAGEKIT_PRIVATE_KEY` (Server-only, used by `api/imagekit-auth.js`)
4. Deploy! `vercel.json` handles SPA routing and `api/imagekit-auth.js` handles secure ImageKit upload signatures.
5. Make sure [firestore.rules](file:///c:/xampp/htdocs/MyLibrary/firestore.rules) and [firestore.indexes.json](file:///c:/xampp/htdocs/MyLibrary/firestore.indexes.json) are deployed in Firebase Console.
