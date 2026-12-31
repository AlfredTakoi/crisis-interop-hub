"use client";

import React, { useState } from "react";
import { X, Save, Table as TableIcon, BarChart3, Map as MapIcon } from "lucide-react";
import type { ConnectorDefinition } from "@/lib/types";

const AUTH_TYPES: ConnectorDefinition["authType"][] = [
  "Public (No Key)",
  "API Key (Server Env)",
  "JSON Snapshot",
];

interface Props {
  connector: ConnectorDefinition;
  onClose: () => void;
  onSaved: (updated: ConnectorDefinition) => void;
}

export default function EditConnectorModal({ connector, onClose, onSaved }: Props) {
  const [name, setName] = useState(connector.name);
  const [category, setCategory] = useState(connector.category);
  const [provider, setProvider] = useState(connector.provider);
  const [authType, setAuthType] = useState<ConnectorDefinition["authType"]>(connector.authType);
  const [sourceUrl, setSourceUrl] = useState(connector.sourceUrl);
  const [endpoint, setEndpoint] = useState(connector.endpoint);
  const [description, setDescription] = useState(connector.description);
  const [supports, setSupports] = useState({ ...connector.supports });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/catalog", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: connector.id,
          name,
          category,
          provider,
          authType,
          sourceUrl,
          endpoint,
          description,
          supports,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.status !== "ok") {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      onSaved(json.connector);
    } catch (err: any) {
      setError(err?.message || "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0060A9]">
              Edit Connector #{connector.checklistNo}
            </span>
            <h2 className="text-base font-bold text-slate-900">{connector.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {error}
            </div>
          )}

          {/* Connection & Category */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Connector Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-[#0060A9] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-[#0060A9] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Auth / Connection Type</label>
              <select
                value={authType}
                onChange={(e) => setAuthType(e.target.value as ConnectorDefinition["authType"])}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 focus:border-[#0060A9] focus:outline-none"
              >
                {AUTH_TYPES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Official Source & Endpoint */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Data Provider</label>
              <input
                type="text"
                required
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-[#0060A9] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Source URL</label>
              <input
                type="url"
                required
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-[11px] focus:border-[#0060A9] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">API Endpoint</label>
              <input
                type="text"
                required
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-[11px] focus:border-[#0060A9] focus:outline-none"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-[#0060A9] focus:outline-none"
            />
          </div>

          {/* Enabled Views */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Display Views (Choose which tabs appear in Explorer)
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label
                className={`flex items-center gap-2 rounded-xl border p-3 cursor-pointer transition ${
                  supports.table
                    ? "border-[#0060A9] bg-blue-50/70 text-[#0060A9] font-bold"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <input
                  type="checkbox"
                  checked={supports.table}
                  onChange={(e) => setSupports((s) => ({ ...s, table: e.target.checked }))}
                  className="accent-[#0060A9]"
                />
                <TableIcon className="h-4 w-4" />
                <span>Table</span>
              </label>

              <label
                className={`flex items-center gap-2 rounded-xl border p-3 cursor-pointer transition ${
                  supports.trend
                    ? "border-[#0060A9] bg-blue-50/70 text-[#0060A9] font-bold"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <input
                  type="checkbox"
                  checked={supports.trend}
                  onChange={(e) => setSupports((s) => ({ ...s, trend: e.target.checked }))}
                  className="accent-[#0060A9]"
                />
                <BarChart3 className="h-4 w-4" />
                <span>Chart / Trend</span>
              </label>

              <label
                className={`flex items-center gap-2 rounded-xl border p-3 cursor-pointer transition ${
                  supports.spatial
                    ? "border-[#0060A9] bg-blue-50/70 text-[#0060A9] font-bold"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <input
                  type="checkbox"
                  checked={supports.spatial}
                  onChange={(e) => setSupports((s) => ({ ...s, spatial: e.target.checked }))}
                  className="accent-[#0060A9]"
                />
                <MapIcon className="h-4 w-4" />
                <span>Spatial Map</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0060A9] px-4 py-2 font-bold text-white hover:bg-[#004b85] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
