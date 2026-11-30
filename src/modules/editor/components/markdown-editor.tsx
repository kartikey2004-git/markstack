"use client";

import { useRef, useCallback, useEffect } from "react";
import Editor from "@monaco-editor/react";
import type { Monaco } from "@monaco-editor/react";
import { useSlashCommands } from "@/modules/editor/hooks/use-slash-commands";
import type { EditorInstance } from "@/modules/editor/types";

export interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  onEditorReady: (editor: EditorInstance) => void;
}

export function MarkdownEditor({
  value,
  onChange,
  onEditorReady,
}: MarkdownEditorProps) {
  const editorRef = useRef<EditorInstance | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    isOpen,
    position,
    selectedIndex,
    filteredCommands,
    setFilter,
    openMenu,
    closeMenu,
    selectCommand,
  } = useSlashCommands(editorRef);

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const handleEditorDidMount = useCallback(
    (editor: EditorInstance, monaco: Monaco) => {
      editorRef.current = editor;
      onEditorReady(editor);

      const modelForLanguage = editor.getModel();
      if (modelForLanguage) {
        monaco.editor.setModelLanguage(modelForLanguage, "markdown");
      }

      editor.onDidChangeModelContent(() => {
        const currentValue = editor.getValue();
        onChangeRef.current(currentValue);

        const position = editor.getPosition();
        if (!position) {
          return;
        }

        const model = editor.getModel();
        if (!model) {
          return;
        }

        const lineContent = model.getLineContent(position.lineNumber);
        const cursorColumn = position.column;

        const beforeCursor = lineContent.slice(0, cursorColumn - 1);
        const slashMatch = beforeCursor.match(/\/([a-zA-Z]*)$/);

        if (slashMatch) {
          const slashStart = cursorColumn - slashMatch[0].length;
          const coords = editor.getScrolledVisiblePosition(position);
          const editorDomNode = editor.getDomNode();
          if (!coords || !editorDomNode) {
            return;
          }

          const rect = editorDomNode.getBoundingClientRect();

          const container = containerRef.current?.getBoundingClientRect();
          const MENU_WIDTH = 256;
          const MENU_HEIGHT = 280;
          const cursorTop = rect.top - (container?.top ?? 0) + coords.top;
          const cursorLeft = rect.left - (container?.left ?? 0) + coords.left;
          const maxLeft = Math.max(0, (container?.width ?? Infinity) - MENU_WIDTH - 8);
          const fitsBelow =
            !container || cursorTop + coords.height + MENU_HEIGHT <= container.height;
          openMenu(
            fitsBelow
              ? cursorTop + coords.height + 4
              : Math.max(0, cursorTop - MENU_HEIGHT - 4),
            Math.min(cursorLeft, maxLeft),
            model.getOffsetAt({
              lineNumber: position.lineNumber,
              column: slashStart,
            }),
            model.getOffsetAt(position),
          );
          setFilter(slashMatch[1]);
        } else {
          closeMenu();
        }
      });

      editor.onDidPaste(() => {
        setTimeout(() => {
          const currentValue = editor.getValue();
          onChangeRef.current(currentValue);
        }, 10);
      });

      editor.onDidBlurEditorText(() => {
        setTimeout(closeMenu, 150);
        editor.updateOptions({ tabFocusMode: false });
      });

      editor.onKeyDown((event) => {
        if (event.keyCode === monaco.KeyCode.Escape) {
          editor.updateOptions({ tabFocusMode: true });
        } else if (
          event.keyCode !== monaco.KeyCode.Tab &&
          event.keyCode !== monaco.KeyCode.Shift &&
          event.keyCode !== monaco.KeyCode.Ctrl &&
          event.keyCode !== monaco.KeyCode.Alt
        ) {
          editor.updateOptions({ tabFocusMode: false });
        }
      });
    },
    [closeMenu, onEditorReady, openMenu, setFilter],
  );

  return (
    <div ref={containerRef} className="relative h-full">
      <style>{`
        .monaco-scrollable-element > .scrollbar.vertical > .slider {
          width: 6px !important;
          left: 2px !important;
          border-radius: 3px;
        }
        .monaco-scrollable-element > .scrollbar.horizontal > .slider {
          height: 6px !important;
          top: 2px !important;
          border-radius: 3px;
        }
        .monaco-scrollable-element > .scrollbar > .scra {
          color: #dcdcdc !important;
          font-size: 8px !important;
        }
        .monaco-scrollable-element > .scrollbar > .scra:hover {
          color: #a1a1a1 !important;
        }
      `}</style>
      <Editor
        height="100%"
        defaultLanguage="markdown"
        value={value}
        onChange={(value) => onChange(value || "")}
        onMount={handleEditorDidMount}
        beforeMount={(monaco) => {
          monaco.editor.defineTheme("markstack-light", {
            base: "vs",
            inherit: true,
            rules: [],
            colors: {
              "editor.background": "#fafafa",
              "scrollbarSlider.background": "#a1a1a133",
              "scrollbarSlider.hoverBackground": "#a1a1a166",
              "scrollbarSlider.activeBackground": "#a1a1a199",
            },
          });
        }}
        theme="markstack-light"
        options={{
          minimap: { enabled: false },
          scrollbar: {
            verticalScrollbarSize: 11,
            horizontalScrollbarSize: 11,
            arrowSize: 11,
            verticalHasArrows: true,
            horizontalHasArrows: true,
            useShadows: false,
          },
          overviewRulerLanes: 0,
          overviewRulerBorder: false,
          hideCursorInOverviewRuler: true,
          wordWrap: "on",
          quickSuggestions: false,
          wordBasedSuggestions: "off",
          suggestOnTriggerCharacters: false,
          acceptSuggestionOnEnter: "off",
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          fontSize: 15,
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif',
          padding: { top: 20, bottom: 20 },
          lineHeight: 1.6,
        }}
      />

      {isOpen && (
        <div
          className="absolute z-50 w-64 rounded-md border border-border bg-popover p-1 shadow-lg"
          style={{
            top: position.top,
            left: position.left,
          }}
        >
          <div className="max-h-64 overflow-y-auto">
            {filteredCommands.length > 0 ? (
              filteredCommands.map((command, index) => (
                <div
                  key={command.id}
                  className={`flex cursor-pointer items-center rounded-md px-2 py-1.5 text-sm hover:bg-accent ${
                    index === selectedIndex ? "bg-accent" : ""
                  }`}
                  onClick={() => selectCommand(command)}
                >
                  <div className="flex-1">
                    <div className="font-medium">{command.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {command.description}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-2 py-1.5 text-sm text-muted-foreground">
                No commands found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
