/**
 * Smart Evidence Pack Generator
 * Auto-compiles audit-ready document packs from real DB data
 * Supports PSC, MLC, ISM, ISPS, PEO-DP, PEOTRAM frameworks
 */
import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Package, FileText, Download, Loader2, CheckCircle, AlertTriangle,
  Shield, Ship, Users, Clock, Sparkles, FolderArchive, Eye, RefreshCw
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { buildCategoryDocs, type EvidenceDocument, type EvidenceSources } from "./evidence-pack";

interface AuditFramework {
  id: string;
  name: string;
  icon: React.ReactNode;
  categories: string[];
}

const FRAMEWORKS: AuditFramework[] = [
  { id: "psc", name: "PSC Inspection", icon: <Shield className="h-4 w-4" />, categories: ["Certificates", "Crew", "Safety", "Navigation", "MARPOL", "Structural"] },
  { id: "mlc", name: "MLC 2006", icon: <Users className="h-4 w-4" />, categories: ["SEA", "Work/Rest", "Wages", "Repatriation", "Medical", "Accommodation", "Food", "Complaints"] },
  { id: "ism", name: "ISM Code", icon: <FileText className="h-4 w-4" />, categories: ["SMS Manual", "DOC/SMC", "Drills", "NC/CAPA", "Internal Audits", "Management Review"] },
  { id: "isps", name: "ISPS Code", icon: <Shield className="h-4 w-4" />, categories: ["SSP", "SSA", "ISSC", "Drills", "Access Control", "Cybersecurity"] },
  { id: "peodp", name: "PEO-DP (Petrobras)", icon: <Ship className="h-4 w-4" />, categories: ["FMEA", "ASOG", "DP Logbook", "Emergency Drills", "DPO Competence", "Equipment"] },
  { id: "peotram", name: "PEOTRAM", icon: <Ship className="h-4 w-4" />, categories: ["13 Elements", "SAT Chambers", "Divers", "Gas Inventory", "MOC", "NC Actions"] },
];

export function SmartEvidencePackGenerator() {
  const [selectedFramework, setSelectedFramework] = useState<string>("psc");
  const [selectedVessel, setSelectedVessel] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedDocs, setGeneratedDocs] = useState<EvidenceDocument[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<Set<string>>(new Set());

  const framework = FRAMEWORKS.find(f => f.id === selectedFramework)!;

  // Fetch vessels
  const { data: vessels = [] } = useQuery({
    queryKey: ["evidence-vessels"],
    queryFn: async () => {
      const { data } = await supabase.from("vessels").select("id, name").limit(50);
      return data || [];
    },
  });

  // Every source is read for the selected vessel only; a failed read aborts generation.
  const { data: sources, error: sourcesError } = useQuery({
    queryKey: ["evidence-sources", selectedVessel],
    enabled: !!selectedVessel,
    queryFn: async (): Promise<EvidenceSources> => {
      const v = selectedVessel;
      const rows = async (q: PromiseLike<{ data: any[] | null; error: unknown }>) => {
        const { data, error } = await q;
        if (error) throw error;
        return data || [];
      };
      const [
        certificates, crew, crewContracts, medicalRecords, safetyDrills, oilRecordBook,
        garbageRecordBook, bunkerOperations, hullIntegrity, classSurveys, internalAudits,
        nonConformities, workRest, wageRecords, foodInspections, complaints, peodpFmea,
        peodpLogbook, peodpDrills, mocRequests, peotramNCs,
      ] = await Promise.all([
        rows(supabase.from("vessel_certificates").select("id, certificate_name, certificate_type, expiry_date").eq("vessel_id", v).limit(200)),
        rows(supabase.from("crew_members").select("id, full_name, status").eq("vessel_id", v).limit(300)),
        rows(supabase.from("crew_contracts").select("id, crew_member_id, end_date, status").eq("vessel_id", v).limit(500)),
        rows(supabase.from("medical_records").select("id, crew_member_id").eq("vessel_id", v).limit(500)),
        rows(supabase.from("safety_drills").select("id, drill_type, conducted_date, status").eq("vessel_id", v).limit(500)),
        rows(supabase.from("oil_record_book").select("id, entry_date").eq("vessel_id", v).limit(1)),
        rows(supabase.from("garbage_record_book").select("id, entry_date").eq("vessel_id", v).limit(1)),
        rows(supabase.from("bunker_operations").select("id, bdn_number").eq("vessel_id", v).limit(200)),
        rows(supabase.from("hull_integrity_records").select("id, next_inspection_date").eq("vessel_id", v).limit(200)),
        rows(supabase.from("class_surveys").select("id, due_date, status").eq("vessel_id", v).limit(200)),
        rows(supabase.from("internal_audits").select("id, status, completed_date").eq("vessel_id", v).limit(200)),
        rows(supabase.from("non_conformities").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("mlc_work_rest_records").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("mlc_wage_records").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("mlc_food_inspections").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("mlc_complaints").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("peodp_fmea_items").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("peodp_logbook_entries").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("peodp_emergency_drills").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("peotram_moc_requests").select("id").eq("vessel_id", v).limit(1)),
        rows(supabase.from("peotram_non_conformities").select("id").eq("vessel_id", v).limit(1)),
      ]);
      const crewIds = crew.map((c: any) => c.id);
      const crewCertifications = crewIds.length
        ? await rows(supabase.from("crew_certifications").select("id, crew_member_id, expiry_date").in("crew_member_id", crewIds).limit(2000))
        : [];
      return {
        certificates, crew, crewCertifications, crewContracts, medicalRecords, safetyDrills,
        oilRecordBook, garbageRecordBook, bunkerOperations, hullIntegrity, classSurveys,
        internalAudits, nonConformities, workRest, wageRecords, foodInspections, complaints,
        peodpFmea, peodpLogbook, peodpDrills, mocRequests, peotramNCs,
      };
    },
  });

  const generateEvidencePack = useCallback(async () => {
    if (!selectedVessel) {
      toast.error("Selecione uma embarcação");
      return;
    }
    if (!sources) {
      toast.error(sourcesError ? "Não foi possível ler os registros da embarcação" : "Registros da embarcação ainda carregando");
      return;
    }

    setIsGenerating(true);
    setProgress(0);

    try {
      const docs: EvidenceDocument[] = [];
      const totalSteps = framework.categories.length;

      for (let i = 0; i < totalSteps; i++) {
        const category = framework.categories[i];
        setProgress(Math.round(((i + 1) / totalSteps) * 100));

        // Generate documents based on category and real data
        const categoryDocs = buildCategoryDocs(category, sources, Date.now(), framework.id);
        docs.push(...categoryDocs);

        // Small delay for visual feedback
        await new Promise(r => setTimeout(r, 200));
      }

      setGeneratedDocs(docs);
      setSelectedDocs(new Set(docs.filter(d => d.status === "ready").map(d => d.id)));
      
      const readyCount = docs.filter(d => d.status === "ready").length;
      const missingCount = docs.filter(d => d.status === "missing").length;
      const expiredCount = docs.filter(d => d.status === "expired").length;
      const unverifiedCount = docs.filter(d => d.status === "not_verified").length;

      toast.success(`Pacote de evidências compilado!`, {
        description: `${readyCount} prontos, ${missingCount} faltando, ${expiredCount} expirados, ${unverifiedCount} não verificados`,
      });
    } catch (err) {
      toast.error("Erro ao gerar pacote de evidências");
    } finally {
      setIsGenerating(false);
    }
  }, [selectedVessel, framework, sources, sourcesError]);

  const readyDocs = generatedDocs.filter(d => d.status === "ready");
  const missingDocs = generatedDocs.filter(d => d.status === "missing");
  const unverifiedDocs = generatedDocs.filter(d => d.status === "not_verified");
  const expiredDocs = generatedDocs.filter(d => d.status === "expired");
  const readinessScore = generatedDocs.length > 0 
    ? Math.round((readyDocs.length / generatedDocs.length) * 100) 
    : 0;

  const toggleDoc = (docId: string) => {
    setSelectedDocs(prev => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <FolderArchive className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Smart Evidence Pack Generator</h3>
            <p className="text-sm text-muted-foreground">
              Compilação automática de documentos para auditoria com dados reais
            </p>
          </div>
        </div>
        <Badge variant="outline" className="gap-1">
          <Sparkles className="h-3 w-3" />
          AI-Powered
        </Badge>
      </div>

      {/* Configuration */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Framework de Auditoria</label>
              <Select value={selectedFramework} onValueChange={setSelectedFramework}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FRAMEWORKS.map(fw => (
                    <SelectItem key={fw.id} value={fw.id}>
                      <div className="flex items-center gap-2">
                        {fw.icon}
                        <span>{fw.name}</span>
                        <Badge variant="secondary" className="text-xs ml-1">{fw.categories.length} categorias</Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Embarcação</label>
              <Select value={selectedVessel} onValueChange={setSelectedVessel}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {vessels.map((v: any) => (
                    <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button 
                onClick={generateEvidencePack} 
                disabled={isGenerating || !selectedVessel}
                className="w-full gap-2"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Package className="h-4 w-4" />
                )}
                {isGenerating ? "Compilando..." : "Gerar Pacote de Evidências"}
              </Button>
            </div>
          </div>

          {isGenerating && (
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Compilando evidências...</span>
                <span className="font-medium">{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {generatedDocs.length > 0 && (
        <>
          {/* Readiness Score */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className={cn(
              "border-2",
              readinessScore >= 90 ? "border-success/50" :
              readinessScore >= 70 ? "border-warning/50" : "border-destructive/50"
            )}>
              <CardContent className="pt-6 text-center">
                <p className="text-sm text-muted-foreground mb-1">Readiness Score</p>
                <p className={cn(
                  "text-4xl font-bold",
                  readinessScore >= 90 ? "text-success" :
                  readinessScore >= 70 ? "text-warning" : "text-destructive"
                )}>
                  {readinessScore}%
                </p>
                <Progress value={readinessScore} className="mt-2 h-2" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 text-center">
                <CheckCircle className="h-6 w-6 text-success mx-auto mb-1" />
                <p className="text-2xl font-bold text-success">{readyDocs.length}</p>
                <p className="text-sm text-muted-foreground">Prontos</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="h-6 w-6 text-warning mx-auto mb-1" />
                <p className="text-2xl font-bold text-warning">{expiredDocs.length}</p>
                <p className="text-sm text-muted-foreground">Expirados</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 text-center">
                <Clock className="h-6 w-6 text-destructive mx-auto mb-1" />
                <p className="text-2xl font-bold text-destructive">{missingDocs.length}</p>
                <p className="text-sm text-muted-foreground">Faltando</p>
                {unverifiedDocs.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">+ {unverifiedDocs.length} não verificados (sem fonte)</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Document List */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Documentos do Pacote ({generatedDocs.length})
                </CardTitle>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setSelectedDocs(new Set(readyDocs.map(d => d.id)))}>
                    Selecionar Prontos
                  </Button>
                  <Button size="sm" disabled={selectedDocs.size === 0} className="gap-1">
                    <Download className="h-3.5 w-3.5" />
                    Exportar ({selectedDocs.size})
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <div className="space-y-1">
                  {framework.categories.map(cat => {
                    const catDocs = generatedDocs.filter(d => d.category === cat);
                    if (catDocs.length === 0) return null;

                    return (
                      <div key={cat}>
                        <div className="flex items-center gap-2 py-2 px-1">
                          <Badge variant="secondary" className="text-xs">{cat}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {catDocs.filter(d => d.status === "ready").length}/{catDocs.length} prontos
                          </span>
                        </div>
                        {catDocs.map(doc => (
                          <div
                            key={doc.id}
                            className={cn(
                              "flex items-center gap-3 p-2 rounded-lg hover:bg-accent/50 transition-colors",
                              (doc.status === "missing" || doc.status === "not_verified") && "opacity-60",
                              doc.status === "expired" && "border-l-2 border-l-warning"
                            )}
                          >
                            <Checkbox
                              checked={selectedDocs.has(doc.id)}
                              onCheckedChange={() => toggleDoc(doc.id)}
                              disabled={doc.status === "missing" || doc.status === "not_verified"}
                            />
                            <div className={cn(
                              "w-2 h-2 rounded-full shrink-0",
                              doc.status === "ready" ? "bg-success" :
                              doc.status === "expired" ? "bg-warning" :
                              doc.status === "not_verified" ? "bg-muted-foreground" : "bg-destructive"
                            )} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm truncate">{doc.name}</p>
                              <p className="text-xs text-muted-foreground">{doc.note ?? doc.source}</p>
                            </div>
                            <Badge variant="outline" className={cn(
                              "text-xs",
                              doc.status === "ready" ? "text-success border-success/50" :
                              doc.status === "expired" ? "text-warning border-warning/50" :
                              doc.status === "not_verified" ? "text-muted-foreground" :
                              "text-destructive border-destructive/50"
                            )}>
                              {doc.status === "ready" ? "Pronto" :
                               doc.status === "expired" ? "Expirado" :
                               doc.status === "not_verified" ? "Não verificado" : "Faltando"}
                            </Badge>
                          </div>
                        ))}
                        <Separator className="my-1" />
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default SmartEvidencePackGenerator;
