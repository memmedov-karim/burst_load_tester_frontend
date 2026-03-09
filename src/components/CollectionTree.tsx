import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCollectionsStore, type CollectionNode } from "@/state/collectionsStore";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileText,
  Folder,
  MoreHorizontal,
  Trash2,
} from "lucide-react";

interface CollectionTreeProps {
  nodes: CollectionNode[];
  depth?: number;
  onSelectRequest: (node: CollectionNode) => void;
}

export function CollectionTree({ nodes, depth = 0, onSelectRequest }: CollectionTreeProps) {
  const { expanded, setExpanded, renameNode, deleteNode, duplicateNode, moveNode } = useCollectionsStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      {nodes.map((node) => {
        const isFolder = node.type === "folder";
        const isOpen = Object.prototype.hasOwnProperty.call(expanded, node.id) ? expanded[node.id] : depth < 1;
        return (
          <div key={node.id} className="space-y-1">
            <div
              className={cn(
                "group flex items-center justify-between rounded-lg border border-transparent px-2 py-1.5 text-sm transition",
                "hover:border-border hover:bg-muted/40",
                !isFolder && "cursor-pointer",
                dragOverId === node.id && "border-border bg-muted/40"
              )}
              style={{ paddingLeft: depth * 12 }}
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
                    <ChevronDown className="h-4 w-4 text-mutedForeground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-mutedForeground" />
                  )
                ) : (
                  <FileText className="h-4 w-4 text-mutedForeground" />
                )}
                {isFolder ? <Folder className="h-4 w-4 text-sky-300" /> : null}
                {editingId === node.id ? (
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
                  <span className="truncate text-sm font-medium text-foreground">{node.name}</span>
                )}
              </div>
              <div className="opacity-0 transition group-hover:opacity-100">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={(event) => event.stopPropagation()}>
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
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
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
