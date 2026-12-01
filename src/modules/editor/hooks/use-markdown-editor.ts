"use client";

import { useState, useCallback, useRef } from "react";
import { toast } from "sonner";
import {
  applyMarkdownFormat,
  FormatType,
} from "@/modules/editor/format-selection";
import { uploadImage, createImageMarkdown, ImageValidationError } from "@/modules/editor/image-upload";
import type { EditorInstance } from "@/modules/editor/types";

class StructureError extends Error {}

export function useMarkdownEditor(initialContent: string = "") {
  const [content, setContent] = useState(initialContent);

  const editorRef = useRef<EditorInstance | null>(null);
  const contentRef = useRef(initialContent);

  const updateContent = useCallback((newContent: string) => {
    if (newContent === contentRef.current) return;
    contentRef.current = newContent;
    setContent(newContent);
  }, []);

  const insertSyntax = useCallback(
    async (syntaxKey: string) => {
      const editor = editorRef.current;
      if (!editor) return;

      if (syntaxKey === "image") {
        const position = editor.getPosition();
        const model = editor.getModel();
        if (!position || !model) return;

        const offset = model.getOffsetAt(position);
        const current = contentRef.current;
        const newContent =
          current.slice(0, offset) +
          "\n![Alt text](url)\n" +
          current.slice(offset);
        editor.setValue(newContent);
        await updateContent(newContent);
        return;
      }

      applyMarkdownFormat(editor, syntaxKey as FormatType);
      await updateContent(editor.getValue());
      editor.focus();
    },
    [updateContent],
  );

  const handleImageUpload = useCallback(
    async (file: File) => {
      try {
        const image = await uploadImage(file);
        const imageMarkdown = createImageMarkdown(image);
        const editor = editorRef.current;
        if (!editor) return;

        const position = editor.getPosition();
        const model = editor.getModel();
        if (!position || !model) return;

        const offset = model.getOffsetAt(position);
        const current = contentRef.current;
        const newContent =
          current.slice(0, offset) +
          "\n" +
          imageMarkdown +
          "\n" +
          current.slice(offset);
        editor.setValue(newContent);
        await updateContent(newContent);
      } catch (error) {
        toast.error(
          error instanceof ImageValidationError ? error.message : "Failed to upload image",
        );
      }
    },
    [updateContent],
  );

  const handleStructureMarkdown = useCallback(async () => {
    const editor = editorRef.current;
    if (!editor) return;

    const currentContent = editor.getValue();
    if (!currentContent.trim()) {
      toast.warning("No content to structure");
      return;
    }

    const toastId = toast.loading("Structuring markdown...");

    try {
      const response = await fetch("/api/structure-markdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: currentContent }),
      });

      if (!response.ok) {
        const { error } = await response
          .json()
          .catch(() => ({}) as { error?: string });
        throw new StructureError(error ?? "Failed to structure markdown");
      }

      const { markdown: structured } = (await response.json()) as {
        markdown?: string;
      };

      if (structured && structured !== currentContent) {
        editor.setValue(structured);
        await updateContent(structured);
        toast.success("Markdown structured successfully!", {
          id: toastId,
          duration: 10000,
          action: {
            label: "Undo",
            onClick: () => {
              editor.setValue(currentContent);
              void updateContent(currentContent);
            },
          },
        });
      } else {
        toast.info("No changes needed", { id: toastId });
      }
    } catch (error) {
      toast.error(
        error instanceof StructureError
          ? error.message
          : "Failed to structure markdown. Please try again.",
        { id: toastId },
      );
      throw error;
    }
  }, [updateContent]);

  const setEditorRef = useCallback((editor: EditorInstance) => {
    editorRef.current = editor;
  }, []);

  return {
    content,
    setContent: updateContent,
    editorRef,
    insertSyntax,
    handleImageUpload,
    handleStructureMarkdown,
    setEditorRef,
  };
}
