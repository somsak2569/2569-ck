import React, { useState } from 'react';
import { User, UserRole } from '../types';
import { CHIANG_KLANG_TAMBONS } from '../data/chiangklangData';
import { INITIAL_USERS } from '../data/mockData';
import { isExcludedUser, verifyUserPassword } from '../utils/storage';
import { fetchUsersFromFirestore } from '../services/firestoreSync';
import { 
  X, 
  LogIn, 
  UserPlus, 
  ShieldCheck, 
  UserCheck, 
  Building2, 
  MapPin, 
  Key, 
  Mail, 
  User as UserIcon, 
  Phone, 
  Crown, 
  Eye, 
  EyeOff, 
  AlertCircle,
  Smile
} from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  currentUser: User | null;
  onSelectUser: (user: User) => void;
  onRegisterUser: (user: User) => void;
  initialMode?: 'LOGIN' | 'REGISTER';
  defaultRole?: UserRole;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  users,
  currentUser,
  onSelectUser,
  onRegisterUser,
  initialMode = 'LOGIN',
  defaultRole = 'VHV',
}) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>(initialMode);

  // Login form state
  const [loginInput, setLoginInput] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState('admin2569');
  const [regRole, setRegRole] = useState<UserRole>(defaultRole);
  const [regTambon, setRegTambon] = useState<string>('เชียงกลาง');
  const [regVillage, setRegVillage] = useState<string>(
    CHIANG_KLANG_TAMBONS['เชียงกลาง']?.villages[0] || 'หมู่ 1 บ้านศรีอุดม'
  );
  const [regHospital, setRegHospital] = useState<string>(
    CHIANG_KLANG_TAMBONS['เชียงกลาง']?.hospitals[0] || 'โรงพยาบาลเชียงกลาง'
  );
  const [regPhone, setRegPhone] = useState('');
  const [regIdCard, setRegIdCard] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      if (defaultRole) setRegRole(defaultRole);
      setLoginError('');
      setRegSuccess('');
    }
  }, [isOpen, initialMode, defaultRole]);

  if (!isOpen) return null;

  const handleIdCardChange = (val: string) => {
    if (!val) {
      setRegIdCard('');
      return;
    }
    const digits = val.replace(/\D/g, '');
    const hasLetters = /[a-zA-Z]/.test(val);
    if (!hasLetters && digits.length > 0) {
      const trimmed = digits.slice(0, 13);
      let formatted = trimmed.slice(0, 1);
      if (trimmed.length > 1) formatted += '-' + trimmed.slice(1, Math.min(5, trimmed.length));
      if (trimmed.length > 5) formatted += '-' + trimmed.slice(5, Math.min(10, trimmed.length));
      if (trimmed.length > 10) formatted += '-' + trimmed.slice(10, Math.min(12, trimmed.length));
      if (trimmed.length > 12) formatted += '-' + trimmed.slice(12, 13);
      setRegIdCard(formatted);
    } else {
      setRegIdCard(val.slice(0, 20));
    }
  };

  const handleTambonChange = (newTambon: string) => {
    setRegTambon(newTambon);
    const vList = CHIANG_KLANG_TAMBONS[newTambon]?.villages || [];
    setRegVillage(vList[0] || '');
    const hList = CHIANG_KLANG_TAMBONS[newTambon]?.hospitals || [];
    setRegHospital(hList[0] || '');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const rawInput = loginInput.trim();
    const trimmed = rawInput.toLowerCase();
    if (!trimmed) {
      setLoginError('กรุณากรอกชื่อผู้ใช้หรืออีเมล');
      return;
    }

    const cleanUsers = users.filter((u) => !isExcludedUser(u));

    // Flexible matching for Thai names, usernames, phones, emails, and admin aliases
    const cleanDigits = rawInput.replace(/[^0-9]/g, '');
    const matchUser = (u: User) => {
      if (isExcludedUser(u)) return false;
      const uName = (u.username || '').toLowerCase().trim();
      const uEmail = (u.email || '').toLowerCase().trim();
      const uFull = (u.fullName || '').toLowerCase().trim();
      const uPhoneDigits = (u.phone || '').replace(/[^0-9]/g, '');

      // 1. Exact username
      if (uName === trimmed) return true;
      // 2. Exact email
      if (uEmail && uEmail === trimmed) return true;
      // 3. Exact full name
      if (uFull === trimmed) return true;
      // 4. Phone number match
      if (cleanDigits.length >= 8 && uPhoneDigits.endsWith(cleanDigits)) return true;

      // 5. Admin keywords
      const isAdminTerm =
        trimmed === 'admin' ||
        trimmed === 'admin2569' ||
        trimmed === 'ผู้ดูแลระบบ' ||
        trimmed === 'แอดมิน' ||
        trimmed === 'ck2569' ||
        trimmed === 'สสอ.เชียงกลาง' ||
        trimmed === 'โรงพยาบาลเชียงกลาง' ||
        trimmed === 'thaipasit5@gmail.com';
      if (isAdminTerm && (u.role === 'ADMIN' || uName === 'admin')) return true;

      // 6. Partial Thai name or username containment
      if (trimmed.length >= 3) {
        if (uFull.includes(trimmed) || trimmed.includes(uFull)) return true;
        if (trimmed.includes(uName) || (uName.length >= 3 && uName.includes(trimmed))) return true;
      }

      return false;
    };

    let userFound = cleanUsers.find(matchUser);

    // Fallback 1: Search INITIAL_USERS
    if (!userFound) {
      userFound = INITIAL_USERS.find(matchUser);
    }

    // Fallback 2: Direct Firestore fetch
    if (!userFound) {
      try {
        const cloudUsers = await fetchUsersFromFirestore();
        if (cloudUsers && cloudUsers.length > 0) {
          const freshClean = cloudUsers.filter((u) => !isExcludedUser(u));
          userFound = freshClean.find(matchUser);
        }
      } catch (err) {
        console.warn('Direct Firestore fetch fallback error in modal:', err);
      }
    }

    if (!userFound) {
      setLoginError('ไม่พบบัญชีผู้ใช้หรืออีเมลนี้ในระบบ กรุณาตรวจสอบชื่อผู้ใช้อีกครั้ง');
      return;
    }

    if (userFound.password) {
      if (!loginPassword) {
        setLoginError('กรุณากรอกรหัสผ่าน');
        return;
      }
      if (!verifyUserPassword(userFound, loginPassword)) {
        setLoginError('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบรหัสผ่านอีกครั้ง');
        return;
      }
    }

    onSelectUser(userFound);
    onClose();
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setRegSuccess('');

    const trimmedName = regFullName.trim();
    const trimmedUsername = regUsername.trim();

    if (!trimmedName || !trimmedUsername) {
      setLoginError('กรุณากรอกชื่อ-สกุล และชื่อผู้ใช้ (Username)');
      return;
    }

    if (trimmedUsername.length < 2) {
      setLoginError('ชื่อผู้ใช้ (Username) ต้องมีความยาวอย่างน้อย 2 ตัวอักษร');
      return;
    }

    // Allow Thai alphabet, English letters, digits, underscore, hyphen (no whitespace)
    if (!/^[a-zA-Z0-9_\-\u0E00-\u0E7F]+$/.test(trimmedUsername)) {
      setLoginError('ชื่อผู้ใช้สามารถใช้ตัวอักษรภาษาไทย ภาษาอังกฤษ ตัวเลข ขีดล่าง หรือยัติภังค์ (ห้ามเว้นวรรค)');
      return;
    }

    if (!regPassword) {
      setLoginError('กรุณากำหนดรหัสผ่านสำหรับการเข้าสู่ระบบ');
      return;
    }

    if (regPassword.length < 4) {
      setLoginError('รหัสผ่านต้องมีความยาวอย่างน้อย 4 ตัวอักษร');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setLoginError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
      return;
    }

    // Check duplicate
    const exists = users.some(
      (u) => u.username.toLowerCase() === trimmedUsername.toLowerCase()
    );

    if (exists) {
      setLoginError('ชื่อผู้ใช้นี้ถูกใช้งานไปแล้ว กรุณาเลือกชื่อผู้ใช้อื่น');
      return;
    }

    const isAdmin = regRole === 'ADMIN';
    const isCitizen = regRole === 'CITIZEN';
    const isOfficer = regRole === 'HEALTH_OFFICER';

    const newUser: User = {
      id: isAdmin
        ? `admin-${Date.now()}`
        : isCitizen
        ? `citizen-${Date.now()}`
        : isOfficer
        ? `officer-${Date.now()}`
        : `vhv-${Date.now()}`,
      username: trimmedUsername,
      email: '',
      password: regPassword,
      fullName: trimmedName,
      role: regRole,
      roleLabel: isAdmin
        ? 'ผู้ดูแลระบบ โรงพยาบาลเชียงกลาง'
        : isCitizen
        ? 'บุคคลทั่วไป (ประชาชน)'
        : isOfficer
        ? `เจ้าหน้าที่ ${regHospital} (พี่เลี้ยง)`
        : `นสช. ประจำ${regVillage}`,
      tambon: isAdmin ? 'ทั้งหมด' : regTambon,
      village: isAdmin
        ? 'ทั้งหมด'
        : isOfficer
        ? `ทุกหมู่บ้านในตำบล${regTambon}`
        : regVillage,
      hospital: isAdmin
        ? 'โรงพยาบาลเชียงกลาง'
        : isCitizen
        ? (CHIANG_KLANG_TAMBONS[regTambon]?.hospitals[0] || 'รพ.เชียงกลาง')
        : (regHospital || CHIANG_KLANG_TAMBONS[regTambon]?.hospitals[0] || 'โรงพยาบาลเชียงกลาง'),
      phone: regPhone.trim(),
      idCard: regIdCard.trim() || undefined,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    onRegisterUser(newUser);
    if (!currentUser || currentUser.role !== 'ADMIN') {
      onSelectUser(newUser);
    }
    setRegSuccess(`ลงทะเบียนสมาชิก ${newUser.fullName} สำเร็จ เรียบร้อยแล้ว`);
    setTimeout(() => {
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95">
        {/* Header Bar */}
        <div className="bg-gradient-to-r from-[#9F1239] via-[#881337] to-[#BE185D] text-white p-4 sm:p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">
              {mode === 'REGISTER' ? 'ลงทะเบียนสมาชิกใหม่ (Admin)' : 'เข้าสู่ระบบ / สลับบัญชีผู้ใช้งาน'}
            </h2>
            <p className="text-xs text-pink-200 mt-0.5">
              ระบบ “คนเชียงกลางไม่ทิ้งกัน” โรงพยาบาลเชียงกลาง จ.น่าน
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-pink-200 hover:text-white rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab 1: LOGIN FORM */}
        {mode === 'LOGIN' && (
          <form onSubmit={handleLoginSubmit} className="p-5 space-y-3.5 text-xs sm:text-sm">
            {loginError && (
              <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-xs flex items-start gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อผู้ใช้งาน (Username)
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="เช่น admin หรือ ชื่อผู้ใช้ที่ลงทะเบียน"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  รหัสผ่าน (Password)
                </label>
              </div>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านของคุณ"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-bold rounded-xl shadow-xs transition text-sm flex items-center justify-center gap-1.5 cursor-pointer mt-1"
            >
              <LogIn className="w-4 h-4" />
              <span>เข้าสู่ระบบ</span>
            </button>

            {/* ส่วนท้ายของเฟรม: เมนูลงทะเบียนใหม่ (บุคคลทั่วไป, Admin, รพ.สต./นสช.) */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>เมนูลงทะเบียนใหม่:</span>
                <span>เลือกลงทะเบียนตามส่วนงาน</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode('REGISTER');
                    setRegRole('CITIZEN');
                    setLoginError('');
                  }}
                  className="p-2 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-950 font-bold text-left transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Smile className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">บุคคลทั่วไป</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('REGISTER');
                    setRegRole('ADMIN');
                    setLoginError('');
                  }}
                  className="p-2 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100 text-indigo-900 font-bold text-left transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('REGISTER');
                    setRegRole('VHV');
                    setLoginError('');
                  }}
                  className="p-2 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-100 text-teal-900 font-bold text-left transition flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span className="truncate">รพ.สต./นสช.</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Tab 2: REGISTER FORM */}
        {mode === 'REGISTER' && (
          <form onSubmit={handleRegisterSubmit} className="p-5 space-y-3.5 text-xs sm:text-sm">
            {loginError && (
              <div className="p-2.5 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-xs flex items-start gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}
            {regSuccess && (
              <div className="p-2.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5">
                <span>{regSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Role Selection */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ประเภทสมาชิก / สิทธิ์การใช้งาน <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegRole('CITIZEN')}
                    className={`p-2.5 rounded-xl border text-xs text-left transition cursor-pointer flex flex-col justify-between ${
                      regRole === 'CITIZEN'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold ring-2 ring-emerald-400/40 shadow-xs'
                        : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                      <Smile className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>บุคคลทั่วไป</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1">
                      ประเมินตนเอง
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegRole('ADMIN')}
                    className={`p-2.5 rounded-xl border text-xs text-left transition cursor-pointer flex flex-col justify-between ${
                      regRole === 'ADMIN'
                        ? 'border-amber-500 bg-amber-50 text-amber-900 font-bold ring-2 ring-amber-400/40 shadow-xs'
                        : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-amber-700 font-bold">
                      <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Admin</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1">
                      รพ.เชียงกลาง/ปลัดอำเภอ/ตำรวจ
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegRole('HEALTH_OFFICER')}
                    className={`p-2.5 rounded-xl border text-xs text-left transition cursor-pointer flex flex-col justify-between ${
                      regRole === 'HEALTH_OFFICER'
                        ? 'border-teal-600 bg-teal-50 text-teal-900 font-bold ring-2 ring-teal-400/40 shadow-xs'
                        : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-teal-800 font-bold">
                      <Building2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>จนท. รพ.สต.</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1">
                      ประจำตำบล
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegRole('VHV')}
                    className={`p-2.5 rounded-xl border text-xs text-left transition cursor-pointer flex flex-col justify-between ${
                      regRole === 'VHV'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold ring-2 ring-emerald-400/40 shadow-xs'
                        : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                      <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>นสช.</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1">
                      ประจำหมู่บ้าน
                    </span>
                  </button>
                </div>
              </div>

              {/* Admin Privileges Info */}
              {regRole === 'ADMIN' && (
                <div className="sm:col-span-2 p-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    <span>สิทธิ์ผู้ดูแลระบบ โรงพยาบาลเชียงกลาง/ปลัดอำเภอ/ตำรวจ</span>
                  </div>
                  <p className="text-[11px] text-amber-700">
                    สามารถเข้าถึงข้อมูลผู้ป่วย สถิติ และสมาชิก จนท.รพ.สต./นสช.ประจำหมู่บ้าน/อสมและผู้นำชุมชน ได้ครบทุกตำบลในอำเภอเชียงกลาง
                  </p>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อ - นามสกุล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder={regRole === 'ADMIN' ? 'เช่น นายอนุชา บริสุทธิ์' : 'เช่น นางดวงใจ ปัญญาวงศ์'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อผู้ใช้ (Username) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-rose-800 bg-rose-50 px-2 py-0.5 rounded-md font-medium border border-rose-200">
                    ใช้ภาษาไทย ภาษาอังกฤษ หรือตัวเลขได้
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder={regRole === 'ADMIN' ? 'เช่น แอดมินรพ หรือ admin_ck' : 'เช่น นสชดวงใจ หรือ duangjai_vhv'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Password & Confirm */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    รหัสผ่าน (Password) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400">อย่างน้อย 4 ตัว</span>
                </div>
                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="กำหนดรหัสผ่าน..."
                    className="w-full px-3 pr-8 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ยืนยันรหัสผ่าน <span className="text-rose-500">*</span>
                  </label>
                  {regConfirmPassword && (
                    <span className={`text-[10px] font-bold ${regPassword === regConfirmPassword ? 'text-emerald-600' : 'text-rose-500'}`}>
                      {regPassword === regConfirmPassword ? '✓ ตรงกัน' : '✗ ไม่ตรงกัน'}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showRegConfirmPassword ? 'text' : 'password'}
                    required
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="พิมพ์ซ้ำอีกครั้ง..."
                    className="w-full px-3 pr-8 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showRegConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เบอร์โทรศัพท์
                </label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="เช่น 081-999-8888"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เลขประจำตัวประชาชน <span className="text-slate-400 font-normal">(ถ้ามี / ไม่บังคับ)</span>
                </label>
                <input
                  type="text"
                  value={regIdCard}
                  onChange={(e) => handleIdCardChange(e.target.value)}
                  placeholder="ถ้ามี / ไม่บังคับ"
                  maxLength={17}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-rose-500 placeholder:text-slate-400"
                />
              </div>

              {/* Area Scope (Tambon & Village / Hospital) */}
              {regRole !== 'ADMIN' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ตำบลใน อ.เชียงกลาง
                    </label>
                    <select
                      value={regTambon}
                      onChange={(e) => handleTambonChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                    >
                      {Object.keys(CHIANG_KLANG_TAMBONS).map((t) => (
                        <option key={t} value={t}>
                          ตำบล{t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {regRole === 'VHV' ? (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          หมู่บ้านที่รับผิดชอบ
                        </label>
                        <select
                          value={regVillage}
                          onChange={(e) => setRegVillage(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                        >
                          {CHIANG_KLANG_TAMBONS[regTambon]?.villages.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          รพ.สต. พี่เลี้ยง (สังกัด)
                        </label>
                        <select
                          value={regHospital}
                          onChange={(e) => setRegHospital(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                        >
                          {CHIANG_KLANG_TAMBONS[regTambon]?.hospitals.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        รพ.สต. สังกัด
                      </label>
                      <select
                        value={regHospital}
                        onChange={(e) => setRegHospital(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                      >
                        {CHIANG_KLANG_TAMBONS[regTambon]?.hospitals.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                <div className="sm:col-span-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 flex items-center justify-between">
                  <div>
                    <strong>หน่วยงาน:</strong> โรงพยาบาลเชียงกลาง/ปลัดอำเภอ/ตำรวจ
                  </div>
                  <div>
                    <strong>พื้นที่:</strong> ทั้ง 6 ตำบลใน อ.เชียงกลาง
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-bold rounded-xl shadow-xs transition text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>ยืนยันการลงทะเบียนและเข้าใช้งานทันที</span>
            </button>

            <div className="text-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setLoginError('');
                  setRegSuccess('');
                }}
                className="text-xs text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
              >
                ← มีบัญชีอยู่แล้ว? กลับไปหน้าเข้าสู่ระบบ
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
