"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Check, Copy } from "lucide-react";

interface CopyPageButtonProps {
  content: string;
}

export function CopyPageButton({ content }: CopyPageButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the page to the clipboard");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="gap-2 border-border/80 bg-background/80 shadow-sm backdrop-blur-sm"
      onClick={handleCopy}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      <span className="hidden sm:inline">{copied ? "Copied" : "Copy page"}</span>
    </Button>
  );
}
