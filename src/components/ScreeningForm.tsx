import React, { useState, useEffect } from 'react';
import { 
  PatientScreening, 
  User, 
  RiskLevel,
  ScreeningGroupType,
  StressLevel,
  StressAssessment,
  OASAssessment,
  AssessmentRound
} from '../types';
import { 
  CHIANG_KLANG_TAMBONS, 
  CHRONIC_DISEASE_OPTIONS 
} from '../data/chiangklangData';
import { 
  EIGHT_Q_QUESTIONS, 
  evaluateTwoQ, 
  calculateEightQ, 
  getRiskColorBadge,
  STRESS_LEVEL_OPTIONS,
  getStressLevelDetails,
  OAS_CATEGORIES,
  calculateOAS,
  getOASRiskBadge,
  getPatientAssessmentRounds,
  syncPatientLatestRound
} from '../utils/assessment';
import { 
  UserCheck, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle, 
  ShieldAlert, 
  PhoneCall, 
  Save, 
  X, 
  ArrowRight,
  Info,
  HeartHandshake,
  Smile,
  Activity,
  Megaphone,
  Hammer,
  UserX,
  Flame,
  Building2
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface ScreeningFormProps {
  currentUser: User;
  editingPatient?: PatientScreening | null;
  formMode?: 'NEW_PATIENT' | 'NEW_ROUND' | 'EDIT_PATIENT';
  editingRoundId?: string;
  onSave: (patient: PatientScreening) => void;
  onCancel: () => void;
}

export const ScreeningForm: React.FC<ScreeningFormProps> = ({
  currentUser,
  editingPatient,
  formMode,
  editingRoundId,
  onSave,
  onCancel,
}) => {
  const isCitizen = currentUser.role === 'CITIZEN';
  const resolvedMode: 'NEW_PATIENT' | 'NEW_ROUND' | 'EDIT_PATIENT' =
    formMode || (editingPatient ? 'EDIT_PATIENT' : 'NEW_PATIENT');

  const existingRounds = editingPatient ? getPatientAssessmentRounds(editingPatient) : [];
  const nextRoundNumber = existingRounds.length + 1;
  const targetEditRound: AssessmentRound | undefined =
    resolvedMode === 'EDIT_PATIENT' && editingPatient
      ? (editingRoundId
          ? existingRounds.find((r) => r.roundId === editingRoundId)
          : undefined) || existingRounds[existingRounds.length - 1]
      : undefined;
  const previousRound: AssessmentRound | undefined =
    resolvedMode === 'NEW_ROUND' && existingRounds.length > 0
      ? existingRounds[existingRounds.length - 1]
      : undefined;

  // 0. Screening Group Checkbox State (ส่วนแรกของแบบบันทึก: เลือกเช็คถูกอันใดอันหนึ่ง)
  const [screeningGroup, setScreeningGroup] = useState<ScreeningGroupType | undefined>(
    targetEditRound?.screeningGroup ?? editingPatient?.screeningGroup
  );
  const [groupError, setGroupError] = useState(false);

  // 1. Patient Demographics State
  const [fullName, setFullName] = useState(
    editingPatient?.fullName || (isCitizen ? currentUser.fullName : '')
  );
  const [idCard, setIdCard] = useState(
    editingPatient?.idCard || (isCitizen ? currentUser.idCard || '' : '')
  );
  const [age, setAge] = useState<number | ''>(
    editingPatient ? editingPatient.age : (isCitizen && currentUser.age ? currentUser.age : '')
  );
  const [gender, setGender] = useState<'ชาย' | 'หญิง' | 'อื่นๆ'>(
    editingPatient?.gender || (isCitizen && currentUser.gender ? currentUser.gender : 'ชาย')
  );
  const [addressNo, setAddressNo] = useState(
    editingPatient?.addressNo || (isCitizen ? currentUser.addressNo || '' : '')
  );

  // Handle ID card change (พิมพ์เลขประชาชนก็ได้ ถ้ามี - จัดรูปแบบเลขอัตโนมัติและไม่บังคับกรอก)
  const handleIdCardChange = (val: string) => {
    if (!val) {
      setIdCard('');
      return;
    }
    const digits = val.replace(/\D/g, '');
    const hasLetters = /[a-zA-Z]/.test(val);

    // หากเป็นตัวเลขล้วน จัดรูปแบบ 1-4-5-2-1 อัตโนมัติ (สูงสุด 13 หลัก)
    if (!hasLetters && digits.length > 0) {
      const trimmed = digits.slice(0, 13);
      let formatted = trimmed.slice(0, 1);
      if (trimmed.length > 1) formatted += '-' + trimmed.slice(1, Math.min(5, trimmed.length));
      if (trimmed.length > 5) formatted += '-' + trimmed.slice(5, Math.min(10, trimmed.length));
      if (trimmed.length > 10) formatted += '-' + trimmed.slice(10, Math.min(12, trimmed.length));
      if (trimmed.length > 12) formatted += '-' + trimmed.slice(12, 13);
      setIdCard(formatted);
    } else {
      setIdCard(val.slice(0, 20));
    }
  };
  
  // Tambon & Village
  const defaultTambon = editingPatient?.tambon 
    ? editingPatient.tambon 
    : (currentUser.tambon && currentUser.tambon !== 'ทั้งหมด' ? currentUser.tambon : 'เชียงกลาง');
  const [tambon, setTambon] = useState(defaultTambon);

  const availableVillages = CHIANG_KLANG_TAMBONS[tambon]?.villages || [];
  const defaultVillage = editingPatient?.villageName 
    ? editingPatient.villageName 
    : (currentUser.village && currentUser.village !== 'ทั้งหมด' ? currentUser.village : availableVillages[0] || '');
  const [villageName, setVillageName] = useState(defaultVillage);

  const availableHospitals = CHIANG_KLANG_TAMBONS[tambon]?.hospitals || [];
  const defaultHospital = editingPatient?.mentorHospital
    ? editingPatient.mentorHospital
    : (currentUser.hospital && currentUser.hospital !== 'โรงพยาบาลเชียงกลาง' && currentUser.hospital !== 'สสอ.เชียงกลาง' ? currentUser.hospital : availableHospitals[0] || 'รพ.เชียงกลาง');
  const [mentorHospital, setMentorHospital] = useState(defaultHospital);

  const [phone, setPhone] = useState(
    editingPatient?.phone || (isCitizen ? currentUser.phone : '')
  );
  const [chronicDiseases, setChronicDiseases] = useState<string[]>(editingPatient?.chronicDiseases || []);
  const [otherChronicDisease, setOtherChronicDisease] = useState(editingPatient?.otherChronicDisease || '');

  // Caregiver State
  const [caregiverName, setCaregiverName] = useState(editingPatient?.caregiverName || '');
  const [caregiverRelation, setCaregiverRelation] = useState(editingPatient?.caregiverRelation || '');
  const [caregiverPhone, setCaregiverPhone] = useState(editingPatient?.caregiverPhone || '');

  // 1.5 Stress Level State (เกณฑ์มาตรฐานกรมสุขภาพจิต พร้อมอิโมจิ ก่อนหัวข้อ 2Q Plus)
  const [selectedStressLevel, setSelectedStressLevel] = useState<StressLevel>(
    resolvedMode === 'NEW_ROUND'
      ? 'NONE'
      : targetEditRound?.stressAssessment?.level || editingPatient?.stressAssessment?.level || 'NONE'
  );

  // สิทธิ์การบันทึก OAS: เจ้าหน้าที่ รพ.สต./พี่เลี้ยง หรือ ผู้ดูแลระบบ
  const canRecordOAS = currentUser.role === 'HEALTH_OFFICER' || currentUser.role === 'ADMIN';

  // 2. OAS State (แบบประเมินพฤติกรรมก้าวร้าวรุนแรง Overt Aggression Scale: OAS)
  const initialOAS = resolvedMode === 'NEW_ROUND' ? undefined : (targetEditRound?.oasAssessment ?? editingPatient?.oasAssessment);
  const [oasVerbalScore, setOasVerbalScore] = useState<number>(initialOAS?.verbalScore ?? 0);
  const [oasPropertyScore, setOasPropertyScore] = useState<number>(initialOAS?.propertyScore ?? 0);
  const [oasSelfScore, setOasSelfScore] = useState<number>(initialOAS?.selfScore ?? 0);
  const [oasOtherScore, setOasOtherScore] = useState<number>(initialOAS?.otherScore ?? 0);
  const [oasNotes, setOasNotes] = useState<string>(initialOAS?.notes ?? '');

  const liveOAS = calculateOAS(
    oasVerbalScore,
    oasPropertyScore,
    oasSelfScore,
    oasOtherScore,
    {
      assessedByRole: canRecordOAS ? currentUser.roleLabel : initialOAS?.assessedByRole,
      assessedByName: canRecordOAS ? currentUser.fullName : initialOAS?.assessedByName,
      assessedDate: canRecordOAS ? (initialOAS?.assessedDate || new Date().toISOString().slice(0, 10)) : initialOAS?.assessedDate,
      notes: oasNotes,
    }
  );
  const oasRiskBadge = getOASRiskBadge(liveOAS.riskLevel);

  // 3. 2Q Plus State
  const initialTwoQ = resolvedMode === 'NEW_ROUND' ? undefined : (targetEditRound?.twoQ ?? editingPatient?.twoQ);
  const [q1Depressed, setQ1Depressed] = useState<boolean>(initialTwoQ?.q1Depressed || false);
  const [q2Anhedonia, setQ2Anhedonia] = useState<boolean>(initialTwoQ?.q2Anhedonia || false);
  const [qPlusSelfHarm, setQPlusSelfHarm] = useState<boolean>(initialTwoQ?.qPlusSelfHarm || false);

  // Derived 2Q status
  const twoQResult = evaluateTwoQ(q1Depressed, q2Anhedonia, qPlusSelfHarm);
  const is8QTriggered =
    twoQResult.hasDepressionRisk ||
    (resolvedMode !== 'NEW_ROUND' && !!(targetEditRound?.eightQTriggered ?? editingPatient?.eightQTriggered));

  // 3. 8Q Assessment State
  const initialEightQ = resolvedMode === 'NEW_ROUND' ? undefined : (targetEditRound?.eightQ ?? editingPatient?.eightQ);
  const [eightQAnswers, setEightQAnswers] = useState({
    q1WishDead: initialEightQ?.q1WishDead || 0,
    q2SelfHarmWant: initialEightQ?.q2SelfHarmWant || 0,
    q3SuicideThought: initialEightQ?.q3SuicideThought || 0,
    q4SuicidePlan: initialEightQ?.q4SuicidePlan || 0,
    q5SuicidePrepare: initialEightQ?.q5SuicidePrepare || 0,
    q6SelfHarmAttemptNonFatal: initialEightQ?.q6SelfHarmAttemptNonFatal || 0,
    q7SuicideAttemptFatal: initialEightQ?.q7SuicideAttemptFatal || 0,
    q8LifetimeAttempt: initialEightQ?.q8LifetimeAttempt || 0,
  });

  // Calculate live 8Q score
  const eightQResult = calculateEightQ(eightQAnswers);

  // 4. Follow-up & Survey info
  const defaultFollowUp = (): 'ปกติไม่ต้องติดตาม' | 'ติดตามเฝ้าระวัง' | 'ส่งต่อ รพ.สต.' | 'ส่งต่อด่วน รพ.เชียงกลาง' => {
    if (resolvedMode === 'EDIT_PATIENT' && (targetEditRound?.followUpStatus || editingPatient?.followUpStatus)) {
      return targetEditRound?.followUpStatus || editingPatient!.followUpStatus;
    }
    if (!twoQResult.hasDepressionRisk) return 'ปกติไม่ต้องติดตาม';
    if (eightQResult.riskLevel === 'HIGH') return 'ส่งต่อด่วน รพ.เชียงกลาง';
    if (eightQResult.riskLevel === 'MEDIUM') return 'ส่งต่อ รพ.สต.';
    return 'ติดตามเฝ้าระวัง';
  };

  const [followUpStatus, setFollowUpStatus] = useState<'ปกติไม่ต้องติดตาม' | 'ติดตามเฝ้าระวัง' | 'ส่งต่อ รพ.สต.' | 'ส่งต่อด่วน รพ.เชียงกลาง'>(defaultFollowUp());
  const [notes, setNotes] = useState(
    resolvedMode === 'NEW_ROUND' ? '' : (targetEditRound?.notes ?? editingPatient?.notes ?? '')
  );
  const [screeningDate, setScreeningDate] = useState(
    resolvedMode === 'NEW_ROUND'
      ? new Date().toISOString().slice(0, 10)
      : targetEditRound?.screeningDate || editingPatient?.screeningDate || new Date().toISOString().slice(0, 10)
  );

  // Update default follow-up when 8Q risk level shifts
  useEffect(() => {
    if (resolvedMode !== 'EDIT_PATIENT') {
      if (!twoQResult.hasDepressionRisk) {
        setFollowUpStatus('ปกติไม่ต้องติดตาม');
      } else if (eightQResult.riskLevel === 'HIGH') {
        setFollowUpStatus('ส่งต่อด่วน รพ.เชียงกลาง');
      } else if (eightQResult.riskLevel === 'MEDIUM') {
        setFollowUpStatus('ส่งต่อ รพ.สต.');
      } else {
        setFollowUpStatus('ติดตามเฝ้าระวัง');
      }
    }
  }, [twoQResult.hasDepressionRisk, eightQResult.riskLevel, resolvedMode]);

  // Handle Tambon change -> update available villages and hospitals
  const handleTambonChange = (newTambon: string) => {
    setTambon(newTambon);
    const newVillages = CHIANG_KLANG_TAMBONS[newTambon]?.villages || [];
    setVillageName(newVillages[0] || '');
    const newHospitals = CHIANG_KLANG_TAMBONS[newTambon]?.hospitals || [];
    setMentorHospital(newHospitals[0] || '');
  };

  const toggleChronicDisease = (item: string) => {
    if (chronicDiseases.includes(item)) {
      setChronicDiseases(chronicDiseases.filter((c) => c !== item));
    } else {
      setChronicDiseases([...chronicDiseases, item]);
    }
  };

  const handleEightQChange = (key: keyof typeof eightQAnswers, val: number) => {
    setEightQAnswers((prev) => ({
      ...prev,
      [key]: val,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!screeningGroup) {
      setGroupError(true);
      const el = document.getElementById('screening-group-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (!fullName.trim()) {
      alert('กรุณากรอกชื่อ-สกุล ของคนไข้');
      return;
    }

    if (!age || Number(age) < 1 || Number(age) > 130) {
      alert('กรุณากรอกอายุที่ถูกต้อง (1-130 ปี)');
      return;
    }

    const stressDetails = getStressLevelDetails(selectedStressLevel);
    const stressObj: StressAssessment = {
      level: selectedStressLevel,
      score: stressDetails.score,
      label: stressDetails.label,
      emoji: stressDetails.emoji,
      description: stressDetails.description,
    };

    const patientId = editingPatient ? editingPatient.id : `pt-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const roundOas = canRecordOAS
      ? liveOAS
      : resolvedMode === 'EDIT_PATIENT'
      ? (targetEditRound?.oasAssessment ?? editingPatient?.oasAssessment)
      : undefined;

    const currentRound: AssessmentRound = {
      roundId:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.roundId
          : `${patientId}-round-${Date.now()}`,
      roundNumber:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.roundNumber
          : resolvedMode === 'NEW_ROUND'
          ? nextRoundNumber
          : 1,
      screeningDate,
      screeningGroup,
      stressAssessment: stressObj,
      oasAssessment: roundOas,
      twoQ: twoQResult,
      eightQTriggered: is8QTriggered,
      eightQ: is8QTriggered ? eightQResult : undefined,
      followUpStatus,
      notes: notes.trim(),
      surveyorName:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.surveyorName
          : currentUser.fullName,
      surveyorRole:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.surveyorRole
          : isCitizen
          ? 'ประเมินตนเอง (บุคคลทั่วไป)'
          : currentUser.roleLabel,
      surveyorPhone:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.surveyorPhone
          : currentUser.phone,
      surveyorUserId:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.surveyorUserId
          : currentUser.id,
      recordedAt:
        resolvedMode === 'EDIT_PATIENT' && targetEditRound
          ? targetEditRound.recordedAt || nowIso
          : nowIso,
    };

    let updatedRounds: AssessmentRound[];
    if (resolvedMode === 'NEW_ROUND' && editingPatient) {
      updatedRounds = [...existingRounds, currentRound];
    } else if (resolvedMode === 'EDIT_PATIENT' && editingPatient) {
      updatedRounds = existingRounds.map((r) =>
        r.roundId === currentRound.roundId ? currentRound : r
      );
      if (!updatedRounds.some((r) => r.roundId === currentRound.roundId)) {
        updatedRounds = [currentRound];
      }
    } else {
      updatedRounds = [currentRound];
    }

    const basePatient: PatientScreening = {
      id: patientId,
      screeningDate,
      screeningGroup,
      fullName: fullName.trim(),
      idCard: idCard.trim(),
      age: Number(age),
      gender,
      addressNo: addressNo.trim(),
      villageNo: villageName.split(' ')[0] || '',
      villageName,
      tambon,
      district: 'เชียงกลาง',
      province: 'น่าน',
      phone: phone.trim(),
      chronicDiseases,
      otherChronicDisease: otherChronicDisease.trim(),

      caregiverName: caregiverName.trim(),
      caregiverRelation: caregiverRelation.trim(),
      caregiverPhone: caregiverPhone.trim(),

      stressAssessment: stressObj,
      oasAssessment: roundOas,
      twoQ: twoQResult,
      eightQTriggered: is8QTriggered,
      eightQ: is8QTriggered ? eightQResult : undefined,

      mentorHospital,
      surveyorName: editingPatient?.surveyorName || currentUser.fullName,
      surveyorRole: editingPatient?.surveyorRole || (isCitizen ? 'ประเมินตนเอง (บุคคลทั่วไป)' : currentUser.roleLabel),
      surveyorPhone: editingPatient?.surveyorPhone || currentUser.phone,
      surveyorUserId: editingPatient?.surveyorUserId || currentUser.id,

      followUpStatus,
      notes: notes.trim(),
      updatedAt: nowIso,
    };

    const patientData = syncPatientLatestRound(basePatient, updatedRounds);

    if (eightQResult.riskLevel === 'NONE' && !twoQResult.hasDepressionRisk) {
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      } catch (err) {}
    }

    onSave(patientData);
  };

  const riskBadge = getRiskColorBadge(is8QTriggered ? eightQResult.riskLevel : 'NONE');

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6 pb-24">
      {/* Title Bar */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5 mb-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {resolvedMode === 'NEW_ROUND'
                  ? `บันทึกการประเมินครั้งที่ ${nextRoundNumber} (ติดตามผล)`
                  : isCitizen
                  ? (editingPatient ? 'แก้ไขแบบประเมินสุขภาพใจตนเอง' : 'ทำแบบประเมินสุขภาพใจตนเอง')
                  : (editingPatient
                      ? `แก้ไขแบบประเมินคัดกรอง (ครั้งที่ ${targetEditRound?.roundNumber || 1})`
                      : 'บันทึกแบบประเมินคัดกรองคนไข้ (ครั้งที่ 1)')}
              </h2>
              {resolvedMode === 'NEW_ROUND' && (
                <span className="text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 px-2.5 py-0.5 rounded-full">
                  ครั้งที่ {nextRoundNumber}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {resolvedMode === 'NEW_ROUND' && editingPatient
                ? `บันทึกติดตามอาการต่อเนื่องของ ${editingPatient.fullName} เพื่อนำมาเปรียบเทียบแนวโน้มรายบุคคลและภาพรวม`
                : isCitizen
                ? 'ประเมินระดับความเครียด, คัดกรองภาวะซึมเศร้า (2Q Plus) และประเมินความเสี่ยงการฆ่าตัวตาย (8Q)'
                : 'ระบบคัดกรอง 2Q Plus และ 8Q กรมสุขภาพจิต • อ.เชียงกลาง จ.น่าน'}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <UserCheck className="w-4 h-4 text-rose-600" />
            <span>
              {isCitizen ? 'ผู้ประเมินตนเอง: ' : 'ผู้ประเมิน: '}
              <strong className="text-slate-800">{currentUser.fullName}</strong>
            </span>
          </div>
        </div>

        {/* Previous Round Reference Banner when recording NEW_ROUND */}
        {previousRound && (
          <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs flex flex-wrap items-center justify-between gap-2 text-amber-950">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-800">
                อ้างอิงผลครั้งก่อนหน้า (ครั้งที่ {previousRound.roundNumber} เมื่อ {previousRound.screeningDate}):
              </span>
              <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200 font-semibold">
                8Q: {previousRound.eightQ?.totalScore ?? 0} คะแนน
              </span>
              <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200 font-semibold">
                OAS: {previousRound.oasAssessment?.totalScore ?? 0}/16
              </span>
              <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200 font-semibold">
                {getStressLevelDetails(previousRound.stressAssessment?.level || 'NONE').emoji}{' '}
                {getStressLevelDetails(previousRound.stressAssessment?.level || 'NONE').label}
              </span>
            </div>
            <span className="text-[11px] text-amber-700 font-medium">
              สถานะเดิม: {previousRound.followUpStatus}
            </span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: Patient Demographic & Chronic Disease */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <span className="w-6 h-6 rounded-full bg-rose-100 text-rose-800 font-bold text-xs flex items-center justify-center">
              1
            </span>
            <h3 className="font-bold text-slate-800 text-base">
              ข้อมูลทั่วไปคนไข้ (ผู้รับการประเมิน)
            </h3>
          </div>

          {/* ประเภทกลุ่มคัดกรอง (เช็คถูกเลือกอันใดอันหนึ่ง) */}
          <div
            id="screening-group-section"
            className={`p-3.5 sm:p-4 rounded-2xl border-2 transition-all space-y-2.5 ${
              groupError
                ? 'bg-rose-50/90 border-rose-500 ring-2 ring-rose-300/60'
                : 'bg-pink-50/60 border-pink-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs sm:text-sm font-bold text-rose-950 flex items-center gap-1.5">
                <span>ประเภทกลุ่มเป้าหมายการคัดกรอง</span>
                <span className="text-rose-600">*</span>
                <span className="text-[11px] font-medium text-rose-700 bg-white/80 px-2 py-0.5 rounded-md border border-pink-200">
                  กรุณาเลือกเช็คถูกอย่างใดอย่างหนึ่ง
                </span>
              </label>
              {groupError && (
                <span className="text-xs font-bold text-rose-600 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>กรุณาเลือกเช็คถูก 1 ข้อก่อนบันทึก</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Checkbox 1: เครียดซึมเศร้า อยากตาย */}
              <label
                className={`flex items-center gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all select-none ${
                  screeningGroup === 'DEPRESSION_SUICIDE'
                    ? 'bg-white border-rose-600 shadow-sm ring-2 ring-rose-400/30'
                    : 'bg-white/90 border-slate-200 hover:border-rose-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={screeningGroup === 'DEPRESSION_SUICIDE'}
                  onChange={() => {
                    setScreeningGroup((prev) =>
                      prev === 'DEPRESSION_SUICIDE' ? undefined : 'DEPRESSION_SUICIDE'
                    );
                    setGroupError(false);
                  }}
                  className="w-5 h-5 rounded border-slate-300 accent-rose-600 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-rose-950">
                    เครียดซึมเศร้า อยากตาย
                  </div>
                  <div className="text-[11px] text-slate-500">
                    ผู้มีภาวะเครียด ซึมเศร้า ท้อแท้ หรือมีความเสี่ยงทำร้ายตนเอง
                  </div>
                </div>
              </label>

              {/* Checkbox 2: กลุ่มเสี่ยงก่อความรุนแรง */}
              <label
                className={`flex items-center gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all select-none ${
                  screeningGroup === 'VIOLENCE_RISK'
                    ? 'bg-white border-amber-600 shadow-sm ring-2 ring-amber-400/30'
                    : 'bg-white/90 border-slate-200 hover:border-amber-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={screeningGroup === 'VIOLENCE_RISK'}
                  onChange={() => {
                    setScreeningGroup((prev) =>
                      prev === 'VIOLENCE_RISK' ? undefined : 'VIOLENCE_RISK'
                    );
                    setGroupError(false);
                  }}
                  className="w-5 h-5 rounded border-slate-300 accent-amber-600 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-amber-950">
                    กลุ่มเสี่ยงก่อความรุนแรง
                  </div>
                  <div className="text-[11px] text-slate-500">
                    ผู้มีพฤติกรรมก้าวร้าว คุกคาม ใช้สารเสพติด/สุรา หรือเสี่ยงก่อเหตุรุนแรง
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {/* Full Name */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อ - สกุล <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="เช่น นายคำปัน มะโนชัย"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition"
              />
            </div>

            {/* Age */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                อายุ (ปี) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                max={125}
                value={age}
                onChange={(e) => setAge(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="เช่น 56"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition"
              />
            </div>

            {/* Gender */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เพศ
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition bg-white"
              >
                <option value="ชาย">ชาย</option>
                <option value="หญิง">หญิง</option>
                <option value="อื่นๆ">อื่นๆ</option>
              </select>
            </div>

            {/* ID Card */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เลขประจำตัวประชาชน <span className="text-slate-400 font-normal">(ถ้ามี / ไม่บังคับ)</span>
              </label>
              <input
                type="text"
                value={idCard}
                onChange={(e) => handleIdCardChange(e.target.value)}
                placeholder="ถ้ามี / ไม่บังคับ"
                maxLength={17}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition placeholder:text-slate-400"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เบอร์โทรศัพท์คนไข้
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="เช่น 081-234-5678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition"
              />
            </div>
          </div>

          {/* Address Information (Specific to Chiang Klang District) */}
          <div className="pt-2">
            <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
              ที่อยู่ (ในอำเภอเชียงกลาง จังหวัดน่าน)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">บ้านเลขที่</label>
                <input
                  type="text"
                  value={addressNo}
                  onChange={(e) => setAddressNo(e.target.value)}
                  placeholder="เช่น 45/2"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  ตำบล <span className="text-rose-500">*</span>
                </label>
                <select
                  value={tambon}
                  onChange={(e) => handleTambonChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none bg-white font-medium text-rose-950"
                >
                  {Object.keys(CHIANG_KLANG_TAMBONS).map((t) => (
                    <option key={t} value={t}>
                      ตำบล{t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  หมู่บ้าน <span className="text-rose-500">*</span>
                </label>
                <select
                  value={villageName}
                  onChange={(e) => setVillageName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none bg-white font-medium"
                >
                  {villageName && !availableVillages.includes(villageName) && (
                    <option value={villageName}>{villageName}</option>
                  )}
                  {availableVillages.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mentor Hospital */}
            <div className="mt-3">
              <label className="block text-xs text-slate-600 mb-1">
                รพ.สต. พี่เลี้ยง ในเขตรับผิดชอบ
              </label>
              <select
                value={mentorHospital}
                onChange={(e) => setMentorHospital(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none bg-slate-50 font-medium text-slate-800"
              >
                {availableHospitals.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Chronic Diseases & Risk Factors */}
          <div className="pt-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              โรคประจำตัว / ปัจจัยเสี่ยงที่ตรวจพบ (เลือกได้มากกว่า 1 ข้อ)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
              {CHRONIC_DISEASE_OPTIONS.map((item) => {
                const checked = chronicDiseases.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleChronicDisease(item)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition ${
                      checked
                        ? 'border-rose-500 bg-rose-50/80 text-rose-950 font-medium shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center border text-[10px] shrink-0 ${
                        checked
                          ? 'bg-rose-600 border-rose-600 text-white font-bold'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && '✓'}
                    </div>
                    <span className="truncate">{item}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3">
              <input
                type="text"
                value={otherChronicDisease}
                onChange={(e) => setOtherChronicDisease(e.target.value)}
                placeholder="ระบุโรคประจำตัว หรือปัจจัยเสี่ยงอื่นๆ เพิ่มเติม (ถ้ามี)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
              />
            </div>
          </div>

          {/* Caregiver Information */}
          <div className="pt-3 border-t border-slate-100">
            <h4 className="text-xs font-bold text-slate-700 mb-2">
              ข้อมูลผู้ดูแล (Caregiver / ญาติใกล้ชิด)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">ชื่อ - สกุล ผู้ดูแล</label>
                <input
                  type="text"
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  placeholder="เช่น นางบัวลอย วงศ์เมืองน่าน"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">ความสัมพันธ์กับคนไข้</label>
                <input
                  type="text"
                  value={caregiverRelation}
                  onChange={(e) => setCaregiverRelation(e.target.value)}
                  placeholder="เช่น ภรรยา, บุตร, มารดา, เพื่อนบ้าน"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">เบอร์โทรศัพท์ผู้ดูแล</label>
                <input
                  type="tel"
                  value={caregiverPhone}
                  onChange={(e) => setCaregiverPhone(e.target.value)}
                  placeholder="เช่น 089-112-3345"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 1.5: แบบจัดระดับความเครียดตามเกณฑ์มาตรฐานกรมสุขภาพจิต (ไอคอนอิโมจิ) ก่อน 2Q Plus */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center">
                ★
              </span>
              <div>
                <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                  <span>แบบจัดระดับความเครียดตามเกณฑ์มาตรฐานกรมสุขภาพจิต</span>
                  <span className="text-xs font-normal text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    Mental Health Check-in
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  ประเมินระดับความเครียดในเบื้องต้นเพื่อสังเกตสัญญาณสุขภาพจิต ก่อนทำแบบประเมิน 2Q Plus
                </p>
              </div>
            </div>

            {/* Current Selected Badge */}
            {(() => {
              const current = getStressLevelDetails(selectedStressLevel);
              return (
                <div className="flex items-center gap-1.5 self-start sm:self-auto">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${current.badgeClass}`}>
                    <span className="text-base">{current.emoji}</span>
                    <span>{current.label}</span>
                  </span>
                </div>
              );
            })()}
          </div>

          {/* Emoji Selection Grid */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <span>เลือกไอคอนอิโมจิที่ตรงกับสภาวะอารมณ์/ความเครียดของผู้รับการประเมิน:</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {STRESS_LEVEL_OPTIONS.map((opt) => {
                const isSelected = selectedStressLevel === opt.level;
                return (
                  <button
                    type="button"
                    key={opt.level}
                    onClick={() => setSelectedStressLevel(opt.level)}
                    className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer text-left flex flex-col justify-between group relative ${
                      isSelected
                        ? `${opt.bgClass} ${opt.borderClass} shadow-md ring-2 ring-rose-500/40 scale-[1.02]`
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {/* Top Emoji & Check */}
                    <div className="flex items-start justify-between">
                      <div className="text-3xl sm:text-4xl filter group-hover:scale-110 transition-transform">
                        {opt.emoji}
                      </div>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs shadow-2xs font-bold">
                          ✓
                        </span>
                      )}
                    </div>

                    {/* Level Label */}
                    <div className="mt-3">
                      <div className="font-bold text-xs sm:text-sm text-slate-900 leading-snug">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-tight line-clamp-3">
                        {opt.description}
                      </div>
                    </div>

                    {/* Level bar indicator */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400 font-medium">ระดับ {opt.score}/5</span>
                      <span
                        className="font-bold px-1.5 py-0.2 rounded"
                        style={{ color: opt.color, backgroundColor: `${opt.color}15` }}
                      >
                        {isSelected ? 'เลือกอยู่' : 'คลิกเลือก'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Recommendation note according to Department of Mental Health */}
            {(() => {
              const current = getStressLevelDetails(selectedStressLevel);
              return (
                <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-3 transition-all ${
                  selectedStressLevel === 'SEVERE'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : selectedStressLevel === 'MODERATE'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : selectedStressLevel === 'MILD'
                    ? 'bg-blue-50 border-blue-200 text-blue-900'
                    : selectedStressLevel === 'LOW'
                    ? 'bg-cyan-50 border-cyan-200 text-cyan-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}>
                  <span className="text-2xl shrink-0 mt-0.5">{current.emoji}</span>
                  <div className="space-y-1">
                    <span className="font-bold text-sm block">{current.title}:</span>
                    <p className="text-slate-700 leading-relaxed">
                      {current.description}
                    </p>
                    {selectedStressLevel === 'SEVERE' && (
                      <span className="text-rose-700 font-bold block pt-1">
                        ⚠️ ผู้รับการประเมินมีความเครียดระดับสูงมาก ควรให้ความสำคัญเป็นพิเศษในการประเมินแบบ 2Q Plus และ 8Q ถัดไป
                      </span>
                    )}
                    {selectedStressLevel === 'MODERATE' && (
                      <span className="text-amber-700 font-bold block pt-1">
                        ⚠️ มีความเครียดสูง ควรสอบถามปัจจัยกระตุ้นและเฝ้าระวังความเสี่ยงโรคซึมเศร้าในหัวข้อถัดไป
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* SECTION 2: 2Q PLUS Assessment */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-rose-100 text-rose-800 font-bold text-xs flex items-center justify-center">
                2
              </span>
              <div>
                <h3 className="font-bold text-slate-800 text-base">
                  แบบประเมินความเสี่ยงโรคซึมเศร้าและฆ่าตัวตาย (2Q Plus)
                </h3>
                <p className="text-xs text-slate-500">
                  ในช่วง 2 สัปดาห์ที่ผ่านมารวมถึงวันนี้
                </p>
              </div>
            </div>

            <div className="text-right">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                  twoQResult.hasDepressionRisk
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}
              >
                {twoQResult.hasDepressionRisk ? '⚠️ พบความเสี่ยง' : '✓ ปกติ'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {/* Question 1 */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm text-slate-800 font-medium">
                  <span className="font-bold text-rose-700 mr-1.5">ข้อ 1:</span>
                  ใน 2 สัปดาห์ที่ผ่านมารวมวันนี้ <span className="font-semibold text-slate-900">ท่านรู้สึกหดหู่ เศร้า หรือท้อแท้สิ้นหวังหรือไม่</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setQ1Depressed(false)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      !q1Depressed
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    ไม่มี
                  </button>
                  <button
                    type="button"
                    onClick={() => setQ1Depressed(true)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      q1Depressed
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    มี
                  </button>
                </div>
              </div>
            </div>

            {/* Question 2 */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm text-slate-800 font-medium">
                  <span className="font-bold text-rose-700 mr-1.5">ข้อ 2:</span>
                  ใน 2 สัปดาห์ที่ผ่านมารวมวันนี้ <span className="font-semibold text-slate-900">ท่านรู้สึกเบื่อ ทำอะไรก็ไม่เพลิดเพลินหรือไม่</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setQ2Anhedonia(false)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      !q2Anhedonia
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    ไม่มี
                  </button>
                  <button
                    type="button"
                    onClick={() => setQ2Anhedonia(true)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      q2Anhedonia
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    มี
                  </button>
                </div>
              </div>
            </div>

            {/* Question Plus */}
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 hover:bg-amber-50/70 transition">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm text-slate-800 font-medium">
                  <span className="font-bold text-amber-700 mr-1.5">ข้อ Plus:</span>
                  ใน 2 สัปดาห์ที่ผ่านมารวมวันนี้ <span className="font-semibold text-slate-900">ท่านมีความคิดอยากทำร้ายตนเอง หรือคิดว่าตายไปจะดีกว่าหรือไม่</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setQPlusSelfHarm(false)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      !qPlusSelfHarm
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    ไม่มี
                  </button>
                  <button
                    type="button"
                    onClick={() => setQPlusSelfHarm(true)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      qPlusSelfHarm
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    มี
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2Q Interpretation Banner */}
          <div
            className={`p-3.5 rounded-xl border flex items-start gap-3 transition ${
              twoQResult.hasDepressionRisk
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}
          >
            {twoQResult.hasDepressionRisk ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs sm:text-sm">
              {twoQResult.hasDepressionRisk ? (
                <>
                  <div className="font-bold text-amber-900">
                    แปลผล 2Q Plus: มีความเสี่ยงซึมเศร้า (ตอบ "มี" อย่างน้อย 1 ข้อ)
                  </div>
                  <div className="text-amber-800 mt-0.5 text-xs">
                    ระบบเปิดแบบประเมินการฆ่าตัวตาย (8Q) อัตโนมัติตามเกณฑ์กรมสุขภาพจิต เพื่อประเมินระดับความรุนแรงและวางแผนการช่วยเหลือทันที
                  </div>
                </>
              ) : (
                <>
                  <div className="font-bold text-emerald-900">
                    แปลผล 2Q Plus: ปกติ / ไม่พบความเสี่ยงโรคซึมเศร้าในปัจจุบัน
                  </div>
                  <div className="text-emerald-800 mt-0.5 text-xs">
                    ตอบ "ไม่มี" ครบทั้ง 3 ข้อ แนะนำให้กำลังใจและติดตามตามรอบปกติ
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3: แบบประเมินพฤติกรรมก้าวร้าวรุนแรง (Overt Aggression Scale: OAS) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-rose-100 text-rose-800 font-bold text-xs flex items-center justify-center">
                3
              </span>
              <div>
                <h3 className="font-bold text-slate-800 text-base flex flex-wrap items-center gap-2">
                  <span>แบบประเมินพฤติกรรมก้าวร้าวรุนแรง (Overt Aggression Scale: OAS)</span>
                  <span className="text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">
                    สำหรับ จนท. รพ.สต./พี่เลี้ยง
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  ประเมินพฤติกรรมก้าวร้าว 4 หมวดมาตรฐานจิตเวช เพื่อเฝ้าระวังความรุนแรงและวางแผนเผชิญเหตุ
                </p>
              </div>
            </div>

            {/* Current OAS Score & Risk Badge */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-xl">
                รวม: <strong className="text-sm text-slate-900">{liveOAS.totalScore}</strong>/16 คะแนน
              </span>
              <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${oasRiskBadge.bg}`}>
                <span className={`w-2 h-2 rounded-full ${oasRiskBadge.badge}`}></span>
                <span>{oasRiskBadge.label}</span>
              </span>
            </div>
          </div>

          {/* Conditional based on whether current user has rights to record OAS */}
          {!canRecordOAS ? (
            /* For VHV (นสช.) or General Citizens (บุคคลทั่วไป) */
            <div className="p-4 rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/50 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Building2 className="w-5 h-5 text-rose-700" />
                </div>
                <div className="flex-1">
                  <div className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-1.5">
                    <span>ส่วนนี้สำหรับเจ้าหน้าที่ รพ.สต. (พี่เลี้ยง) หรือผู้ดูแลระบบ เป็นผู้ประเมินและบันทึก</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    แบบประเมินพฤติกรรมก้าวร้าวรุนแรง (OAS) เป็นการประเมินทางคลินิก 4 ด้าน (วาจา, สิ่งของ, ตนเอง, ผู้อื่น) โดยบุคลากรสาธารณสุขประจำ รพ.สต. พี่เลี้ยงจะทำการตรวจประเมินและบันทึกผล
                  </p>
                </div>
              </div>

              {editingPatient?.oasAssessment ? (
                /* Previously recorded OAS data exists */
                <div className="bg-white p-3.5 rounded-xl border border-rose-200 space-y-2 mt-2">
                  <div className="flex flex-wrap items-center justify-between text-xs font-semibold text-slate-700 border-b border-slate-100 pb-2">
                    <span className="flex items-center gap-1.5 text-rose-900 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ผลการประเมิน OAS ล่าสุดโดยเจ้าหน้าที่ รพ.สต.:
                    </span>
                    <span>
                      {editingPatient.oasAssessment.assessedDate} ({editingPatient.oasAssessment.assessedByName || 'เจ้าหน้าที่'})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">1. วาจา</div>
                      <div className="font-bold text-slate-800">{editingPatient.oasAssessment.verbalScore}/4 คะแนน</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">2. สิ่งของ/ทรัพย์สิน</div>
                      <div className="font-bold text-slate-800">{editingPatient.oasAssessment.propertyScore}/4 คะแนน</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">3. ตนเอง</div>
                      <div className="font-bold text-slate-800">{editingPatient.oasAssessment.selfScore}/4 คะแนน</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">4. ผู้อื่น</div>
                      <div className="font-bold text-slate-800">{editingPatient.oasAssessment.otherScore}/4 คะแนน</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-semibold text-slate-600">
                      รวม: {editingPatient.oasAssessment.totalScore} คะแนน
                    </span>
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getOASRiskBadge(editingPatient.oasAssessment.riskLevel).bg}`}>
                      {editingPatient.oasAssessment.riskLabel}
                    </span>
                  </div>
                  {editingPatient.oasAssessment.notes && (
                    <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200 mt-1">
                      <strong>บันทึกเพิ่มเติม:</strong> {editingPatient.oasAssessment.notes}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white/80 p-3 rounded-xl border border-rose-200 text-xs text-rose-900 flex items-center gap-2">
                  <Info className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>ยังไม่มีการบันทึกประเมิน OAS สำหรับคนไข้รายนี้ (รพ.สต. พี่เลี้ยงจะดำเนินการเมื่อรับการประสาน/ส่งต่อ)</span>
                </div>
              )}
            </div>
          ) : (
            /* Authorized Health Officer / Admin Form Input */
            <div className="space-y-4">
              {/* Active Recorder Banner */}
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-rose-950">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>
                    ผู้บันทึกการประเมิน: <strong>{currentUser.fullName}</strong> ({currentUser.roleLabel})
                  </span>
                </div>
                <div className="text-[11px] text-rose-700 font-medium">
                  {currentUser.hospital || 'รพ.เชียงกลาง'}
                </div>
              </div>

              {/* 4 Categories */}
              <div className="space-y-4">
                {OAS_CATEGORIES.map((cat, catIdx) => {
                  const currentScore =
                    cat.id === 'verbalScore'
                      ? oasVerbalScore
                      : cat.id === 'propertyScore'
                      ? oasPropertyScore
                      : cat.id === 'selfScore'
                      ? oasSelfScore
                      : oasOtherScore;

                  const setScore = (val: number) => {
                    if (cat.id === 'verbalScore') setOasVerbalScore(val);
                    else if (cat.id === 'propertyScore') setOasPropertyScore(val);
                    else if (cat.id === 'selfScore') setOasSelfScore(val);
                    else setOasOtherScore(val);
                  };

                  return (
                    <div
                      key={cat.id}
                      className="p-3.5 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 transition space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {catIdx + 1}
                          </span>
                          <div>
                            <div className="font-bold text-slate-800 text-xs sm:text-sm">
                              {cat.title}
                            </div>
                            <div className="text-[11px] text-slate-500">{cat.subtitle}</div>
                          </div>
                        </div>

                        <span
                          className={`self-end sm:self-auto text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                            currentScore === 4
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : currentScore >= 2
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : currentScore === 1
                              ? 'bg-yellow-100 text-yellow-900 border-yellow-300'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          }`}
                        >
                          {currentScore} / 4 คะแนน
                        </span>
                      </div>

                      {/* 5 Options Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        {cat.options.map((opt) => {
                          const isSelected = currentScore === opt.score;
                          return (
                            <button
                              type="button"
                              key={opt.score}
                              onClick={() => setScore(opt.score)}
                              className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                                isSelected
                                  ? opt.score === 4
                                    ? 'bg-rose-600 text-white border-rose-700 shadow-xs ring-2 ring-rose-400'
                                    : opt.score >= 2
                                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs ring-2 ring-amber-400'
                                    : opt.score === 1
                                    ? 'bg-yellow-500 text-white border-yellow-600 shadow-xs ring-2 ring-yellow-400'
                                    : 'bg-emerald-600 text-white border-emerald-700 shadow-xs ring-2 ring-emerald-400'
                                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className={`text-[11px] font-bold ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                                  {opt.label.split(':')[0]}
                                </span>
                                {isSelected && (
                                  <span className="text-xs font-black">✓</span>
                                )}
                              </div>
                              <p className={`text-[11px] leading-snug ${isSelected ? 'text-white/95' : 'text-slate-500'}`}>
                                {opt.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Real-time OAS Clinical Interpretation & Action Plan Banner */}
              <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${oasRiskBadge.bg}`}>
                <div className="flex items-start gap-3">
                  <ShieldAlert className={`w-6 h-6 shrink-0 mt-0.5 ${oasRiskBadge.text}`} />
                  <div>
                    <div className="font-extrabold text-sm flex items-center gap-2">
                      <span>แปลผล OAS: {liveOAS.riskLabel}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white/70">
                        รวม {liveOAS.totalScore} คะแนน
                      </span>
                    </div>
                    <p className="text-xs mt-1 leading-relaxed opacity-90">
                      {oasRiskBadge.recommendation}
                    </p>
                  </div>
                </div>

                {liveOAS.riskLevel === 'HIGH' && (
                  <span className="self-end sm:self-auto bg-rose-700 text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs shrink-0 flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-300" />
                    <span>เคสวิกฤตความรุนแรงสูง</span>
                  </span>
                )}
              </div>

              {/* Additional Observation Notes for OAS */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  บันทึกลักษณะพฤติกรรมก้าวร้าว/สิ่งกระตุ้นเพิ่มเติม (ถ้ามี):
                </label>
                <input
                  type="text"
                  value={oasNotes}
                  onChange={(e) => setOasNotes(e.target.value)}
                  placeholder="เช่น ผู้ป่วยเริ่มมีพฤติกรรมก้าวร้าวเมื่อขาดยา มีอาการประสาทหลอนสั่งให้ทำร้ายตนเอง หรือตะโกนด่าเพื่อนบ้าน"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500 bg-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECTION 4: 8Q Suicide Risk Assessment (Auto-triggered when 2Q is positive or manually opened) */}
        {is8QTriggered ? (
          <div className="bg-white rounded-2xl shadow-sm border-2 border-rose-200 p-4 sm:p-6 space-y-4 animate-in fade-in slide-in-from-top-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-rose-100">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-rose-600 text-white font-bold text-xs flex items-center justify-center">
                  4
                </span>
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <span>แบบประเมินการฆ่าตัวตาย (8Q) กรมสุขภาพจิต</span>
                    <span className="bg-rose-100 text-rose-800 text-[11px] px-2 py-0.5 rounded-full font-semibold border border-rose-200">
                      8 ข้อคำถาม
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    ข้อ 1-7 ในช่วง 1 เดือนที่ผ่านมา และ ข้อ 8 ตลอดชีวิตที่ผ่านมา
                  </p>
                </div>
              </div>

              {/* Live Score Display */}
              <div className="flex items-center gap-2 bg-rose-50 px-3.5 py-1.5 rounded-xl border border-rose-200 self-start sm:self-auto">
                <div className="text-right">
                  <div className="text-[10px] text-rose-700 font-semibold uppercase">คะแนนรวม 8Q</div>
                  <div className="text-lg font-bold text-rose-800 leading-none">
                    {eightQResult.totalScore} <span className="text-xs font-normal text-slate-600">คะแนน</span>
                  </div>
                </div>
                <div className={`px-2.5 py-1 rounded-lg text-xs font-bold ${riskBadge.badge}`}>
                  {riskBadge.label}
                </div>
              </div>
            </div>

            {/* 8Q Questions List */}
            <div className="space-y-3">
              {EIGHT_Q_QUESTIONS.map((q) => {
                const currentScore = eightQAnswers[q.id as keyof typeof eightQAnswers];
                const isYes = currentScore > 0;

                return (
                  <div
                    key={q.id}
                    className={`p-3.5 rounded-xl border transition ${
                      isYes
                        ? 'bg-rose-50/60 border-rose-300'
                        : 'bg-slate-50/60 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-sm font-semibold text-slate-800">
                          <span className="text-rose-700 mr-1.5">ข้อที่ {q.number}:</span>
                          {q.question}
                          {isYes && (
                            <span className="ml-2 text-xs font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                              +{q.yesScore} คะแนน
                            </span>
                          )}
                        </div>
                        {q.subText && (
                          <div className="text-xs text-slate-500 leading-tight">
                            {q.subText}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => handleEightQChange(q.id as keyof typeof eightQAnswers, q.noScore)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                            !isYes
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ไม่มี (0)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEightQChange(q.id as keyof typeof eightQAnswers, q.yesScore)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                            isYes
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          มี (+{q.yesScore})
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 8Q Interpretation & Action Guide */}
            <div className={`p-4 rounded-xl border ${riskBadge.bg} space-y-2 mt-4`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-700" />
                  <span className="font-bold text-sm">
                    ผลการประเมิน 8Q: {eightQResult.riskLabel}
                  </span>
                </div>
              </div>

              {/* Clinical Intervention Guidance based on Score */}
              <div className="text-xs text-slate-700 space-y-1.5 pt-1">
                {eightQResult.riskLevel === 'HIGH' && (
                  <div className="bg-white/90 p-3 rounded-lg border border-rose-300 text-rose-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-rose-700">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      แนวทางปฏิบัติกรณีเสี่ยงรุนแรง (คะแนน &gt;= 17):
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-rose-800">
                      <li><strong>ห้ามปล่อยให้อยู่ตามลำพังเด็ดขาด</strong> ตลอด 24 ชั่วโมง</li>
                      <li>ให้ญาติหรือผู้ดูแลเก็บสิ่งของอันตราย (เชือก อาวุธ ยาฆ่าแมลง ยาเม็ดจำนวนมาก)</li>
                      <li>ประสานส่งต่อด่วนไปยัง <strong>สายด่วน ศูนย์พึ่งพาได้ รพ.เชียงกลาง (หมออรทัย) 0979184142</strong>, <strong>รพ.เชียงกลาง (054-791111)</strong> หรือสายด่วน <strong>1669 / 1323</strong></li>
                      <li>แจ้ง รพ.สต. พี่เลี้ยง และผู้ดูแลระบบ โรงพยาบาลเชียงกลาง เพื่อติดตามต่อเนื่อง</li>
                    </ul>
                  </div>
                )}

                {eightQResult.riskLevel === 'MEDIUM' && (
                  <div className="bg-white/90 p-3 rounded-lg border border-amber-300 text-amber-900 space-y-1">
                    <div className="font-bold text-amber-800">
                      แนวทางปฏิบัติกรณีเสี่ยงปานกลาง (คะแนน 9 - 16):
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-amber-900">
                      <li>ส่งต่อ รพ.สต. พี่เลี้ยง เพื่อให้พยาบาลหรือแพทย์ตรวจประเมินซ้ำ</li>
                      <li>ทีม นสช. เยี่ยมบ้านติดตามอาการสัปดาห์ละ 1-2 ครั้ง</li>
                      <li>ให้เบอร์ติดต่อญาติ และสายด่วนสุขภาพจิต 1323</li>
                    </ul>
                  </div>
                )}

                {eightQResult.riskLevel === 'LOW' && (
                  <div className="bg-white/90 p-3 rounded-lg border border-yellow-200 text-yellow-900 space-y-1">
                    <div className="font-bold text-yellow-800">
                      แนวทางปฏิบัติกรณีเสี่ยงน้อย (คะแนน 1 - 8):
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-yellow-900">
                      <li>รับฟังด้วยความเข้าใจ ให้กำลังใจ แนะนำการคลายเครียด</li>
                      <li>นสช. ติดตามเยี่ยมซ้ำภายใน 2 สัปดาห์</li>
                    </ul>
                  </div>
                )}

                {eightQResult.riskLevel === 'NONE' && (
                  <div className="bg-white/90 p-2.5 rounded-lg border border-emerald-300 text-emerald-900 text-xs">
                    ไม่พบแนวโน้มการฆ่าตัวตายในปัจจุบัน ให้คำแนะนำดูแลสุขภาพทั่วไป
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 text-center">
            <p className="text-xs text-slate-500 mb-2">
              แบบประเมิน 8Q ถูกซ่อนอยู่เนื่องจากผล 2Q Plus ไม่มีข้อใดตอบว่า "มี"
            </p>
            <button
              type="button"
              onClick={() => setQ1Depressed(true)}
              className="text-xs font-semibold text-rose-700 hover:text-rose-800 underline inline-flex items-center gap-1"
            >
              <Info className="w-3.5 h-3.5" />
              ต้องการเปิดทำแบบประเมิน 8Q เพิ่มเติมด้วยตนเอง คลิกที่นี่
            </button>
          </div>
        )}

        {/* SECTION 5: Follow-up Status & Notes */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <span className="w-6 h-6 rounded-full bg-rose-100 text-rose-800 font-bold text-xs flex items-center justify-center">
              5
            </span>
            <h3 className="font-bold text-slate-800 text-base">
              แผนการดูแล / ส่งต่อ และบันทึกเพิ่มเติม
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                สถานะการติดตาม / ส่งต่อ <span className="text-rose-500">*</span>
              </label>
              <select
                value={followUpStatus}
                onChange={(e) => setFollowUpStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition bg-white font-medium"
              >
                <option value="ปกติไม่ต้องติดตาม">ปกติไม่ต้องติดตาม</option>
                <option value="ติดตามเฝ้าระวัง">ติดตามเฝ้าระวัง (เยี่ยมบ้านสม่ำเสมอ)</option>
                <option value="ส่งต่อ รพ.สต.">ส่งต่อ รพ.สต. พี่เลี้ยง</option>
                <option value="ส่งต่อด่วน รพ.เชียงกลาง">ส่งต่อด่วน รพ.เชียงกลาง (เสี่ยงรุนแรง)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                วันที่ประเมิน
              </label>
              <input
                type="date"
                value={screeningDate}
                onChange={(e) => setScreeningDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              หมายเหตุ / บันทึกข้อสังเกตเพิ่มเติมของ นสช. หรือ เจ้าหน้าที่ รพ.สต.
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น ผู้ป่วยเล่าว่าเครียดจากพืชผลการเกษตรเสียหาย ญาติให้ความร่วมมือดี นัดเยี่ยมบ้านสัปดาห์หน้า..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none transition"
            />
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 via-rose-700 to-pink-600 hover:from-rose-700 hover:via-rose-800 hover:to-pink-700 text-white text-sm font-bold shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 shadow-rose-200/50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>
              {resolvedMode === 'NEW_ROUND'
                ? `บันทึกการประเมินครั้งที่ ${nextRoundNumber}`
                : editingPatient
                ? 'บันทึกการแก้ไข'
                : 'บันทึกข้อมูลแบบประเมิน'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
