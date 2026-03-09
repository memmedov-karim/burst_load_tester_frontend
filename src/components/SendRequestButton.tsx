import { Button } from "@/components/ui/button";
import { Loader2, Send } from "lucide-react";

interface SendRequestButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export function SendRequestButton({ onClick, loading, disabled }: SendRequestButtonProps) {
  return (
    <Button
      type="button"
      className="h-12 px-5"
      variant="secondary"
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      Send
    </Button>
  );
}
