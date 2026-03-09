import { create } from "zustand";
import type { ExecuteResponse } from "@/api/types";
import type { BuilderRequestConfig } from "@/state/requestStore";

export type CollectionNode = {
  id: string;
  name: string;
  type: "folder" | "request";
  children?: CollectionNode[];
  requestConfig?: BuilderRequestConfig;
};

const STORAGE_KEY = "burst-performance-lab.collections";
export const DRAFT_RESPONSE_ID = "__draft__";

const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());

const defaultRoot = (): CollectionNode => ({
  id: "root",
  name: "Folders",
  type: "folder",
  children: [],
});

const cloneNode = (node: CollectionNode): CollectionNode => ({
  ...node,
  children: node.children ? node.children.map(cloneNode) : undefined,
});

const loadRoot = (): CollectionNode => {
  if (typeof window === "undefined") return defaultRoot();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultRoot();
    const parsed = JSON.parse(raw) as CollectionNode;
    if (!parsed || parsed.type !== "folder") return defaultRoot();
    if (parsed.id === "root" && parsed.name === "Collections") {
      parsed.name = "Folders";
    }
    return parsed;
  } catch {
    return defaultRoot();
  }
};

const saveRoot = (root: CollectionNode) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(root));
};

const findNode = (
  root: CollectionNode,
  id: string,
  parent: CollectionNode | null = null
): { node: CollectionNode | null; parent: CollectionNode | null } => {
  if (root.id === id) return { node: root, parent };
  if (root.children) {
    for (const child of root.children) {
      const found = findNode(child, id, root);
      if (found.node) return found;
    }
  }
  return { node: null, parent: null };
};

export const findNodeWithPath = (
  root: CollectionNode,
  id: string,
  path: CollectionNode[] = []
): { node: CollectionNode | null; path: CollectionNode[] } => {
  if (root.id === id) return { node: root, path };
  if (root.children) {
    for (const child of root.children) {
      const nextPath = root.type === "folder" ? [...path, root] : path;
      const found = findNodeWithPath(child, id, nextPath);
      if (found.node) return found;
    }
  }
  return { node: null, path: [] };
};

const containsNode = (root: CollectionNode, id: string): boolean => {
  if (root.id === id) return true;
  if (!root.children) return false;
  return root.children.some((child) => containsNode(child, id));
};

const cloneWithNewIds = (node: CollectionNode): CollectionNode => ({
  ...node,
  id: createId(),
  children: node.children ? node.children.map(cloneWithNewIds) : undefined,
});

export const flattenFolders = (root: CollectionNode, depth = 0): Array<{ id: string; name: string; depth: number }> => {
  const rows: Array<{ id: string; name: string; depth: number }> = [];
  if (root.type === "folder") {
    rows.push({ id: root.id, name: root.name, depth });
    root.children?.forEach((child) => {
      rows.push(...flattenFolders(child, depth + 1));
    });
  }
  return rows;
};

type CollectionsStore = {
  root: CollectionNode;
  expanded: Record<string, boolean>;
  activeRequestId: string | null;
  responses: Record<string, ExecuteResponse | null>;
  responseErrors: Record<string, string>;
  setExpanded: (id: string, open: boolean) => void;
  expandPath: (ids: string[]) => void;
  toggleExpanded: (id: string) => void;
  setActiveRequestId: (id: string | null) => void;
  setResponse: (id: string, response: ExecuteResponse | null, error?: string) => void;
  createFolder: (parentId: string, name: string) => void;
  createRequest: (parentId: string, name: string, config: BuilderRequestConfig) => void;
  renameNode: (id: string, name: string) => void;
  deleteNode: (id: string) => void;
  moveNode: (id: string, targetFolderId: string) => void;
  duplicateNode: (id: string) => void;
  updateRequestConfig: (id: string, config: BuilderRequestConfig) => void;
  importNode: (targetFolderId: string, node: CollectionNode) => void;
};

export const useCollectionsStore = create<CollectionsStore>((set) => ({
  root: loadRoot(),
  expanded: { root: true },
  activeRequestId: null,
  responses: {},
  responseErrors: {},
  setExpanded: (id, open) => set((state) => ({ expanded: { ...state.expanded, [id]: open } })),
  expandPath: (ids) =>
    set((state) => {
      const next = { ...state.expanded };
      ids.forEach((id) => {
        next[id] = true;
      });
      return { expanded: next };
    }),
  toggleExpanded: (id) =>
    set((state) => ({ expanded: { ...state.expanded, [id]: !state.expanded[id] } })),
  setActiveRequestId: (id) => set({ activeRequestId: id }),
  setResponse: (id, response, error) =>
    set((state) => ({
      responses: { ...state.responses, [id]: response },
      responseErrors: { ...state.responseErrors, [id]: error ?? "" },
    })),
  createFolder: (parentId, name) =>
    set((state) => {
      const root = cloneNode(state.root);
      const { node } = findNode(root, parentId);
      if (!node || node.type !== "folder") return state;
      node.children = node.children ?? [];
      node.children.push({ id: createId(), name, type: "folder", children: [] });
      saveRoot(root);
      return { root };
    }),
  createRequest: (parentId, name, config) =>
    set((state) => {
      const root = cloneNode(state.root);
      const { node } = findNode(root, parentId);
      if (!node || node.type !== "folder") return state;
      node.children = node.children ?? [];
      node.children.push({ id: createId(), name, type: "request", requestConfig: config });
      saveRoot(root);
      return { root };
    }),
  renameNode: (id, name) =>
    set((state) => {
      if (id === state.root.id) return state;
      const root = cloneNode(state.root);
      const { node } = findNode(root, id);
      if (!node) return state;
      node.name = name;
      saveRoot(root);
      return { root };
    }),
  deleteNode: (id) =>
    set((state) => {
      if (id === state.root.id) return state;
      const root = cloneNode(state.root);
      const { parent } = findNode(root, id);
      if (!parent || !parent.children) return state;
      parent.children = parent.children.filter((child) => child.id !== id);
      saveRoot(root);
      const nextResponses = { ...state.responses };
      const nextErrors = { ...state.responseErrors };
      delete nextResponses[id];
      delete nextErrors[id];
      return {
        root,
        activeRequestId: state.activeRequestId === id ? null : state.activeRequestId,
        responses: nextResponses,
        responseErrors: nextErrors,
      };
    }),
  moveNode: (id, targetFolderId) =>
    set((state) => {
      if (id === state.root.id) return state;
      const root = cloneNode(state.root);
      const { node, parent } = findNode(root, id);
      const { node: target } = findNode(root, targetFolderId);
      if (!node || !parent || target?.type !== "folder") return state;
      if (node.type === "folder" && containsNode(node, targetFolderId)) return state;
      parent.children = (parent.children ?? []).filter((child) => child.id !== id);
      target.children = target.children ?? [];
      target.children.push(node);
      saveRoot(root);
      return { root };
    }),
  duplicateNode: (id) =>
    set((state) => {
      const root = cloneNode(state.root);
      const { node, parent } = findNode(root, id);
      if (!node || !parent) return state;
      const cloned = cloneWithNewIds(node);
      parent.children = parent.children ?? [];
      parent.children.push(cloned);
      saveRoot(root);
      return { root };
    }),
  updateRequestConfig: (id, config) =>
    set((state) => {
      const root = cloneNode(state.root);
      const { node } = findNode(root, id);
      if (!node || node.type !== "request") return state;
      node.requestConfig = config;
      saveRoot(root);
      return { root };
    }),
  importNode: (targetFolderId, node) =>
    set((state) => {
      const root = cloneNode(state.root);
      const { node: target } = findNode(root, targetFolderId);
      if (!target || target.type !== "folder") return state;
      const cloned = cloneWithNewIds(node);
      target.children = target.children ?? [];
      target.children.push(cloned);
      saveRoot(root);
      return {
        root,
        expanded: { ...state.expanded, [targetFolderId]: true, ...(cloned.type === "folder" ? { [cloned.id]: true } : {}) },
      };
    }),
}));
