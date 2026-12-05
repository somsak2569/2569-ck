import React, { useState } from 'react';
import { PatientScreening, User, RiskLevel, StressLevel, ScreeningGroupType } from '../types';
import { CHIANG_KLANG_TAMBONS } from '../data/chiangklangData';
import { getRiskColorBadge, STRESS_LEVEL_OPTIONS, getOASRiskBadge, OAS_CATEGORIES } from '../utils/assessment';
import { exportPatientDataToExcel } from '../utils/excelExport';
import { OverallComparisonCharts } from './AssessmentComparisonCharts';
import { 
  Users, 
  AlertOctagon, 
  AlertTriangle, 
  CheckCircle2, 
  FileSpreadsheet, 
  PhoneCall, 
  PlusCircle, 
  Filter, 
  MapPin, 
  TrendingUp, 
  Activity, 
  Heart,
  ChevronRight,
  ShieldCheck,
  Building2,
  Eye,
  Smile,
  ShieldAlert,
  Flame,
  Zap,
  BarChart3,
  Megaphone,
  Hammer,
  UserX,
  Database,
  Download,
  Loader2
} from 'lucide-react';

interface DashboardViewProps {
  currentUser: User;
  patients: PatientScreening[];
  onStartScreening: () => void;
  onViewPatient: (patient: PatientScreening) => void;
  onViewPatientCompare?: (patient: PatientScreening) => void;
  onViewPatientList: () => void;
  onBackupDatabase?: () => void;
  isBackingUpDb?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser,
  patients,
  onStartScreening,
  onViewPatient,
  onViewPatientCompare,
  onViewPatientList,
  onBackupDatabase,
  isBackingUpDb = false,
}) => {
  const [selectedTambonFilter, setSelectedTambonFilter] = useState<string>('ทั้งหมด');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<'ALL' | ScreeningGroupType>('ALL');

  // Filter patients based on Tambon selection first (for group breakdown cards)
  const tambonFilteredPatients = patients.filter((p) => {
    if (selectedTambonFilter === 'ทั้งหมด') return true;
    return p.tambon === selectedTambonFilter;
  });

  // Group counts from Section 1 checkboxes
  const depressionSuicidePatients = tambonFilteredPatients.filter(
    (p) => p.screeningGroup === 'DEPRESSION_SUICIDE'
  );
  const violenceRiskPatients = tambonFilteredPatients.filter(
    (p) => p.screeningGroup === 'VIOLENCE_RISK'
  );
  const unspecifiedGroupPatients = tambonFilteredPatients.filter((p) => !p.screeningGroup);

  const depressionSuicideCount = depressionSuicidePatients.length;
  const violenceRiskCount = violenceRiskPatients.length;
  const unspecifiedGroupCount = unspecifiedGroupPatients.length;
  const totalInTambonCount = tambonFilteredPatients.length;

  const depressionHigh8QCount = depressionSuicidePatients.filter(
    (p) => p.eightQ?.riskLevel === 'HIGH'
  ).length;
  const depression2QRiskCount = depressionSuicidePatients.filter(
    (p) => p.twoQ?.hasDepressionRisk
  ).length;

  const violenceHighOASCount = violenceRiskPatients.filter(
    (p) => p.oasAssessment?.riskLevel === 'HIGH'
  ).length;
  const violenceActiveOASCount = violenceRiskPatients.filter(
    (p) =>
      p.oasAssessment?.riskLevel === 'HIGH' ||
      p.oasAssessment?.riskLevel === 'MEDIUM' ||
      p.oasAssessment?.riskLevel === 'LOW'
  ).length;

  // Filter patients based on both Tambon and Group selection
  const displayPatients = tambonFilteredPatients.filter((p) => {
    if (selectedGroupFilter === 'ALL') return true;
    return p.screeningGroup === selectedGroupFilter;
  });

  // Calculate metrics
  const totalCount = displayPatients.length;
  const highRiskPatients = displayPatients.filter((p) => p.eightQ?.riskLevel === 'HIGH');
  const mediumRiskPatients = displayPatients.filter((p) => p.eightQ?.riskLevel === 'MEDIUM');
  const lowRiskPatients = displayPatients.filter((p) => p.eightQ?.riskLevel === 'LOW');
  const noneRiskPatients = displayPatients.filter(
    (p) => !p.eightQ || p.eightQ.riskLevel === 'NONE'
  );

  const highRiskCount = highRiskPatients.length;
  const mediumRiskCount = mediumRiskPatients.length;
  const lowRiskCount = lowRiskPatients.length;
  const noneRiskCount = noneRiskPatients.length;

  // Stress Level distribution according to Department of Mental Health standard (5 ระดับ)
  const stressStats: Record<StressLevel, number> = {
    NONE: displayPatients.filter((p) => (p.stressAssessment?.level || 'NONE') === 'NONE').length,
    LOW: displayPatients.filter((p) => p.stressAssessment?.level === 'LOW').length,
    MILD: displayPatients.filter((p) => p.stressAssessment?.level === 'MILD').length,
    MODERATE: displayPatients.filter((p) => p.stressAssessment?.level === 'MODERATE').length,
    SEVERE: displayPatients.filter((p) => p.stressAssessment?.level === 'SEVERE').length,
  };

  // OAS (Overt Aggression Scale: พฤติกรรมก้าวร้าวรุนแรง) metrics
  const oasAssessedPatients = displayPatients.filter((p) => p.oasAssessment !== undefined);
  const oasAssessedCount = oasAssessedPatients.length;

  const oasHighRiskPatients = displayPatients.filter((p) => p.oasAssessment?.riskLevel === 'HIGH');
  const oasMediumRiskPatients = displayPatients.filter((p) => p.oasAssessment?.riskLevel === 'MEDIUM');
  const oasLowRiskPatients = displayPatients.filter((p) => p.oasAssessment?.riskLevel === 'LOW');
  const oasNoneRiskPatients = displayPatients.filter(
    (p) => p.oasAssessment && p.oasAssessment.riskLevel === 'NONE'
  );

  const oasHighRiskCount = oasHighRiskPatients.length;
  const oasMediumRiskCount = oasMediumRiskPatients.length;
  const oasLowRiskCount = oasLowRiskPatients.length;
  const oasNoneRiskCount = oasNoneRiskPatients.length;

  // คะแนนเฉลี่ยทั้ง 4 หมวดของ OAS (0 - 4 คะแนน)
  const avgVerbalScore = oasAssessedCount > 0
    ? Number((oasAssessedPatients.reduce((sum, p) => sum + (p.oasAssessment?.verbalScore || 0), 0) / oasAssessedCount).toFixed(2))
    : 0;
  const avgPropertyScore = oasAssessedCount > 0
    ? Number((oasAssessedPatients.reduce((sum, p) => sum + (p.oasAssessment?.propertyScore || 0), 0) / oasAssessedCount).toFixed(2))
    : 0;
  const avgSelfScore = oasAssessedCount > 0
    ? Number((oasAssessedPatients.reduce((sum, p) => sum + (p.oasAssessment?.selfScore || 0), 0) / oasAssessedCount).toFixed(2))
    : 0;
  const avgOtherScore = oasAssessedCount > 0
    ? Number((oasAssessedPatients.reduce((sum, p) => sum + (p.oasAssessment?.otherScore || 0), 0) / oasAssessedCount).toFixed(2))
    : 0;

  // Chronic Disease distribution
  const diseaseFrequency: Record<string, number> = {};
  displayPatients.forEach((p) => {
    p.chronicDiseases.forEach((d) => {
      diseaseFrequency[d] = (diseaseFrequency[d] || 0) + 1;
    });
  });
  const topDiseases = Object.entries(diseaseFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  // Tambon statistics
  const tambonStats = Object.keys(CHIANG_KLANG_TAMBONS).map((tName) => {
    const list = patients.filter((p) => p.tambon === tName);
    const high = list.filter((p) => p.eightQ?.riskLevel === 'HIGH').length;
    const depCount = list.filter((p) => p.screeningGroup === 'DEPRESSION_SUICIDE').length;
    const vioCount = list.filter((p) => p.screeningGroup === 'VIOLENCE_RISK').length;
    return {
      name: tName,
      total: list.length,
      high,
      depCount,
      vioCount,
    };
  });

  const handleExportExcel = () => {
    exportPatientDataToExcel(displayPatients, currentUser);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 pb-24">
      {/* Welcome & Area Scope Header */}
      <div className="bg-gradient-to-r from-[#9F1239] via-[#881337] to-[#BE185D] rounded-3xl p-5 sm:p-7 text-white shadow-lg relative overflow-hidden">
        {/* Background decorative patterns */}
        <div className="absolute -right-10 -bottom-10 w-60 h-60 rounded-full bg-pink-400/10 pointer-events-none"></div>
        <div className="absolute right-24 -top-10 w-40 h-40 rounded-full bg-rose-400/10 pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 bg-rose-950/60 backdrop-blur-xs px-3 py-1 rounded-full text-xs text-pink-200 border border-rose-700/60 font-medium">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {currentUser.role === 'ADMIN'
                  ? 'อำเภอเชียงกลาง จังหวัดน่าน (สิทธิ์ผู้ดูแลระบบ)'
                  : `ตำบล${currentUser.tambon} (${currentUser.hospital})`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              ระบบประเมินและคัดกรองความเสี่ยงการฆ่าตัวตาย
            </h1>
            <p className="text-xs sm:text-sm text-pink-100/90 leading-relaxed">
              โรงพยาบาลเชียงกลาง • รพ.สต. และ นสช. ร่วมดูแลสุขภาพใจชุมชน ไม่ทอดทิ้งใครไว้ข้างหลัง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={onStartScreening}
              className="px-4 py-2.5 rounded-xl bg-pink-400 hover:bg-pink-300 text-rose-950 font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-rose-950" />
              <span>+ บันทึกคัดกรองคนไข้ใหม่</span>
            </button>
            <button
              onClick={handleExportExcel}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs sm:text-sm border border-white/20 backdrop-blur-xs transition flex items-center gap-2 shadow-xs cursor-pointer"
              title="ส่งออกรายงาน Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>ดาวน์โหลด Excel (.xlsx)</span>
            </button>
            {currentUser.role !== 'CITIZEN' && onBackupDatabase && (
              <button
                type="button"
                onClick={onBackupDatabase}
                disabled={isBackingUpDb}
                className="px-4 py-2.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-60 text-white font-bold text-xs sm:text-sm border border-emerald-300/50 backdrop-blur-xs transition flex items-center gap-2 shadow-xs cursor-pointer"
                title="สำรองฐานข้อมูลทั้งหมดเป็นไฟล์ .JSON และดาวน์โหลด"
              >
                {isBackingUpDb ? (
                  <Loader2 className="w-4 h-4 text-emerald-200 animate-spin" />
                ) : (
                  <Database className="w-4 h-4 text-emerald-200" />
                )}
                <Download className="w-3.5 h-3.5 text-emerald-200" />
                <span>{isBackingUpDb ? 'กำลังสำรอง DB...' : 'สำรอง DB (.JSON)'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter bar for Tambon (Admin & Health Officers can choose) */}
        {(currentUser.role === 'ADMIN' || currentUser.role === 'HEALTH_OFFICER') && (
          <div className="mt-4 pt-3.5 border-t border-rose-700/70 flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/80 border-2 border-pink-400 text-amber-300 font-bold shadow-xs shrink-0">
              <Filter className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>แสดงข้อมูลตำบล:</span>
            </div>

            {/* Button: ทั้งหมด (6 ตำบล) with clear distinct colored border */}
            <button
              onClick={() => setSelectedTambonFilter('ทั้งหมด')}
              className={`px-3 py-1.5 rounded-xl transition-all font-bold border-2 cursor-pointer shadow-xs flex items-center gap-1 shrink-0 ${
                selectedTambonFilter === 'ทั้งหมด'
                  ? 'bg-white text-rose-950 border-pink-400 shadow-md ring-2 ring-pink-300/70 scale-[1.03]'
                  : 'bg-rose-950/70 text-pink-100 hover:text-white border-pink-400/80 hover:border-pink-200 hover:bg-rose-900'
              }`}
            >
              <span>ทั้งหมด (6 ตำบล)</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-0.5 ${
                selectedTambonFilter === 'ทั้งหมด'
                  ? 'bg-rose-900 text-pink-100'
                  : 'bg-rose-800 text-pink-200'
              }`}>
                {patients.length}
              </span>
            </button>

            {/* Buttons for each of the 6 Tambons with clear distinct colored borders */}
            {Object.keys(CHIANG_KLANG_TAMBONS).map((t) => {
              const countInTambon = patients.filter((p) => p.tambon === t).length;
              const isSelected = selectedTambonFilter === t;
              return (
                <button
                  key={t}
                  onClick={() => setSelectedTambonFilter(t)}
                  className={`px-3 py-1.5 rounded-xl transition-all font-bold border-2 cursor-pointer shadow-xs flex items-center gap-1 shrink-0 ${
                    isSelected
                      ? 'bg-white text-rose-950 border-pink-400 shadow-md ring-2 ring-pink-300/70 scale-[1.03]'
                      : 'bg-rose-950/70 text-pink-100 hover:text-white border-pink-400/80 hover:border-pink-200 hover:bg-rose-900'
                  }`}
                  title={`แสดงข้อมูลเฉพาะตำบล${t} (${countInTambon} คน)`}
                >
                  <span>ต.{t}</span>
                  {countInTambon > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-0.5 ${
                      isSelected
                        ? 'bg-teal-900 text-teal-100'
                        : 'bg-teal-800/90 text-teal-200'
                    }`}>
                      {countInTambon}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* URGENT ALERT BANNER: If High-Risk Patients Present */}
      {highRiskCount > 0 && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 sm:p-5 shadow-sm animate-pulse-subtle">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-xs shrink-0">
                <AlertOctagon className="w-6 h-6 animate-bounce" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-rose-900 text-sm sm:text-base">
                    แจ้งเตือนเฝ้าระวังด่วน: พบผู้มีความเสี่ยงฆ่าตัวตายระดับรุนแรง {highRiskCount} ราย!
                  </h3>
                  <span className="bg-rose-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                    8Q &gt;= 17
                  </span>
                </div>
                <p className="text-xs text-rose-700 mt-0.5">
                  โปรดติดตามห้ามปล่อยให้อยู่ตามลำพัง และประสาน รพ.เชียงกลาง หรือสายด่วน 1323 ทันที
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={onViewPatientList}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5"
              >
                <span>ดูรายชื่อเคสฉุกเฉิน</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <a
                href="tel:054791111"
                className="px-3.5 py-2 bg-white border border-rose-300 text-rose-700 hover:bg-rose-100/50 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-600" />
                <span>รพ.เชียงกลาง</span>
              </a>
            </div>
          </div>

          {/* Quick list preview of High Risk Patients */}
          <div className="mt-3.5 pt-3 border-t border-rose-200/80 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {highRiskPatients.slice(0, 3).map((p) => (
              <div
                key={p.id}
                onClick={() => onViewPatient(p)}
                className="bg-white p-2.5 rounded-xl border border-rose-200 hover:border-rose-400 cursor-pointer transition flex items-center justify-between text-xs"
              >
                <div className="overflow-hidden">
                  <div className="font-bold text-slate-800 truncate">{p.fullName}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {p.villageName} • 8Q: {p.eightQ?.totalScore} คะแนน
                  </div>
                </div>
                <Eye className="w-4 h-4 text-rose-600 shrink-0 ml-2" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SCREENING GROUP SUMMARY (ประมวลผลส่วนแรกของแบบบันทึก: เครียดซึมเศร้า อยากตาย vs กลุ่มเสี่ยงก่อความรุนแรง) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-rose-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
              <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                สรุปผลประมวลกลุ่มเป้าหมายจากการคัดกรอง (ส่วนที่ 1)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              จำแนกตามการเช็คถูกประเภทกลุ่มคัดกรอง {selectedTambonFilter === 'ทั้งหมด' ? 'ทุกตำบล' : `ตำบล${selectedTambonFilter}`} (คลิกที่การ์ดเพื่อกรองดูข้อมูลเฉพาะกลุ่ม)
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selectedGroupFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedGroupFilter('ALL')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                แสดงทั้งหมด ({totalInTambonCount} ราย)
              </button>
            )}
            <span className="text-[11px] font-bold bg-pink-50 text-rose-800 border border-pink-200 px-3 py-1 rounded-full">
              ทั้งหมด {totalInTambonCount} ราย
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Card 1: เครียดซึมเศร้า อยากตาย */}
          <button
            type="button"
            onClick={() =>
              setSelectedGroupFilter((prev) =>
                prev === 'DEPRESSION_SUICIDE' ? 'ALL' : 'DEPRESSION_SUICIDE'
              )
            }
            className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
              selectedGroupFilter === 'DEPRESSION_SUICIDE'
                ? 'bg-rose-50/90 border-rose-600 shadow-md ring-2 ring-rose-300/60'
                : 'bg-gradient-to-br from-rose-50/60 to-white border-rose-200 hover:border-rose-400'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-rose-950">
                    เครียดซึมเศร้า อยากตาย
                  </div>
                  <div className="text-[11px] text-rose-700">
                    กลุ่มคัดกรองภาวะซึมเศร้าและความเสี่ยงฆ่าตัวตาย
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-2xl sm:text-3xl font-black text-rose-700 leading-none">
                  {depressionSuicideCount}
                </div>
                <div className="text-[11px] font-bold text-rose-600 mt-0.5">
                  ราย ({totalInTambonCount > 0 ? ((depressionSuicideCount / totalInTambonCount) * 100).toFixed(1) : '0.0'}%)
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] pt-2 border-t border-rose-200/70">
              <span className="bg-white px-2.5 py-1 rounded-lg border border-rose-200 font-semibold text-rose-800">
                8Q เสี่ยงรุนแรง: <strong>{depressionHigh8QCount}</strong> ราย
              </span>
              <span className="bg-white px-2.5 py-1 rounded-lg border border-rose-200 font-semibold text-slate-700">
                2Q+ พบความเสี่ยง: <strong>{depression2QRiskCount}</strong> ราย
              </span>
              {selectedGroupFilter === 'DEPRESSION_SUICIDE' && (
                <span className="ml-auto bg-rose-600 text-white px-2 py-0.5 rounded-full font-bold text-[10px]">
                  กำลังกรองแสดงกลุ่มนี้
                </span>
              )}
            </div>
          </button>

          {/* Card 2: กลุ่มเสี่ยงก่อความรุนแรง */}
          <button
            type="button"
            onClick={() =>
              setSelectedGroupFilter((prev) =>
                prev === 'VIOLENCE_RISK' ? 'ALL' : 'VIOLENCE_RISK'
              )
            }
            className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
              selectedGroupFilter === 'VIOLENCE_RISK'
                ? 'bg-amber-50/90 border-amber-600 shadow-md ring-2 ring-amber-300/60'
                : 'bg-gradient-to-br from-amber-50/60 to-white border-amber-200 hover:border-amber-400'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-amber-950">
                    กลุ่มเสี่ยงก่อความรุนแรง
                  </div>
                  <div className="text-[11px] text-amber-800">
                    กลุ่มเฝ้าระวังพฤติกรรมก้าวร้าวรุนแรงและเหตุคุกคาม
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-2xl sm:text-3xl font-black text-amber-700 leading-none">
                  {violenceRiskCount}
                </div>
                <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                  ราย ({totalInTambonCount > 0 ? ((violenceRiskCount / totalInTambonCount) * 100).toFixed(1) : '0.0'}%)
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] pt-2 border-t border-amber-200/70">
              <span className="bg-white px-2.5 py-1 rounded-lg border border-amber-200 font-semibold text-rose-800">
                OAS รุนแรงมาก: <strong>{violenceHighOASCount}</strong> ราย
              </span>
              <span className="bg-white px-2.5 py-1 rounded-lg border border-amber-200 font-semibold text-amber-800">
                มีพฤติกรรม OAS (&gt;0): <strong>{violenceActiveOASCount}</strong> ราย
              </span>
              {selectedGroupFilter === 'VIOLENCE_RISK' && (
                <span className="ml-auto bg-amber-600 text-white px-2 py-0.5 rounded-full font-bold text-[10px]">
                  กำลังกรองแสดงกลุ่มนี้
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Visual Comparison Bar */}
        {totalInTambonCount > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="flex flex-wrap justify-between items-center text-[11px] text-slate-600 gap-2">
              <span className="font-semibold">สัดส่วนการจำแนกกลุ่มคัดกรอง (ส่วนที่ 1):</span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
                  <span>เครียดซึมเศร้า อยากตาย ({depressionSuicideCount})</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span>กลุ่มเสี่ยงก่อความรุนแรง ({violenceRiskCount})</span>
                </span>
                {unspecifiedGroupCount > 0 && (
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300"></span>
                    <span>ยังไม่ระบุ ({unspecifiedGroupCount})</span>
                  </span>
                )}
              </div>
            </div>
            <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex shadow-inner">
              {depressionSuicideCount > 0 && (
                <div
                  style={{ width: `${(depressionSuicideCount / totalInTambonCount) * 100}%` }}
                  className="h-full bg-rose-600 transition-all flex items-center justify-center text-[10px] text-white font-bold"
                  title={`เครียดซึมเศร้า อยากตาย: ${depressionSuicideCount} ราย`}
                >
                  {(depressionSuicideCount / totalInTambonCount) * 100 >= 12 &&
                    `${((depressionSuicideCount / totalInTambonCount) * 100).toFixed(0)}%`}
                </div>
              )}
              {violenceRiskCount > 0 && (
                <div
                  style={{ width: `${(violenceRiskCount / totalInTambonCount) * 100}%` }}
                  className="h-full bg-amber-500 transition-all flex items-center justify-center text-[10px] text-white font-bold"
                  title={`กลุ่มเสี่ยงก่อความรุนแรง: ${violenceRiskCount} ราย`}
                >
                  {(violenceRiskCount / totalInTambonCount) * 100 >= 12 &&
                    `${((violenceRiskCount / totalInTambonCount) * 100).toFixed(0)}%`}
                </div>
              )}
              {unspecifiedGroupCount > 0 && (
                <div
                  style={{ width: `${(unspecifiedGroupCount / totalInTambonCount) * 100}%` }}
                  className="h-full bg-slate-300 transition-all flex items-center justify-center text-[10px] text-slate-700 font-bold"
                  title={`ยังไม่ระบุกลุ่ม: ${unspecifiedGroupCount} ราย`}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* Total Screened */}
        <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between hover:border-teal-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">คัดกรองทั้งหมด</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-800">
              {totalCount}
            </div>
            <div className="text-[11px] text-teal-600 font-medium mt-0.5">
              คนในระบบ
            </div>
          </div>
        </div>

        {/* High Risk (Red) */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-rose-200 shadow-xs flex flex-col justify-between hover:border-rose-300 transition bg-gradient-to-b from-rose-50/40 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">เสี่ยงรุนแรง</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-xs">
              8Q &gt;= 17
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-rose-700">
              {highRiskCount}
            </div>
            <div className="text-[11px] text-rose-600 font-medium mt-0.5">
              {totalCount > 0 ? ((highRiskCount / totalCount) * 100).toFixed(1) : 0}% ของทั้งหมด
            </div>
          </div>
        </div>

        {/* Medium Risk (Orange) */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-amber-200 shadow-xs flex flex-col justify-between hover:border-amber-300 transition bg-gradient-to-b from-amber-50/40 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">เสี่ยงปานกลาง</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs">
              8Q 9-16
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-700">
              {mediumRiskCount}
            </div>
            <div className="text-[11px] text-amber-600 font-medium mt-0.5">
              {totalCount > 0 ? ((mediumRiskCount / totalCount) * 100).toFixed(1) : 0}% ของทั้งหมด
            </div>
          </div>
        </div>

        {/* Low Risk (Yellow) */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-yellow-200 shadow-xs flex flex-col justify-between hover:border-yellow-300 transition bg-gradient-to-b from-yellow-50/30 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-yellow-800">เสี่ยงน้อย</span>
            <div className="w-8 h-8 rounded-xl bg-yellow-100 text-yellow-800 flex items-center justify-center font-bold text-xs">
              8Q 1-8
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-yellow-700">
              {lowRiskCount}
            </div>
            <div className="text-[11px] text-yellow-600 font-medium mt-0.5">
              {totalCount > 0 ? ((lowRiskCount / totalCount) * 100).toFixed(1) : 0}% ของทั้งหมด
            </div>
          </div>
        </div>

        {/* None / Normal (Green) */}
        <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl p-4 sm:p-5 border border-emerald-200 shadow-xs flex flex-col justify-between hover:border-emerald-300 transition bg-gradient-to-b from-emerald-50/30 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800">ปกติ / ไม่มีความเสี่ยง</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700">
              {noneRiskCount}
            </div>
            <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
              {totalCount > 0 ? ((noneRiskCount / totalCount) * 100).toFixed(1) : 0}% ของทั้งหมด
            </div>
          </div>
        </div>
      </div>

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: Suicide Risk Distribution Bar & Progress */}
        {/* Chart 1: Suicide Risk Distribution Pie Chart (กราฟวงกลม) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-teal-600" />
                สัดส่วนระดับความเสี่ยงการฆ่าตัวตาย (8Q)
              </h3>
              <p className="text-xs text-slate-500">
                แผนภูมิกราฟวงกลมแปลผลตามเกณฑ์คะแนนมาตรฐานกรมสุขภาพจิต
              </p>
            </div>
          </div>

          {/* Pie Chart Representation */}
          {(() => {
            const slices = [
              {
                id: 'HIGH',
                label: 'รุนแรง (>= 17)',
                count: highRiskCount,
                color: '#e11d48', // rose-600
                hoverBg: 'bg-rose-50 border-rose-300 text-rose-900',
                badgeBg: 'bg-rose-600',
                borderCol: 'border-rose-200',
              },
              {
                id: 'MEDIUM',
                label: 'ปานกลาง (9-16)',
                count: mediumRiskCount,
                color: '#f59e0b', // amber-500
                hoverBg: 'bg-amber-50 border-amber-300 text-amber-900',
                badgeBg: 'bg-amber-500',
                borderCol: 'border-amber-200',
              },
              {
                id: 'LOW',
                label: 'น้อย (1-8)',
                count: lowRiskCount,
                color: '#eab308', // yellow-500
                hoverBg: 'bg-yellow-50 border-yellow-300 text-yellow-900',
                badgeBg: 'bg-yellow-400',
                borderCol: 'border-yellow-200',
              },
              {
                id: 'NONE',
                label: 'ปกติ / 0 คะแนน',
                count: noneRiskCount,
                color: '#10b981', // emerald-500
                hoverBg: 'bg-emerald-50 border-emerald-300 text-emerald-900',
                badgeBg: 'bg-emerald-500',
                borderCol: 'border-emerald-200',
              },
            ];

            const activeSlices = slices.filter((s) => s.count > 0);

            // Calculate SVG Donut / Pie path arcs
            let cumulativePercent = 0;
            const size = 180;
            const center = size / 2;
            const radius = 70;
            const innerRadius = 42; // Donut hole for modern legible look

            const getCoordinatesForPercent = (percent: number, r: number) => {
              const x = center + r * Math.cos(2 * Math.PI * percent - Math.PI / 2);
              const y = center + r * Math.sin(2 * Math.PI * percent - Math.PI / 2);
              return [x, y];
            };

            const paths = activeSlices.map((slice) => {
              const fraction = totalCount > 0 ? slice.count / totalCount : 0;
              const startPercent = cumulativePercent;
              const endPercent = cumulativePercent + fraction;
              cumulativePercent = endPercent;

              // Full circle special case
              if (fraction >= 0.999) {
                return {
                  ...slice,
                  fraction,
                  pathData: '',
                  isFullCircle: true,
                };
              }

              const [startX, startY] = getCoordinatesForPercent(startPercent, radius);
              const [endX, endY] = getCoordinatesForPercent(endPercent, radius);
              const [innerStartX, innerStartY] = getCoordinatesForPercent(startPercent, innerRadius);
              const [innerEndX, innerEndY] = getCoordinatesForPercent(endPercent, innerRadius);

              const largeArcFlag = fraction > 0.5 ? 1 : 0;

              const pathData = [
                `M ${startX} ${startY}`,
                `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY}`,
                `L ${innerEndX} ${innerEndY}`,
                `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerStartX} ${innerStartY}`,
                'Z',
              ].join(' ');

              return {
                ...slice,
                fraction,
                pathData,
                isFullCircle: false,
              };
            });

            return (
              <div className="space-y-4">
                {totalCount === 0 ? (
                  <div className="h-44 flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5">
                    <Activity className="w-8 h-8 text-slate-300" />
                    <span>ยังไม่มีข้อมูลผู้รับการคัดกรองในพื้นที่นี้</span>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-5 pt-1">
                    {/* SVG Pie Chart Graphic */}
                    <div className="relative shrink-0 flex items-center justify-center">
                      <svg
                        width={size}
                        height={size}
                        viewBox={`0 0 ${size} ${size}`}
                        className="transform -rotate-90 drop-shadow-xs transition-transform duration-500"
                      >
                        {paths.map((p) => {
                          if (p.isFullCircle) {
                            return (
                              <g key={p.id}>
                                <circle
                                  cx={center}
                                  cy={center}
                                  r={(radius + innerRadius) / 2}
                                  fill="none"
                                  stroke={p.color}
                                  strokeWidth={radius - innerRadius}
                                  className="transition-all duration-300 hover:opacity-90"
                                >
                                  <title>{`${p.label}: ${p.count} คน (100%)`}</title>
                                </circle>
                              </g>
                            );
                          }
                          return (
                            <path
                              key={p.id}
                              d={p.pathData}
                              fill={p.color}
                              stroke="#ffffff"
                              strokeWidth="2.5"
                              className="transition-all duration-200 hover:opacity-85 cursor-pointer hover:scale-[1.02] origin-center"
                            >
                              <title>{`${p.label}: ${p.count} คน (${(p.fraction * 100).toFixed(1)}%)`}</title>
                            </path>
                          );
                        })}
                      </svg>

                      {/* Center Info in the Pie/Donut hole */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-xl sm:text-2xl font-black text-slate-800 leading-none">
                          {totalCount}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold mt-0.5">
                          คนทั้งหมด
                        </span>
                      </div>
                    </div>

                    {/* Quick percentage breakdown next to Pie Chart */}
                    <div className="flex-1 w-full space-y-1.5">
                      {slices.map((slice) => {
                        const percent = totalCount > 0 ? (slice.count / totalCount) * 100 : 0;
                        return (
                          <div
                            key={slice.id}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs transition ${
                              slice.count > 0 ? slice.borderCol + ' bg-slate-50/70' : 'border-slate-100 opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                                style={{ backgroundColor: slice.color }}
                              ></span>
                              <span className="font-medium text-slate-700 truncate">
                                {slice.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-bold text-slate-800">
                                {slice.count} คน
                              </span>
                              <span
                                className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md min-w-[42px] text-right"
                                style={{
                                  backgroundColor: slice.count > 0 ? `${slice.color}20` : '#f1f5f9',
                                  color: slice.color,
                                }}
                              >
                                {percent.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sub-legend badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-center">
                    <div className="font-semibold text-rose-700">🔴 รุนแรง</div>
                    <div className="font-extrabold text-sm text-rose-800 mt-0.5">
                      {highRiskCount} คน
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-center">
                    <div className="font-semibold text-amber-700">🟠 ปานกลาง</div>
                    <div className="font-extrabold text-sm text-amber-800 mt-0.5">
                      {mediumRiskCount} คน
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-900 text-center">
                    <div className="font-semibold text-yellow-800">🟡 น้อย</div>
                    <div className="font-extrabold text-sm text-yellow-800 mt-0.5">
                      {lowRiskCount} คน
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center">
                    <div className="font-semibold text-emerald-700">🟢 ปกติ</div>
                    <div className="font-extrabold text-sm text-emerald-800 mt-0.5">
                      {noneRiskCount} คน
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Chart 1.5: แบบจัดระดับความเครียดตามเกณฑ์มาตรฐานกรมสุขภาพจิต (อิโมจิ) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <Smile className="w-4 h-4 text-amber-500" />
                สรุปภาพรวมระดับความเครียด (กรมสุขภาพจิต)
              </h3>
              <p className="text-xs text-slate-500">
                สถิติการจัดระดับความเครียดและสภาวะอารมณ์เบื้องต้น พร้อมไอคอนอิโมจิ
              </p>
            </div>
            <span className="text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full">
              Mental Health
            </span>
          </div>

          {/* Emoji Level Cards Grid (5 ระดับ) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {STRESS_LEVEL_OPTIONS.map((opt) => {
              const count = stressStats[opt.level] || 0;
              const percent = totalCount > 0 ? (count / totalCount) * 100 : 0;
              return (
                <div
                  key={opt.level}
                  className={`p-3 rounded-2xl border text-center transition flex flex-col items-center justify-between shadow-2xs ${opt.bgClass} ${opt.borderClass}`}
                >
                  <span className="text-2xl sm:text-3xl filter hover:scale-110 transition-transform">
                    {opt.emoji}
                  </span>
                  <div className="mt-1.5">
                    <div className="text-xs font-bold text-slate-800 leading-tight">
                      {opt.label}
                    </div>
                    <div className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">
                      {count} <span className="text-xs font-normal text-slate-500">คน</span>
                    </div>
                  </div>
                  <div className="mt-1 text-[10px] font-semibold text-slate-600 bg-white/80 px-2 py-0.5 rounded-full border border-slate-200/70">
                    {percent.toFixed(1)}%
                  </div>
                </div>
              );
            })}
          </div>

          {/* Progress Distribution Bar */}
          <div className="space-y-2 pt-1">
            <div className="flex justify-between items-center text-xs text-slate-600">
              <span className="font-medium">สัดส่วนการกระจายระดับความเครียด (5 ระดับ):</span>
              <span className="font-bold text-slate-800">{totalCount} ราย</span>
            </div>

            <div className="h-5 w-full rounded-full bg-slate-100 overflow-hidden flex shadow-inner">
              {STRESS_LEVEL_OPTIONS.map((opt) => {
                const count = stressStats[opt.level] || 0;
                if (count === 0) return null;
                const widthPercent = totalCount > 0 ? (count / totalCount) * 100 : 0;
                return (
                  <div
                    key={opt.level}
                    style={{ width: `${widthPercent}%`, backgroundColor: opt.color }}
                    className="h-full transition-all flex items-center justify-center text-[10px] text-white font-bold"
                    title={`${opt.label}: ${count} คน (${widthPercent.toFixed(1)}%)`}
                  >
                    {widthPercent > 12 && `${widthPercent.toFixed(0)}%`}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-[11px] text-slate-500">
              {STRESS_LEVEL_OPTIONS.map((opt) => (
                <span key={opt.level} className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: opt.color }}></span>
                  <span>{opt.emoji} {opt.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* OAS AGGRESSION SECTION: แผนภูมิกราฟวงกลมสัดส่วนระดับความก้าวร้าวรุนแรง (OAS) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                สัดส่วนระดับความก้าวร้าวรุนแรง (OAS)
              </h3>
              <p className="text-xs text-slate-500">
                แผนภูมิกราฟวงกลมแปลผล Overt Aggression Scale โดย จนท. รพ.สต./พี่เลี้ยง
              </p>
            </div>
            <span className="text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-full">
              ประเมิน {oasAssessedCount} ราย
            </span>
          </div>

          {/* Pie Chart Representation for OAS */}
          {(() => {
            const oasSlices = [
              {
                id: 'HIGH',
                label: 'รุนแรงมาก (>= 9 หรือมีข้อใด 4)',
                count: oasHighRiskCount,
                color: '#e11d48', // rose-600
                hoverBg: 'bg-rose-50 border-rose-300 text-rose-900',
                badgeBg: 'bg-rose-600',
              },
              {
                id: 'MEDIUM',
                label: 'ปานกลาง (4-8 คะแนน)',
                count: oasMediumRiskCount,
                color: '#f59e0b', // amber-500
                hoverBg: 'bg-amber-50 border-amber-300 text-amber-900',
                badgeBg: 'bg-amber-500',
              },
              {
                id: 'LOW',
                label: 'น้อย (1-3 คะแนน)',
                count: oasLowRiskCount,
                color: '#eab308', // yellow-500
                hoverBg: 'bg-yellow-50 border-yellow-300 text-yellow-900',
                badgeBg: 'bg-yellow-400',
              },
              {
                id: 'NONE',
                label: 'ปกติ (0 คะแนน)',
                count: oasNoneRiskCount,
                color: '#10b981', // emerald-500
                hoverBg: 'bg-emerald-50 border-emerald-300 text-emerald-900',
                badgeBg: 'bg-emerald-500',
              },
            ];

            const activeSlices = oasSlices.filter((s) => s.count > 0);

            let cumulativePercent = 0;
            const size = 180;
            const center = size / 2;
            const radius = 70;
            const innerRadius = 42;

            const getCoordinatesForPercent = (percent: number, r: number) => {
              const x = center + r * Math.cos(2 * Math.PI * percent - Math.PI / 2);
              const y = center + r * Math.sin(2 * Math.PI * percent - Math.PI / 2);
              return [x, y];
            };

            const paths = activeSlices.map((slice) => {
              const fraction = oasAssessedCount > 0 ? slice.count / oasAssessedCount : 0;
              const startPercent = cumulativePercent;
              const endPercent = cumulativePercent + fraction;
              cumulativePercent = endPercent;

              if (fraction >= 0.999) {
                return {
                  ...slice,
                  fraction,
                  pathData: '',
                  isFullCircle: true,
                };
              }

              const [startX, startY] = getCoordinatesForPercent(startPercent, radius);
              const [endX, endY] = getCoordinatesForPercent(endPercent, radius);
              const [innerStartX, innerStartY] = getCoordinatesForPercent(startPercent, innerRadius);
              const [innerEndX, innerEndY] = getCoordinatesForPercent(endPercent, innerRadius);

              const largeArcFlag = fraction > 0.5 ? 1 : 0;

              const pathData = [
                `M ${startX} ${startY}`,
                `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY}`,
                `L ${innerEndX} ${innerEndY}`,
                `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerStartX} ${innerStartY}`,
                'Z',
              ].join(' ');

              return {
                ...slice,
                fraction,
                pathData,
                isFullCircle: false,
              };
            });

            return (
              <div className="space-y-4">
                {oasAssessedCount === 0 ? (
                  <div className="h-44 flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5">
                    <ShieldAlert className="w-8 h-8 text-slate-300" />
                    <span>ยังไม่มีข้อมูลการประเมิน OAS โดยเจ้าหน้าที่ รพ.สต. ในพื้นที่นี้</span>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-5 pt-1">
                    {/* SVG Pie Chart Graphic */}
                    <div className="relative shrink-0 flex items-center justify-center">
                      <svg
                        width={size}
                        height={size}
                        viewBox={`0 0 ${size} ${size}`}
                        className="transform -rotate-90 drop-shadow-xs transition-transform duration-500"
                      >
                        {paths.map((p) => {
                          if (p.isFullCircle) {
                            return (
                              <g key={p.id}>
                                <circle
                                  cx={center}
                                  cy={center}
                                  r={(radius + innerRadius) / 2}
                                  fill="none"
                                  stroke={p.color}
                                  strokeWidth={radius - innerRadius}
                                  className="transition-all duration-300 hover:opacity-90"
                                >
                                  <title>{`${p.label}: ${p.count} คน (100%)`}</title>
                                </circle>
                              </g>
                            );
                          }
                          return (
                            <path
                              key={p.id}
                              d={p.pathData}
                              fill={p.color}
                              stroke="#ffffff"
                              strokeWidth="2.5"
                              className="transition-all duration-200 hover:opacity-85 cursor-pointer hover:scale-[1.02] origin-center"
                            >
                              <title>{`${p.label}: ${p.count} คน (${(p.fraction * 100).toFixed(1)}%)`}</title>
                            </path>
                          );
                        })}
                      </svg>

                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                          OAS รวม
                        </span>
                        <span className="text-xl font-black text-slate-800 leading-tight">
                          {oasAssessedCount}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">
                          {oasAssessedCount > 0 ? `${((oasHighRiskCount / oasAssessedCount) * 100).toFixed(0)}% เสี่ยงสูง` : '0 ราย'}
                        </span>
                      </div>
                    </div>

                    {/* Legend */}
                    <div className="space-y-1.5 w-full max-w-xs text-xs">
                      {oasSlices.map((slice) => {
                        const percent = oasAssessedCount > 0 ? (slice.count / oasAssessedCount) * 100 : 0;
                        return (
                          <div
                            key={slice.id}
                            className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                              slice.count > 0 ? slice.hoverBg : 'bg-slate-50/50 border-slate-100 opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                                style={{ backgroundColor: slice.color }}
                              ></span>
                              <span className="font-medium text-slate-700 truncate">
                                {slice.label.split('(')[0]}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-bold text-slate-800">
                                {slice.count} คน
                              </span>
                              <span
                                className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md min-w-[42px] text-right"
                                style={{
                                  backgroundColor: slice.count > 0 ? `${slice.color}20` : '#f1f5f9',
                                  color: slice.color,
                                }}
                              >
                                {percent.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sub-legend badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-center">
                    <div className="font-semibold text-rose-700">🔴 รุนแรงมาก</div>
                    <div className="font-extrabold text-sm text-rose-800 mt-0.5">
                      {oasHighRiskCount} คน
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-center">
                    <div className="font-semibold text-amber-700">🟠 ปานกลาง</div>
                    <div className="font-extrabold text-sm text-amber-800 mt-0.5">
                      {oasMediumRiskCount} คน
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-yellow-50 border border-yellow-200 text-yellow-900 text-center">
                    <div className="font-semibold text-yellow-800">🟡 น้อย</div>
                    <div className="font-extrabold text-sm text-yellow-800 mt-0.5">
                      {oasLowRiskCount} คน
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center">
                    <div className="font-semibold text-emerald-700">🟢 ปกติ</div>
                    <div className="font-extrabold text-sm text-emerald-800 mt-0.5">
                      {oasNoneRiskCount} คน
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* OAS 4 Domains Bar Chart Breakdown */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-teal-600" />
                คะแนนเฉลี่ย 4 ด้านพฤติกรรมก้าวร้าว (OAS)
              </h3>
              <p className="text-xs text-slate-500">
                เปรียบเทียบคะแนนเฉลี่ยแต่ละด้าน (คะแนนเต็ม 4.0 ต่อหมวด)
              </p>
            </div>
            <span className="text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-0.5 rounded-full">
              เกณฑ์ 0-4
            </span>
          </div>

          <div className="space-y-3.5">
            {[
              {
                id: 'verbal',
                title: '1. พฤติกรรมก้าวร้าวทางวาจา (Verbal)',
                score: avgVerbalScore,
                color: '#e11d48',
                bgClass: 'bg-rose-500',
                icon: Megaphone,
              },
              {
                id: 'property',
                title: '2. ต่อสิ่งของ/ทรัพย์สิน (Objects/Property)',
                score: avgPropertyScore,
                color: '#f59e0b',
                bgClass: 'bg-amber-500',
                icon: Hammer,
              },
              {
                id: 'self',
                title: '3. ก้าวร้าวทำร้ายตนเอง (Self)',
                score: avgSelfScore,
                color: '#8b5cf6',
                bgClass: 'bg-purple-500',
                icon: UserX,
              },
              {
                id: 'other',
                title: '4. ก้าวร้าวทำร้ายผู้อื่น (Others)',
                score: avgOtherScore,
                color: '#ef4444',
                bgClass: 'bg-red-500',
                icon: ShieldAlert,
              },
            ].map((domain) => {
              const pct = Math.min(100, (domain.score / 4) * 100);
              const DomainIcon = domain.icon;
              return (
                <div key={domain.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <DomainIcon className="w-3.5 h-3.5 text-slate-500" />
                      <span>{domain.title}</span>
                    </span>
                    <span className="font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">
                      {domain.score.toFixed(2)} / 4.00
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden flex shadow-inner">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${domain.bgClass}`}
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Notice for high risk management */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2 mt-1">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-teal-700 shrink-0" />
              <span>กรณีเคสก้าวร้าวรุนแรง (คะแนนรวม &gt;= 9 หรือข้อใด 4 คะแนน): ปฏิบัติตามแผนเผชิญเหตุ</span>
            </div>
            <a
              href="tel:054791111"
              className="text-rose-700 font-bold hover:underline shrink-0"
            >
              โทร รพ.เชียงกลาง
            </a>
          </div>
        </div>

        {/* Chart 2: Top Chronic Diseases & Risk Factors */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-teal-600" />
                โรคประจำตัวและปัจจัยเสี่ยงที่พบบ่อย
              </h3>
              <p className="text-xs text-slate-500">
                กลุ่มอาการและปัญหาที่พบร่วมกับความเสี่ยงการฆ่าตัวตาย
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {topDiseases.length > 0 ? (
              topDiseases.map(([disease, count]) => {
                const percentage = totalCount > 0 ? (count / totalCount) * 100 : 0;
                return (
                  <div key={disease} className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-700">
                      <span className="font-medium truncate">{disease}</span>
                      <span className="font-bold text-teal-800">
                        {count} คน ({percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-teal-600 h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, percentage * 1.2)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-xs text-slate-400 py-6 text-center">
                ยังไม่มีข้อมูลโรคประจำตัวที่ระบุ
              </div>
            )}
          </div>
        </div>

        {/* Chart 3: Chiang Klang 6 Tambons Comparison */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-teal-600" />
                สถิติการคัดกรองแยกตาม 6 ตำบล ในอำเภอเชียงกลาง
              </h3>
              <p className="text-xs text-slate-500">
                โรงพยาบาลส่งเสริมสุขภาพตำบล (รพ.สต.) ทุกแห่งทำหน้าที่เป็นพี่เลี้ยงร่วมกับ นสช.
              </p>
            </div>

            <button
              onClick={handleExportExcel}
              className="text-xs text-teal-700 hover:text-teal-800 font-bold flex items-center gap-1 self-start sm:self-auto"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>ส่งออกตารางสรุปเป็น Excel</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {tambonStats.map((item) => {
              const isSelected = selectedTambonFilter === item.name;
              return (
                <button
                  type="button"
                  key={item.name}
                  onClick={() => setSelectedTambonFilter(isSelected ? 'ทั้งหมด' : item.name)}
                  className={`p-3 rounded-2xl border-2 transition text-center cursor-pointer shadow-xs ${
                    isSelected
                      ? 'bg-teal-50 border-teal-600 shadow-md ring-2 ring-teal-400/60 scale-[1.03]'
                      : 'bg-white hover:bg-teal-50/60 border-teal-500/80 hover:border-teal-600'
                  }`}
                  title={`คลิกเพื่อกรองข้อมูลเฉพาะ ต.${item.name}`}
                >
                  <div className="text-xs font-bold text-slate-800 truncate">
                    ต.{item.name}
                  </div>
                  <div className="text-xl font-extrabold text-teal-850 mt-1">
                    {item.total}
                  </div>
                  <div className="text-[10px] text-slate-500">ผู้รับการประเมิน</div>

                  <div className="mt-1.5 flex items-center justify-center gap-1.5 text-[10px] font-semibold">
                    <span className="text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200" title="เครียดซึมเศร้า อยากตาย">
                      ซึมเศร้า {item.depCount}
                    </span>
                    <span className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200" title="กลุ่มเสี่ยงก่อความรุนแรง">
                      รุนแรง {item.vioCount}
                    </span>
                  </div>

                  {item.high > 0 ? (
                    <div className="mt-1.5 text-[10px] font-bold text-rose-700 bg-rose-100 py-0.5 px-2 rounded-full inline-block border border-rose-300">
                      เสี่ยงรุนแรง 8Q {item.high}
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 py-0.5 px-2 rounded-full inline-block border border-emerald-300">
                      ปลอดภัย
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Multi-Round Overall Comparison Charts Section */}
        <div className="lg:col-span-2">
          <OverallComparisonCharts
            patients={displayPatients}
            onViewPatientCompare={onViewPatientCompare || onViewPatient}
            title="เปรียบเทียบผลการประเมินหลายครั้งในภาพรวมทั้งหมด (ครั้งที่ 1 vs 2 vs 3...)"
          />
        </div>
      </div>
    </div>
  );
};
