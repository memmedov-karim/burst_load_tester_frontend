import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CollectionTree } from "@/components/CollectionTree";
import { CreateFolderDialog } from "@/components/CreateFolderDialog";
import { ImportCollectionsDialog } from "@/components/ImportCollectionsDialog";
import { buildExportPayload, downloadExport, getExportFileName } from "@/lib/collectionTransfer";
import { findNodeWithPath, useCollectionsStore } from "@/state/collectionsStore";
import { useRequestStore } from "@/state/requestStore";
import { Download, FolderPlus, PanelLeftClose, PanelLeftOpen, Upload } from "lucide-react";

export function CollectionSidebar() {
  const { sidebarOpen, setSidebarOpen } = useRequestStore();
  const { root, createFolder, setActiveRequestId, expandPath, activeRequestId, importNode } = useCollectionsStore();
  const { applyRequestConfig } = useRequestStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rootChildren = useMemo(() => root.children ?? [], [root]);

  return (
    <Card className={cn("flex h-[calc(100vh-160px)] flex-col", !sidebarOpen && "w-[70px]")}> 
      <CardHeader className="flex-row items-center justify-between">
        {sidebarOpen ? <CardTitle>Folders</CardTitle> : <span />}
        <div className="flex items-center gap-2">
          {sidebarOpen && (
            <Button variant="ghost" size="icon" onClick={() => setCreateOpen(true)}>
              <FolderPlus className="h-4 w-4" />
            </Button>
          )}
          {sidebarOpen && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                const payload = buildExportPayload("collection", root);
                downloadExport(payload, getExportFileName("collection", "all-folders"));
              }}
              title="Export All"
            >
              <Download className="h-4 w-4" />
            </Button>
          )}
          {sidebarOpen && (
            <Button variant="ghost" size="icon" onClick={() => setImportOpen(true)} title="Import JSON">
              <Upload className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title={sidebarOpen ? "Collapse" : "Expand"}
          >
            {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>
      {sidebarOpen ? (
        <CardContent className="flex-1 space-y-4 overflow-y-auto">
          {rootChildren.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-4 text-sm text-mutedForeground">
              No folders yet. Create a folder and add your first request.
            </div>
          )}
          <CollectionTree
            nodes={rootChildren}
            activeRequestId={activeRequestId}
            onSelectRequest={(node) => {
              if (!node.requestConfig) return;
              applyRequestConfig(node.requestConfig);
              setActiveRequestId(node.id);
              const { path } = findNodeWithPath(root, node.id);
              const folderIds = path.map((item) => item.id);
              if (folderIds.length > 0) {
                expandPath(folderIds);
              }
              const next = new URLSearchParams(searchParams);
              next.set("requestId", node.id);
              navigate({ pathname: "/builder", search: next.toString() });
            }}
          />
        </CardContent>
      ) : (
        <CardContent className="flex-1 overflow-y-auto px-1 pb-4 pt-2">
          {rootChildren.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-2 text-[10px] text-mutedForeground">
              Empty
            </div>
          )}
          <CollectionTree
            nodes={rootChildren}
            compact
            activeRequestId={activeRequestId}
            onSelectRequest={(node) => {
              if (!node.requestConfig) return;
              applyRequestConfig(node.requestConfig);
              setActiveRequestId(node.id);
              const { path } = findNodeWithPath(root, node.id);
              const folderIds = path.map((item) => item.id);
              if (folderIds.length > 0) {
                expandPath(folderIds);
              }
              const next = new URLSearchParams(searchParams);
              next.set("requestId", node.id);
              navigate({ pathname: "/builder", search: next.toString() });
            }}
          />
        </CardContent>
      )}

      <CreateFolderDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        root={root}
        onCreate={createFolder}
      />

      <ImportCollectionsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        root={root}
        onImport={importNode}
      />
    </Card>
  );
}
