"use client";

import { useState, useCallback } from "react";
import { toast } from "sonner";
import type { BlogDraft, BlogMutationPayload } from "@/types/blog";
import { generateSlug } from "@/lib/utils";
import { ApiError, jsonRequestInit, requestJson } from "@/lib/api/client";

export function useBlogSave() {
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Auto-save draft to localStorage
  const saveDraft = useCallback(
    (content: string, userId?: string) => {
      try {
        const draft: BlogDraft = {
          title,
          description,
          content,
          savedAt: new Date().toISOString(),
          userId,
        };
        localStorage.setItem("blog-draft", JSON.stringify(draft));
      } catch (error) {
        console.error("Failed to save draft:", error);
      }
    },
    [title, description],
  );

  // Load draft from localStorage
  const loadDraft = useCallback(() => {
    try {
      const draft = localStorage.getItem("blog-draft");
      if (draft) {
        const parsedDraft = JSON.parse(draft) as Partial<BlogDraft>;
        setTitle(parsedDraft.title || "");
        setDescription(parsedDraft.description || "");
        return parsedDraft.content || "";
      }
    } catch (error) {
      console.error("Failed to load draft:", error);
    }
    return "";
  }, []);

  // Clear draft
  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem("blog-draft");
    } catch (error) {
      console.error("Failed to clear draft:", error);
    }
  }, []);

  const saveBlog = useCallback(
    async (
      content: string,
      blogId?: string,
      status?: "draft" | "published",
      // `title` lets the caller supply a title derived from the content when the
      // user has not typed one. `silent` is for background autosave: no toasts.
      options?: { title?: string; silent?: boolean },
    ): Promise<{ id: string; slug: string; status: string } | false> => {
      const silent = options?.silent ?? false;
      const effectiveTitle = (options?.title ?? title).trim();

      if (!effectiveTitle) {
        if (!silent) toast.error("Title is required");
        return false;
      }

      if (!content.trim()) {
        if (!silent) toast.error("Content is required");
        return false;
      }

      if (!silent) setIsSaving(true);
      let toastId: string | number | undefined;

      try {
        if (!silent) toastId = toast.loading("Saving blog...");

        const slug = generateSlug(effectiveTitle);

        const url = blogId ? `/api/blogs/${blogId}` : "/api/blogs";
        const method = blogId ? "PATCH" : "POST";
        const payload: BlogMutationPayload = {
          title: effectiveTitle,
          description: description.trim(),
          content: content.trim(),
          slug,
          ...(status ? { status } : {}),
        };

        const data = await requestJson<{ id: string; slug: string; status: string }>(
          url,
          jsonRequestInit(method, payload),
          { fallback: "Failed to save blog" },
        );

        if (!silent) toast.success(status === "published" ? "Blog published" : "Saved", { id: toastId });
        clearDraft(); // Clear draft after successful save

        return data;
      } catch (error) {
        console.error("Error saving blog:", error);
        // Show the server message when it has one (e.g. a duplicate title), otherwise a generic error.
        const message =
          error instanceof ApiError && error.status === 401
            ? "Your session has expired. Sign in again to keep saving."
            : error instanceof ApiError && error.serverMessage
              ? error.serverMessage
              : "Failed to save blog. Please try again.";
        if (silent) {
          // Background save: the editor shows "Autosave failed" in the status line.
        } else if (toastId) {
          toast.error(message, { id: toastId });
        } else {
          toast.error(message);
        }
        return false;
      } finally {
        if (!silent) setIsSaving(false);
      }
    },
    [title, description, clearDraft],
  );

  return {
    title,
    setTitle,
    description,
    setDescription,
    isSaving,
    saveBlog,
    saveDraft,
    loadDraft,
    clearDraft,
  };
}
