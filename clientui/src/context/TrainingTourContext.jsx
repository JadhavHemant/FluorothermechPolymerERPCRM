import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { AnimatePresence, motion } from "framer-motion";
import { AcademicCapIcon, PlayIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { WORKFLOW_TOURS, buildCurrentPageSteps } from "../tours/tourDefinitions";
import { resolveScreenInfo } from "../tours/screenReflectionCatalog";
import TrainingHubModal from "../Components/Training/TrainingHubModal";

const TrainingTourContext = createContext(null);

const COMPLETED_STORAGE_KEY = "erp_completed_tours_v1";
const WELCOME_DISMISSED_KEY = "erp_welcome_tour_dismissed_v1";

const waitForSelector = (selector, timeoutMs = 2500) =>
  new Promise((resolve) => {
    if (!selector || document.querySelector(selector)) {
      resolve(true);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      if (document.querySelector(selector) || Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        resolve(Boolean(document.querySelector(selector)));
      }
    }, 60);
  });

export const TrainingTourProvider = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const driverRef = useRef(null);

  const [isHubOpen, setIsHubOpen] = useState(false);
  const [hubInitialTab, setHubInitialTab] = useState("tours");
  const [completedTours, setCompletedTours] = useState(() => {
    try {
      const raw = localStorage.getItem(COMPLETED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [welcomeDismissed, setWelcomeDismissed] = useState(() => {
    try {
      return localStorage.getItem(WELCOME_DISMISSED_KEY) === "true";
    } catch {
      return false;
    }
  });

  const isInsideWorkspace =
    location.pathname.startsWith("/Admin") || location.pathname.startsWith("/user");
  const portalMode = location.pathname.startsWith("/user") ? "user" : "admin";

  const availableTours = useMemo(
    () => WORKFLOW_TOURS.filter((tour) => tour.portalSupport.includes(portalMode)),
    [portalMode]
  );

  const markTourCompleted = useCallback((tourId) => {
    if (!tourId) return;
    setCompletedTours((prev) => {
      if (prev.includes(tourId)) return prev;
      const next = [...prev, tourId];
      try {
        localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const dismissWelcome = useCallback(() => {
    setWelcomeDismissed(true);
    try {
      localStorage.setItem(WELCOME_DISMISSED_KEY, "true");
    } catch {
      // ignore storage errors
    }
  }, []);

  const resetProgress = useCallback(() => {
    setCompletedTours([]);
    setWelcomeDismissed(false);
    try {
      localStorage.removeItem(COMPLETED_STORAGE_KEY);
      localStorage.removeItem(WELCOME_DISMISSED_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const destroyActiveDriver = useCallback(() => {
    if (driverRef.current) {
      try {
        driverRef.current.destroy();
      } catch {
        // ignore cleanup error
      }
      driverRef.current = null;
    }
  }, []);

  useEffect(() => () => destroyActiveDriver(), [destroyActiveDriver]);

  const runDriverSteps = useCallback(
    async (rawSteps, tourId = null) => {
      destroyActiveDriver();
      if (!rawSteps || rawSteps.length === 0) return;

      const resolvedSteps = rawSteps.map((step, index) => {
        const targetRoute =
          step.routeByPortal?.[portalMode] || step.route || null;

        const goToStepIndex = async (nextIndex, dObj) => {
          const targetStep = rawSteps[nextIndex];
          if (!targetStep) {
            dObj.destroy();
            return;
          }
          const nextRoute =
            targetStep.routeByPortal?.[portalMode] || targetStep.route || null;
          if (nextRoute && window.location.pathname !== nextRoute) {
            navigate(nextRoute);
            await waitForSelector(targetStep.element, 2600);
          } else {
            await waitForSelector(targetStep.element, 800);
          }
          dObj.moveTo(nextIndex);
        };

        return {
          element: step.element,
          popover: {
            ...step.popover,
            onNextClick: (_el, _step, { driver: dObj }) => {
              if (index + 1 >= rawSteps.length) {
                markTourCompleted(tourId);
                dObj.destroy();
                return;
              }
              goToStepIndex(index + 1, dObj);
            },
            onPrevClick: (_el, _step, { driver: dObj }) => {
              if (index - 1 < 0) return;
              goToStepIndex(index - 1, dObj);
            },
          },
        };
      });

      const firstRoute =
        rawSteps[0]?.routeByPortal?.[portalMode] || rawSteps[0]?.route || null;
      if (firstRoute && window.location.pathname !== firstRoute) {
        navigate(firstRoute);
        await waitForSelector(rawSteps[0]?.element, 2600);
      } else {
        await waitForSelector(rawSteps[0]?.element, 800);
      }

      const instance = driver({
        showProgress: true,
        animate: true,
        allowClose: true,
        overlayOpacity: 0.62,
        stagePadding: 8,
        stageRadius: 10,
        popoverClass: "erp-driver-popover",
        doneBtnText: "Finish",
        nextBtnText: "Next →",
        prevBtnText: "← Back",
        steps: resolvedSteps,
        onDestroyed: () => {
          driverRef.current = null;
        },
      });

      driverRef.current = instance;
      instance.drive(0);
    },
    [destroyActiveDriver, markTourCompleted, navigate, portalMode]
  );

  const startTour = useCallback(
    (tourId) => {
      const tour = WORKFLOW_TOURS.find((t) => t.id === tourId);
      if (!tour) return;
      dismissWelcome();
      runDriverSteps(tour.steps, tour.id);
    },
    [dismissWelcome, runDriverSteps]
  );

  const startCurrentPageGuide = useCallback(
    (meta = {}) => {
      dismissWelcome();
      const resolvedInfo = meta.screenInfo || resolveScreenInfo(location.pathname);
      const steps = buildCurrentPageSteps({
        title: meta.title || resolvedInfo?.title || document.title || "Current Page",
        description: meta.description || resolvedInfo?.whatIs || "",
        noteKey: meta.noteKey || "",
        screenInfo: resolvedInfo,
      });
      runDriverSteps(steps, null);
    },
    [dismissWelcome, location.pathname, runDriverSteps]
  );

  const openScreenAndGuide = useCallback(
    async (targetRoute, screenInfo = null) => {
      if (targetRoute && window.location.pathname !== targetRoute) {
        navigate(targetRoute);
      }
      if (screenInfo) {
        await waitForSelector("main h1, main h2, main h6, [data-tour='workspace-header']", 2200);
        const steps = buildCurrentPageSteps({
          title: screenInfo.title,
          description: screenInfo.whatIs,
          screenInfo,
        });
        runDriverSteps(steps, null);
      }
    },
    [navigate, runDriverSteps]
  );

  const openTrainingHub = useCallback((tab = "tours") => {
    setHubInitialTab(typeof tab === "string" ? tab : "tours");
    setIsHubOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      isHubOpen,
      openTrainingHub,
      closeTrainingHub: () => setIsHubOpen(false),
      startTour,
      startCurrentPageGuide,
      completedTours,
      availableTours,
    }),
    [isHubOpen, openTrainingHub, startTour, startCurrentPageGuide, completedTours, availableTours]
  );

  return (
    <TrainingTourContext.Provider value={value}>
      {children}

      {/* First-Time Onboarding Banner (only inside authenticated workspaces) */}
      <AnimatePresence>
        {isInsideWorkspace && !welcomeDismissed && !isHubOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-4 left-4 sm:left-auto sm:right-24 z-[90] max-w-sm rounded-2xl border border-[var(--border-color)] bg-[var(--card-background)] p-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
                <AcademicCapIcon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    New here? Take a 45s tour
                  </p>
                  <button
                    type="button"
                    onClick={dismissWelcome}
                    className="rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    aria-label="Dismiss welcome tour"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  See what each module does and how CRM, BOM, Production, and Stock work together.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startTour("workspace-basics")}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition cursor-pointer"
                  >
                    <PlayIcon className="h-3.5 w-3.5" />
                    Start Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dismissWelcome();
                      setIsHubOpen(true);
                    }}
                    className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] transition cursor-pointer"
                  >
                    All Guides
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TrainingHubModal
        isOpen={isHubOpen}
        initialTab={hubInitialTab}
        onClose={() => setIsHubOpen(false)}
        tours={availableTours}
        completedTours={completedTours}
        onStartTour={startTour}
        onStartCurrentPageGuide={() => startCurrentPageGuide()}
        onResetProgress={resetProgress}
        onOpenScreenAndGuide={openScreenAndGuide}
        portalMode={portalMode}
      />
    </TrainingTourContext.Provider>
  );
};

export const useTrainingTour = () => {
  const ctx = useContext(TrainingTourContext);
  if (!ctx) {
    return {
      isHubOpen: false,
      openTrainingHub: () => {},
      closeTrainingHub: () => {},
      startTour: () => {},
      startCurrentPageGuide: () => {},
      completedTours: [],
      availableTours: [],
    };
  }
  return ctx;
};
