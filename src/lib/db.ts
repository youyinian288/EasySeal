import Dexie, { Table } from "dexie";
import type { SealTemplate } from "@/types/seal";
import type { PdfDocumentRecord } from "@/types/pdf";

class EasySealDatabase extends Dexie {
  seals!: Table<SealTemplate>;
  pdfs!: Table<PdfDocumentRecord>;

  constructor() {
    super("EasySealDB");
    this.version(1).stores({
      seals: "++id, name, createdAt, updatedAt",
    });
    this.version(2).stores({
      seals: "++id, name, createdAt, updatedAt",
      pdfs: "++id, name, size, thumbnail, pageCount, createdAt, updatedAt",
    });
    this.version(3).stores({
      seals: "++id, name, createdAt, updatedAt",
      pdfs: "++id, name, size, pageCount, createdAt, updatedAt",
    });
  }
}

export const db = new EasySealDatabase();
