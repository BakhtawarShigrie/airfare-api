"use client";

import React, { useState } from "react";
import { ApiLogEntry } from "@/types/airfare";

interface LiveLogsSidebarProps {
  logs: ApiLogEntry[];
  onClearLogs: () => void;
  draftTitle: string;
  draftEndpoint: string;
  draftJson: string;
  onDraftJsonChange: (val: string) => void;
  onExecuteCustomDraft?: () => Promise<void>;
}

export default function LiveLogsSidebar({
  logs,
  onClearLogs,
  draftTitle,
  draftEndpoint,
  draftJson,
  onDraftJsonChange,
  onExecuteCustomDraft,
}: LiveLogsSidebarProps) {
  const [activeTab, setActiveTab] = useState<"draft" | "logs">("draft");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback textarea copy
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const buildFullCertificationReport = () => {
    return logs
      .map(
        (l, i) =>
          `========================================\nSTEP ${i + 1}: ${
            l.stepName
          } [${l.protocol}] (${l.timestamp}) — Status: ${l.status} (${
            l.durationMs
          }ms)\nENDPOINT: ${l.endpoint}\n----------------------------------------\nREQUEST:\n${JSON.stringify(
            l.requestPayload,
            null,
            2
          )}\n----------------------------------------\nRESPONSE:\n${JSON.stringify(
            l.responsePayload,
            null,
            2
          )}\n`
      )
      .join("\n");
  };

  const downloadFullLog = () => {
    const content = buildFullCertificationReport();
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "airfare-masters-certification-logs.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleExpand = (id: string) => {
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="flex h-[calc(100vh-115px)] sticky top-[110px] flex-col rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xl overflow-hidden">
      {/* Top Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-2.5">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("draft")}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              activeTab === "draft"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Live Draft Request
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("logs")}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              activeTab === "logs"
                ? "bg-emerald-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Executed Logs ({logs.length})
          </button>
        </div>

        {activeTab === "logs" && logs.length > 0 && (
          <button
            type="button"
            onClick={onClearLogs}
            className="text-[11px] font-semibold text-rose-400 hover:text-rose-300"
          >
            Clear
          </button>
        )}
      </div>

      {/* TAB 1: Real-Time Synchronized Request Editor */}
      {activeTab === "draft" && (
        <div className="flex flex-1 flex-col p-3 space-y-2.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-sky-400">
                {draftTitle}
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate max-w-[260px]">
                {draftEndpoint}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText("draft", draftJson)}
              className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-700"
            >
              {copiedId === "draft" ? "Copied ✓" : "Copy JSON"}
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            Updates live as you edit UI fields. You can also edit raw JSON directly below:
          </p>

          <textarea
            value={draftJson}
            onChange={(e) => onDraftJsonChange(e.target.value)}
            spellCheck={false}
            className="flex-1 w-full resize-none rounded-xl border border-slate-800 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-emerald-300 focus:border-blue-500 focus:outline-none"
          />

          {onExecuteCustomDraft && (
            <button
              type="button"
              onClick={onExecuteCustomDraft}
              className="w-full rounded-xl bg-blue-600 py-2 text-xs font-extrabold text-white hover:bg-blue-700"
            >
              Send Edited JSON Payload Now
            </button>
          )}
        </div>
      )}

      {/* TAB 2: Executed Certification Logs */}
      {activeTab === "logs" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {logs.length > 0 && (
            <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900/60 px-3 py-2">
              <button
                type="button"
                onClick={() =>
                  copyText("all-logs", buildFullCertificationReport())
                }
                className="flex-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700"
              >
                {copiedId === "all-logs"
                  ? "All Logs Copied ✓"
                  : "Copy All Logs (Certification)"}
              </button>
              <button
                type="button"
                onClick={downloadFullLog}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              >
                .TXT
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {logs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                No API calls executed yet. Sign in or search flights to record live WebSocket &amp; REST logs.
              </div>
            ) : (
              logs.map((log, index) => {
                const isOpen = !!expandedLogIds[log.id];
                const reqStr = JSON.stringify(log.requestPayload, null, 2);
                const resStr = JSON.stringify(log.responsePayload, null, 2);
                return (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-blue-600/20 border border-blue-500/40 px-1.5 py-0.2 text-[10px] font-bold text-blue-300">
                            #{index + 1} {log.protocol}
                          </span>
                          <span className="text-xs font-extrabold text-white">
                            {log.stepName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] font-mono text-slate-400">
                          {log.timestamp} • Status: {log.status} • {log.durationMs}ms
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpand(log.id)}
                        className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-slate-700"
                      >
                        {isOpen ? "Hide" : "Inspect"}
                      </button>
                    </div>

                    {/* Quick 1-Click Copy Row */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyText(`${log.id}-req`, reqStr)}
                        className="rounded bg-slate-800 px-2 py-1 text-[10px] font-bold text-sky-300 hover:bg-slate-700"
                      >
                        {copiedId === `${log.id}-req` ? "Copied ✓" : "Copy Req"}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`${log.id}-res`, resStr)}
                        className="rounded bg-slate-800 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-slate-700"
                      >
                        {copiedId === `${log.id}-res` ? "Copied ✓" : "Copy Res"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `${log.id}-both`,
                            `ENDPOINT: ${log.endpoint}\nREQUEST:\n${reqStr}\nRESPONSE:\n${resStr}`
                          )
                        }
                        className="rounded bg-slate-800 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-slate-700"
                      >
                        {copiedId === `${log.id}-both`
                          ? "Copied ✓"
                          : "Copy Both"}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="space-y-2 pt-1">
                        <div>
                          <div className="text-[10px] font-bold text-sky-400">
                            REQUEST PAYLOAD:
                          </div>
                          <pre className="mt-1 max-h-40 overflow-auto rounded bg-slate-950 p-2 font-mono text-[10px] text-slate-300">
                            {reqStr}
                          </pre>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-emerald-400">
                            RESPONSE PAYLOAD:
                          </div>
                          <pre className="mt-1 max-h-52 overflow-auto rounded bg-slate-950 p-2 font-mono text-[10px] text-emerald-300">
                            {resStr}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}