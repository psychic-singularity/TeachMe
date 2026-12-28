import { memo } from "react";
import { renderEquation } from "../board/equation";

// Keep code literal. Single dollars require tight delimiters so "$5 and $8"
// stays prose. The tutor normally uses \( ... \) and \[ ... \].
const tokens = /(\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]*\x60|\*\*[^*]+\*\*|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|(?<![\\$])\$(?!\s)[^$\n\x60]+(?<!\s)\$(?![\d$]))/g;

function renderParts(text: string) {
  return text.split(tokens).map((part, index, parts) => {
    if (index % 2 === 0) {
      // Block equations supply their own spacing in the pre-wrapped bubble.
      if (/^(?:\\\[|\$\$)/.test(parts[index - 1] ?? "")) part = part.trimStart();
      if (/^(?:\\\[|\$\$)/.test(parts[index + 1] ?? "")) part = part.trimEnd();
      return part;
    }
    if (part.startsWith("\x60")) return part;
    if (part.startsWith("**")) {
      return <strong key={index}>{renderParts(part.slice(2, -2))}</strong>;
    }
    const displayMode = part.startsWith("\\[") || part.startsWith("$$");
    const width = !displayMode && part.startsWith("$") ? 1 : 2;
    const source = part.slice(width, -width).trim()
      .replace(/\s+/g, " ")
      .replace(/</g, "\\lt ")
      .replace(/>/g, "\\gt ");
    const result = renderEquation(source, { displayMode });
    if (result.error) {
      return displayMode
        ? <span key={index} className="lw-equation lw-equation--display">{part}</span>
        : part;
    }
    return (
      <span
        key={index}
        className={displayMode ? "lw-equation lw-equation--display" : "lw-equation"}
        dangerouslySetInnerHTML={{ __html: result.html }}
      />
    );
  });
}

export const ChatMath = memo(function ChatMath({ text }: { text: string }) {
  return <>{renderParts(text)}</>;
});
