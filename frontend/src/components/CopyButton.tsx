import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "./Icon";

interface CopyButtonProps {
  /** The exact text to copy — for short links this is the API's short_url. */
  value: string;
  /** Visible label; hidden (icon-only) when `compact`. */
  label?: string;
  compact?: boolean;
  className?: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  // Legacy fallback for non-secure contexts.
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function CopyButton({
  value,
  label = "Copy",
  compact = false,
  className = "",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function handleCopy() {
    const ok = await copyToClipboard(value);
    if (!ok) return;
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  const text = copied ? "Copied" : label;
  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`copy-btn ${compact ? "copy-btn--compact" : ""} ${
        copied ? "is-copied" : ""
      } ${className}`}
      aria-label={compact ? `Copy ${value}` : undefined}
      title={`Copy ${value}`}
    >
      {copied ? <CheckIcon size={compact ? 16 : 18} /> : <CopyIcon size={compact ? 16 : 18} />}
      {!compact && <span>{text}</span>}
      {compact && <span className="visually-hidden">{text}</span>}
    </button>
  );
}
