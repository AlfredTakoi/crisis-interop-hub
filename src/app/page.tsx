"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Database,
  ExternalLink,
  Eye,
  Pencil,
  Layers,
  Search,
  Table as TableIcon,
  BarChart3,
  Map as MapIcon,
  CheckCircle2,
} from "lucide-react";
import { CONNECTOR_CATALOG } from "@/lib/catalog";
import type { ConnectorDefinition } from "@/lib/types";
import ConnectorExplorer from "@/components/ConnectorExplorer";
import EditConnectorModal from "@/components/EditConnectorModal";

export default function HomePage() {
  const [catalog, setCatalog] = useState<ConnectorDefinition[]>(CONNECTOR_CATALOG);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [activeConnector, setActiveConnector] = useState<ConnectorDefinition | null>(null);
  const [initialTab, setInitialTab] = useState<"table" | "trend" | "spatial" | "json" | undefined>(
    undefined
  );
  const [editingConnector, setEditingConnector] = useState<ConnectorDefinition | null>(null);

  useEffect(() => {
    fetch("/api/v1/catalog", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.status === "ok" && Array.isArray(json.connectors)) {
          setCatalog(json.connectors);
        }
      })
      .catch(() => {});
  }, []);

  const categories = useMemo(() => {
    return Array.from(new Set(catalog.map((c) => c.category).filter(Boolean)));
  }, [catalog]);

  const filtered = useMemo(() => {
    return catalog.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          item.name.toLowerCase().includes(q) ||
          item.provider.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.endpoint.toLowerCase().includes(q) ||
          item.sourceUrl.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, search, categoryFilter]);

  function openExplorer(item: ConnectorDefinition, tab?: "table" | "trend" | "spatial" | "json") {
    setInitialTab(tab);
    setActiveConnector(item);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-[#004b85] to-[#0060A9] p-6 text-white shadow-sm">
        <div className="space-y-1.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            <Layers className="h-3.5 w-3.5" />
            Unified Public Data & API Bank (Indonesia)
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Crisis & Health Interoperability Hub
          </h1>
          <p className="text-sm text-blue-100">
            Centralized API connectors, standardized JSON feeds, and configurable visual explorers (Table, Trend/Chart, Spatial Map) for crisis and public health intelligence.
          </p>
        </div>
        <a
          href="/api/v1/catalog"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0060A9] shadow-xs hover:bg-blue-50 transition"
        >
          <Database className="h-4 w-4" />
          GET /api/v1/catalog
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active API Connectors</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{catalog.length}</div>
          <div className="mt-0.5 text-xs text-emerald-600 font-medium">Milestone {catalog.length}/10 Active</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Supported Views</div>
          <div className="mt-1 text-lg font-bold text-[#0060A9]">Table · Trend · Spatial</div>
          <div className="mt-0.5 text-xs text-slate-500">Configurable per Connector</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Data Categories</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{categories.length}</div>
          <div className="mt-0.5 text-xs text-slate-500">Hazards, Environment, Health & Socioeconomic</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Data Scope</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">Indonesia</div>
          <div className="mt-0.5 text-xs text-slate-500">38 Provinces · 514 Regencies</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
              categoryFilter === "ALL"
                ? "bg-[#0060A9] text-white shadow-xs"
                : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Categories ({catalog.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                categoryFilter === cat
                  ? "bg-[#0060A9] text-white shadow-xs"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search connector, provider, or endpoint..."
            className="w-72 rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-xs focus:border-[#0060A9] focus:outline-none"
          />
        </div>
      </div>

      {/* Catalog Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3 w-12 text-center">#</th>
                <th className="px-4 py-3">Connector & Category</th>
                <th className="px-4 py-3">Official Source & API Endpoint</th>
                <th className="px-4 py-3">Views</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item, idx) => (
                <tr key={item.id} className="hover:bg-blue-50/40 transition">
                  <td className="px-4 py-4 text-center font-semibold text-slate-400">{idx + 1}</td>
                  <td className="px-4 py-4 max-w-lg">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#0060A9]">{item.name}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {item.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="h-3 w-3" />
                        {item.authType}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 leading-relaxed">{item.description}</p>
                  </td>
                  <td className="px-4 py-4 max-w-sm">
                    <div className="text-[11px] font-semibold text-slate-700">{item.provider}</div>
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[#0060A9] hover:underline break-all"
                    >
                      <span>{item.sourceUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <div className="mt-1.5">
                      <a
                        href={item.endpoint}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:border-[#0060A9] hover:text-[#0060A9]"
                      >
                        GET {item.endpoint}
                      </a>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.supports.table && (
                        <button
                          type="button"
                          onClick={() => openExplorer(item, "table")}
                          title="Open Table View"
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-blue-100 hover:text-[#0060A9] cursor-pointer transition"
                        >
                          <TableIcon className="h-3 w-3" /> Table
                        </button>
                      )}
                      {item.supports.trend && (
                        <button
                          type="button"
                          onClick={() => openExplorer(item, "trend")}
                          title="Open Trend & Chart View"
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-blue-100 hover:text-[#0060A9] cursor-pointer transition"
                        >
                          <BarChart3 className="h-3 w-3" /> Trend
                        </button>
                      )}
                      {item.supports.spatial && (
                        <button
                          type="button"
                          onClick={() => openExplorer(item, "spatial")}
                          title="Open Spatial Map View"
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-blue-100 hover:text-[#0060A9] cursor-pointer transition"
                        >
                          <MapIcon className="h-3 w-3" /> Map
                        </button>
                      )}
                      {!item.supports.table && !item.supports.trend && !item.supports.spatial && (
                        <span className="text-slate-400 italic">JSON only</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingConnector(item)}
                        title="Edit Connector Settings"
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-[#0060A9] hover:text-[#0060A9] cursor-pointer transition"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openExplorer(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0060A9] px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#004b85] cursor-pointer transition"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Explore
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {activeConnector && (
        <ConnectorExplorer
          connector={activeConnector}
          initialTab={initialTab}
          onClose={() => setActiveConnector(null)}
        />
      )}

      {editingConnector && (
        <EditConnectorModal
          connector={editingConnector}
          onClose={() => setEditingConnector(null)}
          onSaved={(updated) => {
            setCatalog((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            setEditingConnector(null);
          }}
        />
      )}
    </main>
  );
}
