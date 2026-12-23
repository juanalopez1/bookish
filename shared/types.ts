// Los datos de Bookish: qué tiene cada cosa. Lo usan el frontend y el backend, así los dos hablan de lo mismo.

export type Format = "paper" | "ebook" | "audio";
export type Medium = "own" | "borrowed" | "library" | "app";
export type Ownership = "owned" | "borrowed" | "wishlist";
export type PhysicalStatus = "read" | "unread";
export type PhotoKind = "avatar" | "banner";
export type Lang = "es" | "en";

// Un libro. Según de dónde venga, su identificador está en key (Open Library, listas) o en id (biblioteca).
export interface Book {
  key?: string;
  id?: string;
  title: string;
  author?: string;
  cover?: string;
}

// ---- Personas ----
export interface User {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  createdAt: string;
  goal: number;
  avatar: string; // dirección de la foto, o "" si no tiene
}
export interface PublicProfile extends User {
  banner: string;
  following: boolean;
  followers: number;
  followingCount: number;
  readings: number;
  yearCount: number;
}
// Lo que cada persona ve de su propia cuenta.
export interface OwnUser extends User {
  email: string;
  emailVerified: boolean;
  pendingEmail: string;
  canVerifyEmail: boolean;
  banner: string;
  canUploadPhotos: boolean;
  isAdmin: boolean;
  reportedPhotos: number;
}

// ---- Diario y feed ----
export interface Comment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
  user?: User;
}
export interface Reading {
  id: string;
  userId: string;
  bookId: string;
  book: Book;
  startedAt: string; // fechas como "2026-12-21", o "" si no hay
  finishedAt: string;
  abandonedAt?: string;
  abandonedPage?: string; // la página y el motivo solo los recibe quien lo abandonó
  abandonedReason?: string;
  format: string;
  medium: string;
  rating: number; // de 0 (sin puntuar) a 5, con medias
  review: string;
  draft?: string; // la reseña sin publicar: solo la recibe quien la escribe
  spoilers: boolean;
  reread: boolean;
  loved?: boolean;
  createdAt: string;
  user?: User;
  likes: number;
  liked: boolean;
  comments: Comment[];
}
export type PostKind = "note" | "quote" | "repost";
export interface Post {
  id: string;
  userId: string;
  kind: PostKind;
  text: string;
  book: Book | null;
  page?: string;
  spoilers?: boolean;
  originalPostId: string | null;
  createdAt: string;
  user?: User;
  likes: number;
  liked: boolean;
  comments: Comment[];
  original: Post | null;
}
export type FeedItem =
  { type: "reading"; createdAt: string; data: Reading } | { type: "post"; createdAt: string; data: Post };

// ---- Biblioteca y listas ----
export interface ShelfBook extends Book {
  id: string;
  ownership: string;
  physicalStatus: string;
  format: Format;
  edition: string;
  location: string;
}
export interface ListSummary {
  id: string;
  title: string;
  description: string;
  ranked: boolean;
  public: boolean;
  owner: User;
  count: number;
  covers: { title: string; cover?: string }[];
  likes: number;
  liked: boolean;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
}
export interface BookList extends ListSummary {
  books: Book[];
  comments: Comment[];
}
// Las listas tal como están guardadas: así las manda el perfil.
export interface StoredList {
  id: string;
  userId: string;
  title: string;
  description?: string;
  ranked?: boolean;
  public?: boolean;
  books: Book[];
  createdAt: string;
  updatedAt?: string;
}

// ---- Respuestas armadas ----
export interface ProfileData {
  profile: PublicProfile & { favorites: Book[] };
  readings: Reading[];
  posts: Post[];
  shelf: Book[];
  lists: StoredList[];
}
export interface BookData {
  quotes: Post[];
  avg: number;
  count: number;
  readers: number;
  readingNow: number;
  reviews: Reading[];
  shelf: { ownership: string; physicalStatus: string; format: Format } | null;
  lists: { id: string; title: string; has: boolean }[];
}
export interface PhotoReports {
  photo: string;
  kind: PhotoKind;
  user?: User;
  reports: { user?: User; reason: string; createdAt: string }[];
}
