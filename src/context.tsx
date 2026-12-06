import { createContext, useContext } from "react";
import type {
  Snapshot,
  ModalState,
  Component,
  Filter,
  View,
  ImportPreview,
  RestorePreview,
} from "./types";
export interface AppContextValue {
  data: Snapshot;
  setData: (data: Snapshot) => void;
  mutate: (action: string, payload?: unknown) => Promise<Snapshot>;
  notify: (message: string, error?: boolean) => void;
  openModal: (modal: ModalState) => void;
  closeModal: () => void;
  openDetail: (c: Component) => void;
  closeDetail: () => void;
  navigate: (view: View, filter?: Partial<Filter>) => void;
  setImportPreview: (p: ImportPreview | null) => void;
  setRestorePreview: (p: RestorePreview | null) => void;
  busy: boolean;
}
export const AppContext = createContext<AppContextValue | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("Missing context");
  return value;
}
