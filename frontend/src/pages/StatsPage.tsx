import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { LinkStats } from "../api/types";
import { CopyButton } from "../components/CopyButton";
import { ClicksOverTimeChart } from "../components/charts/ClicksOverTimeChart";
import { DeviceBreakdownChart } from "../components/charts/DeviceBreakdownChart";
import { TopReferrers } from "../components/TopReferrers";
import {
  ArrowLeftIcon,
  ExternalLinkIcon,
  ArrowRightIcon,
} from "../components/Icon";
import { formatCount, formatDateTime, prettyHost } from "../lib/format";

type LoadState =
  | { phase: "loading" }
  | { phase: "ready"; stats: LinkStats }
  | { phase: "error"; status: number; message: string };

export function StatsPage() {
  const { shortCode = "" } = useParams();
  const [state, setState] = useState<LoadState>({ phase: "loading" });

  useEffect(() => {
    let alive = true;
    setState({ phase: "loading" });
    api
      .getStats(shortCode)
      .then((stats) => {
        if (alive) setState({ phase: "ready", stats });
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError) {
          setState({ phase: "error", status: err.status, message: err.message });
        } else {
          setState({
            phase: "error",
            status: 0,
            message: "Couldn't load stats for this link.",
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [shortCode]);

  return (
    <div className="stats rise">
      <Link to="/" className="backlink">
        <ArrowLeftIcon size={16} />
        <span>All links</span>
      </Link>

      {state.phase === "loading" && <StatsSkeleton />}

      {state.phase === "error" && (
        <StatsError status={state.status} message={state.message} code={shortCode} />
      )}

      {state.phase === "ready" && <StatsContent stats={state.stats} />}
    </div>
  );
}

function StatsContent({ stats }: { stats: LinkStats }) {
  const peak = stats.clicks_over_time.reduce(
    (m, p) => Math.max(m, p.count),
    0,
  );
  return (
    <>
      <header className="stats__head">
        <p className="eyebrow">Link analytics</p>
        <div className="stats__code-row">
          {/* short_url shown verbatim from the API — never constructed here. */}
          <a
            className="stats__short mono"
            href={stats.short_url}
            target="_blank"
            rel="noreferrer"
          >
            {stats.short_url}
            <ExternalLinkIcon size={17} />
          </a>
          <CopyButton value={stats.short_url} label="Copy link" />
        </div>
        <p className="stats__dest muted">
          <ArrowRightIcon size={14} />
          <a href={stats.long_url} target="_blank" rel="noreferrer" title={stats.long_url}>
            {prettyHost(stats.long_url)}
          </a>
        </p>
      </header>

      <div className="stats__kpis">
        <Kpi label="Total clicks" value={formatCount(stats.total_clicks)} accent />
        <Kpi label="Created" value={formatDateTime(stats.created_at)} />
        <Kpi label="Busiest day" value={peak === 0 ? "—" : formatCount(peak)} />
      </div>

      <div className="stats__grid">
        <section className="card panel panel--wide">
          <header className="panel__head">
            <h2 className="panel__title">Clicks over time</h2>
            <span className="muted panel__hint">Daily, UTC</span>
          </header>
          <ClicksOverTimeChart data={stats.clicks_over_time} />
        </section>

        <section className="card panel">
          <header className="panel__head">
            <h2 className="panel__title">Devices</h2>
          </header>
          <DeviceBreakdownChart data={stats.device_breakdown} />
        </section>

        <section className="card panel panel--wide">
          <header className="panel__head">
            <h2 className="panel__title">Top referrers</h2>
            <span className="muted panel__hint">Up to 10</span>
          </header>
          <TopReferrers data={stats.top_referrers} />
        </section>
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className={`card kpi ${accent ? "kpi--accent" : ""}`}>
      <span className="kpi__label eyebrow">{label}</span>
      <span className="kpi__value">{value}</span>
    </div>
  );
}

function StatsError({
  status,
  message,
  code,
}: {
  status: number;
  message: string;
  code: string;
}) {
  const notFound = status === 404;
  return (
    <div className="card stats-error" role="alert">
      <p className="stats-error__code mono">{notFound ? "404" : "!"}</p>
      <h2 className="stats-error__title">
        {notFound ? "Short link not found." : "Couldn't load these stats"}
      </h2>
      <p className="muted">
        {notFound ? (
          <>
            We don&apos;t have a link with the code{" "}
            <code className="mono">/{code}</code>. It may have been mistyped.
          </>
        ) : (
          message
        )}
      </p>
      <Link to="/" className="btn btn-accent">
        Back to all links
      </Link>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="stats-skeleton" aria-hidden>
      <span className="skeleton skeleton--title" />
      <div className="stats__kpis">
        {[0, 1, 2].map((i) => (
          <span key={i} className="skeleton skeleton--kpi" />
        ))}
      </div>
      <div className="stats__grid">
        <span className="skeleton skeleton--panel panel--wide" />
        <span className="skeleton skeleton--panel" />
        <span className="skeleton skeleton--panel panel--wide" />
      </div>
    </div>
  );
}
