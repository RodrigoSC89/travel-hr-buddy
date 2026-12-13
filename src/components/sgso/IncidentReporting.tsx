import React, { useState } from "react";
import { logger } from "@/lib/logger";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { IncidentAIClassificationModal } from "@/components/sgso/IncidentAIClassificationModal";
import { IncidentClassification } from "@/lib/ai/classifyIncidentWithAI";
import { useSGSOIncidentsData, SGSOIncident } from "@/hooks/useSGSOData";
import { Loader2 } from "lucide-react";
import {
  Bell,
  AlertTriangle,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  Plus,
  Eye,
  Sparkles,
  Save
} from "lucide-react";

interface Incident {
  id: string;
  number: string;
  type: "accident" | "near_miss" | "environmental" | "security" | "operational" | "other";
  severity: "critical" | "high" | "medium" | "low" | "negligible";
  status: "reported" | "investigating" | "resolved" | "closed";
  title: string;
  date: string;
  vessel?: string;
  reportedBy: string;
}

// ✅ R01: Função para converter SGSOIncident para Incident
function mapSGSOToIncident(sgso: SGSOIncident): Incident {
  const typeMap: Record<string, Incident["type"]> = {
    accident: "accident",
    incident: "other",
    near_miss: "near_miss",
    deviation: "operational"
  };
  const statusMap: Record<string, Incident["status"]> = {
    reported: "reported",
    investigating: "investigating",
    analyzed: "resolved",
    closed: "closed"
  };
  return {
    id: sgso.id,
    number: sgso.number,
    type: typeMap[sgso.type] || "other",
    severity: sgso.severity === "critical" ? "critical" : sgso.severity === "high" ? "high" : sgso.severity === "medium" ? "medium" : "low",
    status: statusMap[sgso.status] || "reported",
    title: sgso.description,
    date: sgso.date,
    vessel: sgso.location,
    reportedBy: "Sistema SGSO"
  };
}

const getSeverityColor = (severity: string) => {
  const colors = {
    critical: "bg-destructive text-destructive-foreground border-destructive",
    high: "bg-warning text-warning-foreground border-warning",
    medium: "bg-warning/80 text-warning-foreground border-warning/80",
    low: "bg-info text-info-foreground border-info",
    negligible: "bg-muted text-muted-foreground border-border"
  };
  return colors[severity as keyof typeof colors] || "bg-muted";
};

const getStatusColor = (status: string) => {
  const colors = {
    reported: "bg-warning/10 text-warning border-warning/30",
    investigating: "bg-info/10 text-info border-info/30",
    resolved: "bg-success/10 text-success border-success/30",
    closed: "bg-secondary text-secondary-foreground border-border"
  };
  return colors[status as keyof typeof colors] || "bg-muted";
};

const getTypeLabel = (type: string) => {
  const labels = {
    accident: "Acidente",
    near_miss: "Quase Acidente",
    environmental: "Ambiental",
    security: "Segurança",
    operational: "Operacional",
    other: "Outro"
  };
  return labels[type as keyof typeof labels] || type;
};

const getStatusLabel = (status: string) => {
  const labels = {
    reported: "Reportado",
    investigating: "Investigando",
    resolved: "Resolvido",
    closed: "Fechado"
  };
  return labels[status as keyof typeof labels] || status;
};

const getSeverityLabel = (severity: string) => {
  const labels = {
    critical: "Crítico",
    high: "Alto",
    medium: "Médio",
    low: "Baixo",
    negligible: "Negligível"
  };
  return labels[severity as keyof typeof labels] || severity;
};

export const IncidentReporting: React.FC = () => {
  // ✅ R01: Dados reais via hook Supabase
  const { data: sgsoIncidents, isLoading } = useSGSOIncidentsData();
  const incidents: Incident[] = (sgsoIncidents || []).map(mapSGSOToIncident);

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchDialog, setShowSearchDialog] = useState(false);
  const [showAIModal, setShowAIModal] = useState(false);
  const [newIncidentDialogOpen, setNewIncidentDialogOpen] = useState(false);
  const [aiClassification, setAIClassification] = useState<IncidentClassification | null>(null);
  const [filterSeverity, setFilterSeverity] = useState({
    critical: true,
    high: true,
    medium: true,
    low: true,
    negligible: true
  });
  const [filterType, setFilterType] = useState({
    accident: true,
    near_miss: true,
    environmental: true,
    security: true,
    operational: true,
    other: true
  });
  const [incidentForm, setIncidentForm] = useState({
    title: "",
    type: "",
    severity: "",
    description: "",
    vessel: "",
    location: "",
    reportedBy: ""
  });
  const { toast } = useToast();

  const criticalCount = incidents.filter((i: Incident) => i.severity === "critical").length;
  const highCount = incidents.filter((i: Incident) => i.severity === "high").length;
  const openCount = incidents.filter((i: Incident) => i.status === "reported" || i.status === "investigating").length;

  const handleSearch = () => {
    setShowSearchDialog(!showSearchDialog);
    toast({
      title: "🔍 Busca de Incidentes",
      description: "Digite o número do incidente, título ou palavra-chave"
    });
  };

  const handleOpenAIClassification = () => {
    setShowAIModal(true);
  };

  const handleClassificationComplete = (classification: IncidentClassification) => {
    setAIClassification(classification);
    toast({
      title: "✨ Classificação aplicada",
      description: `Categoria: ${classification.sgso_category}, Risco: ${classification.sgso_risk_level}`,
    });
    logger.info("AI Classification applied:", classification);
  };

  const handleSubmitIncident = () => {
    if (!incidentForm.title || !incidentForm.type || !incidentForm.severity) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha título, tipo e severidade",
        variant: "destructive"
      });
      return;
    }
    toast({
      title: "✅ Incidente Registrado",
      description: `Incidente "${incidentForm.title}" foi registrado com sucesso.`
    });
    setNewIncidentDialogOpen(false);
    setIncidentForm({ title: "", type: "", severity: "", description: "", vessel: "", location: "", reportedBy: "" });
  };

  const filteredIncidents = incidents.filter((incident: Incident) => {
    const matchesSearch = searchQuery === "" || 
      incident.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (incident.vessel && incident.vessel.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesSeverity = filterSeverity[incident.severity as keyof typeof filterSeverity];
    const matchesType = filterType[incident.type as keyof typeof filterType];
    
    return matchesSearch && matchesSeverity && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-destructive/5 to-destructive/10 border-destructive/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">Críticos</p>
                <p className="text-3xl font-bold text-destructive">{criticalCount}</p>
              </div>
              <AlertTriangle className="h-12 w-12 text-destructive opacity-70" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-warning/5 to-warning/10 border-warning/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-warning">Altos</p>
                <p className="text-3xl font-bold text-warning">{highCount}</p>
              </div>
              <Bell className="h-12 w-12 text-warning opacity-70" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-info/5 to-info/10 border-info/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-info">Abertos</p>
                <p className="text-3xl font-bold text-info">{openCount}</p>
              </div>
              <Clock className="h-12 w-12 text-info opacity-70" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-muted/50 to-muted border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total</p>
                <p className="text-3xl font-bold text-foreground">{incidents.length}</p>
              </div>
              <FileText className="h-12 w-12 text-muted-foreground opacity-70" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <Bell className="h-6 w-6 text-destructive" />
                Gestão de Incidentes de Segurança
              </CardTitle>
              <CardDescription className="mt-2">
                Registro, investigação e acompanhamento de incidentes
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button 
                onClick={handleOpenAIClassification}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Classificar com IA
              </Button>
              <Dialog open={newIncidentDialogOpen} onOpenChange={setNewIncidentDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold">
                    <Plus className="h-4 w-4 mr-2" />
                    Novo Incidente
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Bell className="h-5 w-5 text-destructive" />
                      Registrar Novo Incidente
                    </DialogTitle>
                    <DialogDescription>
                      Preencha os dados do incidente para registro no SGSO
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Título *</Label>
                      <Input
                        placeholder="Descreva brevemente o incidente"
                        value={incidentForm.title}
                        onChange={(e) => setIncidentForm(prev => ({ ...prev, title: e.target.value }))}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Tipo *</Label>
                        <Select value={incidentForm.type} onValueChange={(v) => setIncidentForm(prev => ({ ...prev, type: v }))}>
                          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="accident">Acidente</SelectItem>
                            <SelectItem value="near_miss">Quase Acidente</SelectItem>
                            <SelectItem value="environmental">Ambiental</SelectItem>
                            <SelectItem value="operational">Operacional</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Severidade *</Label>
                        <Select value={incidentForm.severity} onValueChange={(v) => setIncidentForm(prev => ({ ...prev, severity: v }))}>
                          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="critical">Crítico</SelectItem>
                            <SelectItem value="high">Alto</SelectItem>
                            <SelectItem value="medium">Médio</SelectItem>
                            <SelectItem value="low">Baixo</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Embarcação</Label>
                        <Input
                          placeholder="Nome da embarcação"
                          value={incidentForm.vessel}
                          onChange={(e) => setIncidentForm(prev => ({ ...prev, vessel: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Reportado por</Label>
                        <Input
                          placeholder="Nome do responsável"
                          value={incidentForm.reportedBy}
                          onChange={(e) => setIncidentForm(prev => ({ ...prev, reportedBy: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Descrição</Label>
                      <Textarea
                        placeholder="Descreva o incidente em detalhes..."
                        rows={3}
                        value={incidentForm.description}
                        onChange={(e) => setIncidentForm(prev => ({ ...prev, description: e.target.value }))}
                      />
                    </div>
                    <Button className="w-full bg-destructive hover:bg-destructive/90" onClick={handleSubmitIncident}>
                      <Save className="h-4 w-4 mr-2" />
                      Registrar Incidente
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="all" className="space-y-4">
            <div className="flex items-center justify-between">
              <TabsList className="flex overflow-x-auto justify-start md:grid md:grid-cols-5 w-auto">
                <TabsTrigger value="all">Todos ({filteredIncidents.length})</TabsTrigger>
                <TabsTrigger value="open">Abertos ({openCount})</TabsTrigger>
                <TabsTrigger value="critical">Críticos ({criticalCount})</TabsTrigger>
                <TabsTrigger value="investigating">Investigando</TabsTrigger>
                <TabsTrigger value="closed">Fechados</TabsTrigger>
              </TabsList>
              
              <div className="flex gap-2">
                <div className="relative">
                  {showSearchDialog && (
                    <div className="absolute right-0 top-12 z-50 w-80 bg-background border rounded-lg shadow-lg p-4">
                      <Input
                        placeholder="Buscar incidentes..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full"
                      />
                      <p className="text-xs text-muted-foreground mt-2">
                        Busque por número, título ou embarcação
                      </p>
                    </div>
                  )}
                  <Button variant="outline" size="sm" onClick={handleSearch}>
                    <Search className="h-4 w-4 mr-2" />
                    Buscar
                  </Button>
                </div>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Filtrar por Severidade</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem
                      checked={filterSeverity.critical}
                      onCheckedChange={(checked) => 
                        setFilterSeverity(prev => ({ ...prev, critical: !!checked }))
                      }
                    >
                      Crítico
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterSeverity.high}
                      onCheckedChange={(checked) => 
                        setFilterSeverity(prev => ({ ...prev, high: !!checked }))
                      }
                    >
                      Alto
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterSeverity.medium}
                      onCheckedChange={(checked) => 
                        setFilterSeverity(prev => ({ ...prev, medium: !!checked }))
                      }
                    >
                      Médio
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterSeverity.low}
                      onCheckedChange={(checked) => 
                        setFilterSeverity(prev => ({ ...prev, low: !!checked }))
                      }
                    >
                      Baixo
                    </DropdownMenuCheckboxItem>
                    
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>Filtrar por Tipo</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    
                    <DropdownMenuCheckboxItem
                      checked={filterType.accident}
                      onCheckedChange={(checked) => 
                        setFilterType(prev => ({ ...prev, accident: !!checked }))
                      }
                    >
                      Acidente
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterType.near_miss}
                      onCheckedChange={(checked) => 
                        setFilterType(prev => ({ ...prev, near_miss: !!checked }))
                      }
                    >
                      Quase Acidente
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterType.environmental}
                      onCheckedChange={(checked) => 
                        setFilterType(prev => ({ ...prev, environmental: !!checked }))
                      }
                    >
                      Ambiental
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterType.security}
                      onCheckedChange={(checked) => 
                        setFilterType(prev => ({ ...prev, security: !!checked }))
                      }
                    >
                      Segurança
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={filterType.operational}
                      onCheckedChange={(checked) => 
                        setFilterType(prev => ({ ...prev, operational: !!checked }))
                      }
                    >
                      Operacional
                    </DropdownMenuCheckboxItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <TabsContent value="all" className="space-y-3">
              {filteredIncidents.map((incident) => (
                <Card 
                  key={incident.id}
                  className="border-2 hover:shadow-lg transition-all cursor-pointer"
                  onClick={() => setSelectedIncident(incident)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="bg-secondary text-secondary-foreground border-border font-bold">
                            {incident.number}
                          </Badge>
                          <h3 className="font-bold text-lg text-foreground">{incident.title}</h3>
                        </div>
                        
                        <div className="flex gap-3 text-sm text-muted-foreground">
                          <span>📅 {incident.date}</span>
                          {incident.vessel && <span>🚢 {incident.vessel}</span>}
                          <span>👤 {incident.reportedBy}</span>
                        </div>

                        <div className="flex gap-2">
                          <Badge className={getSeverityColor(incident.severity)}>
                            {getSeverityLabel(incident.severity)}
                          </Badge>
                          <Badge className={getStatusColor(incident.status)} variant="outline">
                            {getStatusLabel(incident.status)}
                          </Badge>
                          <Badge variant="outline" className="bg-white">
                            {getTypeLabel(incident.type)}
                          </Badge>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end gap-2">
                        {incident.status === "reported" && (
                          <Badge className="bg-warning text-warning-foreground">
                            <Clock className="h-3 w-3 mr-1" />
                            Aguardando
                          </Badge>
                        )}
                        {incident.status === "investigating" && (
                          <Badge className="bg-info text-info-foreground">
                            <Search className="h-3 w-3 mr-1" />
                            Em Análise
                          </Badge>
                        )}
                        {incident.status === "resolved" && (
                          <Badge className="bg-success text-success-foreground">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Resolvido
                          </Badge>
                        )}
                        <Button variant="outline" size="sm" className="bg-white">
                          <Eye className="h-4 w-4 mr-2" />
                          Ver Detalhes
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>

            {["open", "critical", "investigating", "closed"].map((tab) => (
              <TabsContent key={tab} value={tab} className="space-y-3">
                {filteredIncidents.filter(i => {
                  if (tab === "open") return i.status === "reported" || i.status === "investigating";
                  if (tab === "critical") return i.severity === "critical";
                  if (tab === "investigating") return i.status === "investigating";
                  if (tab === "closed") return i.status === "closed";
                  return true;
                }).map((incident) => (
                  <Card 
                    key={incident.id}
                    className="border-2 hover:shadow-lg transition-all cursor-pointer"
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-3">
                            <Badge variant="outline" className="bg-secondary text-secondary-foreground border-border font-bold">
                              {incident.number}
                            </Badge>
                            <h3 className="font-bold text-lg text-foreground">{incident.title}</h3>
                          </div>
                          
                          <div className="flex gap-2">
                            <Badge className={getSeverityColor(incident.severity)}>
                              {getSeverityLabel(incident.severity)}
                            </Badge>
                            <Badge className={getStatusColor(incident.status)} variant="outline">
                              {getStatusLabel(incident.status)}
                            </Badge>
                          </div>
                        </div>
                        
                        <Button variant="outline" size="sm" className="bg-white">
                          Ver Detalhes
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* AI Classification Modal */}
      <IncidentAIClassificationModal
        open={showAIModal}
        onOpenChange={setShowAIModal}
        onClassificationComplete={handleClassificationComplete}
      />
    </div>
  );
};

export default IncidentReporting;
