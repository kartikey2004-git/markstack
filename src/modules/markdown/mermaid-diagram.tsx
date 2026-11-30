"use client";

import { useEffect, useId, useRef } from "react";

interface MermaidDiagramProps {
  chart: string;
  id?: string;
}

const THEME_CSS = `
        .node rect,
        .node circle,
        .node ellipse,
        .node polygon {
          fill: #ffffff;
          stroke: #e2e8f0;
          stroke-width: 2px;
        }
        .dark .node rect,
        .dark .node circle,
        .dark .node ellipse,
        .dark .node polygon {
          fill: #1e293b;
          stroke: #475569;
        }
        .node text,
        .nodeText,
        .flowchart .nodeText {
          fill: #1e293b !important;
          color: #1e293b !important;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 14px;
          font-weight: 500;
        }
        .dark .node text,
        .dark .nodeText,
        .dark .flowchart .nodeText {
          fill: #f8fafc !important;
          color: #f8fafc !important;
        }
        .edgePath .path {
          stroke: #64748b;
          stroke-width: 2px;
        }
        .dark .edgePath .path {
          stroke: #94a3b8;
        }
        .edgeLabel {
          background-color: #ffffff;
          color: #1e293b;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .dark .edgeLabel {
          background-color: #1e293b;
          color: #f8fafc;
        }
        .edgeLabel rect {
          fill: #ffffff;
          stroke: #e2e8f0;
        }
        .dark .edgeLabel rect {
          fill: #1e293b;
          stroke: #475569;
        }
        .edgeLabel text {
          fill: #1e293b !important;
        }
        .dark .edgeLabel text {
          fill: #f8fafc !important;
        }
        .cluster rect {
          fill: #f8fafc;
          stroke: #e2e8f0;
          stroke-width: 1px;
        }
        .dark .cluster rect {
          fill: #334155;
          stroke: #475569;
        }
        .titleText,
        .flowchartTitleText {
          fill: #1e293b !important;
        }
        .dark .titleText,
        .dark .flowchartTitleText {
          fill: #f8fafc !important;
        }
        /* Override any conflicting styles */
        .mermaid svg {
          font-family: system-ui, -apple-system, sans-serif;
        }
        .mermaid text {
          fill: #1e293b !important;
          color: #1e293b !important;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .dark .mermaid text {
          fill: #f8fafc !important;
          color: #f8fafc !important;
        }
      `;

export const MERMAID_CONFIG = {
  startOnLoad: false,
  theme: "default",
  securityLevel: "strict",
  themeCSS: THEME_CSS,
} as const;

type MermaidApi = typeof import("mermaid").default;
let mermaidPromise: Promise<MermaidApi> | null = null;

function loadMermaid(): Promise<MermaidApi> {
  mermaidPromise ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize(MERMAID_CONFIG);
    return mermaid;
  });
  return mermaidPromise;
}

export function renderMermaidError(container: HTMLElement, chart: string) {
  const box = document.createElement("div");
  box.className = "bg-destructive/10 border border-destructive/20 rounded-lg p-4";

  const message = document.createElement("p");
  message.className = "text-destructive text-sm";
  message.textContent = "Error rendering Mermaid diagram";

  const source = document.createElement("pre");
  source.className = "mt-2 text-xs bg-muted p-2 rounded overflow-x-auto";
  source.textContent = chart;

  box.append(message, source);
  container.replaceChildren(box);
}

export function MermaidDiagram({ chart, id }: MermaidDiagramProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const diagramId = id || `mermaid-${reactId}`;

  useEffect(() => {
    const container = elementRef.current;
    if (!container) return;
    let cancelled = false;

    (async () => {
      try {
        const mermaid = await loadMermaid();
        const { svg } = await mermaid.render(diagramId, chart);
        if (!cancelled) container.innerHTML = svg;
      } catch (error) {
        console.error("Error rendering Mermaid diagram:", error);
        if (!cancelled) renderMermaidError(container, chart);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [chart, diagramId]);

  return (
    <div
      ref={elementRef}
      className="mermaid-diagram flex justify-center my-4"
    />
  );
}
