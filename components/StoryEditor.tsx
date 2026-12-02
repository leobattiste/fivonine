"use client";
import RichTextEditor from "./ui/rich-text-editor";
import { editorText } from "@/lib/dict/editor";
import type { Locale } from "@/lib/i18n";
const toHtml = (v: string) =>
  /^\s*</.test(v)
    ? v
    : v
        .split(/\n{2,}/)
        .filter(Boolean)
        .map(
          (p) =>
            `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`,
        )
        .join("");
type Labels = {
  bold: string;
  italic: string;
  heading: string;
  bullets: string;
  numbers: string;
  quote: string;
  link: string;
  linkPrompt: string;
  undo: string;
  redo: string;
};
export default function StoryEditor({
  value,
  onChange,
  placeholder,
  invalid,
  describedBy,
  labelledBy,
  id,
  locale = "en",
}: {
  value: string;
  onChange: (html: string, text: string) => void;
  placeholder: string;
  labels: Labels;
  invalid?: boolean;
  describedBy?: string;
  labelledBy?: string;
  id: string;
  locale?: Locale;
}) {
  return (
    <RichTextEditor
      value={toHtml(value)}
      onValueChange={onChange}
      placeholder={placeholder}
      labels={editorText[locale]}
      contentId={id}
      labelledBy={labelledBy}
      describedBy={describedBy}
      invalid={invalid}
    />
  );
}
