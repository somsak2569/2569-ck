import React, { useState } from 'react';
import { PatientScreening, User } from '../types';
import { CHIANG_KLANG_TAMBONS } from '../data/chiangklangData';
import {
  getRiskColorBadge,
  getStressLevelDetails,
  getOASRiskBadge,
  getPatientAssessmentRounds,
  getPatientProgressSummary,
} from '../utils/assessment';
import { exportPatientDataToExcel } from '../utils/excelExport';
import { canUserModifyPatient } from '../utils/storage';
import { OverallComparisonCharts } from './AssessmentComparisonCharts';
import {
  Search,
  FileSpreadsheet,
  Eye,
  Edit3,
  Trash2,
  PhoneCall,
  UserPlus,
  ShieldAlert,
  MapPin,
  Calendar,
  X,
  PlusCircle,
  BarChart3,
  TrendingDown,
  TrendingUp,
  Minus,
  Users,
  Database,
  Download,
  Loader2,
} from 'lucide-react';

interface PatientListProps {
  currentUser: User;
  patients: PatientScreening[];
  onViewPatient: (patient: PatientScreening) => void;
  onViewPatientCompare: (patient: PatientScreening) => void;
  onAddAssessmentRound: (patient: PatientScreening) => void;
  onEditPatient: (patient: PatientScreening) => void;
  onDeletePatient: (patientId: string) => void;
  onStartNewScreening: () => void;
  onBackupDatabase?: () => void;
  isBackingUpDb?: boolean;
}

export const PatientList: React.FC<PatientListProps> = ({
  currentUser,
  patients,
  onViewPatient,
  onViewPatientCompare,
  onAddAssessmentRound,
  onEditPatient,
  onDeletePatient,
  onStartNewScreening,
  onBackupDatabase,
  isBackingUpDb = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [riskFilter, setRiskFilter] = useState<string>('ALL');
  const [tambonFilter, setTambonFilter] = useState<string>('ALL');
  const [activeView, setActiveView] = useState<'LIST' | 'COMPARE_OVERVIEW'>('LIST');
  const [patientToDelete, setPatientToDelete] = useState<PatientScreening | null>(null);

  // Filtered patients
  const filteredPatients = patients.filter((p) => {
    // Search query
    const matchSearch =
      !searchTerm ||
      p.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.idCard && p.idCard.includes(searchTerm)) ||
      p.villageName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.includes(searchTerm) ||
      (p.caregiverName && p.caregiverName.toLowerCase().includes(searchTerm.toLowerCase()));

    // Screening group filter
    let matchGroup = true;
    if (groupFilter !== 'ALL') {
      matchGroup = p.screeningGroup === groupFilter;
    }

    // Risk Level filter
    let matchRisk = true;
    if (riskFilter !== 'ALL') {
      if (riskFilter === 'HIGH') matchRisk = p.eightQ?.riskLevel === 'HIGH';
      else if (riskFilter === 'MEDIUM') matchRisk = p.eightQ?.riskLevel === 'MEDIUM';
      else if (riskFilter === 'LOW') matchRisk = p.eightQ?.riskLevel === 'LOW';
      else if (riskFilter === 'NONE') matchRisk = !p.eightQ || p.eightQ.riskLevel === 'NONE';
    }

    // Tambon filter
    let matchTambon = true;
    if (tambonFilter !== 'ALL') {
      matchTambon = p.tambon === tambonFilter;
    }

    return matchSearch && matchGroup && matchRisk && matchTambon;
  });

  const handleExport = () => {
    exportPatientDataToExcel(filteredPatients, currentUser, 'ทะเบียนคนไข้คัดกรอง_เชียงกลาง');
  };

  const confirmDelete = () => {
    if (patientToDelete) {
      onDeletePatient(patientToDelete.id);
      setPatientToDelete(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 pb-24">
      {/* Header bar */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600"></span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {currentUser.role === 'CITIZEN' ? 'ประวัติและผลการประเมินตนเอง' : 'ทะเบียนคนไข้ที่ได้รับการคัดกรอง'}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {currentUser.role === 'CITIZEN'
                ? `บันทึกประวัติการประเมินสุขภาพใจของ คุณ${currentUser.fullName}`
                : currentUser.role === 'ADMIN'
                ? 'แสดงข้อมูลทุกตำบลในอำเภอเชียงกลาง (สิทธิ์แอดมิน) • รองรับการบันทึกประเมินติดตามหลายครั้ง'
                : `แสดงข้อมูลในเขตรับผิดชอบ: ตำบล${currentUser.tambon} (${currentUser.hospital})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentUser.role !== 'CITIZEN' && onBackupDatabase && (
              <button
                type="button"
                onClick={onBackupDatabase}
                disabled={isBackingUpDb}
                className="px-3.5 py-2 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-60 text-indigo-900 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title="สำรองฐานข้อมูล (.JSON) และดาวน์โหลดลงเครื่อง"
              >
                {isBackingUpDb ? (
                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                ) : (
                  <Database className="w-4 h-4 text-indigo-600" />
                )}
                <Download className="w-3.5 h-3.5 text-indigo-700" />
                <span>{isBackingUpDb ? 'กำลังสำรอง DB...' : 'สำรอง DB (.JSON)'}</span>
              </button>
            )}
            <button
              onClick={handleExport}
              className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>ดาวน์โหลด Excel ({filteredPatients.length})</span>
            </button>
            <button
              onClick={onStartNewScreening}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{currentUser.role === 'CITIZEN' ? '+ ทำแบบประเมินตนเองใหม่' : '+ เพิ่มคนไข้ใหม่'}</span>
            </button>
          </div>
        </div>

        {/* Sub-view Switcher: Patient List vs Overall Multi-Round Comparison Charts */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveView('LIST')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border ${
              activeView === 'LIST'
                ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                : 'bg-rose-50/70 text-rose-900 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>รายชื่อทะเบียนคนไข้ ({filteredPatients.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('COMPARE_OVERVIEW')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border ${
              activeView === 'COMPARE_OVERVIEW'
                ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                : 'bg-rose-50/70 text-rose-900 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>กราฟเปรียบเทียบภาพรวมทั้งหมด</span>
          </button>
        </div>

        {/* Filter controls */}
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search box */}
          <div className={`${currentUser.role === 'ADMIN' ? 'lg:col-span-2' : 'sm:col-span-2 lg:col-span-3'} relative`}>
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อคนไข้, เลขบัตร, หมู่บ้าน, เบอร์โทร..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Screening Group Filter */}
          <div>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none bg-white font-medium text-slate-700"
            >
              <option value="ALL">กลุ่มคัดกรองทั้งหมด</option>
              <option value="DEPRESSION_SUICIDE">เครียดซึมเศร้า อยากตาย</option>
              <option value="VIOLENCE_RISK">กลุ่มเสี่ยงก่อความรุนแรง</option>
            </select>
          </div>

          {/* Risk Level Filter */}
          <div>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none bg-white font-medium text-slate-700"
            >
              <option value="ALL">ความเสี่ยงทั้งหมด</option>
              <option value="HIGH">🔴 เสี่ยงรุนแรง (8Q &gt;= 17)</option>
              <option value="MEDIUM">🟠 เสี่ยงปานกลาง (8Q 9-16)</option>
              <option value="LOW">🟡 เสี่ยงน้อย (8Q 1-8)</option>
              <option value="NONE">🟢 ปกติ / 0 คะแนน</option>
            </select>
          </div>

          {/* Tambon Filter (If Admin) */}
          {currentUser.role === 'ADMIN' && (
            <div>
              <select
                value={tambonFilter}
                onChange={(e) => setTambonFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border-2 border-rose-500 hover:border-rose-600 focus:border-rose-700 text-xs focus:ring-2 focus:ring-rose-400 outline-none bg-rose-50/50 font-bold text-rose-950 shadow-2xs"
              >
                <option value="ALL">📍 แสดงข้อมูลทุกตำบล (6 ตำบล)</option>
                {Object.keys(CHIANG_KLANG_TAMBONS).map((t) => (
                  <option key={t} value={t}>
                    📍 ข้อมูลตำบล{t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Overall Comparison Charts View */}
      {activeView === 'COMPARE_OVERVIEW' ? (
        <OverallComparisonCharts
          patients={filteredPatients}
          onViewPatientCompare={onViewPatientCompare}
          title="เปรียบเทียบผลการประเมินหลายครั้งในภาพรวมทั้งหมด (ตามตัวกรองปัจจุบัน)"
        />
      ) : filteredPatients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-800 text-sm">ไม่พบข้อมูลคนไข้ที่ตรงกับเงื่อนไข</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            ลองปรับเปลี่ยนคำค้นหา หรือกดปุ่มเพิ่มคนไข้ใหม่เพื่อเริ่มบันทึกแบบคัดกรอง
          </p>
          <button
            onClick={onStartNewScreening}
            className="px-4 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>บันทึกคัดกรองคนไข้ใหม่</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPatients.map((patient) => {
            const riskLevel = patient.eightQ?.riskLevel || 'NONE';
            const riskBadge = getRiskColorBadge(riskLevel);
            const canModify = canUserModifyPatient(currentUser, patient);
            const rounds = getPatientAssessmentRounds(patient);
            const progress = getPatientProgressSummary(patient);

            return (
              <div
                key={patient.id}
                className="bg-white rounded-2xl border border-rose-100/80 hover:border-rose-300 p-4 transition shadow-xs hover:shadow-md space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        onClick={() => onViewPatient(patient)}
                        className="font-bold text-base text-slate-900 hover:text-rose-700 cursor-pointer transition flex items-center gap-1"
                      >
                        {patient.fullName}
                      </h3>
                      <span className="text-xs text-slate-500">
                        ({patient.gender}, {patient.age} ปี)
                      </span>
                      <span
                        className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200"
                        title={`บันทึกแล้ว ${rounds.length} รอบการประเมิน`}
                      >
                        ประเมิน {rounds.length} ครั้ง
                      </span>
                      {rounds.length >= 2 && (
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                            progress.trend === 'IMPROVED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : progress.trend === 'WORSENED'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                          title={`เปรียบเทียบครั้งที่ 1 vs ครั้งที่ ${rounds.length}: 8Q ${progress.firstEightQ}→${progress.latestEightQ}, OAS ${progress.firstOAS}→${progress.latestOAS}`}
                        >
                          {progress.trend === 'IMPROVED' && <TrendingDown className="w-3 h-3" />}
                          {progress.trend === 'WORSENED' && <TrendingUp className="w-3 h-3" />}
                          {progress.trend === 'STABLE' && <Minus className="w-3 h-3" />}
                          <span>
                            {progress.trend === 'IMPROVED'
                              ? 'ดีขึ้น'
                              : progress.trend === 'WORSENED'
                              ? 'เฝ้าระวังเพิ่ม'
                              : 'คงที่'}{' '}
                            (8Q {progress.firstEightQ}→{progress.latestEightQ})
                          </span>
                        </span>
                      )}
                      {patient.screeningGroup && (
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            patient.screeningGroup === 'DEPRESSION_SUICIDE'
                              ? 'bg-pink-50 text-rose-800 border-pink-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {patient.screeningGroup === 'DEPRESSION_SUICIDE'
                            ? 'เครียดซึมเศร้า อยากตาย'
                            : 'กลุ่มเสี่ยงก่อความรุนแรง'}
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${riskBadge.badge}`}
                      >
                        {patient.eightQ ? `8Q: ${patient.eightQ.totalScore} คะแนน (${riskBadge.label})` : '2Q ปกติ'}
                      </span>
                      {(() => {
                        const stress = getStressLevelDetails(patient.stressAssessment?.level || 'NONE');
                        return (
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${stress.badgeClass} flex items-center gap-1`}
                            title={`ระดับความเครียด: ${stress.label}`}
                          >
                            <span>{stress.emoji}</span>
                            <span>{stress.label}</span>
                          </span>
                        );
                      })()}
                      {patient.oasAssessment && (() => {
                        const oBadge = getOASRiskBadge(patient.oasAssessment.riskLevel);
                        return (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${oBadge.bg} flex items-center gap-1`}
                            title={`พฤติกรรมก้าวร้าว OAS: ${patient.oasAssessment.totalScore}/16 คะแนน (${patient.oasAssessment.riskLabel})`}
                          >
                            <ShieldAlert className="w-3 h-3" />
                            <span>OAS: {patient.oasAssessment.totalScore} ({oBadge.label})</span>
                          </span>
                        );
                      })()}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      {patient.idCard && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <span className="text-slate-400">เลขบัตร:</span>
                          <span className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">{patient.idCard}</span>
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {patient.villageName}, ต.{patient.tambon}
                      </span>
                      {patient.phone && (
                        <span className="flex items-center gap-1">
                          <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                          <a
                            href={`tel:${patient.phone}`}
                            className="text-rose-700 hover:underline"
                          >
                            {patient.phone}
                          </a>
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        ล่าสุดเมื่อ {patient.screeningDate}
                      </span>
                    </div>
                  </div>

                  {/* Quick Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-start">
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => onAddAssessmentRound(patient)}
                        className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer"
                        title={`บันทึกผลประเมินรอบใหม่ (ครั้งที่ ${rounds.length + 1})`}
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>+ ครั้งที่ {rounds.length + 1}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onViewPatientCompare(patient)}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                      title="ดูกราฟเปรียบเทียบรายบุคคล"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>กราฟเปรียบเทียบ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onViewPatient(patient)}
                      className="px-2.5 py-1.5 rounded-lg bg-pink-50 hover:bg-pink-100 text-rose-800 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                      title="ดูรายละเอียดฉบับเต็ม"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden xs:inline">ดูข้อมูล</span>
                    </button>

                    {canModify && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditPatient(patient)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                          title="แก้ไขข้อมูลรอบล่าสุด"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span className="hidden xs:inline">แก้ไข</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPatientToDelete(patient)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition cursor-pointer"
                          title="ลบข้อมูล"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Chronic Diseases and Caregiver snippet */}
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-400">ปัจจัยเสี่ยง/โรค:</span>
                    {patient.chronicDiseases.length > 0 ? (
                      patient.chronicDiseases.slice(0, 3).map((d) => (
                        <span
                          key={d}
                          className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px]"
                        >
                          {d}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400 text-[11px]">-</span>
                    )}
                    {patient.chronicDiseases.length > 3 && (
                      <span className="text-slate-400 text-[11px]">
                        +{patient.chronicDiseases.length - 3}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-slate-500">
                    <span>
                      ผู้ดูแล: <strong>{patient.caregiverName || '-'}</strong>
                    </span>
                    {patient.caregiverPhone && (
                      <a
                        href={`tel:${patient.caregiverPhone}`}
                        className="text-rose-700 font-medium hover:underline inline-flex items-center gap-0.5"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>{patient.caregiverPhone}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {patientToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">ยืนยันการลบข้อมูล</h3>
                <p className="text-xs text-slate-500">การกระทำนี้ไม่สามารถย้อนกลับได้</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
              ท่านต้องการลบข้อมูลแบบประเมินของคนไข้{' '}
              <strong className="text-slate-900">{patientToDelete.fullName}</strong> ({patientToDelete.villageName}, ต.{patientToDelete.tambon}) ออกจากระบบใช่หรือไม่?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setPatientToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                ยืนยันลบข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

