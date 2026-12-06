import { PatientScreening, User } from '../types';
import { firebaseInfo } from '../firebase';
import { fetchCollectionsForBackup } from '../services/firestoreSync';
import { getPatientAssessmentRounds } from './assessment';
import { getAccessiblePatients, isExcludedUser, isExcludedPatient } from './storage';

export interface DatabaseBackupResult {
  fileName: string;
  source: 'FIRESTORE_CLOUD' | 'LOCAL_CACHE';
  patientCount: number;
  roundCount: number;
  userCount: number;
}

type SanitizedUserBackup = Omit<User, 'password'>;

const sanitizeUserForBackup = (u: User): SanitizedUserBackup => {
  const { password: _omittedPassword, ...safeUser } = u;
  return safeUser;
};

const mergeById = <T extends { id: string }>(cloudItems: T[], localItems: T[]): T[] => {
  const map = new Map<string, T>();
  for (const item of localItems) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of cloudItems) {
    if (item?.id) map.set(item.id, item);
  }
  return Array.from(map.values());
};

/**
 * Backup system database (patients + users) to a formatted .JSON file and trigger browser download.
 */
export async function exportDatabaseBackupToJson(params: {
  currentUser: User;
  patients: PatientScreening[];
  users: User[];
}): Promise<DatabaseBackupResult> {
  const { currentUser, patients: fallbackPatients, users: fallbackUsers } = params;

  const cloudSnapshot = await fetchCollectionsForBackup();
  const isFromCloud = cloudSnapshot.fromCloud;

  const mergedPatientsRaw = (
    isFromCloud
      ? mergeById(cloudSnapshot.patients, fallbackPatients)
      : fallbackPatients
  ).filter((p) => !isExcludedPatient(p));

  const mergedUsersRaw = (
    isFromCloud ? mergeById(cloudSnapshot.users, fallbackUsers) : fallbackUsers
  ).filter((u) => !isExcludedUser(u));

  // Respect user role boundary for backup scope
  const scopedPatients =
    currentUser.role === 'ADMIN'
      ? mergedPatientsRaw
      : getAccessiblePatients(currentUser, mergedPatientsRaw);

  const scopedUsers =
    currentUser.role === 'ADMIN'
      ? mergedUsersRaw.map(sanitizeUserForBackup)
      : mergedUsersRaw
          .filter(
            (u) =>
              u.id === currentUser.id ||
              u.tambon === currentUser.tambon ||
              u.tambon === 'ทั้งหมด'
          )
          .map(sanitizeUserForBackup);

  const totalRounds = scopedPatients.reduce(
    (sum, p) => sum + getPatientAssessmentRounds(p).length,
    0
  );

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const fileName = `chiangklang_db_backup_${datePart}_${timePart}.json`;

  const payload = {
    metadata: {
      appName: 'คนเชียงกลางไม่ทิ้งกัน',
      subtitle: 'ระบบประเมินและคัดกรองความเสี่ยงการฆ่าตัวตาย',
      hospital: 'โรงพยาบาลเชียงกลาง จังหวัดน่าน',
      backupVersion: '1.0',
      exportedAt: now.toISOString(),
      exportedAtThai: now.toLocaleString('th-TH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      dataSource: isFromCloud ? 'FIRESTORE_CLOUD' : 'LOCAL_CACHE',
      scope: currentUser.role === 'ADMIN' ? 'FULL_DISTRICT' : `TAMBON_${currentUser.tambon}`,
      firebaseProjectId: firebaseInfo.projectId,
      firestoreDatabaseId: firebaseInfo.databaseId,
      exportedBy: {
        id: currentUser.id,
        fullName: currentUser.fullName,
        username: currentUser.username,
        role: currentUser.role,
        roleLabel: currentUser.roleLabel,
      },
      counts: {
        patients: scopedPatients.length,
        assessmentRounds: totalRounds,
        users: scopedUsers.length,
      },
    },
    collections: {
      patients: scopedPatients,
      users: scopedUsers,
    },
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return {
    fileName,
    source: isFromCloud ? 'FIRESTORE_CLOUD' : 'LOCAL_CACHE',
    patientCount: scopedPatients.length,
    roundCount: totalRounds,
    userCount: scopedUsers.length,
  };
}
