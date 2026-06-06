import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { DeviceBreakdownRow, DeviceType } from "../../api/types";
import { formatCount } from "../../lib/format";

interface Props {
  /** One row per device type with >=1 click (Contract 3); may omit zeros. */
  data: DeviceBreakdownRow[];
}

const DEVICE_COLOR: Record<DeviceType, string> = {
  desktop: "var(--c-desktop)",
  mobile: "var(--c-mobile)",
  tablet: "var(--c-tablet)",
  unknown: "var(--c-unknown)",
};

const DEVICE_LABEL: Record<DeviceType, string> = {
  desktop: "Desktop",
  mobile: "Mobile",
  tablet: "Tablet",
  unknown: "Unknown",
};

interface TipProps {
  active?: boolean;
  payload?: Array<{ payload?: DeviceBreakdownRow }>;
  total: number;
}

function DeviceTooltip({ active, payload, total }: TipProps) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  if (!row) return null;
  const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
  return (
    <div className="chart-tip">
      <span className="chart-tip__date">{DEVICE_LABEL[row.device_type]}</span>
      <span className="chart-tip__val">
        {formatCount(row.count)} · {pct}%
      </span>
    </div>
  );
}

export function DeviceBreakdownChart({ data }: Props) {
  const total = data.reduce((sum, d) => sum + d.count, 0);

  if (total === 0) {
    return (
      <div className="chart-empty muted">No device data yet.</div>
    );
  }

  return (
    <div className="device-chart">
      <div className="device-chart__viz">
        <ResponsiveContainer width="100%" height={180}>
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="device_type"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={78}
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="var(--surface)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.device_type} fill={DEVICE_COLOR[d.device_type]} />
              ))}
            </Pie>
            <Tooltip content={<DeviceTooltip total={total} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="device-chart__center">
          <strong>{formatCount(total)}</strong>
          <span className="muted">clicks</span>
        </div>
      </div>

      <ul className="device-chart__legend">
        {data.map((d) => {
          const pct = total > 0 ? Math.round((d.count / total) * 100) : 0;
          return (
            <li key={d.device_type} className="device-chart__legend-item">
              <span
                className="device-chart__swatch"
                style={{ background: DEVICE_COLOR[d.device_type] }}
                aria-hidden
              />
              <span className="device-chart__name">
                {DEVICE_LABEL[d.device_type]}
              </span>
              <span className="device-chart__pct muted">
                {formatCount(d.count)} · {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
