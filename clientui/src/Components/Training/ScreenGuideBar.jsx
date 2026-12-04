import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AcademicCapIcon,
  ArrowTopRightOnSquareIcon,
  ArrowsRightLeftIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PlayIcon,
} from "@heroicons/react/24/outline";
import { resolveScreenInfo } from "../../tours/screenReflectionCatalog";
import { useTrainingTour } from "../../context/TrainingTourContext";

const BAR_COLLAPSED_KEY = "erp_screen_guide_collapsed_v1";

const ScreenGuideBar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { startCurrentPageGuide, openTrainingHub } = useTrainingTour();
  const isUserPortal = location.pathname.startsWith("/user");

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(BAR_COLLAPSED_KEY) === "true";
    } catch {
      return false;
    }
  });

  const screenInfo = useMemo(
    () => resolveScreenInfo(location.pathname),
    [location.pathname]
  );

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(BAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resolvePortalRoute = (adminRoute) => {
    if (!isUserPortal) return adminRoute;
    const map = {
      "/Admin": "/user",
      "/Admin/Accounts": "/user/accounts",
      "/Admin/Contact": "/user/contacts",
      "/Admin/Leads": "/user/leads",
      "/Admin/Opportunities": "/user/opportunities",
      "/Admin/Activities": "/user/activities",
      "/Admin/Quotes": "/user/quotes",
      "/Admin/Invoices": "/user/invoices",
      "/Admin/Payments": "/user/payments",
      "/Admin/PreSales": "/user/presales",
      "/Admin/Cases": "/user/cases",
      "/Admin/Retentions": "/user/retentions",
    };
    return map[adminRoute] || null;
  };

  return (
    <div
      data-tour="screen-reflection-bar"
      className="mx-3 sm:mx-4 mt-3 mb-1 rounded-xl border border-[var(--border-color)] bg-[var(--card-background)] px-3.5 py-2.5 shadow-xs transition-all"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-bold text-blue-500 flex-shrink-0">
            <AcademicCapIcon className="h-3.5 w-3.5" />
            {screenInfo.module}
          </span>
          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {screenInfo.title}
          </span>
          {collapsed && screenInfo.reflections?.length > 0 && (
            <span className="hidden md:inline text-[11px] text-[var(--text-secondary)] truncate">
              · Reflects in: {screenInfo.reflections.map((r) => r.label).join(", ")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-tour="universal-page-guide-btn"
            onClick={() =>
              startCurrentPageGuide({
                title: screenInfo.title,
                description: screenInfo.whatIs,
                screenInfo,
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90 transition cursor-pointer"
            title="Start interactive guide for this screen"
          >
            <PlayIcon className="h-3 w-3" />
            Page Guide
          </button>

          <button
            type="button"
            onClick={() => openTrainingHub("screens")}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] transition cursor-pointer"
            title="View all screens & where changes reflect"
          >
            <ArrowsRightLeftIcon className="h-3 w-3 text-indigo-500" />
            All Reflections
          </button>

          <button
            type="button"
            onClick={toggleCollapsed}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--text-primary)] transition cursor-pointer"
            title={collapsed ? "Show screen explanation & reflections" : "Minimize guide bar"}
            aria-label={collapsed ? "Expand screen guide" : "Collapse screen guide"}
          >
            {collapsed ? (
              <ChevronDownIcon className="h-4 w-4" />
            ) : (
              <ChevronUpIcon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-2 pt-2 border-t border-[var(--border-color)] flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs">
          <div className="text-[var(--text-secondary)] leading-relaxed">
            <span className="font-semibold text-[var(--text-primary)]">How it works: </span>
            {screenInfo.howWorks}
          </div>

          {screenInfo.reflections?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Reflects in:
              </span>
              {screenInfo.reflections.map((ref) => {
                const targetRoute = resolvePortalRoute(ref.route);
                return targetRoute ? (
                  <button
                    key={`${ref.label}-${ref.route}`}
                    type="button"
                    onClick={() => navigate(targetRoute)}
                    title={ref.effect}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition cursor-pointer"
                  >
                    <span>{ref.label}</span>
                    <span className="opacity-75 hidden sm:inline">({ref.effect})</span>
                    <ArrowTopRightOnSquareIcon className="h-3 w-3 flex-shrink-0" />
                  </button>
                ) : (
                  <span
                    key={`${ref.label}-${ref.route}`}
                    title={ref.effect}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    {ref.label}: {ref.effect}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ScreenGuideBar;
