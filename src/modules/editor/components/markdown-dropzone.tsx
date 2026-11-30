"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { FileText as FileIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/common/utils/class-names";

export interface MarkdownDropzoneProps {
  onMarkdownUpload: (content: string) => void;
}

export function MarkdownDropzone({
  onMarkdownUpload,
}: MarkdownDropzoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const markdownFiles = acceptedFiles.filter((file) =>
        file.type === "text/markdown" || 
        file.name.endsWith(".md") ||
        file.name.endsWith(".markdown") ||
        file.name.endsWith(".txt")
      );
      
      markdownFiles.forEach((file) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const content = e.target?.result as string;
          onMarkdownUpload(content);
        };
        reader.readAsText(file);
      });
    },
    [onMarkdownUpload],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      "text/markdown": [".md", ".markdown"],
      "text/plain": [".txt"],
    },
    onDropRejected: () => toast.error("Only .md, .markdown or .txt files can be imported."),
    noClick: true,
    noKeyboard: true,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "absolute inset-0 pointer-events-none",
        isDragActive && "pointer-events-auto",
      )}
    >
      <input {...getInputProps()} />
      <button
        type="button"
        onClick={open}
        className="pointer-events-auto sr-only z-10 rounded-md border border-border bg-background px-3 py-1.5 text-sm shadow focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Import a Markdown file
      </button>
      {isDragActive && (
        <div className="flex h-full items-center justify-center bg-background/85 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-primary/70 bg-card/90 p-8 shadow-sm">
            <FileIcon className="h-12 w-12 text-primary" />
            <p className="text-lg font-medium">Drop Markdown File</p>
            <p className="text-sm text-muted-foreground">
              .md, .markdown files
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
