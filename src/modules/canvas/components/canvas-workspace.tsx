"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import DrawingCanvas from "@/modules/canvas/components/drawing-canvas";
import { Button } from "@/common/ui/button";
import { Input } from "@/common/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/common/ui/dropdown-menu";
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
import { TooltipProvider } from "@/common/ui/tooltip";
import { Skeleton } from "@/common/ui/skeleton";
import { ErrorState } from "@/common/components/error-state";
import { toast } from "sonner";
import {
  Save,
  Share2,
  Download,
  FileImage,
  FileJson,
  FileCode,
  Trash2,
} from "lucide-react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { CanvasData } from "@/modules/canvas/types";
import {
  ApiError,
  jsonRequestInit,
  requestJson,
  requestOk,
} from "@/common/utils/http-client";
import { downloadBlob } from "@/modules/canvas/download-blob";
import { notifyCanvasesChanged } from "@/modules/canvas/change-events";
import { cn } from "@/common/utils/class-names";

const AUTOSAVE_DELAY_MS = 2000;
const EMPTY_SCENE: CanvasData = { elements: [], appState: {}, files: {} };

function elementsSignature(elements: CanvasData["elements"] | undefined): string {
  return (elements ?? [])
    .map((element) => {
      const { id, version, isDeleted } = element as { id?: string; version?: number; isDeleted?: boolean };
      return `${id}:${version}:${isDeleted ? 1 : 0}`;
    })
    .join("|");
}

function hasDrawing(elements: CanvasData["elements"] | undefined): boolean {
  return (elements ?? []).some((element) => !(element as { isDeleted?: boolean }).isDeleted);
}

type CanvasResponse = { canvas: { title: string; data: CanvasData } };

export function CanvasWorkspace({ canvasId: routeCanvasId }: { canvasId?: string }) {
  const router = useRouter();
  const isNewCanvas = !routeCanvasId;

  const [canvasId, setCanvasId] = useState<string | undefined>(routeCanvasId);
  const [canvasData, setCanvasData] = useState<CanvasData | null>(isNewCanvas ? EMPTY_SCENE : null);
  const [title, setTitle] = useState("");
  const [savedTitle, setSavedTitle] = useState("");
  const [loading, setLoading] = useState(!isNewCanvas);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [elementsDirty, setElementsDirty] = useState(false);
  const [autosaveFailed, setAutosaveFailed] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const excalidrawAPIRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const savedElementsRef = useRef<string>(elementsSignature([]));
  const latestDataRef = useRef<CanvasData>(EMPTY_SCENE);
  const canvasIdRef = useRef<string | undefined>(routeCanvasId);
  const titleRef = useRef("");
  const savingRef = useRef(false);

  const isDirty = elementsDirty || title.trim() !== savedTitle.trim();

  const applyLoadedCanvas = useCallback((canvas: CanvasResponse["canvas"]) => {
    latestDataRef.current = canvas.data;
    setCanvasData(canvas.data);
    const loadedTitle = canvas.title || "";
    titleRef.current = loadedTitle;
    setTitle(loadedTitle);
    setSavedTitle(loadedTitle);
    savedElementsRef.current = elementsSignature(canvas.data.elements);
    setElementsDirty(false);
  }, []);

  const handleLoaded = useCallback(
    (data: CanvasResponse) => {
      applyLoadedCanvas(data.canvas);
      setLoading(false);
    },
    [applyLoadedCanvas],
  );

  const handleLoadError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 404) {
      setNotFound(true);
    } else {
      setError(err instanceof Error ? err.message : "Failed to load canvas");
    }
    setLoading(false);
  }, []);

  const requestCanvas = useCallback(
    () =>
      requestJson<CanvasResponse>(`/api/canvas/${routeCanvasId}`, undefined, {
        fallback: "Canvas not found",
      }),
    [routeCanvasId],
  );

  useEffect(() => {
    if (!routeCanvasId) return;
    let active = true;
    requestCanvas()
      .then((data) => active && handleLoaded(data))
      .catch((err) => active && handleLoadError(err));
    return () => {
      active = false;
    };
  }, [routeCanvasId, requestCanvas, handleLoaded, handleLoadError]);

  const retryLoad = () => {
    setError(null);
    setNotFound(false);
    setLoading(true);
    requestCanvas().then(handleLoaded).catch(handleLoadError);
  };

  const persist = useCallback(async (silent: boolean): Promise<boolean> => {
    if (savingRef.current) return false;
    const data = latestDataRef.current;
    const titleNow = titleRef.current.trim();
    const id = canvasIdRef.current;

    if (!id && !hasDrawing(data.elements)) {
      if (!silent) toast.info("Draw something first. It saves automatically after that.");
      return false;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (!id) {
        const created = await requestJson<{ canvas: { id: string } }>(
          "/api/canvas/create",
          jsonRequestInit("POST", { title: titleNow || "Untitled canvas", data }),
          { fallback: "Failed to create canvas" },
        );
        canvasIdRef.current = created.canvas.id;
        setCanvasId(created.canvas.id);
        window.history.replaceState(null, "", `/canvas/${created.canvas.id}`);
      } else {
        await requestOk(
          "/api/canvas/save",
          jsonRequestInit("POST", { canvasId: id, data, title: titleNow || "Untitled canvas" }),
          { fallback: "Failed to save canvas" },
        );
      }
      savedElementsRef.current = elementsSignature(data.elements);
      setSavedTitle(titleNow);
      setElementsDirty(elementsSignature(latestDataRef.current.elements) !== savedElementsRef.current);
      setAutosaveFailed(false);
      notifyCanvasesChanged();
      if (!silent) toast.success("Canvas saved");
      return true;
    } catch (err) {
      console.error("Save error:", err);
      if (silent) setAutosaveFailed(true);
      else toast.error("Failed to save canvas");
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    if (loading || notFound || error || !isDirty) return;
    if (!canvasId && !hasDrawing(canvasData?.elements)) return;
    const timer = setTimeout(() => {
      void persist(true);
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isDirty, canvasData, title, canvasId, loading, notFound, error, persist]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        event.stopPropagation();
        void persist(false);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [persist]);

  useEffect(() => {
    if (!isDirty) return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const handleCanvasChange = useCallback(
    (
      elements: CanvasData["elements"],
      appState: CanvasData["appState"],
      files: CanvasData["files"],
    ) => {
      const next = { elements, appState, files };
      latestDataRef.current = next;
      setCanvasData(next);
      setElementsDirty(elementsSignature(elements) !== savedElementsRef.current);
    },
    [],
  );

  const handleDelete = async () => {
    const id = canvasIdRef.current;
    if (!id || deleting) return;
    setDeleting(true);
    try {
      await requestOk(
        `/api/canvas/${id}`,
        { method: "DELETE" },
        { fallback: "Failed to delete canvas" },
      );
      savedElementsRef.current = elementsSignature(latestDataRef.current.elements);
      setElementsDirty(false);
      setSavedTitle(titleRef.current.trim());
      notifyCanvasesChanged();
      toast.success("Canvas deleted");
      setDeleteOpen(false);
      router.push("/canvases");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete canvas");
      setDeleting(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied. Canvases are private, so only you can open it.");
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = window.location.href;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      toast.success("Link copied. Canvases are private, so only you can open it.");
    }
  };

  const fileStem = `canvas-${canvasId ?? "new"}`;

  const handleExportPNG = async () => {
    if (!excalidrawAPIRef.current) return;

    try {
      const elements = excalidrawAPIRef.current.getSceneElements();

      if (!elements || !elements.length) {
        toast.error("Canvas is empty");
        return;
      }

      const { exportToBlob } = await import("@excalidraw/excalidraw");

      const blob = await exportToBlob({
        elements,
        appState: excalidrawAPIRef.current.getAppState(),
        files: excalidrawAPIRef.current.getFiles(),
        mimeType: "image/png",
      });

      downloadBlob(blob, `${fileStem}.png`);

      toast.success("PNG exported successfully");
    } catch {
      toast.error("Failed to export PNG");
    }
  };

  const handleExportSVG = async () => {
    if (!excalidrawAPIRef.current) return;

    try {
      const elements = excalidrawAPIRef.current.getSceneElements();

      if (!elements || !elements.length) {
        toast.error("Canvas is empty");
        return;
      }

      const { exportToSvg } = await import("@excalidraw/excalidraw");

      const svg = await exportToSvg({
        elements,
        appState: excalidrawAPIRef.current.getAppState(),
        files: excalidrawAPIRef.current.getFiles(),
      });

      const markup = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([markup], { type: "image/svg+xml" });
      downloadBlob(blob, `${fileStem}.svg`);

      toast.success("SVG exported successfully");
    } catch {
      toast.error("Failed to export SVG");
    }
  };

  const handleExportJSON = async () => {
    if (!excalidrawAPIRef.current) return;

    try {
      const elements = excalidrawAPIRef.current.getSceneElements();

      const appState = excalidrawAPIRef.current.getAppState();
      const files = excalidrawAPIRef.current.getFiles();

      const { serializeAsJSON } = await import("@excalidraw/excalidraw");

      const serialized = serializeAsJSON(elements, appState, files, "local");

      const blob = new Blob([serialized], { type: "application/json" });
      downloadBlob(blob, `${fileStem}.json`);

      toast.success("JSON exported successfully");
    } catch {
      toast.error("Failed to export JSON");
    }
  };

  if (notFound) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 sm:p-6">
        <ErrorState
          className="w-full max-w-md"
          title="Canvas not found"
          description="This canvas doesn't exist, was deleted, or belongs to another account. Canvases are private to their owner."
          action={{ label: "Start a new canvas", onClick: () => router.push("/canvases") }}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 sm:p-6">
        <ErrorState
          className="w-full max-w-md"
          description={error}
          action={{ label: "Try again", onClick: retryLoad }}
        />
      </div>
    );
  }

  if (loading || !canvasData) {
    return (
      <div className="flex h-full w-full flex-col">
        <div className="flex-shrink-0 border-b bg-background px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-10 w-48" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        </div>
        <div className="flex-1 p-4 sm:p-6">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    );
  }

  const canSave = !saving && (!!canvasId || hasDrawing(canvasData.elements));

  return (
    <TooltipProvider>
      <div className="flex h-full w-full flex-col">
        <header className="flex flex-shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Canvas
            </p>
            <div className="mt-0.5 flex items-center gap-3">
              <Input
                aria-label="Canvas title"
                value={title}
                maxLength={120}
                placeholder="Untitled canvas"
                onChange={(event) => {
                  titleRef.current = event.target.value;
                  setTitle(event.target.value);
                }}
                className="h-8 w-48 border-0 bg-transparent px-0 text-base font-medium shadow-none focus-visible:ring-0 sm:w-72 sm:text-lg"
              />
              <SaveStatus
                isDirty={isDirty}
                saving={saving}
                failed={autosaveFailed}
                isSaved={!!canvasId}
              />
            </div>
          </div>

          <div className="flex flex-shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void persist(false)}
              disabled={!canSave}
              title="Save (Ctrl+S)"
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "Saving…" : "Save"}</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              disabled={!canvasId}
              className="gap-2"
              aria-label="Copy link to this canvas"
              title={canvasId ? "Copy link (only you can open it)" : "Draw something to get a link"}
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Copy link</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Export</span>
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={handleExportPNG} className="gap-2">
                  <FileImage className="h-4 w-4" />
                  Export as PNG
                </DropdownMenuItem>

                <DropdownMenuItem onClick={handleExportSVG} className="gap-2">
                  <FileCode className="h-4 w-4" />
                  Export as SVG
                </DropdownMenuItem>

                <DropdownMenuItem onClick={handleExportJSON} className="gap-2">
                  <FileJson className="h-4 w-4" />
                  Export as JSON
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              disabled={!canvasId}
              className="gap-2 text-destructive hover:text-destructive"
              aria-label="Delete this canvas"
              title={canvasId ? "Delete canvas" : "Nothing to delete yet"}
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </header>

        <div className="relative min-h-0 flex-1 overflow-hidden">
          <DrawingCanvas
            initialData={canvasData}
            onChange={handleCanvasChange}
            excalidrawAPI={(api) => {
              excalidrawAPIRef.current = api;
            }}
            theme="light"
            className="absolute inset-0"
          />
        </div>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this canvas?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{title.trim() || "Untitled canvas"}&rdquo; and its drawing will be permanently deleted. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}

function SaveStatus({
  isDirty,
  saving,
  failed,
  isSaved,
}: {
  isDirty: boolean;
  saving: boolean;
  failed: boolean;
  isSaved: boolean;
}) {
  const label = saving
    ? "Saving…"
    : failed
      ? "Autosave failed. Save manually."
      : isDirty
        ? "Unsaved changes"
        : isSaved
          ? "All changes saved"
          : "Draw to start. It saves automatically.";

  return (
    <span
      className={cn(
        "flex flex-shrink-0 items-center gap-1.5 text-xs",
        failed ? "text-destructive" : isDirty ? "text-foreground" : "text-muted-foreground",
      )}
      aria-live="polite"
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          saving
            ? "animate-pulse bg-blue-600"
            : failed
              ? "bg-destructive"
              : isDirty
                ? "bg-blue-600"
                : "bg-muted-foreground/50",
        )}
      />
      {label}
    </span>
  );
}
