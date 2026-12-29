/**
 * Evidence-pack item status from the selected vessel's real records.
 *
 * - ready: the record that evidences the item exists (and, where the record carries a
 *   validity date, it is not past it);
 * - expired: records exist but every one is past its validity / due date;
 * - missing: the source table is mapped and holds nothing for the vessel;
 * - not_verified: no table in the production schema evidences the item, or an empty
 *   register cannot tell "nothing happened" from "nothing recorded" (NCs, complaints,
 *   MOC). Never counted as ready.
 *
 * No threshold is invented: windows come from the item itself ("Last 3 months") or from
 * rules already used elsewhere (internal audit within 12 months, as in proactive-monitor).
 */

export type EvidenceStatus = "ready" | "missing" | "expired" | "not_verified";

export interface EvidenceDocument {
  id: string;
  name: string;
  category: string;
  source: string;
  status: EvidenceStatus | "generating";
  note?: string;
  lastUpdated?: string;
  expiryDate?: string;
}

type Row = Record<string, any>;

export interface EvidenceSources {
  certificates: Row[]; // vessel_certificates
  crew: Row[]; // crew_members of the vessel
  crewCertifications: Row[]; // crew_certifications of that crew
  crewContracts: Row[]; // crew_contracts
  medicalRecords: Row[]; // medical_records
  safetyDrills: Row[]; // safety_drills
  oilRecordBook: Row[];
  garbageRecordBook: Row[];
  bunkerOperations: Row[];
  hullIntegrity: Row[]; // hull_integrity_records
  classSurveys: Row[];
  internalAudits: Row[];
  nonConformities: Row[];
  workRest: Row[]; // mlc_work_rest_records
  wageRecords: Row[]; // mlc_wage_records
  foodInspections: Row[]; // mlc_food_inspections
  complaints: Row[]; // mlc_complaints
  peodpFmea: Row[];
  peodpLogbook: Row[];
  peodpDrills: Row[];
  mocRequests: Row[]; // peotram_moc_requests
  peotramNCs: Row[]; // peotram_non_conformities
}

const NO_SOURCE = "Sem fonte de dados no sistema para este item";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const time = (v: unknown) => (typeof v === "string" && v ? new Date(v).getTime() : NaN);

function presence(rows: Row[]): EvidenceStatus {
  return rows.length > 0 ? "ready" : "missing";
}
/** Registers that can legitimately be empty. */
function register(rows: Row[]): EvidenceStatus {
  return rows.length > 0 ? "ready" : "not_verified";
}
/** Rows with a validity date: ready if any is still valid (or undated), expired if all lapsed. */
function validity(rows: Row[], field: string, now: number): EvidenceStatus {
  if (rows.length === 0) return "missing";
  return rows.some((r) => !r[field] || time(r[field]) >= now) ? "ready" : "expired";
}
function withinMonths(rows: Row[], field: string, months: number, now: number): EvidenceStatus {
  if (rows.length === 0) return "missing";
  const from = new Date(now);
  from.setMonth(from.getMonth() - months);
  return rows.some((r) => time(r[field]) >= from.getTime()) ? "ready" : "expired";
}
function certificateMatch(certs: Row[], keywords: string[], now: number): EvidenceStatus {
  const matches = certs.filter((c) => {
    const text = `${c.certificate_type ?? ""} ${c.certificate_name ?? ""}`.toLowerCase();
    return keywords.some((k) => text.includes(k));
  });
  return validity(matches, "expiry_date", now);
}
/** Every crew member of the vessel has at least one row. */
function everyCrew(crew: Row[], rows: Row[], valid: (r: Row) => boolean = () => true): EvidenceStatus {
  if (crew.length === 0) return "missing";
  const covered = new Set(rows.filter(valid).map((r) => r.crew_member_id));
  return crew.every((c) => covered.has(c.id)) ? "ready" : "missing";
}
function crewCertMatrix(crew: Row[], certs: Row[], now: number): EvidenceStatus {
  if (crew.length === 0 || certs.length === 0) return "missing";
  return certs.some((c) => c.expiry_date && time(c.expiry_date) < now) ? "expired" : "ready";
}

const doc = (category: string, name: string, source: string, status: EvidenceStatus): EvidenceDocument => ({
  id: `${slug(category)}-${slug(name)}`,
  name,
  category,
  source,
  status,
  ...(status === "not_verified" ? { note: source === "—" ? NO_SOURCE : "Registro vazio: não distingue ausência de ocorrência de falta de registro" } : {}),
});
const unmapped = (category: string, name: string) => doc(category, name, "—", "not_verified");

export function buildCategoryDocs(
  category: string,
  s: EvidenceSources,
  now = Date.now(),
  frameworkId?: string,
): EvidenceDocument[] {
  const contractValid = (r: Row) => !r.end_date || time(r.end_date) >= now;
  const c = category;

  switch (category) {
    case "Certificates":
      return [
        doc(c, "Certificate of Registry", "vessel_certificates", certificateMatch(s.certificates, ["registry", "registro"], now)),
        doc(c, "Class Certificate", "vessel_certificates", certificateMatch(s.certificates, ["class", "classe"], now)),
        doc(c, "Safety Management Certificate (SMC)", "vessel_certificates", certificateMatch(s.certificates, ["smc", "safety management"], now)),
        doc(c, "ISSC", "vessel_certificates", certificateMatch(s.certificates, ["issc", "ship security"], now)),
        doc(c, "International Load Line Certificate", "vessel_certificates", certificateMatch(s.certificates, ["load line", "loadline", "borda livre"], now)),
        doc(c, "International Tonnage Certificate", "vessel_certificates", certificateMatch(s.certificates, ["tonnage", "arqueação"], now)),
      ];
    case "Crew":
      return [
        doc(c, "Crew List (IMO FAL 5)", "crew_members", presence(s.crew)),
        doc(c, "STCW Certificates Matrix", "crew_certifications", crewCertMatrix(s.crew, s.crewCertifications, now)),
        doc(c, "Medical Records", "medical_records", everyCrew(s.crew, s.medicalRecords)),
        doc(c, "Seafarer Employment Agreements", "crew_contracts", everyCrew(s.crew, s.crewContracts, contractValid)),
      ];
    case "Safety":
      return [
        unmapped(c, "Fire Safety Plan"),
        doc(c, "Drill Records (Last 3 months)", "safety_drills", withinMonths(s.safetyDrills, "conducted_date", 3, now)),
        unmapped(c, "LSA Equipment Certificates"),
        unmapped(c, "FFA Equipment Records"),
      ];
    case "Navigation":
      return [
        unmapped(c, "Updated Nautical Charts"),
        unmapped(c, "Nautical Publications (NTM Updated)"),
        unmapped(c, "Navigation Equipment Test Records"),
      ];
    case "MARPOL":
      return [
        doc(c, "Oil Record Book", "oil_record_book", presence(s.oilRecordBook)),
        doc(c, "Garbage Record Book", "garbage_record_book", presence(s.garbageRecordBook)),
        doc(c, "Bunker Delivery Notes", "bunker_operations", presence(s.bunkerOperations.filter((b) => b.bdn_number))),
        unmapped(c, "SOPEP Plan"),
      ];
    case "Structural":
      return [
        doc(c, "Hull Integrity / Thickness Records", "hull_integrity_records", validity(s.hullIntegrity, "next_inspection_date", now)),
        doc(c, "Class Survey Status", "class_surveys", validity(s.classSurveys, "due_date", now)),
      ];
    // MLC 2006
    case "SEA":
      return [doc(c, "Seafarer Employment Agreements", "crew_contracts", everyCrew(s.crew, s.crewContracts, contractValid))];
    case "Work/Rest":
      return [doc(c, "Hours of Work/Rest Records", "mlc_work_rest_records", presence(s.workRest))];
    case "Wages":
      return [doc(c, "Wage Records", "mlc_wage_records", presence(s.wageRecords))];
    case "Medical":
      return [doc(c, "Medical Records", "medical_records", everyCrew(s.crew, s.medicalRecords))];
    case "Food":
      return [doc(c, "Food & Catering Inspections", "mlc_food_inspections", presence(s.foodInspections))];
    case "Complaints":
      return [doc(c, "Onboard Complaint Register", "mlc_complaints", register(s.complaints))];
    // ISM
    case "DOC/SMC":
      return [
        doc(c, "Document of Compliance (DOC)", "vessel_certificates", certificateMatch(s.certificates, ["document of compliance", "doc "], now)),
        doc(c, "Safety Management Certificate (SMC)", "vessel_certificates", certificateMatch(s.certificates, ["smc", "safety management"], now)),
      ];
    case "Drills": {
      // ISPS asks for security drills; ISM for the onboard drill programme.
      const drills = frameworkId === "isps"
        ? s.safetyDrills.filter((d) => /secur|proteç|isps/i.test(String(d.drill_type ?? "")))
        : s.safetyDrills;
      return [doc(c, frameworkId === "isps" ? "Security Drill Records (Last 3 months)" : "Drill Records (Last 3 months)", "safety_drills", withinMonths(drills, "conducted_date", 3, now))];
    }
    case "NC/CAPA":
      return [doc(c, "Non-Conformity / CAPA Register", "non_conformities", register(s.nonConformities))];
    case "Internal Audits": {
      const completed = s.internalAudits.filter((a) => (a.status === "completed" || a.status === "closed") && a.completed_date);
      return [doc(c, "Internal Audit (last 12 months)", "internal_audits", withinMonths(completed, "completed_date", 12, now))];
    }
    // ISPS
    case "ISSC":
      return [doc(c, "ISSC", "vessel_certificates", certificateMatch(s.certificates, ["issc", "ship security"], now))];
    // PEO-DP
    case "FMEA":
      return [doc(c, "DP FMEA", "peodp_fmea_items", presence(s.peodpFmea))];
    case "DP Logbook":
      return [doc(c, "DP Logbook", "peodp_logbook_entries", presence(s.peodpLogbook))];
    case "Emergency Drills":
      return [doc(c, "DP Emergency Drills", "peodp_emergency_drills", presence(s.peodpDrills))];
    // PEOTRAM
    case "MOC":
      return [doc(c, "Management of Change Register", "peotram_moc_requests", register(s.mocRequests))];
    case "NC Actions":
      return [doc(c, "PEOTRAM Non-Conformity Actions", "peotram_non_conformities", register(s.peotramNCs))];
    default:
      // SMS Manual, Management Review, Repatriation, Accommodation, SSP, SSA, Access
      // Control, Cybersecurity, ASOG, DPO Competence, Equipment, 13 Elements, SAT
      // Chambers, Divers, Gas Inventory: no table in the production schema evidences them.
      return [unmapped(c, `${category} — evidência documental`)];
  }
}
