"use client";

import { useRef, useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Columns2, Eye, PanelRightClose, PanelRightOpen, PenLine, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useMarkdownEditor } from "@/modules/editor/hooks/use-markdown-editor";
import { useBlogSave } from "@/modules/blogs/hooks/use-blog-save";
import { useStoredDraft } from "@/modules/blogs/hooks/use-stored-draft";
import { useIsMobile } from "@/common/hooks/use-is-mobile";
import { EditorToolbar } from "@/modules/editor/components/editor-toolbar";
import { MarkdownEditor } from "@/modules/editor/components/markdown-editor";
import { ImageDropzone } from "@/modules/editor/components/image-dropzone";
import { MarkdownDropzone } from "@/modules/editor/components/markdown-dropzone";
import { Button } from "@/common/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/common/ui/toggle-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/common/ui/alert-dialog";
import { Badge } from "@/common/ui/badge";
import { BlogMembersDialog } from "@/modules/blogs/components/members-dialog";
import { Input } from "@/common/ui/input";
import { Textarea } from "@/common/ui/textarea";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/common/ui/resizable";
import { cn } from "@/common/utils/class-names";
import { generateSlug } from "@/modules/blogs/generate-slug";
import { calculateReadTime } from "@/modules/markdown/read-time";
import { deriveTitle } from "@/modules/editor/derive-title";
import { notifyBlogsChanged } from "@/modules/blogs/change-events";
import { ApiError, jsonRequestInit, requestJson, requestOk } from "@/common/utils/http-client";
import { useResizablePanel } from "@/common/hooks/use-resizable-panel";
import type { Blog, BlogDraft } from "@/modules/blogs/types";
import type { EditorInstance } from "@/modules/editor/types";
import dynamic from "next/dynamic";

const MarkdownPreview = dynamic(
  () => import("./markdown-preview").then((module) => module.MarkdownPreview),
  { ssr: false },
);

interface EditorWorkspaceProps {
  blog?: Blog;
  userId?: string;
  readOnly?: boolean;
  isOwner?: boolean;
}

type ViewMode = "split" | "edit" | "preview";
type SaveState = "idle" | "saving" | "saved" | "error" | "signedout";

const AUTOSAVE_DELAY_MS = 2000;
const TITLE_SOFT_LIMIT = 60;
const DESCRIPTION_SOFT_LIMIT = 160;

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

function removeStoredDraftIfUnchanged(savedAt: string) {
  try {
    const raw = localStorage.getItem("blog-draft");
    if (raw && (JSON.parse(raw) as BlogDraft).savedAt === savedAt) {
      localStorage.removeItem("blog-draft");
    }
  } catch {
  }
}

function snapshotOf(title: string, description: string, content: string) {
  return JSON.stringify([title, description, content]);
}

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

export function EditorWorkspace({ blog, userId, readOnly = false, isOwner = !blog }: EditorWorkspaceProps) {
  const router = useRouter();
  const editorRef = useRef<EditorInstance | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const creatingRef = useRef(false);
  const sidebarEntry = useRef(blog ? { title: blog.title, status: blog.status } : null);
  const isMobile = useIsMobile();
  const settingsPanel = useResizablePanel({
    storageKey: "markstack:settings-panel",
    defaultWidth: 320,
    minWidth: 280,
    maxWidth: 560,
    side: "right",
    toggleKey: "ArrowRight",
    minViewportWidth: 1024,
  });

  const [blogId, setBlogId] = useState<string | undefined>(blog?.id);
  const [status, setStatus] = useState<"draft" | "published">(blog?.status ?? "draft");
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(() =>
    blog
      ? snapshotOf(blog.title, blog.description ?? "", blog.content ?? "")
      : snapshotOf("", "", ""),
  );
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [autosaveState, setAutosaveState] = useState<SaveState>("idle");
  const [viewMode, setViewMode] = useState<ViewMode>(readOnly ? "preview" : "split");
  const storedDraft = useStoredDraft(userId, !blog);
  const [draftDecision, setDraftDecision] = useState<BlogDraft | null | undefined>(undefined);
  const pendingDraft = draftDecision === undefined ? storedDraft : draftDecision;
  const setPendingDraft = setDraftDecision;
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  const [slug, setSlug] = useState(blog?.slug ?? "");
  const [version, setVersion] = useState<string | undefined>(
    blog ? new Date(blog.updatedAt).toISOString() : undefined,
  );
  const [conflict, setConflict] = useState(false);
  const [resolvingConflict, setResolvingConflict] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeDialog, setActiveDialog] = useState<"members" | null>(null);

  const {
    content,
    setContent,
    insertSyntax,
    handleImageUpload,
    setEditorRef,
  } = useMarkdownEditor(blog?.content ?? "");

  const {
    title,
    setTitle,
    description,
    setDescription,
    isSaving,
    saveBlog,
    saveDraft,
    clearDraft,
  } = useBlogSave({ title: blog?.title, description: blog?.description ?? "" });

  useEffect(() => {
    if (!blog) titleRef.current?.focus();
  }, [blog]);

  useEffect(() => {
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

  const showPostUrl = (id: string) => {
    window.history.replaceState(null, "", `/editor/${id}`);
  };

  const isDirty =
    savedSnapshot !== null && snapshotOf(title, description, content) !== savedSnapshot;
  const suggestedTitle = deriveTitle(content);
  const effectiveTitle = title.trim() || suggestedTitle;
  const canSave = !readOnly && !isSaving && effectiveTitle.length > 0 && content.trim().length > 0;

  const updateSidebarEntry = useCallback((savedTitle: string, savedStatus: Blog["status"]) => {
    if (sidebarEntry.current?.title === savedTitle && sidebarEntry.current.status === savedStatus) return;
    sidebarEntry.current = { title: savedTitle, status: savedStatus };
    notifyBlogsChanged();
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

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

  const handleSave = useCallback(
    async (nextStatus?: "draft" | "published") => {
      if (creatingRef.current) return;
      if (conflict) return;
      creatingRef.current = true;
      const result = await saveBlog(content, blogId, nextStatus, {
        title: effectiveTitle,
        expectedUpdatedAt: version,
        onConflict: () => setConflict(true),
      }).finally(() => {
        creatingRef.current = false;
      });
      if (!result) return;

      if (result.updatedAt) setVersion(new Date(result.updatedAt).toISOString());
      setBlogId(result.id);
      setStatus(result.status as "draft" | "published");
      if (result.slug) setSlug(result.slug);
      setSavedSnapshot(snapshotOf(title, description, content));
      setSavedAt(new Date());
      setAutosaveState("saved");
      updateSidebarEntry(effectiveTitle, result.status as Blog["status"]);

      if (!blogId) showPostUrl(result.id);
    },
    [content, description, title, effectiveTitle, blogId, saveBlog, version, conflict, updateSidebarEntry],
  );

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
      if (result.updatedAt) setVersion(new Date(result.updatedAt).toISOString());
      setBlogId(result.id);
      setStatus(result.status as "draft" | "published");
      if (result.slug) setSlug(result.slug);
      setSavedSnapshot(snapshot);
      setSavedAt(new Date());
      setAutosaveState("saved");
      updateSidebarEntry(effectiveTitle, "draft");
      showPostUrl(result.id);
    }, AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [readOnly, blogId, content, effectiveTitle, pendingDraft, title, description, saveBlog, updateSidebarEntry]);

  useEffect(() => {
    if (!isDirty || readOnly || !blogId || status !== "draft" || conflict) return;
    if (!effectiveTitle || !content.trim()) return;

    const timer = setTimeout(async () => {
      setAutosaveState("saving");
      try {
        const snapshot = snapshotOf(title, description, content);
        const saved = await requestJson<{ slug?: string; updatedAt?: string }>(
          `/api/blogs/${blogId}`,
          jsonRequestInit("PATCH", {
            title: effectiveTitle,
            description: description.trim(),
            content: content.trim(),
            slug: generateSlug(effectiveTitle),
            ...(version ? { expectedUpdatedAt: version } : {}),
          }),
          { fallback: "Autosave failed" },
        );
        if (saved?.updatedAt) setVersion(new Date(saved.updatedAt).toISOString());
        if (saved?.slug) setSlug(saved.slug);
        setSavedSnapshot(snapshot);
        setSavedAt(new Date());
        setAutosaveState("saved");
        updateSidebarEntry(effectiveTitle, "draft");
      } catch (error) {
        if (error instanceof ApiError && error.status === 409 && error.code === "conflict") {
          setConflict(true);
          setAutosaveState("idle");
        } else if (error instanceof ApiError && error.status === 401) {
          setAutosaveState("signedout");
        } else {
          setAutosaveState("error");
        }
      }
    }, AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [isDirty, readOnly, blogId, status, title, effectiveTitle, description, content, version, conflict, updateSidebarEntry]);

  const resolveConflict = async (choice: "latest" | "mine") => {
    if (!blogId || resolvingConflict) return;
    setResolvingConflict(true);
    try {
      const latest = await requestJson<Blog>(`/api/blogs/${blogId}`, undefined, {
        fallback: "Could not load the latest version",
      });
      setVersion(new Date(latest.updatedAt).toISOString());
      updateSidebarEntry(latest.title, latest.status);

      if (choice === "latest") {
        setTitle(latest.title);
        setDescription(latest.description ?? "");
        setContent(latest.content ?? "");
        setStatus(latest.status);
        setSlug(latest.slug);
        setSavedSnapshot(snapshotOf(latest.title, latest.description ?? "", latest.content ?? ""));
      }

      setConflict(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve the conflict");
    } finally {
      setResolvingConflict(false);
    }
  };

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

  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const handleMarkdownImport = useCallback(
    (text: string) => {
      if (readOnly) return;
      if (!content.trim() || content === text) {
        setContent(text);
      } else {
        setPendingImport(text);
      }
    },
    [content, readOnly, setContent],
  );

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
    : autosaveState === "signedout"
      ? "Signed out. Sign in again in another tab, then save."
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
          <span className="sr-only">In the editor, press Escape, then Tab to move to the next control.</span>
          <div role="toolbar" aria-label="Formatting" className="flex min-w-0 flex-1 overflow-x-auto">
            <EditorToolbar onInsert={insertSyntax} disabled={!showEditor || readOnly} />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {readOnly && <Badge variant="outline">View only</Badge>}
          </div>
        </header>

      {conflict && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm"
        >
          <p className="min-w-0 flex-1">
            <span className="font-medium">This post was changed by someone else.</span>
            <span className="text-muted-foreground"> Saving is paused so their edits are not lost.</span>
          </p>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="ghost" disabled={resolvingConflict} onClick={() => resolveConflict("mine")}>
              Keep my version
            </Button>
            <Button size="sm" disabled={resolvingConflict} onClick={() => resolveConflict("latest")}>
              Load latest
            </Button>
          </div>
        </div>
      )}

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
                      handleMarkdownImport={handleMarkdownImport}
                      handleEditorReady={handleEditorReady}
                    />
                  </ResizablePanel>
                  <ResizableHandle withHandle className="bg-border/70" />
                  <ResizablePanel defaultSize={50} minSize={30}>
                    <PreviewPane content={content} />
                  </ResizablePanel>
                </ResizablePanelGroup>
              ) : showEditor ? (
                <EditorPane
                  content={content}
                  setContent={setContent}
                  handleImageUpload={handleImageUpload}
                  handleMarkdownImport={handleMarkdownImport}
                  handleEditorReady={handleEditorReady}
                />
              ) : (
                <PreviewPane content={content} />
              )}
            </div>
          </section>
      </div>
        <aside
          aria-label="Post settings"
          style={{ "--panel-width": `${settingsPanel.width}px` } as CSSProperties}
          className={`relative flex max-h-[42svh] shrink-0 flex-col overflow-hidden border-t border-border/70 bg-background lg:max-h-none lg:border-l lg:border-t-0 motion-reduce:transition-none ${
            settingsPanel.collapsed ? "lg:w-10" : "lg:w-[var(--panel-width)]"
          } ${settingsPanel.animate ? "lg:transition-[width] lg:duration-200 lg:ease-out" : ""}`}
        >
          <div
            className={`absolute inset-y-0 left-0 hidden w-10 justify-center pt-3 transition-opacity duration-150 motion-reduce:transition-none lg:flex ${
              settingsPanel.collapsed ? "opacity-100 delay-100" : "pointer-events-none opacity-0"
            }`}
            aria-hidden={!settingsPanel.collapsed}
          >
            <button
              type="button"
              onClick={() => settingsPanel.setCollapsed(false)}
              aria-label="Show post settings"
              title="Show post settings (Ctrl+→)"
              tabIndex={settingsPanel.collapsed ? 0 : -1}
              className="h-fit rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              <PanelRightOpen className="size-4" />
            </button>
          </div>

          {!settingsPanel.collapsed && (
            <div
              {...settingsPanel.handleProps}
              aria-label="Resize post settings"
              className={`absolute inset-y-0 left-0 z-10 hidden w-1.5 cursor-col-resize touch-none transition-colors hover:bg-border focus-visible:bg-border focus-visible:outline-none lg:block ${
                settingsPanel.isResizing ? "bg-border" : ""
              }`}
            />
          )}

          <div
            className={`flex min-h-0 flex-1 flex-col transition-[opacity,visibility] duration-150 motion-reduce:transition-none lg:absolute lg:inset-y-0 lg:right-0 lg:w-[var(--panel-width)] ${
              settingsPanel.collapsed ? "lg:invisible lg:opacity-0" : "lg:visible lg:opacity-100 lg:delay-75"
            }`}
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
            <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
              <h2 className="text-base font-semibold">Post settings</h2>
              <button
                type="button"
                onClick={() => settingsPanel.setCollapsed(true)}
                aria-label="Hide post settings"
                title="Hide post settings (Ctrl+→)"
                className="hidden rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground lg:inline-flex"
              >
                <PanelRightClose className="size-4" />
              </button>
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
              <section className="space-y-4 px-5 py-5" aria-labelledby="publishing-heading">
                <div className="flex items-center justify-between">
                  <h3 id="publishing-heading" className="flex items-center gap-2 text-sm font-medium">
                    <span
                      aria-hidden
                      className={cn("size-2 rounded-full", status === "published" ? "bg-emerald-500" : "bg-muted-foreground/40")}
                    />
                    {status === "published" ? "Published" : "Draft"}
                  </h3>
                  {!isOwner && <span className="text-xs text-muted-foreground">Shared with you</span>}
                </div>

                <p
                  role="status"
                  aria-live="polite"
                  className={cn("text-xs leading-relaxed", autosaveState === "error" ? "text-destructive" : "text-muted-foreground")}
                >
                  {statusLine}
                  {" · "}
                  {stats.words} {stats.words === 1 ? "word" : "words"}
                  {stats.minutes > 0 ? ` · ${stats.minutes} min read` : ""}
                </p>

                {!readOnly && !canSave && !isSaving && (
                  <p className="text-xs text-muted-foreground">
                    Add some content to save. Your first line is used as the title until you set one.
                  </p>
                )}

                {!readOnly && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleSave()}
                      disabled={!canSave || !isDirty}
                      title="Save (Ctrl S)"
                    >
                      {isSaving ? "Saving..." : "Save"}
                    </Button>
                    {status === "draft" ? (
                      <Button size="sm" className="flex-1" onClick={() => handleSave("published")} disabled={!canSave}>
                        Publish
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" className="flex-1" onClick={() => handleSave("draft")} disabled={!canSave}>
                        Unpublish
                      </Button>
                    )}
                  </div>
                )}

                {isOwner && (
                  <div className="flex items-center justify-between border-t border-border/70 pt-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
                      disabled={!blogId}
                      onClick={() => setActiveDialog("members")}
                    >
                      <Users className="size-3.5" />
                      Members
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="-mr-2 gap-1.5 text-muted-foreground hover:text-destructive"
                      disabled={!blogId}
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="size-3.5" />
                      Delete
                    </Button>
                  </div>
                )}

                {isOwner && !blogId && (
                  <p className="-mt-2 text-xs text-muted-foreground">Save the post to invite collaborators, or delete it.</p>
                )}
              </section>
            </div>
          </div>
        </aside>

      <AlertDialog open={pendingImport !== null} onOpenChange={(open) => !open && setPendingImport(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace the current text?</AlertDialogTitle>
            <AlertDialogDescription>
              Importing this file replaces everything you have written in this post. You can
              undo it in the editor with Ctrl+Z.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my text</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingImport !== null) setContent(pendingImport);
                setPendingImport(null);
              }}
            >
              Replace
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{effectiveTitle || "Untitled"}&rdquo; will be permanently deleted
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

      <BlogMembersDialog
        blogId={activeDialog === "members" ? (blogId ?? null) : null}
        blogTitle={effectiveTitle || "Untitled"}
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
  handleMarkdownImport,
  handleEditorReady,
}: {
  content: string;
  setContent: (value: string) => void;
  handleMarkdownImport: (text: string) => void;
  handleImageUpload: (file: File) => Promise<void> | void;
  handleEditorReady: (editor: EditorInstance) => void;
}) {
  return (
    <div className="relative h-full bg-background">
      <ImageDropzone onImageUpload={handleImageUpload} />
      <MarkdownDropzone onMarkdownUpload={handleMarkdownImport} />
      <MarkdownEditor value={content} onChange={setContent} onEditorReady={handleEditorReady} />
    </div>
  );
}

function PreviewPane({ content }: { content: string }) {
  return (
    <div className="h-full overflow-auto bg-background font-sans">
      <MarkdownPreview content={content} />
    </div>
  );
}
