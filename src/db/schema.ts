import {
  mysqlTable,
  varchar,
  int,
  smallint,
  tinyint,
  decimal,
  text,
  timestamp,
  datetime,
  date,
  boolean,
  json,
  mysqlEnum,
  primaryKey,
  index,
  unique,
} from 'drizzle-orm/mysql-core'

export type MacroKey = 'kcal' | 'protein' | 'carbs' | 'fat' | 'sugar'

// ═══════════════════════════════════════════════════════════════════
// USERS + ACCOUNTS (auth — plné využití až v M1)
// ═══════════════════════════════════════════════════════════════════

export const users = mysqlTable('users', {
  id: varchar('id', { length: 26 }).primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }),
  name: varchar('name', { length: 100 }),
  level: tinyint('level').default(1).notNull(),
  trackedMacros: json('tracked_macros').$type<MacroKey[]>().notNull().default(['kcal', 'protein']),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  birthDate: date('birth_date', { mode: 'string' }),
  gender: mysqlEnum('gender', ['male', 'female', 'other']),
  heightCm: smallint('height_cm'),
  goalKg: decimal('goal_kg', { precision: 5, scale: 2 }),
  goalText: varchar('goal_text', { length: 120 }),
  startedAt: date('started_at', { mode: 'string' }),
  onboardedAt: timestamp('onboarded_at'),
  // Bumped on every password change; sessions carrying an older number are signed out.
  sessionVersion: int('session_version').default(0).notNull(),
})

export const accounts = mysqlTable(
  'accounts',
  {
    userId: varchar('user_id', { length: 26 }).notNull(),
    type: varchar('type', { length: 32 }).notNull(),
    provider: varchar('provider', { length: 32 }).notNull(),
    providerAccountId: varchar('provider_account_id', { length: 255 }).notNull(),
    refreshToken: text('refresh_token'),
    accessToken: text('access_token'),
    expiresAt: int('expires_at'),
    tokenType: varchar('token_type', { length: 32 }),
    scope: varchar('scope', { length: 255 }),
    idToken: text('id_token'),
    sessionState: varchar('session_state', { length: 255 }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.provider, t.providerAccountId] }),
    byUser: index('idx_accounts_user').on(t.userId),
  })
)

// ═══════════════════════════════════════════════════════════════════
// EXERCISE CATALOG
// ═══════════════════════════════════════════════════════════════════

export const muscleGroups = mysqlTable('muscle_groups', {
  id: smallint('id').primaryKey().autoincrement(),
  slug: varchar('slug', { length: 32 }).notNull().unique(),
  name: varchar('name', { length: 64 }).notNull(),
})

export const exercises = mysqlTable(
  'exercises',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }),
    name: varchar('name', { length: 128 }).notNull(),
    type: mysqlEnum('type', ['barbell', 'db', 'cable', 'machine', 'bodyweight', 'smith']).notNull(),
    videoUrl: varchar('video_url', { length: 500 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    byUserName: index('idx_exercises_user_name').on(t.userId, t.name),
  })
)

export const exerciseMuscleGroups = mysqlTable(
  'exercise_muscle_groups',
  {
    exerciseId: int('exercise_id').notNull(),
    muscleGroupId: smallint('muscle_group_id').notNull(),
    isPrimary: boolean('is_primary').default(false).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.exerciseId, t.muscleGroupId] }),
  })
)

// ═══════════════════════════════════════════════════════════════════
// PLANS
// ═══════════════════════════════════════════════════════════════════

export const plans = mysqlTable('plans', {
  id: int('id').primaryKey().autoincrement(),
  userId: varchar('user_id', { length: 26 }).notNull(),
  name: varchar('name', { length: 32 }).notNull(),
  slug: varchar('slug', { length: 16 }).notNull(),
  order: tinyint('order').notNull(),
})

export const planExercises = mysqlTable(
  'plan_exercises',
  {
    id: int('id').primaryKey().autoincrement(),
    planId: int('plan_id').notNull(),
    exerciseId: int('exercise_id').notNull(),
    order: tinyint('order').notNull(),
    targetSets: tinyint('target_sets').notNull(),
    repMin: tinyint('rep_min').notNull(),
    repMax: tinyint('rep_max').notNull(),
    restSec: smallint('rest_sec').notNull(),
  },
  (t) => ({
    byPlan: index('idx_plan_exercises_plan').on(t.planId, t.order),
  })
)

// ═══════════════════════════════════════════════════════════════════
// SESSIONS + SETS
// ═══════════════════════════════════════════════════════════════════

export const sessions = mysqlTable(
  'sessions',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    planId: int('plan_id'),
    startedAt: timestamp('started_at').notNull(),
    finishedAt: timestamp('finished_at'),
    note: text('note'),
  },
  (t) => ({
    byUserStarted: index('idx_sessions_user_started').on(t.userId, t.startedAt),
    byUserFinished: index('idx_sessions_user_finished').on(t.userId, t.finishedAt),
  })
)

export const sessionSets = mysqlTable(
  'session_sets',
  {
    id: int('id').primaryKey().autoincrement(),
    sessionId: int('session_id').notNull(),
    exerciseId: int('exercise_id').notNull(),
    setIndex: tinyint('set_index').notNull(),
    weightKg: decimal('weight_kg', { precision: 5, scale: 2 }),
    reps: tinyint('reps'),
    rpe: tinyint('rpe'),
    completedAt: timestamp('completed_at').defaultNow(),
  },
  (t) => ({
    bySession: index('idx_session_sets_session').on(t.sessionId),
    byExercise: index('idx_session_sets_exercise_completed').on(t.exerciseId, t.completedAt),
  })
)

// ═══════════════════════════════════════════════════════════════════
// MEASUREMENTS
// ═══════════════════════════════════════════════════════════════════

export const measurements = mysqlTable(
  'measurements',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    weekStart: date('week_start', { mode: 'string' }).notNull(),
    weightKg: decimal('weight_kg', { precision: 5, scale: 2 }),
    waistCm: decimal('waist_cm', { precision: 4, scale: 1 }),
    chestCm: decimal('chest_cm', { precision: 4, scale: 1 }),
    thighCm: decimal('thigh_cm', { precision: 4, scale: 1 }),
    bicepsCm: decimal('biceps_cm', { precision: 4, scale: 1 }),
    targetKcal: smallint('target_kcal'),
    targetProteinG: smallint('target_protein_g'),
    targetCarbsG: smallint('target_carbs_g'),
    targetFatG: smallint('target_fat_g'),
    targetSugarG: smallint('target_sugar_g'),
    note: text('note'),
  },
  (t) => ({
    uniq: unique('uniq_user_week').on(t.userId, t.weekStart),
    // NOTE: SQL migration creates this with `week_start DESC`; Drizzle's index API
    // cannot express sort order, but the actual database index is DESC.
    idxUserWeek: index('idx_measurements_user_week').on(t.userId, t.weekStart),
  })
)

// ═══════════════════════════════════════════════════════════════════
// NUTRITION
// ═══════════════════════════════════════════════════════════════════

export const nutritionDays = mysqlTable(
  'nutrition_days',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    kcalActual: smallint('kcal_actual'),
    proteinG: smallint('protein_g'),
    carbsG: smallint('carbs_g'),
    fatG: smallint('fat_g'),
    sugarG: smallint('sugar_g'),
    note: text('note'),
  },
  (t) => ({
    uniq: unique('uniq_user_date').on(t.userId, t.date),
    // NOTE: SQL migration creates this with `date DESC`; Drizzle's index API
    // cannot express sort order, but the actual database index is DESC.
    idxUserDate: index('idx_nutrition_user_date').on(t.userId, t.date),
  })
)

// ═══════════════════════════════════════════════════════════════════
// BODY PHOTOS
// ═══════════════════════════════════════════════════════════════════

export const bodyPhotos = mysqlTable(
  'body_photos',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    takenAt: date('taken_at', { mode: 'string' }).notNull(),
    weekStart: date('week_start', { mode: 'string' }),
    pose: mysqlEnum('pose', ['front', 'side', 'back', 'other']).notNull(),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    widthPx: smallint('width_px'),
    heightPx: smallint('height_px'),
    byteSize: int('byte_size'),
    note: text('note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    byUserDate: index('idx_body_photos_user_date').on(t.userId, t.takenAt),
  })
)

// ═══════════════════════════════════════════════════════════════════
// XP EVENTS
// ═══════════════════════════════════════════════════════════════════

export const xpEvents = mysqlTable(
  'xp_events',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    eventType: mysqlEnum('event_type', [
      'session_complete',
      'set_logged',
      'measurement_added',
      'photo_uploaded',
      'nutrition_logged',
      'pr_achieved',
      'streak_day',
      'habit_streak',
    ]).notNull(),
    xpDelta: smallint('xp_delta').notNull(),
    sessionId: int('session_id'),
    meta: json('meta'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    byUserCreated: index('idx_xp_events_user_created').on(t.userId, t.createdAt),
  })
)

// ═══════════════════════════════════════════════════════════════════
// PLATE INVENTORY (per-user equipment config)
// ═══════════════════════════════════════════════════════════════════

export const plateInventories = mysqlTable('plate_inventories', {
  userId: varchar('user_id', { length: 26 }).primaryKey(),
  barKg: decimal('bar_kg', { precision: 4, scale: 1 }).default('20').notNull(),
  plates: json('plates').$type<{ weightKg: number; pairs: number }[]>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
})

// ═══════════════════════════════════════════════════════════════════
// REWARDS (spend XP — separate ledger; does NOT affect level/tier)
// ═══════════════════════════════════════════════════════════════════

export const rewards = mysqlTable(
  'rewards',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    costXp: int('cost_xp').notNull(),
    description: varchar('description', { length: 280 }),
    archivedAt: timestamp('archived_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    byUserActive: index('idx_rewards_user_active').on(t.userId, t.archivedAt),
  })
)

export const rewardRedemptions = mysqlTable(
  'reward_redemptions',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    rewardId: int('reward_id').notNull(),
    costXp: int('cost_xp').notNull(),
    note: varchar('note', { length: 280 }),
    redeemedAt: timestamp('redeemed_at').defaultNow().notNull(),
  },
  (t) => ({
    byUserRedeemed: index('idx_redemptions_user_redeemed').on(t.userId, t.redeemedAt),
  })
)

// ═══════════════════════════════════════════════════════════════════
// HABITS (streak tracker — milestone hits emit `habit_streak` xp_event)
// ═══════════════════════════════════════════════════════════════════

export const habits = mysqlTable(
  'habits',
  {
    id: int('id').primaryKey().autoincrement(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    cadence: mysqlEnum('cadence', ['daily', 'weekly']).notNull(),
    weeklyTarget: int('weekly_target'),
    weight: mysqlEnum('weight', ['light', 'standard', 'heavy']).notNull().default('standard'),
    archivedAt: timestamp('archived_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    byUserActive: index('idx_habits_user_active').on(t.userId, t.archivedAt),
  })
)

export const habitCompletions = mysqlTable(
  'habit_completions',
  {
    id: int('id').primaryKey().autoincrement(),
    habitId: int('habit_id').notNull(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    completedOn: date('completed_on', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => ({
    byHabitDate: unique('uniq_habit_date').on(t.habitId, t.completedOn),
    byUserDate: index('idx_completions_user_date').on(t.userId, t.completedOn),
  })
)

// ═══════════════════════════════════════════════════════════════════
// INVITES (single-use links; only the token's hash is stored)
// ═══════════════════════════════════════════════════════════════════

export const invites = mysqlTable('invites', {
  id: int('id').primaryKey().autoincrement(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  note: varchar('note', { length: 120 }),
  createdBy: varchar('created_by', { length: 26 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  expiresAt: datetime('expires_at').notNull(),
  usedAt: datetime('used_at'),
  usedBy: varchar('used_by', { length: 26 }),
})

// ═══════════════════════════════════════════════════════════════════
// PASSWORD RESETS (single-use links made by the owner; a used row is deleted)
// ═══════════════════════════════════════════════════════════════════

export const passwordResets = mysqlTable(
  'password_resets',
  {
    id: int('id').primaryKey().autoincrement(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    userId: varchar('user_id', { length: 26 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    expiresAt: datetime('expires_at').notNull(),
  },
  (t) => ({
    byUser: index('idx_password_resets_user').on(t.userId),
  })
)
