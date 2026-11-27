export const kinds = ['events', 'programs', 'participants', 'achievers', 'executives', 'feedback', 'users'] as const;
export type Kind = (typeof kinds)[number];
export type Action = 'save' | 'delete' | 'complete' | 'reorder';

export const roles = ['Admin', 'Coordinator', 'Member'] as const;
export type SessionUser = {
  username: string;
  role: (typeof roles)[number];
};

export type DataRecord = {
  _id: string;
  name?: string;
  father?: string;
  mother?: string;
  relation?: string;
  details?: string;
  photo?: string;
  position?: string;
  venue?: string;
  map?: string;
  date?: string;
  start?: string;
  mobile?: string;
  comments?: string;
  username?: string;
  password?: string;
  role?: string;
  participants?: string;
  events?: string;
  duration?: number | string;
  rating?: number | string;
  order?: number;
  completed?: boolean;
  ids?: string[];
};

export type AppData = Partial<Record<Kind, DataRecord[]>> & { user?: SessionUser | null };

export type QueuedOperation = {
  kind: Kind;
  action: Action;
  intent?: 'create' | 'update';
  importId?: string;
  record: DataRecord;
  event: string;
  op: string;
  created: number;
  owner: string;
  photo: File | null;
};
