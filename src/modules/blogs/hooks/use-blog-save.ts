"use client";

import { useState, useCallback } from "react";
import { toast } from "sonner";
import type { BlogDraft, BlogMutationPayload } from "@/modules/blogs/types";
import { generateSlug } from "@/modules/blogs/generate-slug";
import { ApiError, jsonRequestInit, requestJson } from "@/common/utils/http-client";

export function useBlogSave(initial?: { title?: string; description?: string }) {
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");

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
      options?: {
        title?: string;
        silent?: boolean;
        expectedUpdatedAt?: string;
        onConflict?: () => void;
      },
    ): Promise<{ id: string; slug: string; status: string; updatedAt?: string } | false> => {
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
          ...(blogId && options?.expectedUpdatedAt
            ? { expectedUpdatedAt: options.expectedUpdatedAt }
            : {}),
        };

        const data = await requestJson<{ id: string; slug: string; status: string; updatedAt?: string }>(
          url,
          jsonRequestInit(method, payload),
          { fallback: "Failed to save blog" },
        );

        if (!silent) toast.success(status === "published" ? "Blog published" : "Saved", { id: toastId });
        clearDraft();

        return data;
      } catch (error) {
        if (error instanceof ApiError && error.status === 409 && error.code === "conflict") {
          if (toastId) toast.dismiss(toastId);
          options?.onConflict?.();
          return false;
        }
        console.error("Error saving blog:", error);
        const message =
          error instanceof ApiError && error.status === 401
            ? "Your session has expired. Sign in again to keep saving."
            : error instanceof ApiError && error.serverMessage
              ? error.serverMessage
              : "Failed to save blog. Please try again.";
        if (silent) {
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
    clearDraft,
  };
}
