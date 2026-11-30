"use client";

import { useRef, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Columns2, Eye, History, PenLine, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useMarkdown } from "@/hooks/use-markdown";
import { useBlogSave } from "@/hooks/use-blog-save";
import { useIsMobile } from "@/hooks/use-mobile";
import { Toolbar } from "@/components/editor/editor-toolbar";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { ImageDropzone } from "@/components/editor/image-dropzone";
import { MarkdownDropzone } from "@/components/editor/markdown-dropzone";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { BlogHistoryDialog } from "@/components/blog/blog-history-dialog";
import { BlogMembersDialog } from "@/components/blog/blog-members-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable";
import { cn, generateSlug } from "@/lib/utils";
import { calculateReadTime } from "@/lib/markdown/read-time";
import { deriveTitle } from "@/lib/markdown/derive-title";
import { notifyBlogsChanged } from "@/lib/blog-sync";
import { jsonRequestInit, requestJson, requestOk } from "@/lib/api/client";
import type { Blog, BlogDraft } from "@/types/blog";
import type { EditorInstance } from "@/types/editor";
import { MarkdownPreview } from "./preview-pane";

interface EditorWrapperProps {
  blog?: Blog;
  // Signed-in user (owner of any local draft).
  userId?: string;
  // Viewers of a shared post can read and edit locally but cannot save.
  readOnly?: boolean;
  // Only the owner can manage members. New posts (no `blog`) belong to the current user.
  isOwner?: boolean;
}

type ViewMode = "split" | "edit" | "preview";
type SaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 2000;
// Soft limits: search engines and cards cut off longer text, so we warn rather than block.
const TITLE_SOFT_LIMIT = 60;
const DESCRIPTION_SOFT_LIMIT = 160;

// Short description of a recovered draft so the user can tell what it is.
function draftLabel(draft: BlogDraft): string {
  const firstLine = draft.content
    .split(/\r?\n/)
    .find((line) => line.trim())
    ?.replace(/^#+\s*/, "")
    .trim();
  const heading = draft.title.trim() || firstLine || "Untitled";
  const words = draft.content.trim() ? draft.content.trim().split(/\s+/).length : 0;
  const shortHeading = heading.length > 40 ? `${heading.slice(0, 40)}...` : heading;
  return `"${shortHeading}", ${words} ${words === 1 ? "word" : "words"}`;
}

// Removes the stored draft only if it is still the one that was discarded, so a newer
// draft typed in the meantime is never deleted.
function removeStoredDraftIfUnchanged(savedAt: string) {
  try {
    const raw = localStorage.getItem("blog-draft");
    if (raw && (JSON.parse(raw) as BlogDraft).savedAt === savedAt) {
      localStorage.removeItem("blog-draft");
    }
  } catch {
    // Ignore unreadable drafts.
  }
}

// Snapshot of what is saved on the server, used to show unsaved changes.
function snapshotOf(title: string, description: string, content: string) {
  return JSON.stringify([title, description, content]);
}

// Live character count with a soft limit. Turns amber past the limit.
function CharCount({ id, value, limit, label }: { id: string; value: string; limit: number; label: string }) {
  const count = value.length;
  const over = count > limit;
  return (
    <span
      id={id}
      aria-label={label}
      className={cn(
        "shrink-0 text-xs tabular-nums transition-colors",
        over ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground/70",
      )}
    >
      {count}/{limit}
    </span>
  );
}

export function EditorWrapper({ blog, userId, readOnly = false, isOwner = !blog }: EditorWrapperProps) {
  const router = useRouter();
  const editorRef = useRef<EditorInstance | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  // True while a request that creates the post is in flight, so it is never created twice.
  const creatingRef = useRef(false);
  const isMobile = useIsMobile();

  const [blogId, setBlogId] = useState<string | undefined>(blog?.id);
  const [status, setStatus] = useState<"draft" | "published">(blog?.status ?? "draft");
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [autosaveState, setAutosaveState] = useState<SaveState>("idle");
  const [viewMode, setViewMode] = useState<ViewMode>(readOnly ? "preview" : "split");
  // A local draft from an earlier session, offered to the user instead of loaded silently.
  const [pendingDraft, setPendingDraft] = useState<BlogDraft | null>(null);
  // Where the user tried to go while having unsaved changes (null = no prompt).
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  // The post URL. The server may add a suffix when the title is already taken.
  const [slug, setSlug] = useState(blog?.slug ?? "");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeDialog, setActiveDialog] = useState<"history" | "members" | null>(null);

  const {
    content,
    setContent,
    serializedContent,
    isLoading,
    insertSyntax,
    handleImageUpload,
    setEditorRef,
  } = useMarkdown("");

  const {
    title,
    setTitle,
    description,
    setDescription,
    isSaving,
    saveBlog,
    saveDraft,
    clearDraft,
  } = useBlogSave();

  // Load the saved post (or a local draft for a new post) on mount.
  useEffect(() => {
    if (blog) {
      setTitle(blog.title);
      setDescription(blog.description ?? "");
      setContent(blog.content ?? "");
      setSavedSnapshot(snapshotOf(blog.title, blog.description ?? "", blog.content ?? ""));
    } else {
      setSavedSnapshot(snapshotOf("", "", ""));
      // New posts start with the cursor in the title.
      titleRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Look for a leftover local draft, only for new posts.
  useEffect(() => {
    if (blog) return;
    try {
      const raw = localStorage.getItem("blog-draft");
      if (raw) {
        const draft = JSON.parse(raw) as BlogDraft;
        // Offer only drafts that belong to the signed-in account.
        if (draft.userId && draft.userId === userId) setPendingDraft(draft);
      }
    } catch {
      // Ignore unreadable drafts.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Local draft (crash and refresh recovery) for new posts only, as you type.
  useEffect(() => {
    // While a recovered draft is waiting for a decision, don't overwrite it with new typing.
    if (!content || blogId || pendingDraft) return;
    const timer = setTimeout(() => saveDraft(content, userId), 1000);
    return () => clearTimeout(timer);
  }, [content, saveDraft, blogId, userId, pendingDraft]);

  const handleEditorReady = useCallback(
    (editor: EditorInstance) => {
      editorRef.current = editor;
      setEditorRef(editor);
    },
    [setEditorRef],
  );

  // Moves the address bar to /editor/<id> without reloading, so typing is never interrupted.
  const showPostUrl = (id: string) => {
    window.history.replaceState(null, "", `/editor/${id}`);
  };

  const isDirty =
    savedSnapshot !== null && snapshotOf(title, description, content) !== savedSnapshot;
  // The title is optional: until the author types one, the first line of the post is used.
  const suggestedTitle = deriveTitle(content);
  const effectiveTitle = title.trim() || suggestedTitle;
  const canSave = !readOnly && !isSaving && effectiveTitle.length > 0 && content.trim().length > 0;

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Same for in-app navigation (sidebar and links): ask before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveTarget(target.pathname + target.search);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isDirty]);

  // Saves the post. A new post gets its id from the server, so the URL moves to
  // /editor/<id> and later saves update the same post instead of creating copies.
  const handleSave = useCallback(
    async (nextStatus?: "draft" | "published") => {
      if (creatingRef.current) return; // a background save is creating this post right now
      creatingRef.current = true;
      const result = await saveBlog(content, blogId, nextStatus, { title: effectiveTitle }).finally(() => {
        creatingRef.current = false;
      });
      if (!result) return;

      setBlogId(result.id);
      setStatus(result.status as "draft" | "published");
      if (result.slug) setSlug(result.slug);
      setSavedSnapshot(snapshotOf(title, description, content));
      setSavedAt(new Date());
      setAutosaveState("saved");
      notifyBlogsChanged();

      if (!blogId) showPostUrl(result.id);
    },
    [content, description, title, effectiveTitle, blogId, saveBlog],
  );

  // New posts become real drafts on the server as soon as they have content, so there is
  // nothing to "recover" later: the post is in the sidebar like any other draft. The local
  // copy only covers the first couple of seconds and offline use.
  useEffect(() => {
    if (readOnly || blogId || !content.trim() || !effectiveTitle || pendingDraft) return;

    const timer = setTimeout(async () => {
      if (creatingRef.current) return;
      creatingRef.current = true;
      setAutosaveState("saving");
      const snapshot = snapshotOf(title, description, content);
      const result = await saveBlog(content, undefined, "draft", { title: effectiveTitle, silent: true }).finally(() => {
        creatingRef.current = false;
      });
      if (!result) {
        setAutosaveState("error");
        return;
      }
      setBlogId(result.id);
      setStatus(result.status as "draft" | "published");
      if (result.slug) setSlug(result.slug);
      setSavedSnapshot(snapshot);
      setSavedAt(new Date());
      setAutosaveState("saved");
      notifyBlogsChanged();
      showPostUrl(result.id);
    }, AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [readOnly, blogId, content, effectiveTitle, pendingDraft, title, description, saveBlog]);

  // Autosave for drafts that already exist on the server. Published posts are never
  // autosaved, so editing a live post cannot change it by accident.
  useEffect(() => {
    if (!isDirty || readOnly || !blogId || status !== "draft") return;
    if (!effectiveTitle || !content.trim()) return;

    const timer = setTimeout(async () => {
      setAutosaveState("saving");
      try {
        const snapshot = snapshotOf(title, description, content);
        const saved = await requestJson<{ slug?: string }>(
          `/api/blogs/${blogId}`,
          jsonRequestInit("PATCH", {
            title: effectiveTitle,
            description: description.trim(),
            content: content.trim(),
            slug: generateSlug(effectiveTitle),
          }),
          { fallback: "Autosave failed" },
        );
        if (saved?.slug) setSlug(saved.slug);
        setSavedSnapshot(snapshot);
        setSavedAt(new Date());
        setAutosaveState("saved");
        notifyBlogsChanged();
      } catch {
        setAutosaveState("error");
      }
    }, AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [isDirty, readOnly, blogId, status, title, effectiveTitle, description, content]);

  // Ctrl+S / Cmd+S saves without leaving the editor.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (canSave) handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSave, handleSave]);

  // Owner-only. Marks the post as saved first so the unsaved-changes guard does not
  // interrupt the redirect to the blogs list.
  const handleDelete = async () => {
    if (!blogId || deleting) return;
    setDeleting(true);
    try {
      await requestOk(`/api/blogs/${blogId}`, { method: "DELETE" }, { fallback: "Failed to delete post" });
      setSavedSnapshot(snapshotOf(title, description, content));
      clearDraft();
      notifyBlogsChanged();
      toast.success("Post deleted");
      setDeleteOpen(false);
      router.push("/editor");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete post");
      setDeleting(false);
    }
  };

  const stats = useMemo(() => {
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    return { words, minutes: words ? calculateReadTime(content) : 0 };
  }, [content]);

  const statusLine = isSaving || autosaveState === "saving"
    ? "Saving..."
    : autosaveState === "error"
      ? "Autosave failed. Save manually."
      : isDirty
        ? "Unsaved changes"
        : savedAt
          ? `Saved ${savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
          : blogId
            ? "All changes saved"
            : "Not saved yet";

  const showEditor = !isMobile ? viewMode !== "preview" : true;
  const showPreview = !isMobile ? viewMode !== "edit" : true;

  return (
    <div className="flex h-svh min-h-0 flex-col bg-background lg:flex-row">
      <div className="flex min-h-[55svh] min-w-0 flex-1 flex-col lg:min-h-0">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/70 bg-background px-3">
          <span className="hidden shrink-0 text-sm text-muted-foreground md:inline">Write your thoughts</span>
          <div role="toolbar" aria-label="Formatting" className="flex min-w-0 flex-1 justify-end overflow-x-auto">
            <Toolbar onInsert={insertSyntax} disabled={!showEditor || readOnly} />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {readOnly && <Badge variant="outline">View only</Badge>}
          </div>
        </header>

      {pendingDraft && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border/70 bg-muted/40 px-4 py-2.5 text-sm"
        >
          <p className="min-w-0 flex-1">
            <span className="font-medium">Unsaved draft recovered</span>
            <span className="text-muted-foreground">
              {" "}
              &middot; {draftLabel(pendingDraft)} &middot; saved{" "}
              {formatDistanceToNow(new Date(pendingDraft.savedAt), { addSuffix: true })}
            </span>
          </p>
          <div className="flex shrink-0 gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const discarded = pendingDraft;
                setPendingDraft(null);
                // Forgiving discard: keep the draft for a few seconds so it can be undone,
                // instead of asking "are you sure?" up front.
                let undone = false;
                toast("Draft discarded", {
                  duration: 8000,
                  action: {
                    label: "Undo",
                    onClick: () => {
                      undone = true;
                      setPendingDraft(discarded);
                    },
                  },
                  onAutoClose: () => {
                    if (!undone) removeStoredDraftIfUnchanged(discarded.savedAt);
                  },
                  onDismiss: () => {
                    if (!undone) removeStoredDraftIfUnchanged(discarded.savedAt);
                  },
                });
              }}
            >
              Discard
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setTitle(pendingDraft.title);
                setDescription(pendingDraft.description);
                setContent(pendingDraft.content);
                setPendingDraft(null);
                editorRef.current?.focus();
              }}
            >
              Restore draft
            </Button>
          </div>
        </div>
      )}
          <section className="flex min-h-[60svh] min-w-0 flex-1 flex-col lg:min-h-0">
            <div className="min-h-0 flex-1">
              {showEditor && showPreview ? (
                <ResizablePanelGroup orientation={isMobile ? "vertical" : "horizontal"} className="h-full">
                  <ResizablePanel defaultSize={50} minSize={30}>
                    <EditorPane
                      content={content}
                      setContent={setContent}
                      handleImageUpload={handleImageUpload}
                      handleEditorReady={handleEditorReady}
                    />
                  </ResizablePanel>
                  <ResizableHandle withHandle className="bg-border/70" />
                  <ResizablePanel defaultSize={50} minSize={30}>
                    <PreviewPane serializedContent={serializedContent} isLoading={isLoading} />
                  </ResizablePanel>
                </ResizablePanelGroup>
              ) : showEditor ? (
                <EditorPane
                  content={content}
                  setContent={setContent}
                  handleImageUpload={handleImageUpload}
                  handleEditorReady={handleEditorReady}
                />
              ) : (
                <PreviewPane serializedContent={serializedContent} isLoading={isLoading} />
              )}
            </div>
          </section>
      </div>
        <aside
          aria-label="Post settings"
          className="flex max-h-[42svh] shrink-0 flex-col overflow-hidden border-t border-border/70 bg-background lg:max-h-none lg:w-80 lg:border-l lg:border-t-0"
        >
          <div className="flex h-12 shrink-0 items-center border-b border-border/70 px-3">
              {!isMobile && !readOnly && (
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={viewMode}
                  onValueChange={(value) => {
                    if (value) setViewMode(value as ViewMode);
                  }}
                  aria-label="View"
                >
                  <ToggleGroupItem value="edit" aria-label="Editor only">
                    <PenLine className="size-3.5" />
                    Editor
                  </ToggleGroupItem>
                  <ToggleGroupItem value="split" aria-label="Split view">
                    <Columns2 className="size-3.5" />
                    Split
                  </ToggleGroupItem>
                  <ToggleGroupItem value="preview" aria-label="Preview only">
                    <Eye className="size-3.5" />
                    Preview
                  </ToggleGroupItem>
                </ToggleGroup>
              )}
          </div>
          <div className="border-b border-border/70 px-5 py-4">
            <h2 className="text-base font-semibold">Post settings</h2>
          </div>

          <div className="flex-1 overflow-y-auto">
            <section className="space-y-5 border-b border-border/70 px-5 py-5">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">General</h3>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="post-title" className="text-sm font-medium">
                    Title
                  </label>
                  <CharCount
                    id="title-count"
                    value={title}
                    limit={TITLE_SOFT_LIMIT}
                    label="Title length (search results show about 60 characters)"
                  />
                </div>
                <Input
                  ref={titleRef}
                  id="post-title"
                  placeholder={suggestedTitle || "Untitled"}
                  aria-describedby="title-count"
                  value={title}
                  disabled={readOnly}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-auto border-0 bg-transparent px-0 text-base font-medium shadow-none focus-visible:ring-0"
                />
                {blogId && slug && (
                  <p className="truncate text-xs text-muted-foreground" title={`/${slug}`}>
                    URL: /{slug}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="post-description" className="text-sm font-medium">
                    Description
                  </label>
                  <CharCount
                    id="description-count"
                    value={description}
                    limit={DESCRIPTION_SOFT_LIMIT}
                    label="Description length (search results show about 160 characters)"
                  />
                </div>
                <Textarea
                  id="post-description"
                  placeholder="A short summary for search results and cards."
                  aria-describedby="description-count"
                  value={description}
                  disabled={readOnly}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="min-h-0 resize-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
                />
              </div>
            </section>
            <section className="space-y-3 border-b border-border/70 px-5 py-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Publishing</h3>
                <div className="flex items-center gap-1.5">
                  {!isOwner && <Badge variant="outline">Shared with you</Badge>}
                  <Badge variant={status === "published" ? "default" : "secondary"}>
                    {status === "published" ? "Published" : "Draft"}
                  </Badge>
                </div>
              </div>
              <p
                role="status"
                aria-live="polite"
                className={cn("text-xs", autosaveState === "error" ? "text-destructive" : "text-muted-foreground")}
              >
                {statusLine}
                {" · "}
                {stats.words} {stats.words === 1 ? "word" : "words"}
                {stats.minutes > 0 ? ` · ${stats.minutes} min read` : ""}
              </p>
              {!readOnly && !canSave && !isSaving && (
                <p className="text-xs text-muted-foreground">Add some content to save. Your first line is used as the title until you set one.</p>
              )}
              {!readOnly && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSave()}
                    disabled={!canSave || !isDirty}
                    title="Save (Ctrl S)"
                  >
                    {isSaving ? "Saving..." : "Save"}
                  </Button>
                  {status === "draft" ? (
                    <Button size="sm" onClick={() => handleSave("published")} disabled={!canSave}>
                      Publish
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => handleSave("draft")} disabled={!canSave}>
                      Unpublish
                    </Button>
                  )}
                </div>
              )}
              <div className="flex gap-2 border-t border-border/70 pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 gap-1.5"
                  disabled={!blogId}
                  onClick={() => setActiveDialog("history")}
                >
                  <History className="size-3.5" />
                  History
                </Button>
                {isOwner && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 gap-1.5"
                    disabled={!blogId}
                    onClick={() => setActiveDialog("members")}
                  >
                    <Users className="size-3.5" />
                    Members
                  </Button>
                )}
              </div>
              {isOwner && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full gap-1.5 text-destructive hover:text-destructive"
                  disabled={!blogId}
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="size-3.5" />
                  Delete post
                </Button>
              )}
              {!blogId && (
                <p className="text-xs text-muted-foreground">Save the post to see its history, invite collaborators, or delete it.</p>
              )}
            </section>
          </div>
        </aside>

      <AlertDialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{title || "Untitled"}&rdquo; and its history will be permanently deleted
              {status === "published" ? ", and it will be removed from your public site" : ""}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                handleDelete();
              }}
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BlogHistoryDialog
        blogId={activeDialog === "history" ? (blogId ?? null) : null}
        blogTitle={title || "Untitled"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
      />
      <BlogMembersDialog
        blogId={activeDialog === "members" ? (blogId ?? null) : null}
        blogTitle={title || "Untitled"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
      />

      <AlertDialog open={!!leaveTarget} onOpenChange={(open) => !open && setLeaveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              Your latest changes have not been saved. If you leave now, they will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                const url = leaveTarget;
                setLeaveTarget(null);
                if (url) router.push(url);
              }}
            >
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditorPane({
  content,
  setContent,
  handleImageUpload,
  handleEditorReady,
}: {
  content: string;
  setContent: (value: string) => void;
  handleImageUpload: (file: File) => Promise<void> | void;
  handleEditorReady: (editor: EditorInstance) => void;
}) {
  return (
    <div className="relative h-full bg-background">
      <ImageDropzone onImageUpload={handleImageUpload} />
      <MarkdownDropzone onMarkdownUpload={setContent} />
      <MarkdownEditor value={content} onChange={setContent} onEditorReady={handleEditorReady} />
    </div>
  );
}

function PreviewPane({
  serializedContent,
  isLoading,
}: {
  serializedContent: Parameters<typeof MarkdownPreview>[0]["content"];
  isLoading: boolean;
}) {
  return (
    <div className="h-full overflow-auto bg-background font-sans">
      <MarkdownPreview content={serializedContent} isLoading={isLoading} />
    </div>
  );
}
