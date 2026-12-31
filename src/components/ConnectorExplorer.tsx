"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Table as TableIcon,
  BarChart3,
  Map as MapIcon,
  Code2,
  RefreshCw,
  ExternalLink,
  Search,
  X,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
} from "lucide-react";
import type { ConnectorDefinition, ConnectorResponse } from "@/lib/types";
import TrendChartView from "./TrendChartView";
import SpatialMapView from "./SpatialMapView";

const KPI_TONE_CLASSES: Record<string, string> = {
  slate: "border-slate-200 bg-slate-50/70 text-slate-900",
  blue: "border-blue-100 bg-blue-50/60 text-[#0060A9]",
  rose: "border-rose-100 bg-rose-50/60 text-rose-800",
  amber: "border-amber-100 bg-amber-50/60 text-amber-900",
  emerald: "border-emerald-100 bg-emerald-50/60 text-emerald-900",
};

function badgeStyle(val: string): string {
  const lower = String(val || "").toLowerCase();
  if (lower.includes("level 1") || lower.includes("level 2") || lower === "high" || lower === "low") {
    if (lower === "low" && !lower.includes("hdi")) return "border-emerald-200 bg-emerald-50 text-emerald-700";
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (lower.includes("level 3") || lower.includes("moderate") || lower.includes("otomatik")) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (lower.includes("normal") || lower.includes("very high") || lower.includes("telemetri")) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

interface Props {
  connector: ConnectorDefinition;
  initialTab?: "table" | "trend" | "spatial" | "json";
  onClose: () => void;
}

function resolveDefaultTab(
  supports: ConnectorDefinition["supports"],
  preferred?: "table" | "trend" | "spatial" | "json"
): "table" | "trend" | "spatial" | "json" {
  if (preferred === "table" && supports.table) return "table";
  if (preferred === "trend" && supports.trend) return "trend";
  if (preferred === "spatial" && supports.spatial) return "spatial";
  if (preferred === "json") return "json";
  if (supports.table) return "table";
  if (supports.trend) return "trend";
  if (supports.spatial) return "spatial";
  return "json";
}

export default function ConnectorExplorer({ connector, initialTab, onClose }: Props) {
  const [tab, setTab] = useState<"table" | "trend" | "spatial" | "json">(() =>
    resolveDefaultTab(connector.supports, initialTab)
  );
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ConnectorResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [copied, setCopied] = useState(false);
  const pageSize = 15;

  async function load(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const qs = refresh ? "?refresh=1" : "";
      const res = await fetch(`${connector.endpoint}${qs}`, { cache: "no-store" });
      const json: ConnectorResponse = await res.json();
      if (!res.ok || json.status !== "ok") {
        setError(json.error || `HTTP ${res.status}`);
      }
      setData(json);
    } catch (err: any) {
      setError(err?.message || "Failed to fetch connector API");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTab(resolveDefaultTab(connector.supports, initialTab));
    setSearch("");
    setPage(1);
    load(false);
  }, [connector.id, connector.supports.table, connector.supports.trend, connector.supports.spatial, initialTab]);

  const filteredRecords = useMemo(() => {
    const list = data?.records || [];
    if (!search.trim()) return list;
    const q = search.toLowerCase().trim();
    return list.filter((row) => JSON.stringify(row).toLowerCase().includes(q));
  }, [data, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const pagedRecords = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, page]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3020";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold text-[#0060A9]">
                Checklist #{connector.checklistNo}
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {connector.provider}
              </span>
              <a
                href={connector.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 hover:border-[#0060A9] hover:text-[#0060A9] transition"
              >
                <span className="max-w-[260px] truncate">{connector.sourceUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">{connector.name}</h2>
            <p className="text-xs text-slate-500">{connector.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              {connector.supports.table && (
                <button
                  type="button"
                  onClick={() => setTab("table")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer transition ${
                    tab === "table" ? "bg-[#0060A9] text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <TableIcon className="h-3.5 w-3.5" />
                  Table
                </button>
              )}
              {connector.supports.trend && (
                <button
                  type="button"
                  onClick={() => setTab("trend")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer transition ${
                    tab === "trend" ? "bg-[#0060A9] text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Trend & Chart
                </button>
              )}
              {connector.supports.spatial && (
                <button
                  type="button"
                  onClick={() => setTab("spatial")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer transition ${
                    tab === "spatial" ? "bg-[#0060A9] text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  Spatial Map
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab("json")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer transition ${
                  tab === "json" ? "bg-[#0060A9] text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                API & Raw JSON
              </button>
            </div>

            <div className="flex items-center gap-2">
              {tab === "table" && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search dataset..."
                    className="w-56 rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-[#0060A9] focus:outline-none"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => load(true)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#0060A9]" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          {data?.kpis && data.kpis.length > 0 && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {data.kpis.map((k) => (
                <div
                  key={k.label}
                  className={`rounded-xl border p-3 ${KPI_TONE_CLASSES[k.tone || "slate"]}`}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                    {k.label}
                  </div>
                  <div className="mt-1 text-lg font-bold">{k.value}</div>
                  {k.subtitle && <div className="mt-0.5 text-[10px] opacity-70">{k.subtitle}</div>}
                </div>
              ))}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-16 text-xs text-slate-500">
              <RefreshCw className="h-7 w-7 animate-spin text-[#0060A9]" />
              <p className="mt-2 font-semibold text-slate-700">Loading live connector data...</p>
            </div>
          ) : error ? (
            <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : tab === "table" && data ? (
            <div className="space-y-3">
              <div className="max-h-[420px] overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 font-semibold text-slate-700">
                    <tr>
                      <th className="px-3 py-2.5 text-center w-12">No</th>
                      {data.columns.map((col) => (
                        <th key={col.key} className="px-3 py-2.5">
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedRecords.map((row, idx) => (
                      <tr key={idx} className="hover:bg-blue-50/40">
                        <td className="px-3 py-2 text-center text-slate-400 font-semibold">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        {data.columns.map((col) => {
                          const val = row[col.key];
                          if (col.kind === "link") {
                            return (
                              <td key={col.key} className="px-3 py-2">
                                {val ? (
                                  <a
                                    href={String(val)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0060A9] hover:bg-blue-100"
                                  >
                                    <span>Open</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            );
                          }
                          if (col.kind === "badge") {
                            return (
                              <td key={col.key} className="px-3 py-2">
                                <span
                                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${badgeStyle(
                                    String(val || "")
                                  )}`}
                                >
                                  {val ?? "—"}
                                </span>
                              </td>
                            );
                          }
                          if (col.kind === "number") {
                            return (
                              <td key={col.key} className="px-3 py-2 font-mono font-bold text-slate-900">
                                {val ?? "—"}
                              </td>
                            );
                          }
                          if (col.kind === "coords") {
                            return (
                              <td key={col.key} className="px-3 py-2 font-mono text-[11px] text-slate-600">
                                {val ?? "—"}
                              </td>
                            );
                          }
                          return (
                            <td key={col.key} className="px-3 py-2 text-slate-700">
                              {val ?? "—"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Showing {pagedRecords.length} of {filteredRecords.length.toLocaleString()} entries (Page {page} of{" "}
                  {totalPages})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-slate-200 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded border border-slate-200 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          ) : tab === "trend" && data ? (
            <TrendChartView
              title={data.trendTitle}
              subtitle={data.trendSubtitle}
              kind={data.trendKind}
              seriesKeys={data.trendSeriesKeys}
              data={data.trendData}
            />
          ) : tab === "spatial" && data ? (
            <SpatialMapView points={data.spatialPoints || []} />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <span className="font-bold text-slate-700">Consumable API Endpoint: </span>
                  <code className="rounded bg-white px-2 py-0.5 font-mono text-[#0060A9] border border-slate-200">
                    GET {origin}
                    {connector.endpoint}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy JSON"}
                </button>
              </div>
              <pre className="max-h-[400px] overflow-auto rounded-xl border border-slate-800 bg-slate-900 p-4 text-[11px] text-emerald-300">
                {JSON.stringify(
                  {
                    status: data?.status,
                    id: data?.id,
                    source: data?.source,
                    sourceUrl: data?.sourceUrl,
                    total: data?.total,
                    sample_records: (data?.records || []).slice(0, 5),
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
