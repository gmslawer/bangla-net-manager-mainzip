// Reusable chart components wrapping recharts.
// Centralizing here prevents recharts identifier collisions
// (e.g. `Cell`, `Tooltip`) with local components in route files.
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
};

const GRID_STROKE = "var(--border)";
const AXIS_STROKE = "var(--muted-foreground)";

export type MonthlyPoint = { m: string; c: number; e: number };
export type BandwidthPoint = { t: string; down: number; up: number };
export type ZoneCountPoint = { zone: string; count: number };
export type PieSlice = { name: string; value: number };
export type ZoneCollectionPoint = { zone: string; paid: number; due: number };

type WithHeight = { height?: number };

/** Monthly Income vs Expense vs Profit bar chart */
export function IncomeExpenseProfitChart({ data, height = 260 }: { data: MonthlyPoint[] } & WithHeight) {
  const rows = data.map((m) => ({ ...m, p: m.c - m.e }));
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ left: -10, right: 8, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="m" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v / 1000}k`} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar name="আয়" dataKey="c" fill="oklch(0.70 0.20 150)" radius={[6, 6, 0, 0]} />
          <Bar name="খরচ" dataKey="e" fill="oklch(0.66 0.22 20)" radius={[6, 6, 0, 0]} />
          <Bar name="লাভ" dataKey="p" fill="oklch(0.62 0.24 285)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Collection vs Expense area chart */
export function CollectionExpenseAreaChart({ data, height = 280 }: { data: MonthlyPoint[] } & WithHeight) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -10, right: 8, top: 4 }}>
          <defs>
            <linearGradient id="chart-g1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.62 0.24 285)" stopOpacity={0.7} />
              <stop offset="100%" stopColor="oklch(0.62 0.24 285)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="chart-g2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.70 0.20 200)" stopOpacity={0.5} />
              <stop offset="100%" stopColor="oklch(0.70 0.20 200)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="m" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v / 1000}k`} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area name="কালেকশন" type="monotone" dataKey="c" stroke="oklch(0.62 0.24 285)" fill="url(#chart-g1)" strokeWidth={2.5} />
          <Area name="খরচ" type="monotone" dataKey="e" stroke="oklch(0.70 0.20 200)" fill="url(#chart-g2)" strokeWidth={2.5} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Customer status donut/pie chart */
export function StatusDonutChart({ data, colors, height = 220 }: { data: PieSlice[]; colors: string[] } & WithHeight) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} stroke="none">
            {data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Bandwidth (download/upload) line chart */
export function BandwidthLineChart({ data, height = 260 }: { data: BandwidthPoint[] } & WithHeight) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: -10, right: 8, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="t" stroke={AXIS_STROKE} fontSize={10} interval={2} tickLine={false} axisLine={false} />
          <YAxis stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Line name="ডাউনলোড" type="monotone" dataKey="down" stroke="oklch(0.62 0.24 285)" strokeWidth={2.5} dot={false} />
          <Line name="আপলোড" type="monotone" dataKey="up" stroke="oklch(0.72 0.20 40)" strokeWidth={2.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal zone-wise customer count bar chart */
export function ZoneCountBarChart({ data, height = 300 }: { data: ZoneCountPoint[] } & WithHeight) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
          <XAxis type="number" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} />
          <YAxis dataKey="zone" type="category" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} width={70} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="count" radius={[0, 8, 8, 0]} fill="oklch(0.62 0.22 280)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Zone-wise paid vs due grouped bar chart (clients page) */
export function CollectionDueBarChart({ data, height = 200 }: { data: ZoneCollectionPoint[] } & WithHeight) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -10, right: 8, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="zone" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar name="কালেকশন" dataKey="paid" fill="oklch(0.70 0.20 150)" radius={[6, 6, 0, 0]} />
          <Bar name="বকেয়া" dataKey="due" fill="oklch(0.66 0.22 20)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type CollectorPerfPoint = { name: string; paid: number; due: number; count: number };

/** Per-collector performance horizontal bar chart */
export function CollectorPerformanceChart({ data, height = 320 }: { data: CollectorPerfPoint[] } & WithHeight) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 10, right: 16, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
          <XAxis type="number" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
          <YAxis type="category" dataKey="name" stroke={AXIS_STROKE} fontSize={11} tickLine={false} axisLine={false} width={90} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar name="কালেকশন" dataKey="paid" fill="oklch(0.70 0.20 150)" radius={[0, 6, 6, 0]} />
          <Bar name="বকেয়া" dataKey="due" fill="oklch(0.66 0.22 20)" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

