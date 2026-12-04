import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from "@headlessui/react";
import {
  AcademicCapIcon,
  Bars3Icon,
  ChatBubbleLeftRightIcon,
  ChartBarIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ChevronDownIcon,
  Cog6ToothIcon,
  FolderIcon,
  HomeIcon,
  UserCircleIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import React, { useEffect, useMemo, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTrainingTour } from "../../context/TrainingTourContext";
import ScreenGuideBar from "../Training/ScreenGuideBar";
import LogoutButton from "../AdminSite/LogoutButton/LogoutButton";
import { getSessionUser } from "../../utils/sessionUser";
import { resolveAssetUrl } from "../../utils/assetUrl";
import { getUserPortalSections } from "./userPortalConfig";
import { fetchMyEffectivePermissions, usePermission } from "../../utils/permissions";

const getDirectIcon = (label) => {
  if (label === "Profile") return UserCircleIcon;
  if (label === "Settings") return Cog6ToothIcon;
  if (label === "Reports") return ChartBarIcon;
  if (label === "Chat") return ChatBubbleLeftRightIcon;
  return HomeIcon;
};

const UserPortalLayout = () => {
  const user = getSessionUser();
  const { can } = usePermission();
  const location = useLocation();
  const { openTrainingHub } = useTrainingTour();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [openDropdown, setOpenDropdown] = useState("CRM");
  const [isHovering, setIsHovering] = useState(false);

  useEffect(() => {
    fetchMyEffectivePermissions();
  }, []);

  const sections = useMemo(() => getUserPortalSections(user?.roleId, user), [user, can]);

  const navigation = useMemo(() => {
    const items = sections.main.map((item) => ({
      ...item,
      icon: getDirectIcon(item.label),
    }));

    if (sections.crm.length) {
      items.push({
        name: "CRM",
        icon: FolderIcon,
        children: sections.crm.map(({ label, to }) => ({ name: label, href: to })),
      });
    }

    return items;
  }, [sections]);

  const classNames = (...classes) => classes.filter(Boolean).join(" ");

  const handleDropdownToggle = (menuName) => {
    setOpenDropdown((prev) => (prev === menuName ? null : menuName));
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
    if (!isSidebarCollapsed) {
      setOpenDropdown(null);
    }
  };

  const isSidebarExpanded = !isSidebarCollapsed || isHovering;

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <aside
        data-tour="sidebar-nav"
        className={classNames(
          "hidden sm:flex sm:flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] transition-all duration-300 ease-in-out flex-shrink-0 border-r border-[var(--sidebar-divider)]",
          isSidebarExpanded ? "w-64" : "w-20"
        )}
        onMouseEnter={() => !isSidebarCollapsed && setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        <div className="h-16 bg-[var(--sidebar-bg)] flex items-center justify-between px-4 border-b border-[var(--sidebar-divider)] flex-shrink-0">
          {isSidebarExpanded ? (
            <>
              <div>
                <h1 className="text-xl font-bold text-[var(--sidebar-text)] whitespace-nowrap">Sales Hub</h1>
                <p className="text-[11px] text-[var(--text-secondary)]">CRM-only workspace</p>
              </div>
              <button
                data-tour="sidebar-collapse-btn"
                onClick={toggleSidebar}
                className="text-[var(--sidebar-icon)] hover:text-[var(--sidebar-text)] p-1 rounded hover:bg-[var(--sidebar-hover-bg)] transition"
                title="Collapse sidebar"
              >
                <ChevronDoubleLeftIcon className="h-5 w-5" />
              </button>
            </>
          ) : (
            <button
              data-tour="sidebar-collapse-btn"
              onClick={toggleSidebar}
              className="text-[var(--sidebar-icon)] hover:text-[var(--sidebar-text)] p-1 rounded hover:bg-[var(--sidebar-hover-bg)] transition mx-auto"
              title="Expand sidebar"
            >
              <ChevronDoubleRightIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navigation.map((item) =>
            item.children ? (
              <div key={item.name}>
                <button
                  onClick={() => isSidebarExpanded && handleDropdownToggle(item.name)}
                  className={classNames(
                    "flex items-center w-full px-3 py-2.5 text-sm font-medium rounded-lg transition-all",
                    openDropdown === item.name
                      ? "bg-[var(--sidebar-hover-bg)] text-[var(--sidebar-text)]"
                      : item.children.some((child) => location.pathname === child.href)
                      ? "bg-orange-500 text-white"
                      : "hover:bg-[var(--sidebar-hover-bg)] text-[var(--sidebar-text)]"
                  )}
                  title={!isSidebarExpanded ? item.name : ""}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0 text-[var(--sidebar-icon)]" />
                  {isSidebarExpanded && (
                    <>
                      <span className="ml-3 flex-1 text-left">{item.name}</span>
                      <ChevronDownIcon
                        className={classNames(
                          "h-4 w-4 transition-transform duration-200",
                          openDropdown === item.name ? "rotate-180" : ""
                        )}
                      />
                    </>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {openDropdown === item.name && isSidebarExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="ml-11 mt-1 space-y-1 overflow-hidden"
                    >
                      {item.children.map((subItem) => (
                        <Link
                          key={subItem.href}
                          to={subItem.href}
                          className={classNames(
                            location.pathname === subItem.href
                              ? "bg-orange-500 text-white"
                              : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]",
                            "block px-3 py-2 rounded-lg text-sm transition-all"
                          )}
                        >
                          {subItem.name}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                key={item.to}
                to={item.to}
                className={classNames(
                  location.pathname === item.to
                    ? "bg-orange-500 text-white"
                    : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)]",
                  "flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
                )}
                title={!isSidebarExpanded ? item.label : ""}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {isSidebarExpanded && <span className="ml-3">{item.label}</span>}
              </Link>
            )
          )}
        </nav>

        <div className="border-t border-[var(--sidebar-divider)] p-3 flex-shrink-0 space-y-2">
          <button
            type="button"
            data-tour="sidebar-training-btn"
            onClick={openTrainingHub}
            className={classNames(
              "flex items-center w-full rounded-lg border border-blue-500/25 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 px-3 py-2 text-xs font-semibold transition cursor-pointer",
              isSidebarExpanded ? "gap-2.5 justify-start" : "justify-center"
            )}
            title="Training Guide & Interactive Tours"
          >
            <AcademicCapIcon className="h-5 w-5 flex-shrink-0" />
            {isSidebarExpanded && <span>Training Guide</span>}
          </button>
          <Menu as="div" className="relative" data-tour="user-profile-menu">
            <MenuButton
              className={classNames(
                "flex items-center w-full rounded-lg hover:bg-[var(--sidebar-hover-bg)] p-2 transition",
                isSidebarExpanded ? "gap-3" : "justify-center"
              )}
            >
              <div className="flex items-center justify-center w-9 h-9 rounded-full bg-orange-500 text-white font-bold flex-shrink-0">
                {user?.image ? (
                  <img
                    src={resolveAssetUrl(user.image)}
                    alt="User"
                    className="w-9 h-9 rounded-full object-cover"
                  />
                ) : (
                  user?.name?.charAt(0).toUpperCase() || "?"
                )}
              </div>
              {isSidebarExpanded && (
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-[var(--sidebar-text)] truncate">{user?.name || "User"}</p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{user?.email || "user@example.com"}</p>
                </div>
              )}
            </MenuButton>

            <MenuItems className="absolute bottom-full left-0 mb-2 w-48 rounded-lg bg-[var(--card-background)] shadow-lg py-1 border border-[var(--border-color)]">
              <MenuItem>
                <Link
                  to="/user/profile"
                  className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] rounded-md mx-1"
                >
                  Your Profile
                </Link>
              </MenuItem>
              <MenuItem>
                <Link
                  to="/user/settings"
                  className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] rounded-md mx-1"
                >
                  Settings
                </Link>
              </MenuItem>
              <MenuItem>
                <div className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] cursor-pointer rounded-md mx-1">
                  <LogoutButton />
                </div>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </aside>

      <div className="sm:hidden fixed top-0 left-0 right-0 h-16 bg-[var(--sidebar-bg)] border-b border-[var(--sidebar-divider)] flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            className="text-[var(--sidebar-icon)] hover:text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)] p-1.5 rounded-md"
          >
            {isMobileOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
          </button>
          <h1 className="text-lg font-bold text-[var(--sidebar-text)]">Sales Hub</h1>
        </div>

        <Menu as="div" className="relative">
          <MenuButton className="flex items-center justify-center w-9 h-9 rounded-full bg-orange-500 text-white font-bold">
            {user?.image ? (
              <img
                src={resolveAssetUrl(user.image)}
                alt="User"
                className="w-9 h-9 rounded-full object-cover"
              />
            ) : (
              user?.name?.charAt(0).toUpperCase() || "?"
            )}
          </MenuButton>

          <MenuItems className="absolute right-0 mt-2 w-48 rounded-lg bg-[var(--card-background)] shadow-lg py-1 border border-[var(--border-color)]">
            <MenuItem>
              <Link to="/user/profile" className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)]">
                Your Profile
              </Link>
            </MenuItem>
            <MenuItem>
              <Link to="/user/settings" className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)]">
                Settings
              </Link>
            </MenuItem>
            <MenuItem>
              <div className="block px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--sidebar-hover-bg)] cursor-pointer">
                <LogoutButton />
              </div>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>

      <main className="flex-1 min-w-0 w-full min-h-screen overflow-y-auto overflow-x-hidden bg-[var(--bg-primary)] pt-16 sm:pt-0">
        <ScreenGuideBar />
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="min-h-full"
        >
          <Outlet />
        </motion.div>
      </main>

      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 sm:hidden"
            onClick={() => setIsMobileOpen(false)}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="absolute top-16 left-0 w-72 h-[calc(100vh-4rem)] bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-divider)] shadow-xl overflow-y-auto"
              onClick={(event) => event.stopPropagation()}
            >
              <nav className="p-4 space-y-1">
                {navigation.map((item) =>
                  item.children ? (
                    <div key={item.name}>
                      <button
                        onClick={() => handleDropdownToggle(item.name)}
                        className="flex items-center justify-between w-full px-3 py-2.5 text-sm font-medium rounded-lg hover:bg-[var(--sidebar-hover-bg)] text-[var(--sidebar-text)]"
                      >
                        <div className="flex items-center gap-3">
                          <item.icon className="h-5 w-5 text-[var(--sidebar-icon)]" />
                          <span>{item.name}</span>
                        </div>
                        <ChevronDownIcon
                          className={classNames(
                            "h-4 w-4 transition-transform",
                            openDropdown === item.name ? "rotate-180" : ""
                          )}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {openDropdown === item.name && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="ml-11 mt-1 space-y-1 overflow-hidden"
                          >
                            {item.children.map((subItem) => (
                              <Link
                                key={subItem.href}
                                to={subItem.href}
                                onClick={() => setIsMobileOpen(false)}
                                className={classNames(
                                  location.pathname === subItem.href
                                    ? "bg-orange-500 text-white"
                                    : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]",
                                  "block px-3 py-2 rounded-lg text-sm"
                                )}
                              >
                                {subItem.name}
                              </Link>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setIsMobileOpen(false)}
                      className={classNames(
                        location.pathname === item.to
                          ? "bg-orange-500 text-white"
                          : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)]",
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium"
                      )}
                    >
                      <item.icon className="h-5 w-5" />
                      <span>{item.label}</span>
                    </Link>
                  )
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileOpen(false);
                    openTrainingHub();
                  }}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-semibold text-blue-500 bg-blue-500/10 hover:bg-blue-500/20 mt-2"
                >
                  <AcademicCapIcon className="h-5 w-5" />
                  <span>Training Guide</span>
                </button>
              </nav>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserPortalLayout;
