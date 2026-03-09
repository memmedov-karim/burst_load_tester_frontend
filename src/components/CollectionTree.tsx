import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { buildExportPayload, downloadExport, getExportFileName } from "@/lib/collectionTransfer";
import { useCollectionsStore, type CollectionNode } from "@/state/collectionsStore";
import { useFolderRunnerStore } from "@/state/folderRunnerStore";
import { useRequestStore } from "@/state/requestStore";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileText,
  Folder,
  MoreHorizontal,
  Play,
  Trash2,
} from "lucide-react";

interface CollectionTreeProps {
  nodes: CollectionNode[];
  depth?: number;
  onSelectRequest: (node: CollectionNode) => void;
  activeRequestId?: string | null;
  compact?: boolean;
}

export function CollectionTree({
  nodes,
  depth = 0,
  onSelectRequest,
  activeRequestId,
  compact = false,
}: CollectionTreeProps) {
  const {
    expanded,
    setExpanded,
    renameNode,
    deleteNode,
    duplicateNode,
    moveNode,
    createRequest,
  } = useCollectionsStore();
  const currentConfig = useRequestStore((state) => ({
    method: state.method,
    url: state.url,
    headers: state.headers,
    queryParams: state.queryParams,
    body: state.body,
    settings: state.settings,
    dataset: state.dataset,
    preRequestScript: state.preRequestScript,
    testScript: state.testScript,
  }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const openRunner = useFolderRunnerStore((state) => state.openRunner);
  const iconClass = compact ? "h-3 w-3" : "h-4 w-4";

  return (
    <div className={cn("space-y-1", compact && "space-y-0.5")}>
      {nodes.map((node) => {
        const isFolder = node.type === "folder";
        const isOpen = Object.prototype.hasOwnProperty.call(expanded, node.id) ? expanded[node.id] : depth < 1;
        return (
          <div key={node.id} className="space-y-1">
            <div
              className={cn(
                "group flex items-center justify-between rounded-lg border border-transparent text-sm transition",
                compact ? "px-1 py-1" : "px-2 py-1.5",
                "hover:border-border hover:bg-muted/40",
                node.id === activeRequestId && !isFolder && "border-primary/40 bg-primary/10 font-semibold",
                !isFolder && "cursor-pointer",
                dragOverId === node.id && "border-border bg-muted/40"
              )}
              style={{ paddingLeft: compact ? depth * 8 : depth * 12 }}
              draggable={node.id !== "root"}
              onDragStart={(event) => {
                event.dataTransfer.setData("application/x-collection-node", node.id);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(event) => {
                if (!isFolder) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDragOverId(node.id);
              }}
              onDragLeave={() => {
                if (dragOverId === node.id) setDragOverId(null);
              }}
              onDrop={(event) => {
                if (!isFolder) return;
                event.preventDefault();
                const sourceId = event.dataTransfer.getData("application/x-collection-node");
                if (sourceId && sourceId !== node.id) {
                  moveNode(sourceId, node.id);
                }
                setDragOverId(null);
              }}
            >
              <div
                className="flex min-w-0 flex-1 items-center gap-2"
                onClick={() => {
                  if (isFolder) {
                    setExpanded(node.id, !isOpen);
                  } else {
                    onSelectRequest(node);
                  }
                }}
              >
                {isFolder ? (
                  isOpen ? (
                    <ChevronDown className={cn(iconClass, "text-mutedForeground")} />
                  ) : (
                    <ChevronRight className={cn(iconClass, "text-mutedForeground")} />
                  )
                ) : (
                  <FileText className={cn(iconClass, "text-mutedForeground")} />
                )}
                {isFolder ? <Folder className={cn(iconClass, "text-sky-300")} /> : null}
                {editingId === node.id && !compact ? (
                  <Input
                    autoFocus
                    value={nameDraft}
                    onChange={(event) => setNameDraft(event.target.value)}
                    onBlur={() => {
                      if (nameDraft.trim()) {
                        renameNode(node.id, nameDraft.trim());
                      }
                      setEditingId(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.currentTarget.blur();
                      }
                    }}
                    className="h-7"
                  />
                ) : (
                  <span
                    className={cn(
                      "truncate font-medium text-foreground",
                      compact ? "max-w-[52px] text-[10px] leading-3" : "text-sm"
                    )}
                    title={compact ? node.name : undefined}
                  >
                    {node.name}
                  </span>
                )}
              </div>
              <div className={cn("opacity-0 transition group-hover:opacity-100", compact && "hidden")}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={(event) => event.stopPropagation()}>
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isFolder && (
                      <DropdownMenuItem
                        onClick={(event) => {
                          event.stopPropagation();
                          const name = makeRequestName(currentConfig.method, currentConfig.url);
                          createRequest(node.id, name, currentConfig);
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Add Request
                      </DropdownMenuItem>
                    )}
                    {isFolder && (
                      <DropdownMenuItem
                        onClick={(event) => {
                          event.stopPropagation();
                          openRunner(node);
                        }}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Run Folder
                      </DropdownMenuItem>
                    )}
                    {isFolder && (
                      <DropdownMenuItem
                        onClick={(event) => {
                          event.stopPropagation();
                          const payload = buildExportPayload("folder", node);
                          downloadExport(payload, getExportFileName("folder", node.name));
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Export Folder
                      </DropdownMenuItem>
                    )}
                    {!isFolder && (
                      <DropdownMenuItem
                        onClick={(event) => {
                          event.stopPropagation();
                          const payload = buildExportPayload("request", node);
                          downloadExport(payload, getExportFileName("request", node.name));
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Export Request
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={(event) => {
                        event.stopPropagation();
                        setEditingId(node.id);
                        setNameDraft(node.name);
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={(event) => {
                        event.stopPropagation();
                        duplicateNode(node.id);
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={(event) => {
                        event.stopPropagation();
                        deleteNode(node.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
              {isFolder && isOpen && node.children && node.children.length > 0 && (
              <CollectionTree
                nodes={node.children}
                depth={depth + 1}
                onSelectRequest={onSelectRequest}
                activeRequestId={activeRequestId}
                compact={compact}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function makeRequestName(method: string, rawUrl: string) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return `${method.toUpperCase()} Request`;
  try {
    const parsed = new URL(trimmed);
    const path = parsed.pathname || "/";
    const suffix = parsed.search || "";
    return `${method.toUpperCase()} ${path}${suffix}`;
  } catch {
    return `${method.toUpperCase()} ${trimmed}`;
  }
}
