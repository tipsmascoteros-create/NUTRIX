import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { EntitlementStatus, PlanType, SubscriptionStatus, UserRole } from '../types/nutrix.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_FIREBASE_PROJECT_ID = 'gen-lang-client-0038116349';
const DEFAULT_FIRESTORE_DATABASE_ID = 'ai-studio-161856f3-5969-4a10-afc0-316cd0185c72';

interface FirestoreRuntimeConfig {
  projectId: string;
  databaseId: string;
}

let cachedConfig: FirestoreRuntimeConfig | null = null;

export function getFirestoreRuntimeConfig(): FirestoreRuntimeConfig {
  if (cachedConfig) return cachedConfig;

  let projectId = process.env.FIREBASE_PROJECT_ID || '';
  let databaseId = process.env.FIRESTORE_DATABASE_ID || '';

  if (!projectId || !databaseId) {
    const candidatePaths = [
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      path.resolve(__dirname, '../../firebase-applet-config.json'),
      path.resolve(__dirname, '../firebase-applet-config.json'),
      path.resolve(__dirname, 'firebase-applet-config.json'),
    ];

    for (const configPath of candidatePaths) {
      try {
        if (fs.existsSync(configPath)) {
          const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
            projectId?: string;
            firestoreDatabaseId?: string;
          };
          if (!projectId && parsed.projectId && parsed.projectId !== 'remixed-project-id') {
            projectId = parsed.projectId;
          }
          if (!databaseId && parsed.firestoreDatabaseId) {
            databaseId = parsed.firestoreDatabaseId;
          }
          if (projectId && databaseId) break;
        }
      } catch {
        // Try next candidate path
      }
    }
  }

  cachedConfig = {
    projectId: projectId || DEFAULT_FIREBASE_PROJECT_ID,
    databaseId: databaseId || DEFAULT_FIRESTORE_DATABASE_ID,
  };
  return cachedConfig;
}

function getDocumentsBaseUrl(): string {
  const { projectId, databaseId } = getFirestoreRuntimeConfig();
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
}

interface FirestoreDocResponse {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

function readStringField(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string,
): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' ? val : '';
}

function readNumberField(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string,
): number | undefined {
  const field = fields?.[key];
  if (!field) return undefined;
  if (typeof field.integerValue === 'string') {
    const parsed = Number(field.integerValue);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  return undefined;
}

export function emailToSafeEntitlementId(email: string): string {
  const normalized = email.trim().toLowerCase();
  const slug = normalized
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-z0-9_-]/g, '_');
  return `ent_${slug}`.slice(0, 120);
}

export interface ServerUserDocSnapshot {
  exists: boolean;
  uid: string;
  role: UserRole;
  plan: PlanType;
  subscriptionStatus: SubscriptionStatus;
  freeRecipesUsed: number | undefined;
}

export interface ServerFirestoreEntitlementSnapshot {
  exists: boolean;
  plan: PlanType;
  status: EntitlementStatus | 'none';
}

export async function fetchUserDocViaRest(
  uid: string,
  idToken: string,
): Promise<ServerUserDocSnapshot | null> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUid) return null;

  const url = `${getDocumentsBaseUrl()}/users/${encodeURIComponent(safeUid)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });

  if (res.status === 404) {
    return {
      exists: false,
      uid: safeUid,
      role: 'user',
      plan: 'free',
      subscriptionStatus: 'none',
      freeRecipesUsed: 0,
    };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Falha ao consultar perfil do usuário no servidor (${res.status}): ${body.slice(0, 160)}`);
  }

  const doc = (await res.json()) as FirestoreDocResponse;
  const fields = doc.fields || {};
  const rawPlan = readStringField(fields, 'plan');
  const rawRole = readStringField(fields, 'role');
  const rawStatus = readStringField(fields, 'subscriptionStatus');

  const plan: PlanType =
    rawPlan === 'premium' ? 'premium' : rawPlan === 'basic' ? 'basic' : 'free';
  const role: UserRole = rawRole === 'admin' ? 'admin' : 'user';
  const subscriptionStatus: SubscriptionStatus =
    rawStatus === 'active' || rawStatus === 'past_due' || rawStatus === 'canceled'
      ? rawStatus
      : 'none';

  return {
    exists: true,
    uid: safeUid,
    role,
    plan,
    subscriptionStatus,
    freeRecipesUsed: readNumberField(fields, 'freeRecipesUsed'),
  };
}

export async function fetchFirestoreEntitlementViaRest(
  email: string,
  idToken: string,
): Promise<ServerFirestoreEntitlementSnapshot | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) return null;

  const entId = emailToSafeEntitlementId(normalized);
  const url = `${getDocumentsBaseUrl()}/entitlements/${encodeURIComponent(entId)}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;

    const doc = (await res.json()) as FirestoreDocResponse;
    const fields = doc.fields || {};
    const rawPlan = readStringField(fields, 'plan');
    const rawStatus = readStringField(fields, 'status');
    const status: EntitlementStatus | 'none' =
      rawStatus === 'active' || rawStatus === 'canceled' || rawStatus === 'refunded'
        ? rawStatus
        : 'none';
    const plan: PlanType =
      rawPlan === 'premium' ? 'premium' : status === 'active' ? 'basic' : 'free';

    return { exists: true, plan, status };
  } catch {
    return null;
  }
}

export async function countUserRecipesViaRest(uid: string, idToken: string): Promise<number> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUid) return 0;

  const url = `${getDocumentsBaseUrl()}/users/${encodeURIComponent(safeUid)}:runQuery`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'recipes' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'userId' },
              op: 'EQUAL',
              value: { stringValue: safeUid },
            },
          },
          select: {
            fields: [{ fieldPath: 'userId' }],
          },
          limit: 20,
        },
      }),
    });
    if (!res.ok) return 0;
    const rows = (await res.json()) as Array<{ document?: FirestoreDocResponse }>;
    return Array.isArray(rows) ? rows.filter((r) => Boolean(r.document)).length : 0;
  } catch {
    return 0;
  }
}

export async function commitIncrementFreeRecipesUsed(
  uid: string,
  nextCount: number,
  idToken: string,
): Promise<boolean> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUid) return false;

  const { projectId, databaseId } = getFirestoreRuntimeConfig();
  const docName = `projects/${projectId}/databases/${databaseId}/documents/users/${safeUid}`;
  const commitUrl = `${getDocumentsBaseUrl()}:commit`;

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docName,
            fields: {
              freeRecipesUsed: { integerValue: String(Math.max(1, Math.round(nextCount))) },
            },
          },
          updateMask: {
            fieldPaths: ['freeRecipesUsed'],
          },
          updateTransforms: [
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`Firestore REST commitIncrementFreeRecipesUsed failed (${res.status}):`, body.slice(0, 240));
    return false;
  }

  return true;
}
