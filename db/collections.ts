// Qué guarda Bookish. Cada nombre es una lista de datos: en internet es una fila de D1 y en tu compu, una parte de data/bookish.json.
import type { Book, PhotoKind, PostKind, StoredList } from "../shared/types.ts";

interface EmailToken {
  hash: string;
  email: string;
  sentAt: number;
  expiresAt: number;
}
interface DailyCount {
  day: string;
  count: number;
}
export interface DbUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio?: string;
  goal?: number;
  createdAt: string;
  salt: string;
  passwordHash: string;
  algo?: string;
  avatar?: string; // nombre del archivo de la foto
  banner?: string;
  favorites?: Book[];
  photoTries?: { day: string; n: number };
  emailVerifiedAt?: string;
  pendingEmail?: string;
  emailToken?: EmailToken;
  resetToken?: EmailToken;
  emailSends?: DailyCount;
  resetSends?: DailyCount;
}
export interface DbShelf {
  userId: string;
  bookId: string;
  book: Book;
  ownership: string;
  physicalStatus: string;
  format: string;
  edition: string;
  location: string;
}
export interface DbReading {
  id: string;
  userId: string;
  bookId: string;
  book: Book;
  startedAt: string;
  finishedAt: string;
  abandonedAt?: string;
  abandonedPage?: string;
  abandonedReason?: string;
  format: string;
  medium: string;
  rating: number;
  review: string;
  draft?: string; // la reseña sin publicar
  spoilers: boolean;
  reread: boolean;
  loved?: boolean;
  wish?: Pick<DbShelf, "format" | "edition" | "location">; // cómo estaba en la wishlist, por si vuelve
  createdAt: string;
}
export interface DbPost {
  id: string;
  userId: string;
  kind: PostKind;
  text: string;
  book: Book | null;
  page?: string;
  spoilers?: boolean;
  originalPostId: string | null;
  createdAt: string;
}
interface DbComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}
export interface DbReport {
  id: string;
  key: string;
  kind: PhotoKind;
  userId: string;
  reporterId: string;
  reason: string;
  createdAt: string;
}

export interface Db {
  users: DbUser[]; // cuentas
  shelves: DbShelf[]; // libros de la biblioteca y la wishlist
  readings: DbReading[]; // lecturas del diario
  posts: DbPost[]; // notas, frases y reposts
  follows: { followerId: string; followingId: string }[]; // quién sigue a quién
  likes: { readingId: string; userId: string }[]; // me gusta en lecturas
  comments: (DbComment & { readingId: string })[]; // comentarios en lecturas
  postLikes: { postId: string; userId: string }[];
  postComments: (DbComment & { postId: string })[];
  lists: StoredList[];
  listLikes: { listId: string; userId: string }[];
  listComments: (DbComment & { listId: string })[];
  reports: DbReport[]; // fotos reportadas
}

export const EMPTY_DB = (): Db => ({
  users: [],
  shelves: [],
  readings: [],
  posts: [],
  follows: [],
  likes: [],
  comments: [],
  postLikes: [],
  postComments: [],
  lists: [],
  listLikes: [],
  listComments: [],
  reports: [],
});
export const COLLECTIONS = Object.keys(EMPTY_DB()) as (keyof Db)[];
