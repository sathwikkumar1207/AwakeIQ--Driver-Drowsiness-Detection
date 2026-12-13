"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Car,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Trash2,
  Video,
} from "lucide-react";
import {
  clearSessions,
  formatDuration,
  getServerSessionsSnapshot,
  getSessionsSnapshot,
  subscribeSessions,
  type SessionStatus,
} from "@/lib/sessions";

const StatusBadge = ({ status }: { status: SessionStatus }) => {
  switch (status) {
    case "SAFE":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-safe/15 text-safe border border-safe/30">
          <CheckCircle2 size={12} aria-hidden="true" />
          Safe
        </span>
      );
    case "WARNING":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-warning/15 text-warning border border-warning/30">
          <ShieldAlert size={12} aria-hidden="true" />
          Warning
        </span>
      );
    case "DANGER":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-danger/15 text-danger border border-danger/30">
          <AlertTriangle size={12} aria-hidden="true" />
          Danger
        </span>
      );
  }
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DashboardPage() {
  const sessions = useSyncExternalStore(
    subscribeSessions,
    getSessionsSnapshot,
    getServerSessionsSnapshot
  );

  const totalSessions = sessions.length;
  const totalAlerts = sessions.reduce((acc, s) => acc + s.alerts, 0);
  const avgDuration =
    totalSessions > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.durationSeconds, 0) / totalSessions)
      : 0;
  const safeCount = sessions.filter((s) => s.status === "SAFE").length;
  const safeRate = totalSessions > 0 ? `${Math.round((safeCount / totalSessions) * 100)}%` : "--";

  const summaryStats = [
    { label: "Total Sessions", value: String(totalSessions), icon: Car },
    { label: "Total Alerts", value: String(totalAlerts), icon: ShieldAlert },
    { label: "Avg Session", value: totalSessions > 0 ? formatDuration(avgDuration) : "--", icon: Clock },
    { label: "Safe Drive Rate", value: safeRate, icon: CheckCircle2 },
  ];

  const recentEvents = sessions.flatMap((s) => s.recentEvents).slice(0, 15);

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">Session History</h1>
          <p className="text-text-muted mt-2">
            Review recorded AwakeIQ drives and drowsiness telemetry stored locally on this device.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {totalSessions > 0 ? (
            <button
              type="button"
              onClick={clearSessions}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-surface-2 bg-surface-1 hover:border-danger/60 hover:text-danger text-sm font-medium text-text-muted transition-colors cursor-pointer"
            >
              <Trash2 size={16} aria-hidden="true" />
              Clear History
            </button>
          ) : null}
          <Link
            href="/monitor"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-primary text-sm font-semibold hover:bg-accent/90 transition-colors"
          >
            <Video size={16} aria-hidden="true" />
            New Session
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {summaryStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-surface-1 rounded-xl p-6 border border-surface-2 shadow-sm hover:border-accent/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-text-muted mb-1">{stat.label}</p>
                  <p className="text-3xl font-bold font-mono">{stat.value}</p>
                </div>
                <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center text-accent">
                  <Icon size={24} aria-hidden="true" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {totalSessions === 0 ? (
        <div className="bg-surface-1 rounded-2xl border border-surface-2 p-12 text-center">
          <Car className="w-12 h-12 text-accent mx-auto mb-4" aria-hidden="true" />
          <h2 className="font-heading text-xl font-bold mb-2">No Sessions Recorded Yet</h2>
          <p className="text-text-muted max-w-md mx-auto mb-6 text-sm">
            Start a live monitoring session and click End Session when finished to view your drive
            metrics and drowsiness events here.
          </p>
          <Link
            href="/monitor"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent text-primary font-semibold hover:bg-accent/90 transition-colors"
          >
            Start Monitoring
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Sessions Table Area */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="bg-surface-1 rounded-xl border border-surface-2 overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-surface-2 bg-surface-1/50">
                <h2 className="font-bold text-lg">Recorded Sessions</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Completed AwakeIQ monitoring sessions</caption>
                  <thead className="bg-surface-2/40 text-text-muted uppercase text-xs tracking-wider">
                    <tr>
                      <th scope="col" className="px-6 py-4 font-medium">
                        Date &amp; Time
                      </th>
                      <th scope="col" className="px-6 py-4 font-medium">
                        Duration
                      </th>
                      <th scope="col" className="px-6 py-4 font-medium">
                        Events
                      </th>
                      <th scope="col" className="px-6 py-4 font-medium">
                        Alerts
                      </th>
                      <th scope="col" className="px-6 py-4 font-medium">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-2">
                    {sessions.map((session) => (
                      <tr key={session.id} className="hover:bg-surface-2/20 transition-colors group">
                        <td className="px-6 py-4 whitespace-nowrap font-medium text-text-primary group-hover:text-accent transition-colors flex items-center gap-2">
                          <Calendar size={14} className="text-text-muted" aria-hidden="true" />
                          {formatTimestamp(session.startedAt)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap font-mono">
                          {formatDuration(session.durationSeconds)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">{session.events}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{session.alerts}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <StatusBadge status={session.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Recent Events Timeline */}
          <div className="lg:col-span-1">
            <div className="bg-surface-1 rounded-xl border border-surface-2 overflow-hidden shadow-sm h-full">
              <div className="px-6 py-4 border-b border-surface-2 bg-surface-1/50 flex justify-between items-center">
                <h2 className="font-bold text-lg">Recent Events</h2>
              </div>
              <div className="p-6">
                {recentEvents.length === 0 ? (
                  <p className="text-sm text-text-muted">
                    No drowsiness or alert events recorded across your sessions.
                  </p>
                ) : (
                  <div className="relative border-l-2 border-surface-2 ml-3 max-h-[500px] overflow-y-auto pr-2 pb-4">
                    {recentEvents.map((event) => (
                      <div key={event.id} className="mb-6 ml-6 relative">
                        <span
                          aria-hidden="true"
                          className={`absolute flex items-center justify-center w-6 h-6 rounded-full -left-[35px] ring-4 ring-surface-1 ${
                            event.severity === "critical"
                              ? "bg-danger/20 text-danger"
                              : "bg-warning/20 text-warning"
                          }`}
                        >
                          {event.severity === "critical" ? (
                            <AlertTriangle size={12} />
                          ) : (
                            <ShieldAlert size={12} />
                          )}
                        </span>

                        <div className="bg-surface-2/30 rounded-lg p-3 border border-surface-2">
                          <h3 className="flex items-center mb-1 text-sm font-bold text-text-primary">
                            {event.type}
                            {event.severity === "critical" ? (
                              <span className="bg-danger text-white text-[10px] font-bold px-2 py-0.5 rounded ml-2 uppercase">
                                Critical
                              </span>
                            ) : null}
                          </h3>
                          <time className="block mb-2 text-xs text-text-muted">
                            {formatTimestamp(event.timestamp)}
                          </time>
                          <p className="text-xs text-text-muted font-mono bg-black/25 inline-block px-2 py-1 rounded">
                            Closure: {event.durationSeconds.toFixed(1)}s
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
