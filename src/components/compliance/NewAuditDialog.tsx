import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { publishEvent } from "@/lib/events/event-bus";
import {
  AUDIT_EVIDENCE_ACCEPT,
  AUDIT_TYPE_OPTIONS,
  auditResultMessage,
  buildAuditInsert,
  evidencePath,
  validateEvidenceFile,
} from "./new-audit";

const NATIVE_SELECT =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

interface NewAuditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Registers an internal audit and uploads its evidence files. */
export function NewAuditDialog({ open, onOpenChange }: NewAuditDialogProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ audit_type: "internal", vessel_id: "" });
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: vessels = [] } = useQuery({
    queryKey: ["new-audit-vessels"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("vessels").select("id, name").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const reset = () => {
    setForm({ audit_type: "internal", vessel_id: "" });
    setFiles([]);
  };

  const handleSubmit = async () => {
    if (!form.audit_type) {
      toast.error("Tipo de auditoria obrigatório");
      return;
    }
    const invalid = files.map((f) => ({ f, err: validateEvidenceFile(f) })).filter((x) => x.err);
    if (invalid.length) {
      toast.error(`${invalid[0].f.name}: ${invalid[0].err}`);
      return;
    }
    setSaving(true);
    try {
      const now = new Date();
      const insert = buildAuditInsert(form, now);
      const { data: audit, error } = await supabase.from("internal_audits").insert(insert).select("id").single();
      if (error || !audit) {
        toast.error("Erro ao registrar auditoria: " + (error?.message ?? "sem resposta"));
        return;
      }

      const { data: auth } = await supabase.auth.getUser();
      let attached = 0;
      const failed: string[] = [];
      for (const file of files) {
        const path = evidencePath(audit.id, file.name, new Date());
        const { error: upErr } = await supabase.storage.from("audit-evidence").upload(path, file, { contentType: file.type });
        if (upErr) {
          failed.push(file.name);
          continue;
        }
        const { error: rowErr } = await supabase.from("audit_evidence").insert({
          audit_id: audit.id,
          file_name: file.name,
          file_path: path,
          file_type: file.type,
          file_size: file.size,
          uploaded_by: auth.user?.id ?? null,
        });
        if (rowErr) failed.push(file.name);
        else attached += 1;
      }

      const msg = auditResultMessage(insert.audit_number, attached, failed);
      toast.success(msg.success, { description: msg.description });
      if (msg.warning) toast.warning(msg.warning);
      publishEvent({
        type: "compliance.audit.created",
        payload: { audit_id: audit.id, audit_number: insert.audit_number, audit_type: insert.audit_type, vessel_id: insert.vessel_id },
        sourceEntityType: "audit",
        sourceEntityId: audit.id,
      });
      queryClient.invalidateQueries({ queryKey: ["compliance-audits-hub"] });
      queryClient.invalidateQueries({ queryKey: ["compliance"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      reset();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova Auditoria</DialogTitle>
          <DialogDescription>Registra a auditoria e anexa as evidências (PDF ou imagem).</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-audit-type">Tipo de auditoria *</Label>
            <select
              id="new-audit-type"
              className={NATIVE_SELECT}
              value={form.audit_type}
              onChange={(e) => setForm((p) => ({ ...p, audit_type: e.target.value }))}
            >
              {AUDIT_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-audit-vessel">Embarcação</Label>
            <select
              id="new-audit-vessel"
              className={NATIVE_SELECT}
              value={form.vessel_id}
              onChange={(e) => setForm((p) => ({ ...p, vessel_id: e.target.value }))}
            >
              <option value="">Sem embarcação (auditoria de escritório)</option>
              {vessels.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-audit-evidence">Evidências</Label>
            <input
              id="new-audit-evidence"
              type="file"
              multiple
              accept={AUDIT_EVIDENCE_ACCEPT}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length > 0 && (
              <p className="text-xs text-muted-foreground">{files.length} arquivo(s) selecionado(s)</p>
            )}
          </div>
          <Button className="w-full" onClick={handleSubmit} disabled={saving}>
            {saving ? "Registrando..." : "Registrar auditoria"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
