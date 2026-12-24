export type Reading = {
  customTitle?: string;
  position: number;
  added: number;
  recent: number;
  total: number;
  favorite: boolean;
  status: "Unread" | "Reading" | "Completed";
  marks: number[];
};
export type Change =
  | { kind: "title"; value: string }
  | { kind: "favorite" | "read" | "unread" }
  | { kind: "bookmark"; page: number }
  | { kind: "position"; page: number; total: number };
export type Book = Reading & {
  id: string;
  name: string;
  format: "cbz" | "cbr" | "pdf" | "cb7" | "cbt" | "rar" | "zip" | "epub";
  version: string;
};
export type Folder = {
  individual?: boolean;
  id: string;
  name: string;
  children: (Book | Folder)[];
  count: number;
  unavailable?: boolean;
};
export type Management =
  | { kind: "list" | "clear" }
  | { kind: "watch"; enabled: boolean }
  | { kind: "remove"; id: string };
export type Sources = {
  watch: boolean;
  covers: number;
  paths: { name: string; id: string }[];
};
export interface Bridge {
  manage(request: Management): Promise<Sources>;
  library(add: boolean): Promise<Folder[]>;
  open(
    id: string,
  ): Promise<
    { pdfSize: number; version: string } | { count: number; members?: string[] }
  >;
  range(
    id: string,
    request: { version: string; begin: number; end: number },
  ): Promise<Uint8Array>;
  cover(id: string): Promise<{ version: string; data?: Uint8Array }>;
  cache(
    id: string,
    request: { version: string; data: Uint8Array },
  ): Promise<void>;
  page(id: string, index: number): Promise<Uint8Array>;
  change(id: string, change: Change): Promise<Reading>;
  reveal(id: string): Promise<void>;
  onChange(callback: () => void): () => void;
  onDrop(callback: () => void): () => void;
  dropped(): Promise<{ roots: Folder[]; openId?: string }>;
}
declare global {
  interface Window {
    folio: Bridge;
  }
}
