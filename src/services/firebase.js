import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

function requireDb() {
  if (!db) {
    throw new Error('Firebase is not configured. Check your .env variables.');
  }
  return db;
}

function mapDoc(snapshot) {
  return { id: snapshot.id, ...snapshot.data() };
}

/* ============================================================================
 * PUBLIC VIEWER QUERIES
 * ========================================================================== */

/**
 * Fetches a single published book matching the given slug.
 * @param {string} slug
 */
export async function getPublishedBookBySlug(slug) {
  const database = requireDb();
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  if (!normalizedSlug) return null;

  // Admins can preview both published and draft books; public visitors only query published books
  const constraints = [where('slug', '==', normalizedSlug)];
  if (!auth?.currentUser) {
    constraints.push(where('isPublished', '==', true));
  }

  const q = query(collection(database, 'books'), ...constraints, limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return mapDoc(snap.docs[0]);
}

/**
 * Fetches all published books ordered by `order` ascending.
 * Uses a single-field filter and sorts client-side so no composite index is required.
 */
export async function getPublishedBooks() {
  const database = requireDb();
  const q = query(
    collection(database, 'books'),
    where('isPublished', '==', true)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map(mapDoc)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

/**
 * Fetches published books flagged for cross-promotion (`showInPromotions`),
 * optionally excluding the currently viewed book.
 * @param {string} [excludeBookId]
 */
export async function getPromotedBooks(excludeBookId) {
  const published = await getPublishedBooks();
  return published.filter(
    (book) => book.showInPromotions === true && book.id !== excludeBookId
  );
}

/**
 * Fetches a specific page document inside a book by its numeric `pageNumber`.
 * @param {string} bookId
 * @param {number} pageNumber
 */
export async function getPageByNumber(bookId, pageNumber) {
  const database = requireDb();
  const q = query(
    collection(database, 'books', bookId, 'pages'),
    where('pageNumber', '==', Number(pageNumber)),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return mapDoc(snap.docs[0]);
}

/**
 * Fetches all pages for a book sorted by `pageNumber` ascending.
 * @param {string} bookId
 */
export async function getBookPages(bookId) {
  const database = requireDb();
  const q = query(
    collection(database, 'books', bookId, 'pages'),
    orderBy('pageNumber', 'asc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(mapDoc);
}

/* ============================================================================
 * ADMIN BOOKS CRUD
 * ========================================================================== */

/**
 * Fetches every book (published & draft) for the Admin Dashboard.
 */
export async function getAllBooks() {
  const database = requireDb();
  const q = query(collection(database, 'books'), orderBy('order', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(mapDoc);
}

/**
 * Fetches a single book by ID.
 * @param {string} bookId
 */
export async function getBookById(bookId) {
  const database = requireDb();
  const snap = await getDoc(doc(database, 'books', bookId));
  return snap.exists() ? mapDoc(snap) : null;
}

/**
 * Checks whether a book slug is already used by another book.
 * @param {string} slug
 * @param {string} [excludeBookId]
 * @returns {Promise<boolean>}
 */
export async function isSlugTaken(slug, excludeBookId) {
  const database = requireDb();
  const q = query(
    collection(database, 'books'),
    where('slug', '==', String(slug).trim().toLowerCase()),
    limit(2)
  );
  const snap = await getDocs(q);
  return snap.docs.some((d) => d.id !== excludeBookId);
}

/**
 * Creates a new coloring book document.
 * @param {object} data
 */
export async function createBook(data) {
  const database = requireDb();
  const slug = String(data.slug || '').trim().toLowerCase();
  if (!slug) throw new Error('Book slug is required.');

  if (await isSlugTaken(slug)) {
    throw new Error(`SLUG_EXISTS:${slug}`);
  }

  const payload = {
    title: String(data.title || '').trim(),
    slug,
    description: String(data.description || '').trim(),
    coverUrl: String(data.coverUrl || '').trim(),
    coverFileId: String(data.coverFileId || '').trim(),
    ctaText: String(data.ctaText || '').trim(),
    ctaUrl: String(data.ctaUrl || '').trim(),
    isPublished: Boolean(data.isPublished),
    showInPromotions: Boolean(data.showInPromotions),
    allowPageNav: Boolean(data.allowPageNav),
    order: Number.isFinite(Number(data.order)) ? Number(data.order) : 0,
    pageCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(database, 'books'), payload);
  return docRef.id;
}

/**
 * Updates an existing coloring book document.
 * @param {string} bookId
 * @param {object} data
 */
export async function updateBook(bookId, data) {
  const database = requireDb();
  const updates = { ...data, updatedAt: serverTimestamp() };

  if (typeof updates.slug === 'string') {
    const normalizedSlug = updates.slug.trim().toLowerCase();
    if (!normalizedSlug) throw new Error('Book slug is required.');
    if (await isSlugTaken(normalizedSlug, bookId)) {
      throw new Error(`SLUG_EXISTS:${normalizedSlug}`);
    }
    updates.slug = normalizedSlug;
  }

  // Never overwrite createdAt
  delete updates.createdAt;
  delete updates.id;

  await updateDoc(doc(database, 'books', bookId), updates);
}

/**
 * Persists a new ordering of books in a single Firestore batch.
 * @param {Array<{ id: string }>} orderedBooks
 */
export async function reorderBooks(orderedBooks) {
  const database = requireDb();
  const batch = writeBatch(database);
  orderedBooks.forEach((book, index) => {
    batch.update(doc(database, 'books', book.id), {
      order: index,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

/**
 * Deletes a book and all documents inside its `pages` subcollection.
 * @param {string} bookId
 */
export async function deleteBook(bookId) {
  const database = requireDb();
  const pagesSnap = await getDocs(collection(database, 'books', bookId, 'pages'));

  // Firestore batches support up to 500 operations
  const chunkSize = 400;
  for (let i = 0; i < pagesSnap.docs.length; i += chunkSize) {
    const batch = writeBatch(database);
    const chunk = pagesSnap.docs.slice(i, i + chunkSize);
    chunk.forEach((pageDoc) => batch.delete(pageDoc.ref));
    await batch.commit();
  }

  await deleteDoc(doc(database, 'books', bookId));
}

/* ============================================================================
 * ADMIN PAGES CRUD
 * ========================================================================== */

/**
 * Creates or updates a single page inside `books/{bookId}/pages`
 * and keeps `books/{bookId}.pageCount` in sync.
 * @param {string} bookId
 * @param {{ pageNumber: number, title: string, imageUrl: string, imageFileId?: string }} pageData
 * @param {string} [existingPageId]
 */
export async function savePage(bookId, pageData, existingPageId = null) {
  const database = requireDb();
  const payload = {
    pageNumber: Number(pageData.pageNumber),
    title: String(pageData.title || '').trim(),
    imageUrl: String(pageData.imageUrl || '').trim(),
    imageFileId: String(pageData.imageFileId || '').trim(),
    updatedAt: serverTimestamp(),
  };

  const bookRef = doc(database, 'books', bookId);

  if (existingPageId) {
    const pageRef = doc(database, 'books', bookId, 'pages', existingPageId);
    const batch = writeBatch(database);
    batch.update(pageRef, payload);
    batch.update(bookRef, { updatedAt: serverTimestamp() });
    await batch.commit();
    return existingPageId;
  }

  const newPageRef = doc(collection(database, 'books', bookId, 'pages'));
  const batch = writeBatch(database);
  batch.set(newPageRef, payload);
  batch.update(bookRef, {
    pageCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return newPageRef.id;
}

/**
 * Batch-creates multiple pages after a bulk ImageKit upload.
 * @param {string} bookId
 * @param {Array<{ pageNumber: number, title: string, imageUrl: string, imageFileId?: string }>} pages
 */
export async function batchCreatePages(bookId, pages) {
  const database = requireDb();
  if (!pages.length) return;

  const bookRef = doc(database, 'books', bookId);
  const chunkSize = 400;

  for (let i = 0; i < pages.length; i += chunkSize) {
    const chunk = pages.slice(i, i + chunkSize);
    const batch = writeBatch(database);

    chunk.forEach((p) => {
      const pageRef = doc(collection(database, 'books', bookId, 'pages'));
      batch.set(pageRef, {
        pageNumber: Number(p.pageNumber),
        title: String(p.title || '').trim(),
        imageUrl: String(p.imageUrl || '').trim(),
        imageFileId: String(p.imageFileId || '').trim(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.update(bookRef, {
      pageCount: increment(chunk.length),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  }
}

/**
 * Reorders pages and updates their `pageNumber` sequentially (1..N).
 * @param {string} bookId
 * @param {Array<{ id: string, pageNumber?: number }>} orderedPages
 */
export async function reorderPages(bookId, orderedPages) {
  const database = requireDb();
  const bookRef = doc(database, 'books', bookId);
  const chunkSize = 400;

  for (let i = 0; i < orderedPages.length; i += chunkSize) {
    const chunk = orderedPages.slice(i, i + chunkSize);
    const batch = writeBatch(database);

    chunk.forEach((page, idx) => {
      const pageNum = i + idx + 1;
      batch.update(doc(database, 'books', bookId, 'pages', page.id), {
        pageNumber: pageNum,
        updatedAt: serverTimestamp(),
      });
    });

    if (i + chunkSize >= orderedPages.length) {
      batch.update(bookRef, {
        pageCount: orderedPages.length,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }
}

/**
 * Deletes a single page and decrements `books/{bookId}.pageCount`.
 * @param {string} bookId
 * @param {string} pageId
 */
export async function deletePage(bookId, pageId) {
  const database = requireDb();
  const batch = writeBatch(database);
  batch.delete(doc(database, 'books', bookId, 'pages', pageId));
  batch.update(doc(database, 'books', bookId), {
    pageCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

/**
 * Deletes multiple pages in batches and decrements `books/{bookId}.pageCount`.
 * @param {string} bookId
 * @param {string[]} pageIds
 */
export async function batchDeletePages(bookId, pageIds) {
  const database = requireDb();
  if (!pageIds.length) return;
  const bookRef = doc(database, 'books', bookId);
  const chunkSize = 400;

  for (let i = 0; i < pageIds.length; i += chunkSize) {
    const chunk = pageIds.slice(i, i + chunkSize);
    const batch = writeBatch(database);
    chunk.forEach((pageId) => {
      batch.delete(doc(database, 'books', bookId, 'pages', pageId));
    });
    batch.update(bookRef, {
      pageCount: increment(-chunk.length),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  }
}
