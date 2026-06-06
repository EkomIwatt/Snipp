import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { LinkSummary } from "../api/types";
import { CopyButton } from "./CopyButton";
import { ChartIcon, ArrowRightIcon } from "./Icon";
import { formatCount, formatDate, prettyHost } from "../lib/format";

interface RecentLinksProps {
  /** Bump this to force a refetch (e.g. after a new link is created). */
  reloadToken?: number;
}

export function RecentLinks({ reloadToken = 0 }: RecentLinksProps) {
  const [links, setLinks] = useState<LinkSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    api
      .listLinks()
      .then((res) => {
        if (alive) setLinks(res.links);
      })
      .catch((err) => {
        if (!alive) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Couldn't load your recent links.",
        );
      });
    return () => {
      alive = false;
    };
  }, [reloadToken]);

  return (
    <section className="recent" aria-labelledby="recent-heading">
      <header className="recent__head">
        <h2 id="recent-heading" className="recent__title">
          Recent links
        </h2>
        <p className="eyebrow">{links ? `${links.length} total` : ""}</p>
      </header>

      {error && (
        <div className="panel-msg panel-msg--error" role="alert">
          {error}
        </div>
      )}

      {!error && links === null && (
        <ul className="recent__list" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className="recent__row recent__row--skeleton">
              <span className="skeleton skeleton--line" />
              <span className="skeleton skeleton--pill" />
            </li>
          ))}
        </ul>
      )}

      {!error && links !== null && links.length === 0 && (
        <div className="panel-msg">
          No links yet — snip your first one above to see it here.
        </div>
      )}

      {!error && links !== null && links.length > 0 && (
        <ul className="recent__list">
          {links.map((link) => (
            <li key={link.short_code} className="recent__row">
              <div className="recent__info">
                <Link
                  to={`/stats/${encodeURIComponent(link.short_code)}`}
                  className="recent__code mono"
                >
                  /{link.short_code}
                </Link>
                <span
                  className="recent__dest muted"
                  title={link.long_url}
                >
                  <ArrowRightIcon size={13} />
                  {prettyHost(link.long_url)}
                </span>
              </div>

              <div className="recent__meta">
                <span className="recent__date muted">
                  {formatDate(link.created_at)}
                </span>
                <span className="recent__clicks" title="Total clicks">
                  <strong>{formatCount(link.total_clicks)}</strong>
                  <span className="recent__clicks-label">
                    {link.total_clicks === 1 ? "click" : "clicks"}
                  </span>
                </span>
                <div className="recent__actions">
                  <CopyButton value={link.short_url} compact />
                  <Link
                    to={`/stats/${encodeURIComponent(link.short_code)}`}
                    className="btn btn-ghost recent__stats-btn"
                  >
                    <ChartIcon size={16} />
                    <span>Stats</span>
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
