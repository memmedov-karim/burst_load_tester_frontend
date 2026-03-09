import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CollectionTree } from "@/components/CollectionTree";
import { CreateFolderDialog } from "@/components/CreateFolderDialog";
import { useCollectionsStore } from "@/state/collectionsStore";
import { useRequestStore } from "@/state/requestStore";
import { FolderPlus, PanelLeftClose, PanelLeftOpen } from "lucide-react";

export function CollectionSidebar() {
  const { sidebarOpen, setSidebarOpen } = useRequestStore();
  const { root, createFolder, setActiveRequestId } = useCollectionsStore();
  const { applyRequestConfig } = useRequestStore();
  const [createOpen, setCreateOpen] = useState(false);

  const rootChildren = useMemo(() => root.children ?? [], [root]);

  return (
    <Card className={cn("flex h-[calc(100vh-160px)] flex-col", !sidebarOpen && "w-[70px]")}> 
      <CardHeader className="flex-row items-center justify-between">
        {sidebarOpen ? <CardTitle>Collections</CardTitle> : <span />}
        <div className="flex items-center gap-2">
          {sidebarOpen && (
            <Button variant="ghost" size="icon" onClick={() => setCreateOpen(true)}>
              <FolderPlus className="h-4 w-4" />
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
      {sidebarOpen && (
        <CardContent className="flex-1 space-y-4 overflow-y-auto">
          {rootChildren.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-4 text-sm text-mutedForeground">
              No collections yet. Create a folder and save your first request.
            </div>
          )}
          <CollectionTree
            nodes={rootChildren}
            onSelectRequest={(node) => {
              if (!node.requestConfig) return;
              applyRequestConfig(node.requestConfig);
              setActiveRequestId(node.id);
            }}
          />
        </CardContent>
      )}
      {!sidebarOpen && <CardContent className="py-4" />}

      <CreateFolderDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        root={root}
        onCreate={createFolder}
      />
    </Card>
  );
}
