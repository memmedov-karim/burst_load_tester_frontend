import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { flattenFolders, type CollectionNode } from "@/state/collectionsStore";

interface SaveRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  root: CollectionNode;
  defaultName: string;
  confirmLabel?: string;
  showName?: boolean;
  onSave: (parentId: string, name: string) => void;
}

export function SaveRequestDialog({
  open,
  onOpenChange,
  root,
  defaultName,
  confirmLabel = "Save",
  showName = true,
  onSave,
}: SaveRequestDialogProps) {
  const [name, setName] = useState(defaultName);
  const [parentId, setParentId] = useState(root.id);

  const options = useMemo(() => flattenFolders(root), [root]);

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setParentId(root.id);
  }, [defaultName, open, root.id]);

  const handleSave = () => {
    if (showName && !name.trim()) return;
    onSave(parentId, showName ? name.trim() : defaultName);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{confirmLabel}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {showName && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Request Name</label>
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </div>
          )}
          <div className="space-y-2">
            <label className="text-sm font-medium">Save To</label>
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
          <Button onClick={handleSave}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
