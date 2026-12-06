export type Status =
  | "unknown"
  | "untested"
  | "available"
  | "retest"
  | "suspect"
  | "damaged"
  | "depleted";
export type Collection = "sources" | "locations" | "projects";
export interface Component {
  id: string;
  code: string;
  name: string;
  model: string;
  marking: string;
  category: string;
  package: string;
  quantity: number;
  unit: string;
  estimated: boolean;
  mode: "single" | "batch";
  status: Status;
  sourceId: string;
  locationId: string;
  specs: string;
  notes: string;
  datasheet: string;
  threshold: number;
  archived: boolean;
  deletedAt?: string;
  archivedBeforeDelete?: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface Entity {
  id: string;
  name: string;
  notes: string;
  parentId: string;
  status: string;
  date: string;
  createdAt: string;
  updatedAt: string;
}
export interface TestRecord {
  id: string;
  componentId: string;
  date: string;
  method: string;
  conditions: string;
  result: string;
  conclusion: "pass" | "fail" | "suspect" | "unknown";
  notes: string;
  createdAt: string;
}
export interface Movement {
  id: string;
  componentId: string;
  delta: number;
  after: number;
  kind: string;
  note: string;
  projectId: string;
  createdAt: string;
}
export interface Attachment {
  id: string;
  ownerType: string;
  ownerId: string;
  name: string;
  filename: string;
  size: number;
  createdAt: string;
}
export interface Dictionary {
  id: string;
  name: string;
}
export interface Snapshot {
  schemaVersion: number;
  sequence?: number;
  components: Component[];
  sources: Entity[];
  locations: Entity[];
  projects: Entity[];
  tests: TestRecord[];
  movements: Movement[];
  attachments: Attachment[];
  packages: Dictionary[];
  categories: Dictionary[];
  settings: {
    language: "zh-CN" | "en-US";
    name: string;
    lowStock: number;
    cameraDeviceId?: string;
    cameraLabel?: string;
  };
  dataPath: string;
  lastBackup: string | null;
  lastDeletionBackup?: string | null;
}
export interface ImportRow {
  row: number;
  errors: string[];
  warnings: string[];
  data: Partial<Component>;
}
export interface ImportPreview {
  token: string;
  rows: ImportRow[];
  valid: number;
  invalid: number;
}
export interface RestorePreview {
  token: string;
  summary: {
    components: number;
    sources: number;
    locations: number;
    projects: number;
    tests: number;
    attachments: number;
    createdAt: string;
  };
}
export type View =
  | "overview"
  | "inventory"
  | "sources"
  | "locations"
  | "projects"
  | "tests"
  | "packages"
  | "history"
  | "settings";
export interface Filter {
  status: string;
  category: string;
  package: string;
  sourceId: string;
  locationId: string;
  stock: string;
  tested: string;
  min: string;
  max: string;
  archived: boolean;
  trashed: boolean;
}
export interface ModalState {
  type:
    | "component"
    | "adjust"
    | "test"
    | "entity"
    | "dictionary"
    | "archive"
    | "delete";
  ids?: string[];
  component?: Component;
  entity?: Entity;
  collection?: Collection;
  quick?: boolean;
  kind?: string;
  dictionary?: "packages" | "categories";
}
export interface StagedImage {
  name: string;
  data: string;
}
declare global {
  interface Window {
    ohmstow?: {
      locale: "zh-CN" | "en-US";
      invoke: (
        action: string,
        payload?: unknown,
      ) => Promise<{ ok: boolean; data?: unknown; error?: string }>;
      platform: string;
    };
  }
}
