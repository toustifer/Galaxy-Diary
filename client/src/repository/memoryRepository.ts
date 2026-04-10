import type { MemoryEntry } from "../domain/memoryEntry";
import { STORAGE_KEYS } from "./storageKeys";

export class MemoryRepository {
  list(): MemoryEntry[] {
    const raw = localStorage.getItem(STORAGE_KEYS.entries);
    if (!raw) return [];

    try {
      const parsed = JSON.parse(raw) as MemoryEntry[];
      return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      // If storage is corrupted, reset
      localStorage.removeItem(STORAGE_KEYS.entries);
      return [];
    }
  }

  save(entry: MemoryEntry): void {
    const existing = this.list();
    const next = [entry, ...existing.filter((item) => item.id !== entry.id)];
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(next));
  }
}
