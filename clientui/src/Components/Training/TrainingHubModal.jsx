import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AcademicCapIcon,
  ArrowTopRightOnSquareIcon,
  ArrowsRightLeftIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  PlayIcon,
  SparklesIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { SCREEN_CATALOG } from "../../tours/screenReflectionCatalog";

const TrainingHubModal = ({
  isOpen,
  initialTab = "tours",
  onClose,
  tours,
  completedTours,
  onStartTour,
  onStartCurrentPageGuide,
  onResetProgress,
  onOpenScreenAndGuide,
  portalMode = "admin",
}) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [screenQuery, setScreenQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("All");

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || "tours");
    }
  }, [isOpen, initialTab]);

  const moduleList = useMemo(() => {
    const mods = new Set(SCREEN_CATALOG.map((s) => s.module));
    return ["All", ...Array.from(mods)];
  }, []);

  const filteredScreens = useMemo(() => {
    const q = screenQuery.trim().toLowerCase();
    return SCREEN_CATALOG.filter((item) => {
      if (portalMode === "user" && !item.match.some((m) => m.startsWith("/user"))) {
        return false;
      }
      if (moduleFilter !== "All" && item.module !== moduleFilter) return false;
      if (!q) return true;
      const hay = [
        item.title,
        item.module,
        item.whatIs,
        item.howWorks,
        ...(item.reflections || []).map((r) => `${r.label} ${r.effect}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [screenQuery, moduleFilter, portalMode]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--card-background)] text-[var(--text-primary)] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-color)] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md">
                  <AcademicCapIcon className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Interactive Training & Cross-Module Reflection Map
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Learn every screen in the application and see exactly where each change reflects.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--text-primary)] transition"
                aria-label="Close Training Hub"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-[var(--border-color)] bg-[var(--bg-primary)] px-6 py-2.5">
              <button
                type="button"
                onClick={() => setActiveTab("tours")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "tours"
                    ? "bg-[var(--color-primary)] text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--text-primary)]"
                }`}
              >
                <PlayIcon className="h-3.5 w-3.5" />
                Guided Workflow Tours ({tours.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("screens")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "screens"
                    ? "bg-[var(--color-primary)] text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--text-primary)]"
                }`}
              >
                <ArrowsRightLeftIcon className="h-3.5 w-3.5" />
                All Screens & Where Changes Reflect ({filteredScreens.length})
              </button>
            </div>

            {/* Body */}
            <div className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
              {activeTab === "tours" ? (
                <>
                  {/* Quick Current Page Guide Banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
                    <div className="flex items-start gap-3">
                      <SparklesIcon className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          Explain This Current Screen
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          Spotlights the current page controls, explains what it does, and shows where changes reflect.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setTimeout(() => onStartCurrentPageGuide(), 150);
                      }}
                      className="btn-brand-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-sm cursor-pointer"
                    >
                      <PlayIcon className="h-4 w-4" />
                      Guide This Page
                    </button>
                  </div>

                  {/* Workflow Tours Grid */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        End-to-End Business Walkthroughs ({tours.length})
                      </h3>
                      {completedTours.length > 0 && (
                        <button
                          type="button"
                          onClick={onResetProgress}
                          className="text-xs font-medium text-blue-500 hover:underline cursor-pointer"
                        >
                          Reset Completed ({completedTours.length})
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {tours.map((tour) => {
                        const isDone = completedTours.includes(tour.id);
                        return (
                          <div
                            key={tour.id}
                            className="flex flex-col justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4 transition hover:border-blue-500/50 hover:shadow-md"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="inline-flex items-center rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-400">
                                  {tour.category}
                                </span>
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  {tour.steps.length} steps · {tour.duration}
                                </span>
                              </div>
                              <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                {tour.title}
                                {isDone && (
                                  <CheckCircleIcon
                                    className="h-4 w-4 text-emerald-500 flex-shrink-0"
                                    title="Completed"
                                  />
                                )}
                              </h4>
                              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                                {tour.summary}
                              </p>
                            </div>

                            <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between">
                              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                                {isDone ? "Completed" : "Interactive Tour"}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  setTimeout(() => onStartTour(tour.id), 180);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition cursor-pointer"
                              >
                                <PlayIcon className="h-3.5 w-3.5" />
                                {isDone ? "Replay" : "Start Tour"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                /* All Screens & Reflection Map Tab */
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
                      <input
                        type="text"
                        value={screenQuery}
                        onChange={(e) => setScreenQuery(e.target.value)}
                        placeholder="Search screens or reflections (e.g., BOM, Stock, GRN, Leads, Journal)..."
                        className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] py-2 pl-9 pr-3 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <select
                      value={moduleFilter}
                      onChange={(e) => setModuleFilter(e.target.value)}
                      className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    >
                      {moduleList.map((m) => (
                        <option key={m} value={m}>
                          {m === "All" ? "All Modules" : m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-3">
                    {filteredScreens.map((screen) => {
                      const targetRoute =
                        portalMode === "user"
                          ? screen.match.find((m) => m.startsWith("/user")) || screen.match[0]
                          : screen.match[0];
                      return (
                        <div
                          key={screen.title}
                          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-bold text-blue-500">
                                  {screen.module}
                                </span>
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">
                                  {screen.title}
                                </h4>
                              </div>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                <span className="font-semibold text-[var(--text-primary)]">What it is:</span>{" "}
                                {screen.whatIs}
                              </p>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                <span className="font-semibold text-[var(--text-primary)]">How it works:</span>{" "}
                                {screen.howWorks}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                setTimeout(() => onOpenScreenAndGuide(targetRoute, screen), 180);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition cursor-pointer whitespace-nowrap"
                            >
                              <PlayIcon className="h-3.5 w-3.5" />
                              Open & Guide
                            </button>
                          </div>

                          {screen.reflections?.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-[var(--border-color)] flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)] mr-1">
                                Changes Reflect In:
                              </span>
                              {screen.reflections.map((ref) => (
                                <button
                                  key={`${screen.title}-${ref.label}`}
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    setTimeout(() => onOpenScreenAndGuide(ref.route, null), 120);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition cursor-pointer"
                                  title={`Open ${ref.label}`}
                                >
                                  <span>{ref.label}: {ref.effect}</span>
                                  <ArrowTopRightOnSquareIcon className="h-3 w-3" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-[var(--border-color)] bg-[var(--bg-primary)] px-6 py-3 text-xs text-[var(--text-secondary)]">
              <span>Tip: Use Arrow keys or Esc anytime during a tour.</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--card-background)] px-3.5 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default TrainingHubModal;
