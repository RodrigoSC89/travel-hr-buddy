/**
 * PATCH 900 - Proactive Compliance Monitor
 * Real-time monitoring system for ISM, MLC, STCW compliance
 * Generates imminent failure alerts based on operation rules
 */

import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export type ComplianceStandard = 'ISM' | 'MLC' | 'STCW' | 'MARPOL' | 'PSC' | 'ISPS';
export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

export interface ComplianceGap {
  id: string;
  standard: ComplianceStandard;
  category: string;
  description: string;
  severity: AlertSeverity;
  daysUntilExpiry?: number;
  affectedEntity: string;
  entityType: 'crew' | 'vessel' | 'document' | 'certificate' | 'equipment';
  recommendation: string;
  regulatoryReference: string;
  detectedAt: string;
}

export interface ComplianceAlert {
  id: string;
  standard: ComplianceStandard;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  description: string;
  affectedItems: string[];
  recommendation: string;
  dueDate?: string;
  createdAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export type ComplianceStatus = 'compliant' | 'warning' | 'non_compliant' | 'not_verified';

export interface ComplianceModuleStatus {
  module: ComplianceStandard;
  /** null when the module could not be verified from real records. */
  score: number | null;
  status: ComplianceStatus;
  /** Checks that were not performed, and why. Shown to the user, never hidden. */
  notVerified: string[];
  gaps: ComplianceGap[];
  alerts: ComplianceAlert[];
  lastChecked: string;
}

export interface ComplianceMonitorResult {
  /** Average of the verified modules only; null when none could be verified. */
  overallScore: number | null;
  overallStatus: ComplianceStatus;
  modules: ComplianceModuleStatus[];
  criticalAlerts: ComplianceAlert[];
  upcomingExpirations: ComplianceGap[];
  lastUpdated: string;
}

// STCW Certificate Types and Requirements
const STCW_CERTIFICATE_REQUIREMENTS: Record<string, { validityYears: number; warningDays: number }> = {
  'GMDSS': { validityYears: 5, warningDays: 90 },
  'SOLAS': { validityYears: 5, warningDays: 90 },
  'STCW': { validityYears: 5, warningDays: 90 },
  'Medical': { validityYears: 2, warningDays: 60 },
  'ARPA': { validityYears: 5, warningDays: 90 },
  'ECDIS': { validityYears: 5, warningDays: 90 },
  'Survival Craft': { validityYears: 5, warningDays: 90 },
  'Fire Prevention': { validityYears: 5, warningDays: 90 },
  'Basic Safety Training': { validityYears: 5, warningDays: 90 },
};

// MLC Requirements
const MLC_REQUIREMENTS = {
  maxWorkHoursPerDay: 14,
  minRestHoursPerDay: 10,
  maxWorkHoursPerWeek: 72,
  minAnnualLeaveDays: 30,
  medicalCertValidityYears: 2,
};

// ISM Requirements
const ISM_REQUIREMENTS = {
  auditIntervalMonths: 12,
  drillFrequencyMonths: 3,
  maintenanceReviewMonths: 6,
  documentReviewMonths: 12,
};

/**
 * Check STCW compliance for crew certificates
 */
async function checkSTCWCompliance(): Promise<ComplianceModuleStatus> {
  const gaps: ComplianceGap[] = [];
  const alerts: ComplianceAlert[] = [];
  const now = new Date();
  let verified = false;

  try {
    // Real certificates only (crew_certifications + crew_members). Nothing is simulated:
    // an inspection package must never list gaps for people who do not exist.
    const { data: certRows, error: certError } = await supabase
      .from('crew_certifications')
      .select('id, crew_member_id, certification_name, certification_type, expiry_date, crew_members!crew_certifications_crew_member_id_fkey(full_name)')
      .not('expiry_date', 'is', null);
    if (certError) throw certError;
    // No certificate on record is not evidence of compliance.
    verified = (certRows?.length ?? 0) > 0;

    const certificates = (certRows || []).map((row) => {
      const crew = row.crew_members as { full_name: string | null } | null;
      return {
        crewId: row.crew_member_id || row.id,
        crewName: crew?.full_name || 'Tripulante sem nome',
        certType: row.certification_type || row.certification_name || 'Certificado',
        expiryDate: new Date(row.expiry_date as string),
      };
    });

    for (const cert of certificates) {
      const daysUntilExpiry = Math.ceil((cert.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const requirement = STCW_CERTIFICATE_REQUIREMENTS[cert.certType] || { warningDays: 90 };

      if (daysUntilExpiry <= 0) {
        // Expired - Critical
        gaps.push({
          id: `stcw-${cert.crewId}-${cert.certType}`,
          standard: 'STCW',
          category: 'Certificate Expiration',
          description: `${cert.certType} certificate for ${cert.crewName} has EXPIRED`,
          severity: 'critical',
          daysUntilExpiry,
          affectedEntity: cert.crewName,
          entityType: 'certificate',
          recommendation: 'Immediately arrange certificate renewal. Crew member may not serve until renewed.',
          regulatoryReference: 'STCW Convention Section A-I/11',
          detectedAt: now.toISOString(),
        });

        alerts.push({
          id: `alert-stcw-${cert.crewId}-${cert.certType}`,
          standard: 'STCW',
          severity: 'critical',
          status: 'active',
          title: `Certificado ${cert.certType} Expirado`,
          description: `O certificado ${cert.certType} de ${cert.crewName} expirou há ${Math.abs(daysUntilExpiry)} dias`,
          affectedItems: [cert.crewName],
          recommendation: 'Providenciar renovação imediata. Tripulante impedido de operar.',
          dueDate: now.toISOString(),
          createdAt: now.toISOString(),
        });
      } else if (daysUntilExpiry <= requirement.warningDays) {
        // Expiring soon - Warning
        const severity: AlertSeverity = daysUntilExpiry <= 30 ? 'high' : 'medium';
        
        gaps.push({
          id: `stcw-${cert.crewId}-${cert.certType}`,
          standard: 'STCW',
          category: 'Certificate Expiration',
          description: `${cert.certType} certificate for ${cert.crewName} expires in ${daysUntilExpiry} days`,
          severity,
          daysUntilExpiry,
          affectedEntity: cert.crewName,
          entityType: 'certificate',
          recommendation: `Schedule certificate renewal within ${Math.min(daysUntilExpiry - 7, 30)} days`,
          regulatoryReference: 'STCW Convention Section A-I/11',
          detectedAt: now.toISOString(),
        });

        if (severity === 'high') {
          alerts.push({
            id: `alert-stcw-${cert.crewId}-${cert.certType}`,
            standard: 'STCW',
            severity,
            status: 'active',
            title: `Certificado ${cert.certType} Expirando`,
            description: `O certificado ${cert.certType} de ${cert.crewName} expira em ${daysUntilExpiry} dias`,
            affectedItems: [cert.crewName],
            recommendation: 'Agendar renovação urgente do certificado.',
            dueDate: cert.expiryDate.toISOString(),
            createdAt: now.toISOString(),
          });
        }
      }
    }
  } catch (error) {
    logger.error('Error checking STCW compliance', { error });
  }

  return finalizeModule('STCW', gaps, alerts, now, verified
    ? []
    : ['Nenhum certificado de tripulação com validade pôde ser lido (crew_certifications).']);
}

/**
 * Score a module from its gaps, or mark it "not verified" when no real record backed it.
 * A module is never reported compliant because a query failed or a source is missing.
 */
function finalizeModule(
  module: ComplianceStandard,
  gaps: ComplianceGap[],
  alerts: ComplianceAlert[],
  now: Date,
  notVerified: string[],
  verified = notVerified.length === 0,
): ComplianceModuleStatus {
  if (!verified) {
    return { module, score: null, status: 'not_verified', notVerified, gaps, alerts, lastChecked: now.toISOString() };
  }
  const criticalCount = gaps.filter(g => g.severity === 'critical').length;
  const highCount = gaps.filter(g => g.severity === 'high').length;
  const score = Math.max(0, 100 - (criticalCount * 25) - (highCount * 10));
  return {
    module,
    score,
    status: score >= 90 ? 'compliant' : score >= 70 ? 'warning' : 'non_compliant',
    notVerified,
    gaps,
    alerts,
    lastChecked: now.toISOString(),
  };
}

/**
 * MLC compliance. No work/rest-hour or medical-certificate source is wired to this
 * monitor yet, so the module is reported as not verified instead of inventing violations.
 */
async function checkMLCCompliance(): Promise<ComplianceModuleStatus> {
  return finalizeModule('MLC', [], [], new Date(), [
    `Horas de trabalho/descanso (máx. ${MLC_REQUIREMENTS.maxWorkHoursPerDay}h/dia): sem fonte de registros ligada a este monitor.`,
    'Certificados médicos: sem fonte de registros ligada a este monitor.',
  ]);
}

/**
 * ISM compliance from the latest completed internal audit (internal_audits).
 * Drill and SMS document-review schedules have no source here and are listed as not verified.
 */
async function checkISMCompliance(): Promise<ComplianceModuleStatus> {
  const gaps: ComplianceGap[] = [];
  const alerts: ComplianceAlert[] = [];
  const now = new Date();
  const notChecked = [
    `Exercícios de emergência (a cada ${ISM_REQUIREMENTS.drillFrequencyMonths} meses): sem fonte de registros ligada a este monitor.`,
    'Revisão anual de documentos do SGS: sem fonte de registros ligada a este monitor.',
  ];

  const { data, error } = await supabase
    .from('internal_audits')
    .select('completed_date')
    .not('completed_date', 'is', null)
    .order('completed_date', { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0 || !data[0].completed_date) {
    if (error) logger.error('Error checking ISM compliance', { error });
    return finalizeModule('ISM', gaps, alerts, now, [
      error
        ? 'Auditorias internas não puderam ser lidas (internal_audits).'
        : 'Nenhuma auditoria interna concluída registrada (internal_audits).',
      ...notChecked,
    ]);
  }

  const lastAuditDate = new Date(data[0].completed_date);
  const nextAuditDue = new Date(lastAuditDate);
  nextAuditDue.setMonth(nextAuditDue.getMonth() + ISM_REQUIREMENTS.auditIntervalMonths);
  const daysUntilAudit = Math.ceil((nextAuditDue.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (daysUntilAudit <= 60) {
    gaps.push({
      id: 'ism-audit-due',
      standard: 'ISM',
      category: 'Internal Audit',
      description: daysUntilAudit < 0
        ? `Internal ISM audit overdue by ${Math.abs(daysUntilAudit)} days`
        : `Internal ISM audit due in ${daysUntilAudit} days`,
      severity: daysUntilAudit < 0 ? 'critical' : daysUntilAudit <= 30 ? 'high' : 'medium',
      daysUntilExpiry: daysUntilAudit,
      affectedEntity: 'Safety Management System',
      entityType: 'document',
      recommendation: 'Schedule and prepare for internal ISM audit',
      regulatoryReference: 'ISM Code Section 12.1',
      detectedAt: now.toISOString(),
    });
    if (daysUntilAudit <= 30) {
      alerts.push({
        id: 'alert-ism-audit',
        standard: 'ISM',
        severity: daysUntilAudit < 0 ? 'critical' : 'high',
        status: 'active',
        title: 'Auditoria ISM Pendente',
        description: daysUntilAudit < 0
          ? `Auditoria interna ISM vencida há ${Math.abs(daysUntilAudit)} dias`
          : `Auditoria interna ISM deve ser realizada em ${daysUntilAudit} dias`,
        affectedItems: ['Sistema de Gestão de Segurança'],
        recommendation: 'Agendar auditoria interna.',
        dueDate: nextAuditDue.toISOString(),
        createdAt: now.toISOString(),
      });
    }
  }

  // The audit check ran on real data; the unchecked parts stay visible as notes.
  return finalizeModule('ISM', gaps, alerts, now, notChecked, true);
}

/**
 * Run full compliance monitoring
 */
export async function runProactiveComplianceMonitor(): Promise<ComplianceMonitorResult> {
  logger.info('🔍 Running proactive compliance monitor...');

  const [stcwStatus, mlcStatus, ismStatus] = await Promise.all([
    checkSTCWCompliance(),
    checkMLCCompliance(),
    checkISMCompliance(),
  ]);

  const modules = [stcwStatus, mlcStatus, ismStatus];

  // Overall score from verified modules only
  const verifiedScores = modules.map(m => m.score).filter((v): v is number => v !== null);
  const overallScore = verifiedScores.length > 0
    ? Math.round(verifiedScores.reduce((sum, v) => sum + v, 0) / verifiedScores.length)
    : null;

  // Collect all critical alerts
  const criticalAlerts = modules
    .flatMap(m => m.alerts)
    .filter(a => a.severity === 'critical' || a.severity === 'high')
    .sort((a, b) => {
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });

  // Collect upcoming expirations
  const upcomingExpirations = modules
    .flatMap(m => m.gaps)
    .filter(g => g.daysUntilExpiry !== undefined && g.daysUntilExpiry > 0)
    .sort((a, b) => (a.daysUntilExpiry || 999) - (b.daysUntilExpiry || 999));

  const result: ComplianceMonitorResult = {
    overallScore,
    overallStatus: overallScore === null ? 'not_verified'
      : overallScore >= 90 ? 'compliant' : overallScore >= 70 ? 'warning' : 'non_compliant',
    modules,
    criticalAlerts,
    upcomingExpirations,
    lastUpdated: new Date().toISOString(),
  };

  logger.info('✅ Compliance monitor complete', {
    overallScore,
    criticalAlerts: criticalAlerts.length,
    upcomingExpirations: upcomingExpirations.length,
  });

  return result;
}

/**
 * Get compliance status for a specific module
 */
export async function getModuleComplianceStatus(
  module: ComplianceStandard
): Promise<ComplianceModuleStatus | null> {
  switch (module) {
    case 'STCW':
      return checkSTCWCompliance();
    case 'MLC':
      return checkMLCCompliance();
    case 'ISM':
      return checkISMCompliance();
    default:
      return null;
  }
}
