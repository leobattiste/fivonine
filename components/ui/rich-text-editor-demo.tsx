"use client";
import { useState } from "react";
import RichTextEditor from "./rich-text-editor";
export default function RichTextEditorDemo() {
  const [value, setValue] = useState(
    "<h2>Campaign story</h2><p>Explain who needs help and how it will be used.</p>",
  );
  return (
    <div className="mx-auto w-full max-w-2xl p-6">
      <RichTextEditor value={value} onValueChange={setValue} />
    </div>
  );
}
