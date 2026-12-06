import React, { useState, useEffect } from 'react';
import { User, PatientScreening } from './types';
import { 
  getCurrentUser, 
  setCurrentUser, 
  getStoredUsers, 
  saveUsers, 
  getStoredPatients, 
  savePatients, 
  getAccessiblePatients,
  isExcludedUser,
  isExcludedPatient
} from './utils/storage';
import { getPatientAssessmentRounds, syncPatientLatestRound } from './utils/assessment';
import { exportDatabaseBackupToJson } from './utils/dbBackup';
import { testConnection, auth, logOutFirebase } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { 
  fetchUsersFromFirestore, 
  fetchPatientsFromFirestore, 
  saveUserToFirestore, 
  deleteUserFromFirestore,
  savePatientToFirestore, 
  deletePatientFromFirestore,
  subscribeToPatients,
  subscribeToUsers,
  seedInitialDataIfEmpty,
  purgeSomsakAdminFromFirestore
} from './services/firestoreSync';
import { Navbar } from './components/Navbar';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { ScreeningForm } from './components/ScreeningForm';
import { PatientList } from './components/PatientList';
import { PatientDetailModal } from './components/PatientDetailModal';
import { LoginModal } from './components/LoginModal';
import { AuthScreen } from './components/AuthScreen';
import { UserManagementView } from './components/UserManagementView';
import { CitizenPortalView } from './components/CitizenPortalView';
import { EmergencyGuideModal } from './components/EmergencyGuideModal';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/PWAInstallButton';
import { 
  LayoutDashboard, 
  UserPlus, 
  Users, 
  ShieldAlert, 
  CheckCircle2, 
  AlertCircle,
  LogOut
} from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUserState] = useState<User | null>(null);
  const [users, setUsersState] = useState<User[]>(() => getStoredUsers());
  const [patients, setPatientsState] = useState<PatientScreening[]>(() => getStoredPatients());

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [editingPatient, setEditingPatient] = useState<PatientScreening | null>(null);
  const [screeningFormMode, setScreeningFormMode] = useState<'NEW_PATIENT' | 'NEW_ROUND' | 'EDIT_PATIENT'>('NEW_PATIENT');
  const [editingRoundId, setEditingRoundId] = useState<string | undefined>(undefined);
  const [viewingPatient, setViewingPatient] = useState<PatientScreening | null>(null);
  const [patientDetailInitialTab, setPatientDetailInitialTab] = useState<'DETAIL' | 'COMPARE' | 'HISTORY'>('DETAIL');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginModalMode, setLoginModalMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [isEmergencyGuideOpen, setIsEmergencyGuideOpen] = useState(false);
  const [isBackingUpDb, setIsBackingUpDb] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  // Firebase connection & data sync on mount
  useEffect(() => {
    // 1. Connection test to Firestore
    testConnection().then((connected) => {
      if (connected) {
        console.log('Firebase Cloud Database connected successfully');
      }
    });

    // 2. Immediate Firestore synchronization on mount for all devices
    const syncCloudData = async () => {
      try {
        const cloudUsers = await fetchUsersFromFirestore();
        if (cloudUsers && cloudUsers.length > 0) {
          const cleanCloudUsers = cloudUsers.filter((u) => !isExcludedUser(u));
          setUsersState((prev) => {
            const cloudIds = new Set(cleanCloudUsers.map((u) => u.id));
            const merged = [...cleanCloudUsers];
            for (const localUser of prev) {
              if (!cloudIds.has(localUser.id) && !isExcludedUser(localUser)) {
                merged.push(localUser);
              }
            }
            saveUsers(merged);
            return merged;
          });
        } else {
          await seedInitialDataIfEmpty(users, patients);
        }

        const cloudPatients = await fetchPatientsFromFirestore();
        if (cloudPatients && cloudPatients.length > 0) {
          const cleanPatients = cloudPatients.filter((p) => !isExcludedPatient(p));
          setPatientsState(cleanPatients);
          savePatients(cleanPatients);
        }

        // Clean up removed accounts/records from Firestore in background
        purgeSomsakAdminFromFirestore().catch((e) => console.warn('Background purge notice:', e));
      } catch (e) {
        console.warn('Initial cloud sync notice:', e);
      }
    };
    syncCloudData();

    // 3. Attach realtime listeners for both users and patients across all devices
    const unsubscribeUsers = subscribeToUsers((cloudUsers) => {
      if (cloudUsers && cloudUsers.length > 0) {
        setUsersState((prevUsers) => {
          const cloudIdSet = new Set(cloudUsers.map((u) => u.id));
          const merged = [...cloudUsers];
          for (const localUser of prevUsers) {
            if (!cloudIdSet.has(localUser.id) && !isExcludedUser(localUser)) {
              merged.push(localUser);
            }
          }
          saveUsers(merged);
          return merged;
        });
      }
    });

    const unsubscribePatients = subscribeToPatients((cloudPatients) => {
      if (cloudPatients && cloudPatients.length > 0) {
        const cleanPatients = cloudPatients.filter((p) => !isExcludedPatient(p));
        setPatientsState(cleanPatients);
        savePatients(cleanPatients);
      }
    });

    // 4. Optional Firebase Auth listener for Google OAuth auto-matching
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        console.log('Firebase user authenticated:', firebaseUser.email || firebaseUser.uid);
        setCurrentUserState((prev) => {
          if (prev && !isExcludedUser(prev)) return prev;
          const email = firebaseUser.email?.toLowerCase() || '';
          const isAdminEmail = email === 'thaipasit5@gmail.com' || email === 'som9999sak@gmail.com';
          const cleanUsers = users.filter((u) => !isExcludedUser(u));
          const matched = cleanUsers.find(
            (u) =>
              (u.email && u.email.toLowerCase() === email) ||
              u.id === firebaseUser.uid ||
              (isAdminEmail && u.role === 'ADMIN')
          );
          if (matched) {
            setCurrentUser(matched);
            return matched;
          }
          return null;
        });
      }
    });

    return () => {
      unsubscribeUsers();
      unsubscribePatients();
      unsubscribeAuth();
    };
  }, []);

  const handleSelectUser = (user: User) => {
    if (isExcludedUser(user)) {
      showToast('ไม่พบบัญชีผู้ใช้นี้ในระบบ', 'error');
      return;
    }
    setCurrentUserState(user);
    setCurrentUser(user);
    showToast(`เข้าสู่ระบบในชื่อ: ${user.fullName} (${user.roleLabel})`, 'info');
  };

  const handleRegisterUser = async (newUser: User) => {
    const cleanCurrent = users.filter((u) => !isExcludedUser(u));
    const updatedUsers = [...cleanCurrent, newUser];
    setUsersState(updatedUsers);
    saveUsers(updatedUsers);
    try {
      await saveUserToFirestore(newUser);
      console.info('User successfully synced to Firestore:', newUser.username);
    } catch (e) {
      console.warn('User saved locally, cloud sync pending:', e);
    }
    showToast(`ลงทะเบียนผู้ใช้ ${newUser.fullName} เรียบร้อยแล้ว`, 'success');
  };

  const handleUpdateUser = (updatedUser: User) => {
    if (isExcludedUser(updatedUser)) {
      handleDeleteUser(updatedUser.id);
      return;
    }
    const updatedUsers = users.filter((u) => !isExcludedUser(u)).map((u) => (u.id === updatedUser.id ? updatedUser : u));
    setUsersState(updatedUsers);
    saveUsers(updatedUsers);
    saveUserToFirestore(updatedUser).catch((e) => console.warn('User updated locally, cloud sync pending:', e));
    if (currentUser?.id === updatedUser.id) {
      setCurrentUserState(updatedUser);
      setCurrentUser(updatedUser);
    }
    showToast(`อัปเดตข้อมูลของ ${updatedUser.fullName} (${updatedUser.roleLabel}) สำเร็จ`, 'success');
  };

  const handleDeleteUser = (userId: string) => {
    const userToDelete = users.find((u) => u.id === userId);
    const updatedUsers = users.filter((u) => u.id !== userId);
    setUsersState(updatedUsers);
    saveUsers(updatedUsers);
    deleteUserFromFirestore(userId).catch((e) => console.warn('User deleted locally, cloud sync pending:', e));
    showToast(`ลบข้อมูล ${userToDelete ? userToDelete.fullName : 'ผู้ใช้งาน'} เรียบร้อยแล้ว`, 'info');
  };

  const handleLogout = () => {
    logOutFirebase().catch((e) => console.warn('Firebase logout notice:', e));
    setCurrentUserState(null);
    setCurrentUser(null);
    setIsLoginModalOpen(false);
    showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
  };

  // If user is not logged in, show AuthScreen (Login / Register / Demo) as the entry page
  if (!currentUser) {
    return (
      <>
        <OfflineIndicator />
        <AuthScreen
          users={users}
          onLoginSuccess={handleSelectUser}
          onRegisterUser={handleRegisterUser}
        />
      </>
    );
  }

  // Patients that the current user has permission to see/access
  const accessiblePatients = getAccessiblePatients(currentUser, patients);

  // Number of high-risk patients
  const highRiskCount = accessiblePatients.filter((p) => p.eightQ?.riskLevel === 'HIGH').length;

  const handleSavePatient = (savedPatient: PatientScreening) => {
    const existingIndex = patients.findIndex((p) => p.id === savedPatient.id);
    let updated: PatientScreening[];

    if (existingIndex >= 0) {
      updated = [...patients];
      updated[existingIndex] = savedPatient;
      const totalRounds = getPatientAssessmentRounds(savedPatient).length;
      showToast(
        screeningFormMode === 'NEW_ROUND'
          ? `บันทึกผลประเมินครั้งที่ ${totalRounds} ของ ${savedPatient.fullName} เรียบร้อยแล้ว`
          : currentUser.role === 'CITIZEN'
          ? 'แก้ไขผลการประเมินตนเองเรียบร้อยแล้ว'
          : `บันทึกการแก้ไขข้อมูลของ ${savedPatient.fullName} เรียบร้อยแล้ว`,
        'success'
      );
    } else {
      updated = [savedPatient, ...patients];
      showToast(
        currentUser.role === 'CITIZEN'
          ? 'บันทึกผลการประเมินตนเองเรียบร้อยแล้ว'
          : `บันทึกผลการคัดกรอง ${savedPatient.fullName} เรียบร้อยแล้ว`,
        'success'
      );
    }

    setPatientsState(updated);
    savePatients(updated);
    savePatientToFirestore(savedPatient).catch((e) => console.warn('Saved locally, Firestore sync pending:', e));
    if (viewingPatient?.id === savedPatient.id) {
      setViewingPatient(savedPatient);
    }
    setEditingPatient(null);
    setEditingRoundId(undefined);
    setScreeningFormMode('NEW_PATIENT');
    if (currentUser.role === 'CITIZEN') {
      setActiveTab('dashboard'); // Takes citizen straight to their results portal
    } else {
      setActiveTab('patient_list');
    }
  };

  const handleDeletePatient = (patientId: string) => {
    const target = patients.find((p) => p.id === patientId);
    const updated = patients.filter((p) => p.id !== patientId);
    setPatientsState(updated);
    savePatients(updated);
    deletePatientFromFirestore(patientId).catch((e) => console.warn('Deleted locally, Firestore sync pending:', e));
    if (viewingPatient?.id === patientId) {
      setViewingPatient(null);
    }
    showToast(`ลบข้อมูลคนไข้ ${target ? target.fullName : ''} ออกจากระบบแล้ว`, 'info');
  };

  const handleStartScreening = () => {
    setEditingPatient(null);
    setEditingRoundId(undefined);
    setScreeningFormMode('NEW_PATIENT');
    setActiveTab('new_screening');
  };

  const handleAddAssessmentRound = (patient: PatientScreening) => {
    setEditingPatient(patient);
    setEditingRoundId(undefined);
    setScreeningFormMode('NEW_ROUND');
    setViewingPatient(null);
    setActiveTab('new_screening');
  };

  const handleEditPatient = (patient: PatientScreening) => {
    const rounds = getPatientAssessmentRounds(patient);
    const latestRound = rounds[rounds.length - 1];
    setEditingPatient(patient);
    setEditingRoundId(latestRound?.roundId);
    setScreeningFormMode('EDIT_PATIENT');
    setViewingPatient(null);
    setActiveTab('new_screening');
  };

  const handleEditPatientRound = (patient: PatientScreening, roundId: string) => {
    setEditingPatient(patient);
    setEditingRoundId(roundId);
    setScreeningFormMode('EDIT_PATIENT');
    setViewingPatient(null);
    setActiveTab('new_screening');
  };

  const handleDeletePatientRound = (patient: PatientScreening, roundId: string) => {
    const existingRounds = getPatientAssessmentRounds(patient);
    if (existingRounds.length <= 1) {
      showToast('ไม่สามารถลบได้ ต้องมีผลการประเมินอย่างน้อย 1 ครั้ง', 'error');
      return;
    }
    const remainingRounds = existingRounds.filter((r) => r.roundId !== roundId);
    const updatedPatient = syncPatientLatestRound(patient, remainingRounds);
    const updatedList = patients.map((p) => (p.id === updatedPatient.id ? updatedPatient : p));
    setPatientsState(updatedList);
    savePatients(updatedList);
    savePatientToFirestore(updatedPatient).catch((e) =>
      console.warn('Updated locally, Firestore sync pending:', e)
    );
    if (viewingPatient?.id === updatedPatient.id) {
      setViewingPatient(updatedPatient);
    }
    showToast(`ลบผลการประเมินรอบดังกล่าวของ ${patient.fullName} เรียบร้อยแล้ว`, 'info');
  };

  const handleViewPatientDetail = (patient: PatientScreening) => {
    setPatientDetailInitialTab('DETAIL');
    setViewingPatient(patient);
  };

  const handleViewPatientCompare = (patient: PatientScreening) => {
    setPatientDetailInitialTab('COMPARE');
    setViewingPatient(patient);
  };

  const handleBackupDatabase = async () => {
    if (!currentUser || isBackingUpDb) return;
    setIsBackingUpDb(true);
    try {
      const result = await exportDatabaseBackupToJson({
        currentUser,
        patients,
        users,
      });
      showToast(
        `สำรองฐานข้อมูลสำเร็จ: ${result.fileName} (คนไข้ ${result.patientCount} ราย, การประเมิน ${result.roundCount} ครั้ง)`,
        'success'
      );
    } catch (err) {
      console.error('Database JSON backup error:', err);
      showToast('ไม่สามารถสำรองฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง', 'error');
    } finally {
      setIsBackingUpDb(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF0F3] flex flex-col font-sans selection:bg-rose-500 selection:text-white pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
      <OfflineIndicator />
      {/* Top Navbar with Integrated Responsive Menu Bar */}
      <Navbar
        currentUser={currentUser}
        onOpenLogin={() => {
          setLoginModalMode('LOGIN');
          setIsLoginModalOpen(true);
        }}
        onLogout={handleLogout}
        onOpenEmergencyGuide={() => setIsEmergencyGuideOpen(true)}
        highRiskCount={highRiskCount}
        activeTab={activeTab}
        onChangeTab={(tab) => {
          if (tab === 'new_screening') {
            setEditingPatient(null);
            setEditingRoundId(undefined);
            setScreeningFormMode('NEW_PATIENT');
          }
          setActiveTab(tab);
        }}
        accessiblePatientCount={accessiblePatients.length}
        onStartNewScreening={handleStartScreening}
        onBackupDatabase={handleBackupDatabase}
        isBackingUpDb={isBackingUpDb}
      />

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-16 right-4 z-50 animate-in fade-in slide-in-from-top-3 max-w-sm">
          <div
            className={`p-3.5 rounded-2xl shadow-xl border flex items-center gap-3 text-xs font-semibold ${
              toastMessage.type === 'success'
                ? 'bg-emerald-800 text-white border-emerald-700'
                : toastMessage.type === 'error'
                ? 'bg-rose-800 text-white border-rose-700'
                : 'bg-teal-900 text-white border-teal-800'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span className="flex-1">{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Main Content Router */}
      <main className="flex-1">
        {activeTab === 'dashboard' && (
          currentUser.role === 'CITIZEN' ? (
            <CitizenPortalView
              currentUser={currentUser}
              patients={accessiblePatients}
              onStartScreening={handleStartScreening}
              onViewPatient={handleViewPatientDetail}
            />
          ) : (
            <DashboardView
              currentUser={currentUser}
              patients={accessiblePatients}
              onStartScreening={handleStartScreening}
              onViewPatient={handleViewPatientDetail}
              onViewPatientCompare={handleViewPatientCompare}
              onViewPatientList={() => setActiveTab('patient_list')}
              onBackupDatabase={handleBackupDatabase}
              isBackingUpDb={isBackingUpDb}
            />
          )
        )}

        {activeTab === 'new_screening' && (
          <ScreeningForm
            currentUser={currentUser}
            editingPatient={editingPatient}
            formMode={screeningFormMode}
            editingRoundId={editingRoundId}
            onSave={handleSavePatient}
            onCancel={() => {
              setEditingPatient(null);
              setEditingRoundId(undefined);
              setScreeningFormMode('NEW_PATIENT');
              setActiveTab(currentUser.role === 'CITIZEN' ? 'dashboard' : 'patient_list');
            }}
          />
        )}

        {activeTab === 'patient_list' && (
          <PatientList
            currentUser={currentUser}
            patients={accessiblePatients}
            onViewPatient={handleViewPatientDetail}
            onViewPatientCompare={handleViewPatientCompare}
            onAddAssessmentRound={handleAddAssessmentRound}
            onEditPatient={handleEditPatient}
            onDeletePatient={handleDeletePatient}
            onStartNewScreening={handleStartScreening}
            onBackupDatabase={handleBackupDatabase}
            isBackingUpDb={isBackingUpDb}
          />
        )}

        {activeTab === 'members' && (
          <UserManagementView
            currentUser={currentUser}
            users={users}
            onOpenRegister={() => {
              setLoginModalMode('REGISTER');
              setIsLoginModalOpen(true);
            }}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onBackupDatabase={handleBackupDatabase}
            isBackingUpDb={isBackingUpDb}
          />
        )}
      </main>

      {/* Patient Detail Modal */}
      {viewingPatient && (
        <PatientDetailModal
          patient={viewingPatient}
          currentUser={currentUser}
          initialTab={patientDetailInitialTab}
          onClose={() => setViewingPatient(null)}
          onEdit={handleEditPatient}
          onAddNewRound={handleAddAssessmentRound}
          onEditRound={handleEditPatientRound}
          onDeleteRound={handleDeletePatientRound}
        />
      )}

      {/* Login & Registration Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        initialMode={loginModalMode}
        defaultRole="VHV"
        onClose={() => setIsLoginModalOpen(false)}
        users={users}
        currentUser={currentUser}
        onSelectUser={handleSelectUser}
        onRegisterUser={handleRegisterUser}
      />

      {/* Emergency Guide Modal */}
      <EmergencyGuideModal
        isOpen={isEmergencyGuideOpen}
        onClose={() => setIsEmergencyGuideOpen(false)}
      />

      {/* Footer */}
      <Footer />

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={(tab) => {
          if (tab === 'new_screening') {
            setEditingPatient(null);
            setEditingRoundId(undefined);
            setScreeningFormMode('NEW_PATIENT');
          }
          setActiveTab(tab);
        }}
        currentUser={currentUser}
        highRiskCount={highRiskCount}
      />
    </div>
  );
}
