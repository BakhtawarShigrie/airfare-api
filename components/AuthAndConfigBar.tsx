"use client";

import React, { useState } from "react";
import { AgencyConfig, AuthTokens } from "@/types/airfare";
import {
  CERTIFICATION_SCENARIOS,
  CertificationScenario,
  SUPPLIER_PRESETS,
} from "@/lib/presets";

interface AuthAndConfigBarProps {
  config: AgencyConfig;
  setConfig: React.Dispatch<React.SetStateAction<AgencyConfig>>;
  tokens: AuthTokens | null;
  onSignIn: () => Promise<void>;
  onRefreshToken: () => Promise<void>;
  authLoading: boolean;
  authError: string | null;
  envLoaded: boolean;
  activeScenarioId: number | null;
  onSelectScenario: (scenario: CertificationScenario) => void;
  logsDrawerOpen: boolean;
  setLogsDrawerOpen: (v: boolean) => void;
  logsCount: number;
}

export default function AuthAndConfigBar({
  config,
  setConfig,
  tokens,
  onSignIn,
  onRefreshToken,
  authLoading,
  authError,
  envLoaded,
  activeScenarioId,
  onSelectScenario,
  logsDrawerOpen,
  setLogsDrawerOpen,
  logsCount,
}: AuthAndConfigBarProps) {
  const [showCredModal, setShowCredModal] = useState(false);

  const handleSupplierChange = (code: number) => {
    const preset = SUPPLIER_PRESETS.find((s) => s.code === code);
    setConfig((prev) => ({
      ...prev,
      supplierCode: code,
      credentialId: preset ? preset.defaultCredId : prev.credentialId,
      officeId: preset ? preset.defaultOfficeId : prev.officeId,
    }));
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur shadow-sm">
      {/* Top Airline Brand & Auth Strip */}
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-800 text-white font-bold shadow">
            AM
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Airfare Masters
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                {config.target} Server (Pre-Prod)
              </span>
              {envLoaded && (
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800 border border-sky-200">
                  .env.local Linked
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Live Flight Booking, Ancillaries &amp; API Certification Desk
            </p>
          </div>
        </div>

        {/* Supplier / Agency Quick Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-slate-600">Supplier:</span>
            <select
              value={config.supplierCode}
              onChange={(e) => handleSupplierChange(Number(e.target.value))}
              className="bg-transparent font-bold text-blue-700 focus:outline-none"
            >
              {SUPPLIER_PRESETS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-slate-600">Agency:</span>
            <input
              type="text"
              value={config.agencyCode}
              onChange={(e) => setConfig((p) => ({ ...p, agencyCode: e.target.value }))}
              className="w-24 bg-transparent font-mono font-semibold text-slate-800 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCredModal((v) => !v)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            {showCredModal ? "Hide Config" : "Hub & Creds"}
          </button>

          {tokens ? (
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                idToken Active
              </span>
              <button
                type="button"
                onClick={onRefreshToken}
                disabled={authLoading}
                className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {authLoading ? "..." : "Refresh Token"}
              </button>
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Re-Login
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50"
            >
              {authLoading ? "Connecting .env.local..." : "Sign In (.env.local)"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setLogsDrawerOpen(!logsDrawerOpen)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              logsDrawerOpen
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
            }`}
          >
            <span>Live JSON &amp; Logs</span>
            <span className="rounded-full bg-blue-600 px-1.5 py-0.2 text-[10px] text-white">
              {logsCount}
            </span>
          </button>
        </div>
      </div>

      {authError && !showCredModal && (
        <div className="border-t border-rose-200 bg-rose-50 px-4 py-1.5 text-center text-xs font-semibold text-rose-700">
          Auth Notice: {authError}
        </div>
      )}

      {/* Expandable Credentials & Hub IDs Drawer */}
      {showCredModal && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-4">
          <div className="mx-auto max-w-[1600px]">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Hub Routing &amp; Optional Credential Overrides (Defaults loaded from .env.local)
              </h3>
              <button
                type="button"
                onClick={() => setShowCredModal(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close ✕
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Client ID (Optional Override)
                </label>
                <input
                  type="text"
                  placeholder="Loaded from .env.local"
                  value={config.clientId}
                  onChange={(e) => setConfig((p) => ({ ...p, clientId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Username (Optional Override)
                </label>
                <input
                  type="text"
                  placeholder="Loaded from .env.local"
                  value={config.username}
                  onChange={(e) => setConfig((p) => ({ ...p, username: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Password (Optional Override)
                </label>
                <input
                  type="password"
                  placeholder="Loaded from .env.local"
                  value={config.password}
                  onChange={(e) => setConfig((p) => ({ ...p, password: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Credential ID
                </label>
                <input
                  type="number"
                  value={config.credentialId}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, credentialId: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Office ID (0 = omit)
                </label>
                <input
                  type="number"
                  value={config.officeId}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, officeId: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  WebSocket URL
                </label>
                <input
                  type="text"
                  value={config.wsUrl}
                  onChange={(e) => setConfig((p) => ({ ...p, wsUrl: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="flex flex-col justify-end">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authLoading}
                  className="w-full rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {authLoading ? "Signing In..." : "Sign In & Get idToken"}
                </button>
              </div>
            </div>

            {authError && (
              <p className="mt-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs text-rose-700">
                {authError}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Certification Test Cases Preset Strip */}
      <div className="border-t border-slate-100 bg-gradient-to-r from-slate-50 via-blue-50/40 to-slate-50 px-4 py-2">
        <div className="mx-auto flex max-w-[1600px] items-center gap-2 overflow-x-auto">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Certification Presets:
          </span>
          {CERTIFICATION_SCENARIOS.map((sc) => {
            const active = activeScenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectScenario(sc)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-left transition ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                }`}
              >
                <div className="text-[11px] font-bold leading-tight">{sc.title}</div>
                <div
                  className={`text-[10px] ${
                    active ? "text-blue-100" : "text-slate-500"
                  }`}
                >
                  {sc.badge}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}