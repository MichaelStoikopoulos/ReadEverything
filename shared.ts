export type Book = {
  id: string;
  name: string;
  format: "cbz" | "cbr" | "pdf";
  position: number;
};
export type Folder = {
  id: string;
  name: string;
  children: (Book | Folder)[];
  count: number;
  unavailable?: boolean;
};
export interface Bridge {
  library(add: boolean): Promise<Folder[]>;
  open(
    id: string,
  ): Promise<{ pdfSize: number; version: string } | { count: number }>;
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
  save(id: string, index: number): Promise<void>;
}
declare global {
  interface Window {
    folio: Bridge;
  }
}
