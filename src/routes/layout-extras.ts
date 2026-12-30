/**
 * Deferred layout extras, bundled together.
 *
 * AuthenticatedLayout renders all of these on every page but none is needed for the first
 * paint, so they stay lazy. Each used to have its own dynamic import, which became eight
 * separate requests on first load (a round trip each on satellite links). Importing them
 * through this one module gives them a single chunk, still loaded after the first render.
 */
export { PresenceAvatars } from "@/components/ui/PresenceAvatars";
export { HealthStatusBar } from "@/components/ui/HealthStatusBar";
export { ProductOnboardingTour } from "@/components/onboarding/ProductOnboardingTour";
export { OfflineStatusBar } from "@/components/offline/OfflineStatusBar";
export { GlobalAIAssistant } from "@/components/ai/GlobalAIAssistant";
export { InstallPrompt } from "@/components/pwa/InstallPrompt";
export { UpdatePrompt } from "@/components/pwa/UpdatePrompt";
export { KeyboardShortcutsPanel } from "@/components/shared/KeyboardShortcutsPanel";
