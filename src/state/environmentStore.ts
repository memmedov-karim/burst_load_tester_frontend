import { create } from "zustand";

export type Environment = {
  id: string;
  name: string;
  variables: Record<string, string>;
};

type EnvironmentState = {
  environments: Environment[];
  activeEnvironmentId: string | null;
  setActiveEnvironment: (id: string) => void;
  createEnvironment: (name: string) => void;
  renameEnvironment: (id: string, name: string) => void;
  deleteEnvironment: (id: string) => void;
  duplicateEnvironment: (id: string) => void;
  setVariables: (id: string, variables: Record<string, string>) => void;
  setVariable: (id: string, key: string, value: string) => void;
  deleteVariable: (id: string, key: string) => void;
  setActiveVariable: (key: string, value: string) => void;
  deleteActiveVariable: (key: string) => void;
  importEnvironments: (payload: {
    environments: Environment[];
    activeEnvironmentId: string | null;
  }) => void;
};

const STORAGE_KEY = "burst-performance-lab.environments";

const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());

const defaultEnvironment = (): Environment => ({
  id: createId(),
  name: "Local",
  variables: {},
});

const loadState = (): { environments: Environment[]; activeEnvironmentId: string | null } => {
  if (typeof window === "undefined") {
    const env = defaultEnvironment();
    return { environments: [env], activeEnvironmentId: env.id };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const env = defaultEnvironment();
      return { environments: [env], activeEnvironmentId: env.id };
    }
    const parsed = JSON.parse(raw) as {
      environments?: Environment[];
      activeEnvironmentId?: string | null;
    };
    if (!parsed?.environments?.length) {
      const env = defaultEnvironment();
      return { environments: [env], activeEnvironmentId: env.id };
    }
    const activeId =
      parsed.activeEnvironmentId && parsed.environments.some((env) => env.id === parsed.activeEnvironmentId)
        ? parsed.activeEnvironmentId
        : parsed.environments[0].id;
    return { environments: parsed.environments, activeEnvironmentId: activeId };
  } catch {
    const env = defaultEnvironment();
    return { environments: [env], activeEnvironmentId: env.id };
  }
};

const saveState = (state: { environments: Environment[]; activeEnvironmentId: string | null }) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
};

export const useEnvironmentStore = create<EnvironmentState>((set, get) => {
  const initial = loadState();
  return {
    environments: initial.environments,
    activeEnvironmentId: initial.activeEnvironmentId,
    setActiveEnvironment: (id) =>
      set((state) => {
        if (!state.environments.some((env) => env.id === id)) return state;
        const next = { ...state, activeEnvironmentId: id };
        saveState(next);
        return next;
      }),
    createEnvironment: (name) =>
      set((state) => {
        const trimmed = name.trim();
        if (!trimmed) return state;
        const env: Environment = { id: createId(), name: trimmed, variables: {} };
        const next = {
          environments: [...state.environments, env],
          activeEnvironmentId: env.id,
        };
        saveState(next);
        return next;
      }),
    renameEnvironment: (id, name) =>
      set((state) => {
        const trimmed = name.trim();
        if (!trimmed) return state;
        const environments = state.environments.map((env) => (env.id === id ? { ...env, name: trimmed } : env));
        const next = { ...state, environments };
        saveState(next);
        return next;
      }),
    deleteEnvironment: (id) =>
      set((state) => {
        const remaining = state.environments.filter((env) => env.id !== id);
        if (!remaining.length) {
          const env = defaultEnvironment();
          const next = { environments: [env], activeEnvironmentId: env.id };
          saveState(next);
          return next;
        }
        const activeEnvironmentId =
          state.activeEnvironmentId === id ? remaining[0]?.id ?? null : state.activeEnvironmentId;
        const next = { environments: remaining, activeEnvironmentId };
        saveState(next);
        return next;
      }),
    duplicateEnvironment: (id) =>
      set((state) => {
        const target = state.environments.find((env) => env.id === id);
        if (!target) return state;
        const duplicated: Environment = {
          id: createId(),
          name: `${target.name} Copy`,
          variables: { ...target.variables },
        };
        const next = {
          environments: [...state.environments, duplicated],
          activeEnvironmentId: duplicated.id,
        };
        saveState(next);
        return next;
      }),
    setVariables: (id, variables) =>
      set((state) => {
        const environments = state.environments.map((env) =>
          env.id === id ? { ...env, variables: { ...variables } } : env
        );
        const next = { ...state, environments };
        saveState(next);
        return next;
      }),
    setVariable: (id, key, value) =>
      set((state) => {
        const environments = state.environments.map((env) =>
          env.id === id ? { ...env, variables: { ...env.variables, [key]: value } } : env
        );
        const next = { ...state, environments };
        saveState(next);
        return next;
      }),
    deleteVariable: (id, key) =>
      set((state) => {
        const environments = state.environments.map((env) => {
          if (env.id !== id) return env;
          const nextVars = { ...env.variables };
          delete nextVars[key];
          return { ...env, variables: nextVars };
        });
        const next = { ...state, environments };
        saveState(next);
        return next;
      }),
    setActiveVariable: (key, value) =>
      set((state) => {
        const activeId = state.activeEnvironmentId;
        if (!activeId) return state;
        const environments = state.environments.map((env) =>
          env.id === activeId ? { ...env, variables: { ...env.variables, [key]: value } } : env
        );
        const next = { ...state, environments };
        saveState(next);
        return next;
      }),
    deleteActiveVariable: (key) =>
      set((state) => {
        const activeId = state.activeEnvironmentId;
        if (!activeId) return state;
        const environments = state.environments.map((env) => {
          if (env.id !== activeId) return env;
          const nextVars = { ...env.variables };
          delete nextVars[key];
          return { ...env, variables: nextVars };
        });
        const next = { ...state, environments };
        saveState(next);
        return next;
      }),
    importEnvironments: (payload) =>
      set((state) => {
        if (!payload.environments.length) return state;
        const idMap = new Map<string, string>();
        const imported = payload.environments.map((env) => {
          const newId = createId();
          idMap.set(env.id, newId);
          return { ...env, id: newId, variables: { ...env.variables } };
        });
        const mappedActive =
          payload.activeEnvironmentId && idMap.get(payload.activeEnvironmentId)
            ? idMap.get(payload.activeEnvironmentId) ?? null
            : imported[0]?.id ?? state.activeEnvironmentId;
        const next = {
          environments: [...state.environments, ...imported],
          activeEnvironmentId: mappedActive ?? state.activeEnvironmentId,
        };
        saveState(next);
        return next;
      }),
  };
});
