import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { CreatedLink } from "../api/types";
import { CopyButton } from "./CopyButton";
import { ScissorsIcon, ArrowRightIcon, ExternalLinkIcon } from "./Icon";
import { prettyHost } from "../lib/format";

interface ShortenFormProps {
  /** Called after a successful create so the recent-links list can refresh. */
  onCreated?: (link: CreatedLink) => void;
}

export function ShortenForm({ onCreated }: ShortenFormProps) {
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreatedLink | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const link = await api.createLink(trimmed);
      setResult(link);
      setUrl("");
      onCreated?.(link);
    } catch (err) {
      // Contract 5: backend returns { error } with 400 for malformed URLs.
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="shorten" aria-labelledby="shorten-heading">
      <p className="eyebrow">Paste · snip · share</p>
      <h1 id="shorten-heading" className="shorten__title">
        Make long links <span className="accentword">short</span>.
      </h1>
      <p className="shorten__sub muted">
        Drop in any <code className="mono">http(s)</code> URL and get a tidy short
        link with click analytics baked in.
      </p>

      <form className="shorten__form" onSubmit={handleSubmit} noValidate>
        <div className={`field ${error ? "field--error" : ""}`}>
          <label htmlFor="long_url" className="visually-hidden">
            Long URL to shorten
          </label>
          <input
            id="long_url"
            name="long_url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com/your/very/long/link"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "shorten-error" : undefined}
            className="field__input mono"
            disabled={submitting}
          />
          <button
            type="submit"
            className="btn btn-accent field__submit"
            disabled={submitting || url.trim().length === 0}
          >
            {submitting ? (
              <>
                <span className="spinner" /> Snipping…
              </>
            ) : (
              <>
                <ScissorsIcon size={18} /> Snip it
              </>
            )}
          </button>
        </div>

        {error && (
          <p id="shorten-error" className="field__msg" role="alert">
            {error}
          </p>
        )}
      </form>

      {result && (
        <div className="result rise" role="status" aria-live="polite">
          <div className="result__row">
            <div className="result__main">
              <span className="eyebrow">Your short link</span>
              {/* Display the API-provided short_url verbatim — never constructed. */}
              <a
                className="result__short mono"
                href={result.short_url}
                target="_blank"
                rel="noreferrer"
              >
                {result.short_url}
                <ExternalLinkIcon size={15} />
              </a>
            </div>
            <CopyButton value={result.short_url} label="Copy link" />
          </div>
          <div className="result__dest muted">
            <ArrowRightIcon size={15} />
            <span className="result__dest-url" title={result.long_url}>
              {prettyHost(result.long_url)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
