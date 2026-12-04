import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

const OPTION_CACHE_TTL = 60_000;
const MAX_OPTION_CACHE_ENTRIES = 200;
const MAX_HISTORY_KEYS = 200;
const OPTION_CACHE = new Map();
const SELECTION_HISTORY = new Map();
const MAX_HISTORY_ITEMS = 12;

export const clearSmartSelectCache = () => {
  OPTION_CACHE.clear();
  SELECTION_HISTORY.clear();
};

if (typeof window !== "undefined") {
  window.addEventListener("crm:data-changed", () => {
    OPTION_CACHE.clear();
  });
}

const cacheOptions = (key, value) => {
  OPTION_CACHE.delete(key);
  OPTION_CACHE.set(key, value);

  while (OPTION_CACHE.size > MAX_OPTION_CACHE_ENTRIES) {
    OPTION_CACHE.delete(OPTION_CACHE.keys().next().value);
  }
};

const normalizeOption = (option) => {
  if (typeof option === "string" || typeof option === "number") {
    return { value: String(option), label: String(option) };
  }

  if (!option || option.value === null || option.value === undefined) {
    return null;
  }

  return {
    ...option,
    value: String(option.value),
    label: String(option.label ?? option.value),
  };
};

const normalizeOptions = (payload) => {
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.options)
      ? payload.options
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  return rows.map(normalizeOption).filter(Boolean);
};

const mergeUniqueOptions = (...optionGroups) => {
  const merged = new Map();
  optionGroups.flat().forEach((option) => {
    const normalized = normalizeOption(option);
    if (normalized && !merged.has(normalized.value)) {
      merged.set(normalized.value, normalized);
    }
  });
  return [...merged.values()];
};

const getSearchKey = ({ cacheKey, search, filters, limit, offset }) =>
  `${cacheKey}|${search}|${JSON.stringify(filters)}|${limit}|${offset}`;

const SmartSelect = ({
  value,
  onChange,
  options = [],
  loadOptions,
  filters = {},
  selectedOption,
  selectedLabel,
  label,
  placeholder = "Search or select…",
  disabled = false,
  required = false,
  className = "",
  cacheKey = "smart-select",
  minSearchLength = 1,
  debounceMs = 300,
  pageSize = 20,
  allowClear = true,
  onCreate,
}) => {
  const listboxId = useId();
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const requestId = useRef(0);
  const paginationController = useRef(null);
  const normalizedOptions = useMemo(() => normalizeOptions(options), [options]);
  const currentValue = value === null || value === undefined ? "" : String(value);
  const filterKey = JSON.stringify(filters || {});
  const stableFilters = useMemo(() => {
    try {
      return JSON.parse(filterKey);
    } catch {
      return {};
    }
  }, [filterKey]);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [remoteOptions, setRemoteOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [retryCount, setRetryCount] = useState(0);
  const [, setHistoryVersion] = useState(0);
  const [lastSelectedOption, setLastSelectedOption] = useState(null);

  useEffect(() => {
    const handleCrmChange = () => {
      OPTION_CACHE.clear();
      if (isOpen) {
        setRetryCount((prev) => prev + 1);
      }
    };
    window.addEventListener("crm:data-changed", handleCrmChange);
    return () => window.removeEventListener("crm:data-changed", handleCrmChange);
  }, [isOpen]);

  useEffect(() => {
    inputRef.current?.setCustomValidity(
      required && !currentValue ? `Select ${label || "an option"} from the list.` : ""
    );
  }, [currentValue, label, required]);

  useEffect(() => {
    if (!isOpen || !loadOptions) {
      return undefined;
    }

    const search = query.trim();
    if (search && search.length < minSearchLength) {
      setRemoteOptions([]);
      setHasMore(false);
      setLoading(false);
      setError("");
      return undefined;
    }

    const controller = new AbortController();
    const currentRequestId = ++requestId.current;
    paginationController.current?.abort();
    paginationController.current = null;
    setLoadingMore(false);
    setRemoteOptions([]);
    setHasMore(false);
    setError("");
    setLoading(true);

    const timer = setTimeout(async () => {
      const requestKey = getSearchKey({
        cacheKey,
        search,
        filters: stableFilters,
        limit: pageSize,
        offset: 0,
      });
      const cached = OPTION_CACHE.get(requestKey);

      if (cached && Date.now() - cached.createdAt < OPTION_CACHE_TTL) {
        if (currentRequestId === requestId.current) {
          setRemoteOptions(cached.options);
          setHasMore(cached.hasMore);
          setLoading(false);
        }
        return;
      }
      if (cached) {
        OPTION_CACHE.delete(requestKey);
      }

      try {
        const result = await loadOptions({
          search,
          limit: pageSize,
          offset: 0,
          signal: controller.signal,
          filters: stableFilters,
        });
        const loadedOptions = normalizeOptions(result);
        const nextHasMore = loadedOptions.length >= pageSize;
        cacheOptions(requestKey, {
          options: loadedOptions,
          hasMore: nextHasMore,
          createdAt: Date.now(),
        });

        if (currentRequestId === requestId.current && !controller.signal.aborted) {
          setRemoteOptions(loadedOptions);
          setHasMore(nextHasMore);
        }
      } catch (loadError) {
        if (loadError?.name !== "AbortError" && !controller.signal.aborted) {
          setError("Unable to load options.");
        }
      } finally {
        if (currentRequestId === requestId.current && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, search ? debounceMs : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
      paginationController.current?.abort();
    };
  }, [
    cacheKey,
    debounceMs,
    filterKey,
    isOpen,
    loadOptions,
    minSearchLength,
    pageSize,
    query,
    retryCount,
    stableFilters,
  ]);

  const history = SELECTION_HISTORY.get(cacheKey) || [];
  const historyOptions = history
    .filter((entry) =>
      Object.entries(stableFilters).every(
        ([key, filterValue]) =>
          entry.option.record &&
          String(entry.option.record[key]) === String(filterValue)
      )
    )
    .map((entry) => entry.option);
  const sourceOptions = (loadOptions ? remoteOptions : normalizedOptions).filter((option) =>
    Object.entries(stableFilters).every(
      ([key, filterValue]) =>
        option.record && String(option.record[key]) === String(filterValue)
    )
  );
  const matchingOptions = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search || loadOptions) {
      return sourceOptions;
    }
    return sourceOptions.filter(
      (option) =>
        option.label.toLowerCase().includes(search) ||
        option.value.toLowerCase().includes(search)
    );
  }, [loadOptions, query, sourceOptions]);
  const visibleOptions = useMemo(
    () =>
      mergeUniqueOptions(
        query.trim() ? [] : historyOptions,
        matchingOptions
      ),
    [historyOptions, matchingOptions, query]
  );

  const valueOption = useMemo(() => {
    if (!currentValue) {
      return null;
    }

    const fromCurrentOptions = mergeUniqueOptions(
      normalizedOptions,
      remoteOptions,
      historyOptions,
      lastSelectedOption ? [lastSelectedOption] : []
    ).find((option) => option.value === currentValue);
    const suppliedOption = normalizeOption(selectedOption);

    if (fromCurrentOptions) {
      return fromCurrentOptions;
    }
    if (suppliedOption?.value === currentValue) {
      return suppliedOption;
    }
    if (selectedLabel) {
      return { value: currentValue, label: String(selectedLabel) };
    }
    return { value: currentValue, label: currentValue };
  }, [
    currentValue,
    historyOptions,
    lastSelectedOption,
    normalizedOptions,
    remoteOptions,
    selectedLabel,
    selectedOption,
  ]);

  const loadMore = useCallback(async () => {
    if (!loadOptions || loading || loadingMore || !hasMore) {
      return;
    }

    const search = query.trim();
    const controller = new AbortController();
    const currentRequestId = requestId.current;
    paginationController.current?.abort();
    paginationController.current = controller;
    setLoadingMore(true);
    setError("");

    try {
      const requestKey = getSearchKey({
        cacheKey,
        search,
        filters: stableFilters,
        limit: pageSize,
        offset: remoteOptions.length,
      });
      const cached = OPTION_CACHE.get(requestKey);
      if (cached && Date.now() - cached.createdAt < OPTION_CACHE_TTL) {
        if (currentRequestId === requestId.current && !controller.signal.aborted) {
          setRemoteOptions((current) => mergeUniqueOptions(current, cached.options));
          setHasMore(cached.hasMore);
        }
        return;
      }
      if (cached) {
        OPTION_CACHE.delete(requestKey);
      }

      const result = await loadOptions({
        search,
        limit: pageSize,
        offset: remoteOptions.length,
        signal: controller.signal,
        filters: stableFilters,
      });
      const loadedOptions = normalizeOptions(result);
      const nextOptions = mergeUniqueOptions(remoteOptions, loadedOptions);
      const nextHasMore = loadedOptions.length >= pageSize;

      cacheOptions(requestKey, {
        options: loadedOptions,
        hasMore: nextHasMore,
        createdAt: Date.now(),
      });
      if (currentRequestId === requestId.current && !controller.signal.aborted) {
        setRemoteOptions(nextOptions);
        setHasMore(nextHasMore);
      }
    } catch (loadError) {
      if (
        currentRequestId === requestId.current &&
        loadError?.name !== "AbortError" &&
        !controller.signal.aborted
      ) {
        setError("Unable to load more options.");
      }
    } finally {
      if (currentRequestId === requestId.current) {
        if (paginationController.current === controller) {
          paginationController.current = null;
        }
        setLoadingMore(false);
      }
    }
  }, [
    cacheKey,
    hasMore,
    loadOptions,
    loading,
    loadingMore,
    pageSize,
    query,
    remoteOptions,
    stableFilters,
  ]);

  const handleSelect = (option) => {
    const selected = normalizeOption(option);
    if (!selected) {
      return;
    }

    const currentHistory = SELECTION_HISTORY.get(cacheKey) || [];
    const existing = currentHistory.find((entry) => entry.option.value === selected.value);
    const nextHistory = [
      {
        option: selected,
        count: (existing?.count || 0) + 1,
        selectedAt: Date.now(),
      },
      ...currentHistory.filter((entry) => entry.option.value !== selected.value),
    ].slice(0, MAX_HISTORY_ITEMS);

    SELECTION_HISTORY.delete(cacheKey);
    SELECTION_HISTORY.set(cacheKey, nextHistory);
    while (SELECTION_HISTORY.size > MAX_HISTORY_KEYS) {
      SELECTION_HISTORY.delete(SELECTION_HISTORY.keys().next().value);
    }
    setHistoryVersion((version) => version + 1);
    setLastSelectedOption(selected);
    setQuery("");
    setIsOpen(false);
    setActiveIndex(-1);
    onChange?.(selected.value, selected);
  };

  const handleClear = (event) => {
    event.stopPropagation();
    setLastSelectedOption(null);
    setQuery("");
    setIsOpen(false);
    onChange?.("", null);
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      }
      setActiveIndex((index) => Math.min(index + 1, visibleOptions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && isOpen && activeIndex >= 0) {
      event.preventDefault();
      handleSelect(visibleOptions[activeIndex]);
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setQuery("");
      setActiveIndex(-1);
    }
  };

  const handleScroll = (event) => {
    const element = event.currentTarget;
    if (element.scrollHeight - element.scrollTop - element.clientHeight < 24) {
      loadMore();
    }
  };

  const statusMessage = loading
    ? "Loading options…"
    : error
      ? error
      : loadOptions && query.trim() && query.trim().length < minSearchLength
        ? `Type at least ${minSearchLength} character${minSearchLength === 1 ? "" : "s"} to search.`
        : "No options found.";

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
          aria-required={required}
          required={required && !currentValue}
          disabled={disabled}
          value={isOpen ? query : valueOption?.label || ""}
          placeholder={placeholder}
          onFocus={() => {
            setQuery("");
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          onBlur={(event) => {
            if (!containerRef.current?.contains(event.relatedTarget)) {
              setIsOpen(false);
              setQuery("");
              setActiveIndex(-1);
            }
          }}
          className="h-[26px] min-h-[26px] w-full rounded-md border border-slate-200 bg-white px-2.5 py-0.5 pr-7 text-[12.5px] text-slate-800 outline-none transition-all duration-150 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-400/30 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
        />
        {allowClear && currentValue && !disabled && (
          <button
            type="button"
            aria-label={`Clear ${label || "selection"}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-1.5 py-0 text-xs text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            ×
          </button>
        )}
      </div>

      {isOpen && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          onScroll={handleScroll}
          className="erp-animate-dropdown absolute z-[60] mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {visibleOptions.map((option, index) => {
            const historyEntry = history.find((entry) => entry.option.value === option.value);
            return (
              <button
                id={`${listboxId}-option-${index}`}
                key={`${cacheKey}-${option.value}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => handleSelect(option)}
                className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[12.5px] transition-colors ${
                  index === activeIndex
                    ? "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
                    : "text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <span>{option.label}</span>
                {historyEntry && (
                  <span className="ml-3 text-[10px] uppercase tracking-wide text-gray-400">
                    {historyEntry.count > 1 ? "Frequent" : "Recent"}
                  </span>
                )}
              </button>
            );
          })}
          {loadingMore && <div className="px-3 py-2 text-xs text-gray-500">Loading more…</div>}
          {!visibleOptions.length && (
            <div className="px-3 py-2 text-sm text-gray-500">
              {error ? (
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setRetryCount((count) => count + 1)}
                  className="text-blue-600 hover:underline"
                >
                  {statusMessage} Retry
                </button>
              ) : (
                statusMessage
              )}
            </div>
          )}
          {onCreate && query.trim() && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onCreate(query.trim());
                setIsOpen(false);
              }}
              className="w-full border-t border-gray-100 px-3 py-2 text-left text-sm font-medium text-blue-600 hover:bg-blue-50"
            >
              Create “{query.trim()}”
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default SmartSelect;
