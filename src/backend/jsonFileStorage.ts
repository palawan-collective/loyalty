import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createSeedMultiTenantState,
  normalizeMultiTenantState,
} from '../shared/defaultConfig.ts';
import type { MultiTenantDatabaseState } from '../shared/types.ts';
import { BaseMultiTenantStorageAdapter } from './storage.ts';

/**
 * Local JSON file persistence adapter for Node.js development & self-hosting.
 * Uses serialized write promises to prevent race conditions during concurrent requests.
 */
export class JsonFileStorageAdapter extends BaseMultiTenantStorageAdapter {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath = path.resolve(process.cwd(), 'data', 'loyalty-store.json')) {
    super();
    this.filePath = filePath;
  }

  private async ensureStore(): Promise<MultiTenantDatabaseState> {
    try {
      const content = await fs.readFile(this.filePath, 'utf8');
      return normalizeMultiTenantState(JSON.parse(content));
    } catch {
      const seed = createSeedMultiTenantState();
      await this.writeStore(seed);
      return seed;
    }
  }

  async readStore(): Promise<MultiTenantDatabaseState> {
    await this.writeQueue;
    return this.ensureStore();
  }

  async writeStore(nextStore: MultiTenantDatabaseState): Promise<void> {
    const task = async () => {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(nextStore, null, 2), 'utf8');
      await fs.rename(tmpPath, this.filePath);
    };
    this.writeQueue = this.writeQueue.then(task, task);
    await this.writeQueue;
  }
}
