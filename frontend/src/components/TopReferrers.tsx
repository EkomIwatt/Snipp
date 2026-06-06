import type { ReferrerRow } from "../api/types";
import { formatCount, prettyReferrer } from "../lib/format";

interface Props {
  /** Sorted desc by count, max 10 rows; "direct" is a valid value (Contract 3). */
  data: ReferrerRow[];
}

export function TopReferrers({ data }: Props) {
  if (data.length === 0) {
    return <div className="chart-empty muted">No referrers yet.</div>;
  }

  const max = Math.max(...data.map((r) => r.count), 1);

  return (
    <ol className="referrers">
      {data.map((row) => {
        const pct = Math.round((row.count / max) * 100);
        const isDirect = row.referrer === "direct";
        return (
          <li key={row.referrer} className="referrers__row">
            <div className="referrers__top">
              <span
                className={`referrers__name ${isDirect ? "referrers__name--direct" : ""}`}
                title={row.referrer}
              >
                {prettyReferrer(row.referrer)}
              </span>
              <span className="referrers__count mono">
                {formatCount(row.count)}
              </span>
            </div>
            <div className="referrers__bar" aria-hidden>
              <span
                className="referrers__bar-fill"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
