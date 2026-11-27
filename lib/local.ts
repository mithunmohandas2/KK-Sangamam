import Dexie, { type Table } from 'dexie';
import type { AppData, QueuedOperation } from './types';

class SangamamDatabase extends Dexie {
  declare snapshots: Table<{ id: string; data: AppData }, string>;
  declare queue: Table<QueuedOperation, string>;
}

export const local = new SangamamDatabase('sangamam');
local.version(1).stores({ snapshots: 'id', queue: 'op,created' });
