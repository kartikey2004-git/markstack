"use client";

import { useState } from "react";
import {
  Bold,
  Italic,
  Code,
  List,
  ListOrdered,
  Quote,
  Minus,
  Heading1,
  Heading2,
  Heading3,
  GitBranch,
  SquareCode,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/common/ui/button";
import { toolbarCommandDefinitions } from "@/modules/editor/command-catalog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/common/ui/tooltip";

export interface EditorToolbarProps {
  onInsert: (syntax: string) => Promise<void>;
  disabled?: boolean;
}

export function EditorToolbar({ onInsert, disabled = false }: EditorToolbarProps) {
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const handleInsert = async (syntax: string) => {
    setLoadingAction(syntax);
    try {
      await onInsert(syntax);
    } finally {
      setLoadingAction(null);
    }
  };

  const toolbarIcons: Record<string, LucideIcon> = {
    h1: Heading1,
    h2: Heading2,
    h3: Heading3,
    bold: Bold,
    italic: Italic,
    code: Code,
    bullet: List,
    numbered: ListOrdered,
    quote: Quote,
    codeblock: SquareCode,
    divider: Minus,
    mermaid: GitBranch,
  };

  const toolbarButtons = toolbarCommandDefinitions.map(({ label, syntax }) => ({
    icon: toolbarIcons[syntax],
    label,
    syntax,
  }));

  return (
    <TooltipProvider>
      <div className="ml-auto flex items-center gap-1">
        {toolbarButtons.map(({ icon: Icon, label, syntax }) => (
          <Tooltip key={syntax}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                onClick={() => handleInsert(syntax)}
                disabled={disabled || loadingAction === syntax}
                className="transition-all duration-200 ease-in-out"
              >
                <Icon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{label}</p>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
