import { promises as fs } from "node:fs";
import path from "node:path";
import type { StorageProvider } from "./types";

export class LocalStorage implements StorageProvider {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolveKey(key: string): string {
    const fullPath = path.resolve(this.root, key);

    if (!fullPath.startsWith(this.root + path.sep)) {
      throw new Error("Invalid storage key");
    }

    return fullPath;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const fullPath = this.resolveKey(key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, data, { flag: "wx" });
  }

  async get(key: string): Promise<Buffer> {
    return fs.readFile(this.resolveKey(key));
  }

  async delete(key: string): Promise<void> {
    await fs.rm(this.resolveKey(key), { force: true });
  }
}