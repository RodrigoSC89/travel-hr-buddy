/**
 * AppSidebar Component - v11.0 World-Class Maritime Platform
 * 
 * Features:
 * - Premium glassmorphism design with Deep Ocean theme
 * - Search with Ctrl+K integration
 * - Pinned/favorite items with star toggle
 * - Recent modules memory
 * - Active state with animated indicator
 * - Collapsible groups with smooth transitions
 * - Version & system status in footer
 */
import React, { useState, useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { 
  ChevronDown, LogOut, Search, Star, Clock, X,
  Sparkles, Wifi, WifiOff
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useLocation, Link } from "react-router-dom";
import nautiLogo from "@/assets/nauti-one-logo.png";
import { usePermissions } from "@/hooks/use-permissions";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { resolveActiveNavPath } from "@/lib/nav-active";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SIDEBAR_ROUTES, type SidebarGroup as SidebarRouteGroup, type SidebarRoute, type UserRole } from "@/config/sidebar-routes";

/* ─── Local Storage Keys ─── */
const PINNED_KEY = "nauti-sidebar-pinned";
const RECENT_KEY = "nauti-sidebar-recent";
const MAX_RECENT = 5;

function usePinnedItems() {
  const [pinned, setPinned] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(PINNED_KEY) || "[]");
    } catch { return []; }
  });

  const togglePin = useCallback((path: string) => {
    setPinned(prev => {
      const next = prev.includes(path) ? prev.filter(p => p !== path) : [...prev, path];
      localStorage.setItem(PINNED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const isPinned = useCallback((path: string) => pinned.includes(path), [pinned]);

  return { pinned, togglePin, isPinned };
}

function useRecentItems() {
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    } catch { return []; }
  });

  const addRecent = useCallback((path: string) => {
    setRecent(prev => {
      const next = [path, ...prev.filter(p => p !== path)].slice(0, MAX_RECENT);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { recent, addRecent };
}

/* ─── Badge Color Map ─── */
const badgeColorMap: Record<string, string> = {
  HUB: "bg-primary/20 text-primary border-primary/30",
  NEW: "bg-success/20 text-success border-success/30",
  AI: "bg-accent/20 text-accent border-accent/30",
  ML: "bg-accent/20 text-accent border-accent/30",
  "3D": "bg-info/20 text-info border-info/30",
  DEMO: "bg-warning/20 text-warning border-warning/30",
  IMCA: "bg-primary/20 text-primary border-primary/30",
  "13E": "bg-primary/20 text-primary border-primary/30",
  SMS: "bg-primary/20 text-primary border-primary/30",
  SSP: "bg-destructive/20 text-destructive border-destructive/30",
  SOLAS: "bg-warning/20 text-warning border-warning/30",
  DNV: "bg-primary/20 text-primary border-primary/30",
  "10 AI": "bg-accent/20 text-accent border-accent/30",
  "10": "bg-accent/20 text-accent border-accent/30",
  "11": "bg-accent/20 text-accent border-accent/30",
  CV: "bg-info/20 text-info border-info/30",
  GLOBAL: "bg-success/20 text-success border-success/30",
  IoT: "bg-info/20 text-info border-info/30",
  KPI: "bg-warning/20 text-warning border-warning/30",
  PDF: "bg-destructive/20 text-destructive border-destructive/30",
  PSC: "bg-primary/20 text-primary border-primary/30",
};

/* ─── Main Component ─── */

interface AppSidebarProps {
  activeItem?: string;
  onItemChange?: (item: string) => void;
}

export function AppSidebar({ activeItem, onItemChange }: AppSidebarProps) {
  const [openItems, setOpenItems] = useState<string[]>(() => {
    return SIDEBAR_ROUTES.filter(group => group.defaultOpen).map(group => group.title);
  });
  const [searchQuery, setSearchQuery] = useState("");

  const { state, isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const location = useLocation();
  const { getRoleDisplayName, userRole } = usePermissions();
  const { currentBranding } = useOrganization();
  const { signOut } = useAuth();
  const { t } = useTranslation();
  const { pinned, togglePin, isPinned } = usePinnedItems();
  const { recent, addRecent } = useRecentItems();

  const collapsed = isMobile ? false : state === "collapsed";
  const logoSrc = currentBranding?.logo_url || nautiLogo;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  const handleLogout = async () => {
    await signOut();
    if (isMobile) setOpenMobile(false);
    navigate("/auth");
  };

  const toggleItem = (groupTitle: string) => {
    setOpenItems(prev => 
      prev.includes(groupTitle) ? prev.filter(item => item !== groupTitle) : [...prev, groupTitle]
    );
  };

  // A single entry is highlighted, taking ?tab= / ?section= into account
  const activePath = useMemo(
    () => resolveActiveNavPath(
      SIDEBAR_ROUTES.flatMap(group => group.items.map(item => item.path)),
      { pathname: location.pathname, search: location.search },
      { "/": "/command" },
    ),
    [location.pathname, location.search],
  );
  const isItemActive = (path: string) => path === activePath;

  // Keep the area that contains the current page expanded
  React.useEffect(() => {
    if (!activePath) return;
    const group = SIDEBAR_ROUTES.find(g => g.items.some(i => i.path === activePath));
    if (group) setOpenItems(prev => (prev.includes(group.title) ? prev : [...prev, group.title]));
  }, [activePath]);

  // Bookkeeping after a sidebar link is followed (the <Link> itself navigates, so
  // middle-click / open-in-new-tab keep working).
  const handleLinkFollowed = (url: string) => {
    addRecent(url);
    onItemChange?.(url);
    setSearchQuery("");
    if (isMobile) setOpenMobile(false);
  };


  // All items flat for search
  // (respects group/item role restrictions so admin entries never leak into search)
  const allItems = useMemo(() => {
    const allowed = (roles?: UserRole[]) =>
      !roles || roles.length === 0 || (!!userRole && roles.includes(userRole as UserRole));
    return SIDEBAR_ROUTES
      .filter(group => allowed(group.requiredRoles))
      .flatMap(group =>
        group.items
          .filter(item => allowed(item.requiredRoles))
          .map(item => ({ ...item, groupTitle: group.title }))
      );
  }, [userRole]);

  // Search filtered items
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    return allItems.filter(item => 
      item.label.toLowerCase().includes(q) || 
      item.path.toLowerCase().includes(q) ||
      item.badge?.toLowerCase().includes(q) ||
      item.groupTitle.toLowerCase().includes(q)
    );
  }, [searchQuery, allItems]);

  // Pinned items data
  const pinnedItems = useMemo(() => {
    return allItems.filter(item => isPinned(item.path));
  }, [allItems, isPinned]);

  // Recent items data
  const recentItems = useMemo(() => {
    return recent.map(path => allItems.find(item => item.path === path)).filter(Boolean) as typeof allItems;
  }, [recent, allItems]);

  const canAccessRoute = (item: SidebarRoute): boolean => {
    if (!item.requiredRoles || item.requiredRoles.length === 0) return true;
    if (!userRole) return false;
    return item.requiredRoles.includes(userRole as UserRole);
  };

  const canAccessGroup = (group: SidebarRouteGroup): boolean => {
    if (!group.requiredRoles || group.requiredRoles.length === 0) return true;
    if (!userRole) return false;
    return group.requiredRoles.includes(userRole as UserRole);
  };

  const filteredRoutes = SIDEBAR_ROUTES.filter(group => canAccessGroup(group));

  const getBadgeClasses = (badge: string) => {
    return badgeColorMap[badge] || "bg-muted text-muted-foreground border-border";
  };

  // Render single nav item
  const renderNavItem = (item: SidebarRoute & { groupTitle?: string }, showPin = true) => {
    const active = isItemActive(item.path);
    return (
      // Row container (not interactive itself): the navigation button and the pin button
      // are siblings, so no interactive element is nested inside another (WCAG 4.1.2).
      <div
        key={item.path}
        className={cn(
          "relative flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-all duration-200",
          "text-sidebar-foreground/80",
          "hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground hover:translate-x-0.5",
          "focus-within:ring-2 ring-sidebar-ring group/nav-item",
          active && "bg-primary/10 text-primary font-medium shadow-sm border border-primary/20"
        )}
      >
        {/* Active indicator bar */}
        {active && (
          <motion.div
            layoutId="sidebar-active"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-full"
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          />
        )}
        
        <Link
          to={item.path.startsWith("/") ? item.path : `/${item.path}`}
          onClick={() => handleLinkFollowed(item.path)}
          className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left outline-none cursor-pointer"
          aria-label={t('sidebar.navigateTo', { label: item.label })}
          aria-current={active ? "page" : undefined}
        >
          {item.icon && <item.icon aria-hidden="true" className={cn("h-4 w-4 flex-shrink-0", active ? "text-primary" : "text-muted-foreground")} />}
          <span className="truncate flex-1 text-left">
            {item.emoji ? `${item.emoji} ${item.label}` : item.label}
          </span>
          {item.badge && (
            <Badge 
              variant="outline" 
              className={cn(
                "ml-auto text-[9px] px-1.5 py-0 h-4 font-semibold border",
                getBadgeClasses(item.badge)
              )}
            >
              {item.badge}
            </Badge>
          )}
        </Link>
        {showPin && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); togglePin(item.path); }}
            className={cn(
              "opacity-0 group-hover/nav-item:opacity-100 focus-visible:opacity-100 transition-opacity p-0.5 rounded hover:bg-sidebar-accent",
              isPinned(item.path) && "opacity-100 text-warning"
            )}
            aria-label={isPinned(item.path) ? t('sidebar.pinned') : "Pin"}
          >
            <Star className={cn("h-3 w-3", isPinned(item.path) && "fill-current")} />
          </button>
        )}
      </div>
    );
  };

  const moduleCount = allItems.length;

  return (
    <Sidebar className="border-r border-border/50 transition-all duration-300 bg-sidebar" collapsible="offcanvas">
      {/* Header - Premium Design */}
      <SidebarHeader className="p-4 border-b border-border/50">
        <div className="flex items-center space-x-3">
          <motion.div 
            className="w-14 h-14 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-primary/20 to-primary/5 ring-1 ring-primary/20 p-1.5"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <img 
              src={`${logoSrc}?v=4`}
              alt={currentBranding?.company_name || "Nauti One"}
              className="w-full h-full object-contain"
            />
          </motion.div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <h1 className="text-sm font-bold bg-gradient-to-r from-primary via-primary/90 to-cyan-400 bg-clip-text text-transparent truncate tracking-tight">
                NAUTI ONE
              </h1>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground font-medium truncate">
                  {t('sidebar.maritimePlatform')}
                </span>
                <Badge variant="outline" className="text-[8px] px-1 py-0 h-3.5 bg-primary/10 text-primary dark:text-sky-300 border-primary/20 font-bold">
                  v11
                </Badge>
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      {/* Search - Premium */}
      {!collapsed && (
        <div className="px-3 pt-3">
          <div className="relative group">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground group-focus-within:text-primary transition-colors" />
            <Input
              placeholder={t('sidebar.searchModules')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs bg-sidebar-accent/30 border-sidebar-border/50 focus:border-primary/50 focus:bg-sidebar-accent/50 transition-all rounded-lg"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
              </button>
            )}
          </div>
          {/* Module count indicator */}
          <div className="flex items-center justify-between mt-2 px-1">
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-primary/60" />
              {t('sidebar.modulesAvailable', { count: moduleCount })}
            </span>
            <span className="flex items-center gap-1 text-[10px]">
              {isOnline ? (
                <><Wifi className="h-3 w-3 text-success" /><span className="text-success">{t('sidebar.online')}</span></>
              ) : (
                <><WifiOff className="h-3 w-3 text-warning" /><span className="text-warning">{t('sidebar.offline')}</span></>
              )}
            </span>
          </div>
        </div>
      )}

      {/* Content */}
      <SidebarContent>
        <nav aria-label={t('sidebar.mainNavigation', { defaultValue: 'Navegação principal' })} className="flex min-h-0 flex-1 flex-col">
        <ScrollArea className="flex-1 overflow-hidden">
          {/* Search results */}
          {filteredItems && !collapsed && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs text-primary/80">
                🔍 {t('sidebar.results', { count: filteredItems.length })}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="space-y-0.5 px-2">
                  <AnimatePresence>
                    {filteredItems.map((item, i) => (
                      <motion.div
                        key={item.path}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ delay: i * 0.03 }}
                      >
                        {renderNavItem(item)}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  {filteredItems.length === 0 && (
                    <p className="text-xs text-muted-foreground px-2 py-4 text-center">
                      {t('sidebar.noModuleFound')}
                    </p>
                  )}
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Pinned items */}
          {!filteredItems && pinnedItems.length > 0 && !collapsed && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs flex items-center gap-1 text-warning/80">
                <Star className="h-3 w-3 fill-warning/60" /> {t('sidebar.pinned')}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="space-y-0.5 px-2">
                  {pinnedItems.map(item => renderNavItem(item, false))}
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Recent items */}
          {!filteredItems && recentItems.length > 0 && !collapsed && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs flex items-center gap-1 text-muted-foreground">
                <Clock className="h-3 w-3" /> {t('sidebar.recent')}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="space-y-0.5 px-2">
                  {recentItems.slice(0, 3).map(item => renderNavItem(item))}
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Main navigation */}
          {!filteredItems && (
            <SidebarGroup>
              {!collapsed && <SidebarGroupLabel className="text-xs">{t('sidebar.navigation')}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredRoutes.map((group: SidebarRouteGroup) => (
                    <Collapsible 
                      asChild
                      key={group.title}
                      open={openItems.includes(group.title)}
                      onOpenChange={() => toggleItem(group.title)}
                    >
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton 
                            className="w-full justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:bg-sidebar-accent/60 transition-all rounded-lg"
                            aria-label={`Expandir ${group.title}`}
                          >
                            <div className="flex items-center">
                              <span className={cn(collapsed ? "text-xs" : "font-semibold text-sm")}>{group.title}</span>
                            </div>
                            {!collapsed && (
                              <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180 text-muted-foreground" />
                            )}
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        {!collapsed && (
                          <CollapsibleContent className="animate-in slide-in-from-top-1 duration-200">
                            <SidebarMenuSub>
                              {group.items.filter(canAccessRoute).map((item) => (
                                <SidebarMenuSubItem key={`${group.title}-${item.path}`}>
                                  {renderNavItem(item)}
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        )}
                      </SidebarMenuItem>
                    </Collapsible>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

        </ScrollArea>
        </nav>
      </SidebarContent>

      {/* Footer - Premium */}
      <SidebarFooter className="p-3 border-t border-border/50">
        {!collapsed ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-foreground/80">{getRoleDisplayName(userRole || "employee")}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-destructive dark:text-red-400 hover:bg-destructive/10 rounded-lg transition-all"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('sidebar.logout')}</span>
            </button>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-2 border-t border-border/30">
              <span>v11.0.0</span>
              <span>© 2024-2026 Nauti One</span>
            </div>
          </div>
        ) : (
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
            title={t('sidebar.logout')}
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </SidebarFooter>
      
      <SidebarRail />
    </Sidebar>
  );
}
