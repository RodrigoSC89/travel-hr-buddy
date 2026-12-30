/**
 * ⚡ SIDEBAR ROUTES — v10 (menu em PT-BR organizado por área de trabalho)
 * =========================================================
 * Mesmos hubs e mesmas telas da v9 — nenhum caminho foi removido —
 * reorganizados em áreas com nomes em português:
 *   Início · Frota & Operações · Rastreamento · Manutenção · Tripulação ·
 *   Compliance · Inteligência Artificial · Gestão & Documentos · Administração
 *
 * Regras:
 *  - cada item tem um caminho único (o destaque do menu depende disso);
 *  - "Administração" só aparece para o perfil admin;
 *  - o catálogo completo de módulos fica em /modulos (Todos os módulos).
 * =========================================================
 */
import {
  Ship, Shield, Brain, Activity, Target, Eye, Satellite,
  Anchor, Wrench, Compass, Map, Users, FileText,
  MessageSquare, Settings, BookOpen, Award,
  BarChart3, Bot, Zap, Package,
  Cpu, AlertTriangle,
  DollarSign, Leaf, ClipboardList, Cloud,
  Calendar, Radio, Globe,
  Lock, Fuel, Layers, LayoutGrid, Repeat, Building2, ShieldAlert
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type UserRole = 'admin' | 'hr_manager' | 'hr_analyst' | 'department_manager' | 'supervisor' | 'coordinator' | 'manager' | 'employee' | 'auditor';

export interface SidebarRoute {
  label: string;
  path: string;
  icon?: LucideIcon;
  emoji?: string;
  badge?: string;
  badgeType?: 'alerts' | 'notifications' | 'tasks' | 'static';
  requiredRoles?: UserRole[];
  minRole?: UserRole;
  status?: 'active' | 'beta' | 'new' | 'deprecated';
}

export interface SidebarGroup {
  title: string;
  defaultOpen?: boolean;
  requiredRoles?: UserRole[];
  items: SidebarRoute[];
}

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  admin: 100,
  hr_manager: 80,
  department_manager: 70,
  manager: 60,
  supervisor: 50,
  coordinator: 40,
  hr_analyst: 30,
  auditor: 20,
  employee: 10,
};

/**
 * Menu principal — áreas de trabalho em PT-BR.
 * Módulos que não estão aqui continuam acessíveis pela aba "Módulos" de cada hub
 * e pela página "Todos os módulos" (/modulos).
 */
export const SIDEBAR_ROUTES: SidebarGroup[] = [
  {
    title: "🏠 Início",
    defaultOpen: true,
    items: [
      { label: "Visão geral", path: "/command", icon: Compass, emoji: "📊", badge: "HUB" },
      { label: "Operações em tempo real", path: "/command?tab=operations", icon: Activity, emoji: "⚡" },
      { label: "Painel executivo", path: "/command?tab=executive", icon: BarChart3, emoji: "📈" },
      { label: "NOC 24/7", path: "/command?tab=noc", icon: Eye, emoji: "🖥️" },
      { label: "Segurança (SOC)", path: "/command?tab=soc", icon: Shield, emoji: "🛡️" },
      { label: "Gêmeo digital da frota", path: "/command?tab=digital-twin", icon: Ship, emoji: "🚢" },
      { label: "Copiloto IA", path: "/command?tab=ai-copilot", icon: Brain, emoji: "🧠" },
      { label: "Todos os módulos", path: "/modulos", icon: LayoutGrid, emoji: "🧭" },
    ],
  },
  {
    title: "🚢 Frota & Operações",
    defaultOpen: false,
    items: [
      { label: "Central de operações", path: "/ops", icon: Compass, emoji: "🚀", badge: "HUB" },
      { label: "Operações marítimas", path: "/ops?tab=maritime", icon: Anchor, emoji: "⚓" },
      { label: "Frota", path: "/ops?tab=fleet", icon: Ship, emoji: "🚢" },
      { label: "Viagens e rotas", path: "/ops?tab=voyage", icon: Map, emoji: "🗺️" },
      { label: "Missões", path: "/ops?tab=missions", icon: Target, emoji: "🎯" },
      { label: "Logística", path: "/ops?tab=logistics", icon: Package, emoji: "📦" },
      { label: "Contratos", path: "/ops?tab=contracts", icon: FileText, emoji: "📝" },
      { label: "Operações portuárias", path: "/ops?tab=port-ops", icon: Layers, emoji: "🏗️" },
      { label: "Programação de atracação", path: "/berth-scheduling", icon: Calendar, emoji: "🗓️", status: "new" },
      { label: "Barging / STS", path: "/barging-lightering", icon: Layers, emoji: "🔄", status: "new" },
      { label: "Trading e risco", path: "/ops?tab=trading", icon: DollarSign, emoji: "📉", status: "new" },
      { label: "Fórum e conhecimento", path: "/ops?tab=forum", icon: MessageSquare, emoji: "💡", status: "new" },
    ],
  },
  {
    title: "📡 Rastreamento",
    defaultOpen: false,
    items: [
      { label: "Central de rastreamento", path: "/tracking", icon: Satellite, emoji: "📡", badge: "HUB" },
      { label: "Tempo real", path: "/tracking?tab=realtime", icon: Activity, emoji: "⚡" },
      { label: "Frota via AIS", path: "/tracking?tab=ais", icon: Ship, emoji: "🚢" },
      { label: "Comunicação satelital", path: "/tracking?tab=satcom", icon: Radio, emoji: "📻" },
      { label: "Meteorologia", path: "/tracking?tab=weather", icon: Cloud, emoji: "🌤️", badge: "IA" },
      { label: "Alertas", path: "/tracking?tab=alerts", icon: AlertTriangle, emoji: "🚨" },
    ],
  },
  {
    title: "🔧 Manutenção",
    defaultOpen: false,
    items: [
      { label: "Central de manutenção", path: "/maintenance", icon: Wrench, emoji: "🔧", badge: "HUB" },
      { label: "Manutenção preditiva", path: "/maintenance?tab=predictive", icon: Brain, emoji: "🧠", badge: "ML" },
      { label: "Docagem", path: "/maintenance?tab=drydock", icon: Anchor, emoji: "🔩" },
      { label: "Combustível e ROB", path: "/maintenance?tab=fuel", icon: Fuel, emoji: "⛽" },
      { label: "Gêmeo digital do navio", path: "/maintenance?tab=digital-twin", icon: Cpu, emoji: "🎮", badge: "3D" },
      { label: "Emissões (ESG)", path: "/maintenance?tab=esg", icon: Leaf, emoji: "🌱" },
      { label: "MARPOL e resíduos", path: "/maintenance?tab=waste-marpol", icon: Leaf, emoji: "♻️" },
      { label: "Trim e propulsão", path: "/maintenance?tab=trim-propulsion", icon: Activity, emoji: "⚙️", status: "new" },
    ],
  },
  {
    title: "👥 Tripulação",
    defaultOpen: false,
    items: [
      { label: "Pessoas e tripulação", path: "/workbench?section=people", icon: Users, emoji: "👥", badge: "HUB" },
      { label: "Planejamento de tripulação", path: "/crew-planning", icon: Calendar, emoji: "🗓️" },
      { label: "Rotação e embarque", path: "/crew-rotation", icon: Repeat, emoji: "🔁" },
      { label: "Competências e certificações", path: "/crew-competency", icon: Award, emoji: "🎓" },
      { label: "Viagens da tripulação", path: "/workbench?section=travel", icon: Globe, emoji: "✈️" },
    ],
  },
  {
    title: "🛡️ Compliance",
    defaultOpen: false,
    items: [
      { label: "Central de compliance", path: "/compliance", icon: Shield, emoji: "🛡️", badge: "HUB" },
      { label: "Indicadores (scorecard)", path: "/compliance?tab=scorecard", icon: BarChart3, emoji: "📊" },
      { label: "Agentes de auditoria", path: "/compliance?tab=audit-agents", icon: Bot, emoji: "🤖", badge: "IA" },
      { label: "Certificados", path: "/compliance?tab=certificates", icon: Award, emoji: "🏆" },
      { label: "Matriz e avaliação de riscos", path: "/compliance?tab=risk-matrix", icon: Target, emoji: "🎯" },
      { label: "Incidentes QHSE", path: "/qhse-incidents", icon: ShieldAlert, emoji: "🚨" },
      { label: "Não conformidades e CAPAs", path: "/compliance?tab=ncs-capas", icon: AlertTriangle, emoji: "⚠️" },
      { label: "Regulamentações", path: "/compliance?tab=regulations", icon: BookOpen, emoji: "📖" },
      { label: "Auditorias marítimas", path: "/compliance?tab=audits", icon: ClipboardList, emoji: "📋", badge: "12" },
      { label: "PEOTRAM: preparação de evidências", path: "/inteligencia-peotram", icon: ClipboardList, emoji: "🧾", badge: "IA" },
    ],
  },
  {
    title: "🤖 Inteligência Artificial",
    defaultOpen: false,
    items: [
      { label: "Central de IA", path: "/ai", icon: Brain, emoji: "🧠", badge: "HUB" },
      { label: "Agentes", path: "/ai?tab=agents", icon: Bot, emoji: "🤖" },
      { label: "Chat e voz", path: "/ai?tab=chat-voice", icon: MessageSquare, emoji: "💬" },
      { label: "Operações com enxame de agentes", path: "/ai?tab=swarm", icon: Users, emoji: "🤝" },
      { label: "Automações (workflows)", path: "/ai?tab=workflows", icon: Zap, emoji: "🔄" },
      { label: "Módulos de IA", path: "/ai?tab=modules", icon: Brain, emoji: "🌟" },
      { label: "Análises", path: "/ai?tab=analytics", icon: BarChart3, emoji: "📊" },
    ],
  },
  {
    title: "📚 Gestão & Documentos",
    defaultOpen: false,
    items: [
      { label: "Documentos", path: "/workbench?section=docs", icon: FileText, emoji: "📄", badge: "HUB" },
      { label: "Finanças", path: "/workbench?section=finance", icon: DollarSign, emoji: "💰" },
      { label: "Compras e fornecedores", path: "/workbench?section=procurement", icon: Package, emoji: "🛒" },
      { label: "Conciliação de faturas", path: "/invoice-auto-matching", icon: FileText, emoji: "🔍", status: "new" },
      { label: "Portal do fornecedor", path: "/supplier-portal", icon: Globe, emoji: "🏪", status: "new" },
      { label: "Devolução de materiais", path: "/return-goods", icon: Package, emoji: "📦", status: "new" },
      { label: "Sistema e preferências", path: "/workbench?section=system", icon: Settings, emoji: "⚙️" },
    ],
  },
  {
    title: "🔐 Administração",
    defaultOpen: false,
    requiredRoles: ["admin"],
    items: [
      { label: "Painel administrativo", path: "/admin", icon: Lock, emoji: "🔐" },
      { label: "Perfis e permissões", path: "/admin/roles", icon: Shield, emoji: "🛂" },
      { label: "Acesso aos módulos", path: "/admin/modules", icon: LayoutGrid, emoji: "🧩" },
      { label: "Gestão de clientes (SaaS)", path: "/saas-manager", icon: Building2, emoji: "🏢" },
    ],
  },
];

/**
 * Get all routes flattened for search/validation
 */
export function getAllRoutes(): SidebarRoute[] {
  return SIDEBAR_ROUTES.flatMap(group => group.items);
}

/**
 * Find which group a path belongs to
 */
export function findGroupByPath(path: string): SidebarGroup | undefined {
  return SIDEBAR_ROUTES.find(group => 
    group.items.some(item => {
      const basePath = item.path.split('?')[0];
      const searchPath = path.split('?')[0];
      return basePath === searchPath || item.path === path;
    })
  );
}

/**
 * Get total module count (hubs + absorbed modules)
 */
export function getModuleCount(): number {
  return getAllRoutes().length;
}

/**
 * Get hub count
 */
export function getHubCount(): number {
  return SIDEBAR_ROUTES.length;
}

export default SIDEBAR_ROUTES;
