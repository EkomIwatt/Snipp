import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ClicksOverTimePoint } from "../../api/types";
import { formatDayShort } from "../../lib/format";

interface Props {
  /** Already contiguous & zero-filled by the backend (Contract 3). */
  data: ClicksOverTimePoint[];
}

interface TipProps {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: ClicksOverTimePoint }>;
}

function ChartTooltip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const count = payload[0].value ?? 0;
  return (
    <div className="chart-tip">
      <span className="chart-tip__date">
        {point ? formatDayShort(point.date) : ""}
      </span>
      <span className="chart-tip__val">
        {count} {count === 1 ? "click" : "clicks"}
      </span>
    </div>
  );
}

export function ClicksOverTimeChart({ data }: Props) {
  // With a single day of data a line has nothing to draw; keep the area anyway —
  // Recharts renders the lone point as a dot, which reads fine.
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
        <defs>
          <linearGradient id="clicksFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="var(--line)"
          vertical={false}
        />
        <XAxis
          dataKey="date"
          tickFormatter={formatDayShort}
          tick={{ fill: "var(--ink-mute)", fontSize: 12 }}
          tickLine={false}
          axisLine={{ stroke: "var(--line)" }}
          minTickGap={24}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: "var(--ink-mute)", fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={42}
        />
        <Tooltip
          content={<ChartTooltip />}
          cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
        />
        <Area
          type="monotone"
          dataKey="count"
          stroke="var(--accent)"
          strokeWidth={2.5}
          fill="url(#clicksFill)"
          dot={data.length <= 14 ? { r: 2.5, fill: "var(--accent)" } : false}
          activeDot={{ r: 4, fill: "var(--accent)", stroke: "var(--bg)" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
