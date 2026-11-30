import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/modules/auth/session";
import db from "@/common/server/database";

interface StoredCanvasData {
  elements?: unknown[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
}

function sanitizeCanvasData(data: StoredCanvasData | null | undefined) {
  if (!data) return { elements: [], appState: {}, files: {} };

  return {
    elements: data.elements || [],
    appState: {
      collaborators: Array.isArray(data.appState?.collaborators)
        ? data.appState.collaborators
        : [],
      viewBackgroundColor: data.appState?.viewBackgroundColor || "#fafafa",
      currentItemStrokeColor:
        data.appState?.currentItemStrokeColor || "#1e1e1e",
      currentItemBackgroundColor:
        data.appState?.currentItemBackgroundColor || "transparent",
      currentItemFillStyle: data.appState?.currentItemFillStyle || "solid",
      currentItemStrokeWidth: data.appState?.currentItemStrokeWidth || 1,
      currentItemStrokeStyle: data.appState?.currentItemStrokeStyle || "solid",
      currentItemRoughness: data.appState?.currentItemRoughness || 1,
      currentItemOpacity: data.appState?.currentItemOpacity || 100,
      currentFontFamily: data.appState?.currentFontFamily || 1,
      currentFontSize: data.appState?.currentFontSize || 20,
      currentTextAlign: data.appState?.currentTextAlign || "left",
      currentTextVerticalAlign:
        data.appState?.currentTextVerticalAlign || "top",
      currentItemStartArrowhead:
        data.appState?.currentItemStartArrowhead || null,
      currentItemEndArrowhead: data.appState?.currentItemEndArrowhead || null,
      scrollX: data.appState?.scrollX || 0,
      scrollY: data.appState?.scrollY || 0,
      zoom: data.appState?.zoom || { value: 1 },
      viewModeEnabled: data.appState?.viewModeEnabled || false,
      zenModeEnabled: data.appState?.zenModeEnabled || false,
      gridModeEnabled: data.appState?.gridModeEnabled || false,
      ...data.appState,
    },
    files: data.files || {},
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: canvasId } = await params;

    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    const canvas = await db.canvas.findFirst({
      where: {
        id: canvasId,
        userId: user.id,
      },
    });

    if (!canvas) {
      return NextResponse.json({ error: "Canvas not found" }, { status: 404 });
    }

    const sanitizedCanvas = {
      ...canvas,
      data: sanitizeCanvasData(canvas.data as StoredCanvasData | null),
    };

    return NextResponse.json({ canvas: sanitizedCanvas });
  } catch (error) {
    console.error("Canvas fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch canvas" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: canvasId } = await params;

    const user = await requireApiAuth();
    if (user instanceof NextResponse) return user;

    const deleted = await db.canvas.deleteMany({
      where: { id: canvasId, userId: user.id },
    });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Canvas not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Canvas deleted successfully" });
  } catch (error) {
    console.error("Canvas deletion error:", error);
    return NextResponse.json(
      { error: "Failed to delete canvas" },
      { status: 500 },
    );
  }
}
