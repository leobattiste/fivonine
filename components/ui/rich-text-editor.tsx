// Adapted from Hirael Rich Text Editor · MIT · Mohammad Shehadeh
// https://hirael.com/components/inputs/rich-text-editor
"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { Extension } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Code,
  ExternalLink,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Pencil,
  Pilcrow,
  Quote,
  Redo,
  Strikethrough,
  Underline,
  Undo,
  Unlink,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { editorText, type EditorLabels } from "@/lib/dict/editor";
import { Button } from "./rich-text-editor-utils/button";
import { Input } from "./input";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Separator } from "./separator";
import { Skeleton } from "./skeleton";
import { Toggle } from "./toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

const selectionKey = new PluginKey("rich-text-editor-fake-selection");
const SelectionHighlight = Extension.create({
  name: "richTextEditorSelectionHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: selectionKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            const range = tr.getMeta(selectionKey);
            if (range === "clear") return DecorationSet.empty;
            if (range)
              return DecorationSet.create(tr.doc, [
                Decoration.inline(range.from, range.to, {
                  class: "fake-selection",
                }),
              ]);
            return old.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
function fakeSelection(editor: Editor, clear = false) {
  const { from, to } = editor.state.selection;
  editor.view.dispatch(
    editor.state.tr.setMeta(
      selectionKey,
      clear || from === to ? "clear" : { from, to },
    ),
  );
}
export function safeEditorLink(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
const Context = React.createContext<{
  editor: Editor;
  labels: EditorLabels;
} | null>(null);
export function useRichTextEditor() {
  const context = React.useContext(Context);
  if (!context) throw Error("Editor parts require RichTextEditor");
  return context.editor;
}
function useLabels() {
  return React.useContext(Context)!.labels;
}
export interface RichTextEditorProps
  extends Omit<React.ComponentProps<"div">, "onChange" | "onFocus" | "onBlur"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (html: string, text: string) => void;
  onChange?: (html: string) => void;
  placeholder?: string;
  editable?: boolean;
  disabled?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  labels?: EditorLabels;
  contentId?: string;
  labelledBy?: string;
  describedBy?: string;
  invalid?: boolean;
}
export function RichTextEditor({
  value,
  defaultValue = "",
  onValueChange,
  onChange,
  placeholder = "Write something…",
  editable = true,
  disabled = false,
  onFocus,
  onBlur,
  labels = editorText.en,
  contentId,
  labelledBy,
  describedBy,
  invalid,
  className,
  children,
  ...props
}: RichTextEditorProps) {
  const callbacks = React.useRef({ onValueChange, onChange, onFocus, onBlur });
  const placeholderRef = React.useRef(placeholder);
  React.useLayoutEffect(() => {
    callbacks.current = { onValueChange, onChange, onFocus, onBlur };
  });
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
        link: {
          openOnClick: false,
          protocols: ["https"],
          isAllowedUri: (url) => Boolean(safeEditorLink(url)),
          HTMLAttributes: {
            rel: "noopener noreferrer nofollow",
            target: "_blank",
          },
        },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: false }),
      Placeholder.configure({ placeholder: () => placeholderRef.current }),
      SelectionHighlight,
    ],
    content: value ?? defaultValue,
    editable: editable && !disabled,
    onUpdate: ({ editor: e }) => {
      const html = e.isEmpty ? "" : e.getHTML();
      callbacks.current.onValueChange?.(html, e.getText());
      callbacks.current.onChange?.(html);
    },
    onFocus: () => callbacks.current.onFocus?.(),
    onBlur: () => callbacks.current.onBlur?.(),
  });
  React.useEffect(() => {
    if (
      !editor ||
      value === undefined ||
      editor.getHTML() === value ||
      (editor.isEmpty && !value)
    )
      return;
    const { from, to } = editor.state.selection;
    editor.commands.setContent(value, { emitUpdate: false });
    const end = editor.state.doc.content.size;
    editor.commands.setTextSelection({
      from: Math.min(from, end),
      to: Math.min(to, end),
    });
  }, [value, editor]);
  React.useEffect(() => {
    editor?.setEditable(editable && !disabled);
  }, [editor, editable, disabled]);
  React.useEffect(() => {
    placeholderRef.current = placeholder;
    if (editor) editor.view.dispatch(editor.state.tr);
  }, [editor, placeholder]);
  React.useEffect(() => {
    editor?.setOptions({
      editorProps: {
        attributes: {
          class: "rte-body story",
          role: "textbox",
          "aria-multiline": "true",
          ...(contentId ? { id: contentId } : {}),
          ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
          ...(describedBy ? { "aria-describedby": describedBy } : {}),
          ...(invalid ? { "aria-invalid": "true" } : {}),
        },
      },
    });
  }, [editor, contentId, labelledBy, describedBy, invalid]);
  if (!editor)
    return (
      <div className="rte-root" aria-busy="true">
        <div className="rte-toolbar">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="rte-loading-tool" />
          ))}
        </div>
        <Skeleton className="rte-loading-body" />
      </div>
    );
  return (
    <Context.Provider value={{ editor, labels }}>
      <div
        data-slot="rich-text-editor"
        className={cn("rte-root", className)}
        aria-disabled={disabled || undefined}
        aria-invalid={invalid || undefined}
        {...props}
      >
        {children ?? (
          <>
            {editable && !disabled && <RichTextEditorToolbar />}
            <RichTextEditorContent />
            {editable && !disabled && <RichTextEditorLinkBubble />}
          </>
        )}
      </div>
    </Context.Provider>
  );
}
export function RichTextEditorContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const editor = useRichTextEditor();
  return (
    <div
      data-slot="rich-text-editor-content"
      className={cn("rte-content", className)}
      {...props}
    >
      <EditorContent editor={editor} />
    </div>
  );
}
export function RichTextEditorToolbar({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const editor = useRichTextEditor(),
    labels = useLabels();
  return (
    <TooltipProvider delayDuration={400}>
      <div
        data-slot="rich-text-editor-toolbar"
        role="toolbar"
        aria-label={labels.formatting}
        className={cn("rte-toolbar", className)}
        {...props}
      >
        {children ?? <DefaultToolbar />}
      </div>
      <EditorCount editor={editor} />
    </TooltipProvider>
  );
}
function EditorCount({ editor }: { editor: Editor }) {
  const l = useLabels();
  const count = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      words: e.getText().trim().split(/\s+/).filter(Boolean).length,
      characters: e.getText().trim().length,
    }),
  });
  return (
    <div className="rte-count">
      {count.words} {l.words} · {count.characters}/8000 {l.characters}
    </div>
  );
}
export interface RichTextEditorButtonProps
  extends Omit<
    React.ComponentProps<typeof Toggle>,
    "children" | "pressed" | "onPressedChange"
  > {
  tooltip: string;
  pressed?: boolean;
  onPressedChange?: () => void;
  children: React.ReactNode;
}
export function RichTextEditorButton({
  tooltip,
  pressed = false,
  onPressedChange,
  children,
  ...props
}: RichTextEditorButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          type="button"
          size="sm"
          aria-label={tooltip}
          pressed={pressed}
          onPressedChange={onPressedChange}
          onMouseDown={(e) => e.preventDefault()}
          {...props}
        >
          {children}
        </Toggle>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
export function RichTextEditorSeparator(
  props: React.ComponentProps<typeof Separator>,
) {
  return <Separator orientation="vertical" {...props} />;
}
export function RichTextEditorLinkPopover() {
  const editor = useRichTextEditor(),
    l = useLabels();
  const [open, setOpen] = React.useState(false),
    [url, setUrl] = React.useState(""),
    [error, setError] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const isLink = useEditorState({
    editor,
    selector: ({ editor: e }) => e.isActive("link"),
  });
  const changeOpen = (next: boolean) => {
    if (next) {
      setUrl(editor.getAttributes("link").href ?? "");
      setError(false);
      fakeSelection(editor);
    } else fakeSelection(editor, true);
    setOpen(next);
  };
  const apply = () => {
    const href = safeEditorLink(url.trim());
    if (url.trim() && !href) {
      setError(true);
      input.current?.focus();
      return;
    }
    fakeSelection(editor, true);
    const chain = editor.chain().focus().extendMarkRange("link");
    if (href) chain.setLink({ href }).run();
    else chain.unsetLink().run();
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Toggle
              data-slot="rich-text-editor-link-trigger"
              type="button"
              aria-label={l.link}
              pressed={isLink}
            >
              <LinkIcon size={18} />
            </Toggle>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{l.link}</TooltipContent>
      </Tooltip>
      <PopoverContent
        aria-label={l.link}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          input.current?.focus();
        }}
      >
        <div className="rte-link-fields">
          <label className="rte-link-label">
            {l.url}
            <Input
              ref={input}
              type="url"
              inputMode="url"
              dir="ltr"
              placeholder="https://"
              value={url}
              aria-invalid={error || undefined}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  apply();
                }
              }}
            />
          </label>
          {error && (
            <p role="alert" className="rte-link-error">
              {l.invalidLink}
            </p>
          )}
          <div className="rte-link-actions">
            <Button onClick={apply}>
              <Check size={16} />
              {l.apply}
            </Button>
            {isLink && (
              <Button
                variant="ghost"
                onClick={() => {
                  fakeSelection(editor, true);
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .unsetLink()
                    .run();
                  setOpen(false);
                }}
              >
                <Unlink size={16} />
                {l.remove}
              </Button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
// The bubble follows selection and hover; document positions are recomputed when editing.
export function RichTextEditorLinkBubble() {
  const editor = useRichTextEditor(),
    l = useLabels();
  const [anchor, setAnchor] = React.useState<HTMLAnchorElement | null>(null),
    [position, setPosition] = React.useState({ top: 0, left: 0 });
  React.useEffect(() => {
    const dom = editor.view.dom;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      const selection = editor.view.domAtPos(editor.state.selection.from).node;
      const el =
        selection instanceof Element ? selection : selection.parentElement;
      setAnchor(editor.isActive("link") ? (el?.closest("a") ?? null) : null);
    };
    const hover = (e: Event) => {
      const target = e.target instanceof Element ? e.target.closest("a") : null;
      if (target) {
        clearTimeout(timer);
        setAnchor(target as HTMLAnchorElement);
      }
    };
    const out = () => {
      timer = setTimeout(show, 250);
    };
    editor.on("selectionUpdate", show);
    dom.addEventListener("mouseover", hover);
    dom.addEventListener("mouseout", out);
    return () => {
      clearTimeout(timer);
      editor.off("selectionUpdate", show);
      dom.removeEventListener("mouseover", hover);
      dom.removeEventListener("mouseout", out);
    };
  }, [editor]);
  React.useEffect(() => {
    if (!anchor) return;
    const update = () => {
      if (!anchor.isConnected) {
        setAnchor(null);
        return;
      }
      const r = anchor.getBoundingClientRect();
      setPosition({
        top: Math.min(innerHeight - 60, Math.max(8, r.bottom + 8)),
        left: Math.min(Math.max(8, r.left), Math.max(8, innerWidth - 320)),
      });
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [anchor]);
  const href = anchor?.getAttribute("href");
  if (!anchor?.isConnected || !href || !safeEditorLink(href)) return null;
  return createPortal(
    <div
      className="rte-link-bubble"
      role="group"
      aria-label={l.link}
      style={{ position: "fixed", ...position }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setAnchor(null);
          editor.commands.focus();
        }
      }}
    >
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        <ExternalLink size={16} />
        <span>{href}</span>
      </a>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={l.edit}
        onClick={() => {
          const from = editor.view.posAtDOM(anchor, 0);
          editor
            .chain()
            .focus()
            .setTextSelection(from)
            .extendMarkRange("link")
            .run();
          setAnchor(null);
          const root = editor.view.dom.closest("[data-slot=rich-text-editor]");
          (
            root?.querySelector(
              '[data-slot="rich-text-editor-link-trigger"]',
            ) as HTMLButtonElement
          )?.click();
        }}
      >
        <Pencil size={16} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={l.remove}
        onClick={() => {
          const from = editor.view.posAtDOM(anchor, 0);
          editor
            .chain()
            .focus()
            .setTextSelection(from)
            .extendMarkRange("link")
            .unsetLink()
            .run();
          setAnchor(null);
        }}
      >
        <Unlink size={16} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={l.cancel}
        onClick={() => setAnchor(null)}
      >
        <X size={16} />
      </Button>
    </div>,
    document.body,
  );
}
function DefaultToolbar() {
  const editor = useRichTextEditor(),
    l = useLabels();
  const [more, setMore] = React.useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      undo: e.can().undo(),
      redo: e.can().redo(),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      paragraph: e.isActive("paragraph"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      justify: e.isActive({ textAlign: "justify" }),
    }),
  });
  const c = () => editor.chain().focus();
  const tool = (
    key: keyof typeof state,
    icon: React.ReactNode,
    run: () => void,
    label: string,
  ) => (
    <RichTextEditorButton
      tooltip={label}
      pressed={Boolean(state[key])}
      onPressedChange={run}
    >
      {icon}
    </RichTextEditorButton>
  );
  return (
    <>
      <RichTextEditorButton
        tooltip={l.undo}
        disabled={!state.undo}
        onPressedChange={() => c().undo().run()}
      >
        <Undo size={18} />
      </RichTextEditorButton>
      <RichTextEditorButton
        tooltip={l.redo}
        disabled={!state.redo}
        onPressedChange={() => c().redo().run()}
      >
        <Redo size={18} />
      </RichTextEditorButton>
      <RichTextEditorSeparator />
      {tool("bold", <Bold size={18} />, () => c().toggleBold().run(), l.bold)}
      {tool(
        "italic",
        <Italic size={18} />,
        () => c().toggleItalic().run(),
        l.italic,
      )}
      {tool(
        "h2",
        <Heading2 size={18} />,
        () => c().toggleHeading({ level: 2 }).run(),
        l.heading2,
      )}
      {tool(
        "bullets",
        <List size={18} />,
        () => c().toggleBulletList().run(),
        l.bullets,
      )}
      <RichTextEditorLinkPopover />
      <RichTextEditorButton
        tooltip={l.more}
        pressed={more}
        aria-expanded={more}
        onPressedChange={() => setMore((v) => !v)}
      >
        <MoreHorizontal size={18} />
      </RichTextEditorButton>
      {more && (
        <div className="rte-extra" role="group" aria-label={l.more}>
          {tool(
            "paragraph",
            <Pilcrow size={18} />,
            () => c().setParagraph().run(),
            l.paragraph,
          )}
          {tool(
            "h1",
            <Heading1 size={18} />,
            () => c().toggleHeading({ level: 1 }).run(),
            l.heading1,
          )}
          {tool(
            "h3",
            <Heading3 size={18} />,
            () => c().toggleHeading({ level: 3 }).run(),
            l.heading3,
          )}
          {tool(
            "underline",
            <Underline size={18} />,
            () => c().toggleUnderline().run(),
            l.underline,
          )}
          {tool(
            "strike",
            <Strikethrough size={18} />,
            () => c().toggleStrike().run(),
            l.strike,
          )}
          {tool(
            "code",
            <Code size={18} />,
            () => c().toggleCode().run(),
            l.code,
          )}
          {tool(
            "highlight",
            <Highlighter size={18} />,
            () => c().toggleHighlight().run(),
            l.highlight,
          )}
          {tool(
            "numbers",
            <ListOrdered size={18} />,
            () => c().toggleOrderedList().run(),
            l.numbers,
          )}
          {tool(
            "quote",
            <Quote size={18} />,
            () => c().toggleBlockquote().run(),
            l.quote,
          )}
          <RichTextEditorButton
            tooltip={l.rule}
            onPressedChange={() => c().setHorizontalRule().run()}
          >
            <Minus size={18} />
          </RichTextEditorButton>
          {tool(
            "left",
            <AlignLeft size={18} />,
            () => c().setTextAlign("left").run(),
            l.left,
          )}
          {tool(
            "center",
            <AlignCenter size={18} />,
            () => c().setTextAlign("center").run(),
            l.center,
          )}
          {tool(
            "right",
            <AlignRight size={18} />,
            () => c().setTextAlign("right").run(),
            l.right,
          )}
          {tool(
            "justify",
            <AlignJustify size={18} />,
            () => c().setTextAlign("justify").run(),
            l.justify,
          )}
        </div>
      )}
    </>
  );
}
export default RichTextEditor;
