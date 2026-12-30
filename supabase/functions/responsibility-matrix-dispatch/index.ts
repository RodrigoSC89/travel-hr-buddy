import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authorizeRequest } from "../_shared/caller.ts";
import { parseList } from "../_shared/request-policy.ts";
import { validateOutboundUrl } from "../_shared/outbound-url.ts";

// Destinations the dispatcher may call (comma separated host list; default: Zapier hooks).
const DEFAULT_WEBHOOK_HOSTS = ["hooks.zapier.com"];

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Signed-in users or internal calls only.
  const auth = await authorizeRequest(req, { allowInternal: true, headers: corsHeaders });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const action_item = body?.action_item ?? {};
    const assigned_to = body?.assigned_to ?? {};
    const notification_channels: string[] = Array.isArray(body?.notification_channels) ? body.notification_channels : [];

    // The configured webhook wins; a URL from the request is used only when its host is
    // on the list of permitted destinations.
    const permittedHosts = parseList(Deno.env.get("OUTBOUND_WEBHOOK_HOSTS"));
    const candidate = Deno.env.get("ACTION_WEBHOOK_URL") || body?.webhook_url;
    const checked = candidate
      ? validateOutboundUrl(candidate, permittedHosts.length ? permittedHosts : DEFAULT_WEBHOOK_HOSTS)
      : null;
    const webhook_url = checked && checked.ok ? checked.url.toString() : null;

    const notifications_sent: string[] = [];
    const errors: string[] = [];

    // Enviar via Zapier webhook (para SMS/WhatsApp via Twilio, Email, etc)
    if (checked && !checked.ok && notification_channels.includes("zapier")) {
      errors.push(`Webhook not permitted (${checked.reason})`);
    }
    if (webhook_url && notification_channels.includes("zapier")) {
      try {
        const response = await fetch(webhook_url, {
          method: "POST",
          redirect: "manual",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action_type: "new_action_item",
            action_id: action_item.id,
            title: action_item.title,
            description: action_item.description,
            priority: action_item.priority,
            due_date: action_item.due_date,
            assigned_to_name: assigned_to.name,
            assigned_to_email: assigned_to.email,
            assigned_to_phone: assigned_to.phone,
            vessel_name: action_item.vessel_name,
            source_module: action_item.source_module,
            action_url: `https://nautilus.app/actions/${action_item.id}`,
            timestamp: new Date().toISOString()
          })
        });
        
        if (response.ok) {
          notifications_sent.push("zapier");
          console.log("Zapier webhook triggered for action:", action_item.id);
        } else {
          errors.push("Zapier webhook failed");
        }
      } catch (error: unknown) {
        errors.push(`Zapier error: ${error instanceof Error ? error.message : "Unknown error"}`);
      }
    }

    // Notificação in-app (simular - em produção seria via Supabase realtime)
    if (notification_channels.includes("in_app")) {
      notifications_sent.push("in_app");
      console.log("In-app notification queued for:", assigned_to.name);
    }

    // Log da ação criada
    console.log("Action item dispatched:", {
      id: action_item.id,
      title: action_item.title,
      assigned_to: assigned_to.name,
      channels: notifications_sent
    });

    return new Response(JSON.stringify({
      success: true,
      action_id: action_item.id,
      notifications_sent,
      errors: errors.length > 0 ? errors : null,
      dispatched_at: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Error in responsibility-matrix-dispatch:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
