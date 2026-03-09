import { create } from "zustand";
import type { CollectionNode } from "@/state/collectionsStore";

type FolderRunnerStore = {
  open: boolean;
  folder: CollectionNode | null;
  openRunner: (folder: CollectionNode) => void;
  closeRunner: () => void;
};

const cloneNode = (node: CollectionNode): CollectionNode => JSON.parse(JSON.stringify(node)) as CollectionNode;

export const useFolderRunnerStore = create<FolderRunnerStore>((set) => ({
  open: false,
  folder: null,
  openRunner: (folder) => set({ open: true, folder: cloneNode(folder) }),
  closeRunner: () => set({ open: false }),
}));

