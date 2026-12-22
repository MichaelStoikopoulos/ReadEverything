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
  open(id: string): Promise<{ pdf: Uint8Array } | { count: number }>;
  page(id: string, index: number): Promise<Uint8Array>;
  save(id: string, index: number): Promise<void>;
}
declare global {
  interface Window {
    folio: Bridge;
  }
}
