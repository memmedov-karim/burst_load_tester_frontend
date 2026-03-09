import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { flattenFolders, type CollectionNode } from "@/state/collectionsStore";

interface CreateFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  root: CollectionNode;
  onCreate: (parentId: string, name: string) => void;
}

export function CreateFolderDialog({ open, onOpenChange, root, onCreate }: CreateFolderDialogProps) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState(root.id);

  const options = useMemo(() => flattenFolders(root), [root]);

  useEffect(() => {
    if (!open) return;
    setName("");
    setParentId(root.id);
  }, [open, root.id]);

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate(parentId, name.trim());
    setName("");
    setParentId(root.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Folder</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Folder Name</label>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="New folder" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Parent Folder</label>
            <Select value={parentId} onValueChange={setParentId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose folder" />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {`${" ".repeat(option.depth * 2)}${option.name}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="mt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
