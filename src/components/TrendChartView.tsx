"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { TrendPoint } from "@/lib/types";

interface Props {
  title?: string;
  subtitle?: string;
  kind?: "line" | "bar";
  seriesKeys?: { key: string; label: string; color: string }[];
  data?: TrendPoint[];
}

export default function TrendChartView({
  title,
  subtitle,
  kind = "bar",
  seriesKeys = [],
  data = [],
}: Props) {
  if (!data || data.length === 0 || seriesKeys.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-500">
        No trend or chart series available for this dataset.
      </div>
    );
  }

  const isDenseBar = kind === "bar" && data.length > 16;
  const chartMinWidth = isDenseBar ? Math.max(760, data.length * 42) : undefined;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title || "Trend & Analytical Overview"}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
          {data.length} items{isDenseBar ? " · Scroll horizontally" : ""}
        </span>
      </div>

      <div className="w-full overflow-x-auto pb-1">
        <div
          className={isDenseBar ? "h-[410px]" : "h-[360px] w-full"}
          style={chartMinWidth ? { minWidth: `${chartMinWidth}px` } : undefined}
        >
          <ResponsiveContainer width="100%" height="100%">
            {kind === "line" ? (
              <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {seriesKeys.map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            ) : (
              <BarChart
                data={data}
                margin={{ top: 10, right: 20, left: 0, bottom: isDenseBar ? 70 : 40 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#475569" }}
                  interval={0}
                  angle={isDenseBar ? -35 : -25}
                  textAnchor="end"
                />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {seriesKeys.map((s) => (
                  <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
