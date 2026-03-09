import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ResultRow, Summary } from "@/api/types";

interface ChartsProps {
  summary: Summary;
  results: ResultRow[];
}

export function Charts({ summary, results }: ChartsProps) {
  const statusData = Object.entries(summary.statusCodes || {}).map(([code, count]) => ({
    code,
    count,
  }));

  const histogram = buildHistogram(results);
  const successFail = [
    { name: "Success", value: summary.success, color: "#22c55e" },
    { name: "Fail", value: summary.fail, color: "#ef4444" },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Status Codes</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData} margin={{ left: 0, right: 0 }}>
              <XAxis dataKey="code" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
              <Bar dataKey="count" fill="#38bdf8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Latency Histogram</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={histogram} margin={{ left: 0, right: 0 }}>
              <XAxis dataKey="bucket" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
              <Bar dataKey="count" fill="#60a5fa" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Success vs Failure</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={successFail} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80}>
                {successFail.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function buildHistogram(results: ResultRow[]) {
  if (results.length === 0) return [];
  const durations = results.map((r) => r.durationMs).filter((v) => Number.isFinite(v));
  const max = Math.max(...durations, 0);
  const buckets = 8;
  const step = Math.max(10, Math.ceil(max / buckets));

  const histogram: { bucket: string; count: number }[] = [];
  for (let i = 0; i < buckets; i += 1) {
    const start = i * step;
    const end = start + step;
    histogram.push({ bucket: `${start}-${end}`, count: 0 });
  }

  durations.forEach((duration) => {
    const index = Math.min(Math.floor(duration / step), buckets - 1);
    histogram[index].count += 1;
  });

  return histogram;
}
