import { query } from "../config/database.js";

const USER_COLUMNS = `
  u.id, u.name, u.email, u.phone, u.avatar, u.profile, u.status, u.auth_version,
  u.email_verified_at,
  u.failed_login_attempts, u.locked_until,
  TO_CHAR(u.join_date, 'YYYY-MM-DD') AS join_date, u.created_at, u.updated_at,
  r.name AS role
`;

const ADMIN_SUBSCRIPTION_COLUMNS = `
  (SELECT MAX(s.end_date)
     FROM subscriptions s
    WHERE s.user_id = u.id
      AND s.status = 'active'
      AND s.end_date > NOW()) AS premium_until
`;

export function toUserDto(row) {
  if (!row) return null;
  const dto = {
    id: String(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone ?? null,
    avatar: row.avatar || "luna",
    profile: row.profile,
    status: row.status,
    emailVerified: Boolean(row.email_verified_at),
    emailVerifiedAt: row.email_verified_at?.toISOString?.() ?? null,
    joinDate: row.join_date ? String(row.join_date).slice(0, 10) : null,
    createdAt: row.created_at?.toISOString() ?? null,
    updatedAt: row.updated_at?.toISOString() ?? null,
  };

  if (Object.prototype.hasOwnProperty.call(row, "premium_until")) {
    dto.isPremium = Boolean(row.premium_until);
    dto.premiumUntil = row.premium_until?.toISOString?.() ?? null;
  }

  Object.defineProperty(dto, "authVersion", {
    value: Number(row.auth_version ?? 0),
    enumerable: false,
  });

  return dto;
}

export async function findByEmailWithSecret(email, client) {
  const run = client ? client.query.bind(client) : query;
  const { rows } = await run(
    `SELECT ${USER_COLUMNS}, u.password_hash
       FROM users u
       JOIN roles r ON r.id = u.role_id
      WHERE LOWER(u.email) = LOWER($1)
      LIMIT 1`,
    [email],
  );
  if (!rows[0]) return null;

  const user = toUserDto(rows[0]);
  user.passwordHash = rows[0].password_hash;
  user.failedLoginAttempts = rows[0].failed_login_attempts;
  user.lockedUntil = rows[0].locked_until;
  return user;
}

export async function findById(id, client) {
  const run = client ? client.query.bind(client) : query;
  const { rows } = await run(
    `SELECT ${USER_COLUMNS}, ${ADMIN_SUBSCRIPTION_COLUMNS}
       FROM users u
       JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
      LIMIT 1`,
    [id],
  );
  return toUserDto(rows[0]);
}

export async function findAuthStateById(id) {
  const { rows } = await query(
    `SELECT u.id, u.email, u.status, u.auth_version, u.email_verified_at, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
      LIMIT 1`,
    [id],
  );
  const row = rows[0];
  return row
    ? {
        id: String(row.id),
        email: row.email,
        role: row.role,
        status: row.status,
        authVersion: Number(row.auth_version ?? 0),
        emailVerified: Boolean(row.email_verified_at),
      }
    : null;
}

export async function findByIdWithSecret(id) {
  const { rows } = await query(
    `SELECT ${USER_COLUMNS}, u.password_hash
       FROM users u
       JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
      LIMIT 1`,
    [id],
  );
  if (!rows[0]) return null;
  const user = toUserDto(rows[0]);
  user.passwordHash = rows[0].password_hash;
  return user;
}

export async function emailExists(email, client) {
  const run = client ? client.query.bind(client) : query;
  const { rows } = await run(`SELECT 1 FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [email]);
  return rows.length > 0;
}

export async function create(
  { name, email, passwordHash, profile = "general", role = "user" },
  client,
) {
  const run = client ? client.query.bind(client) : query;
  const { rows } = await run(
    `INSERT INTO users (role_id, name, email, password_hash, profile)
     VALUES ((SELECT id FROM roles WHERE name = $1), $2, LOWER($3), $4, $5)
     RETURNING id`,
    [role, name.trim(), email.trim(), passwordHash, profile],
  );
  return findById(rows[0].id, client);
}

export async function markEmailVerified(userId, client) {
  const run = client ? client.query.bind(client) : query;
  const { rowCount } = await run(
    `UPDATE users
        SET email_verified_at = COALESCE(email_verified_at, NOW()),
            updated_at = NOW()
      WHERE id = $1`,
    [userId],
  );
  return rowCount === 1;
}

export async function updatePassword(userId, passwordHash, client) {
  const run = client ? client.query.bind(client) : query;
  const { rowCount } = await run(
    `UPDATE users
        SET password_hash = $2,
            failed_login_attempts = 0,
            locked_until = NULL,
            auth_version = auth_version + 1,
            updated_at = NOW()
      WHERE id = $1
      RETURNING id`,
    [userId, passwordHash],
  );
  return rowCount === 1;
}

export async function registerFailedLogin(userId, maxAttempts, lockoutMinutes) {
  const { rows } = await query(
    `UPDATE users
        SET failed_login_attempts = failed_login_attempts + 1,
            locked_until = CASE
              WHEN failed_login_attempts + 1 >= $2
              THEN NOW() + ($3 || ' minutes')::INTERVAL
              ELSE locked_until
            END
      WHERE id = $1
      RETURNING failed_login_attempts, locked_until`,
    [userId, maxAttempts, String(lockoutMinutes)],
  );
  return rows[0] ?? null;
}

export async function clearFailedLogins(userId) {
  await query(
    `UPDATE users
        SET failed_login_attempts = 0, locked_until = NULL
      WHERE id = $1 AND (failed_login_attempts > 0 OR locked_until IS NOT NULL)`,
    [userId],
  );
}

export async function updateProfile(userId, fields) {
  const allowed = ["name", "phone", "avatar", "profile"];
  const sets = [];
  const values = [userId];

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      values.push(key === "name" ? String(fields[key]).trim() : fields[key]);
      sets.push(`${key} = $${values.length}`);
      if (key === "avatar") sets.push("avatar_public_id = NULL");
    }
  }

  if (sets.length === 0) return findById(userId);

  await query(`UPDATE users SET ${sets.join(", ")} WHERE id = $1`, values);
  return findById(userId);
}

export async function findAvatarMedia(userId) {
  const { rows } = await query("SELECT avatar, avatar_public_id FROM users WHERE id = $1 LIMIT 1", [
    userId,
  ]);
  if (!rows[0]) return null;
  return { url: rows[0].avatar ?? null, publicId: rows[0].avatar_public_id ?? null };
}

export async function updateAvatarMedia(userId, url, publicId, expectedPublicId) {
  const { rowCount } = await query(
    `UPDATE users
        SET avatar = $2, avatar_public_id = $3
      WHERE id = $1 AND avatar_public_id IS NOT DISTINCT FROM $4`,
    [userId, url, publicId, expectedPublicId],
  );
  return rowCount > 0 ? findById(userId) : null;
}

const SORTABLE = Object.freeze({
  name: "u.name",
  email: "u.email",
  joinDate: "u.join_date",
  createdAt: "u.created_at",
});

function buildFilters({ q, role, status }, startIndex = 1) {
  const clauses = [];
  const values = [];
  let i = startIndex;

  if (q && String(q).trim().length >= 2) {
    const escaped = String(q)
      .trim()
      .replace(/[\\%_]/g, (ch) => `\\${ch}`);
    values.push(`%${escaped}%`);
    clauses.push(`(u.name ILIKE $${i} ESCAPE '\\' OR u.email ILIKE $${i} ESCAPE '\\')`);
    i++;
  }
  if (role) {
    values.push(role);
    clauses.push(`r.name = $${i++}`);
  }
  if (status) {
    values.push(status);
    clauses.push(`u.status = $${i++}`);
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    values,
    nextIndex: i,
  };
}

export async function count(filters = {}) {
  const { where, values } = buildFilters(filters);
  const { rows } = await query(
    `SELECT COUNT(*)::int AS total
       FROM users u JOIN roles r ON r.id = u.role_id
       ${where}`,
    values,
  );
  return rows[0].total;
}

export async function findAll(
  filters = {},
  { limit = 20, offset = 0, sortBy = "createdAt", sortDir = "desc" } = {},
) {
  const column = SORTABLE[sortBy] ?? SORTABLE.createdAt;
  const direction = String(sortDir).toLowerCase() === "asc" ? "ASC" : "DESC";

  const { where, values, nextIndex } = buildFilters(filters);
  values.push(limit, offset);

  const { rows } = await query(
    `SELECT ${USER_COLUMNS}, ${ADMIN_SUBSCRIPTION_COLUMNS}
       FROM users u
       JOIN roles r ON r.id = u.role_id
       ${where}
      ORDER BY ${column} ${direction}, u.id ASC
      LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
    values,
  );
  return rows.map(toUserDto);
}

export async function statsFor(userId) {
  const { rows } = await query(
    `SELECT
       (SELECT COUNT(DISTINCT l.course_id)::int
          FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
         WHERE lp.user_id = $1)                                   AS courses_started,
       (SELECT COUNT(*)::int FROM lesson_progress
         WHERE user_id = $1 AND status = 'completed')             AS lessons_completed,
       (SELECT COUNT(*)::int FROM quiz_results
         WHERE user_id = $1 AND passed)                           AS quizzes_passed,
       GREATEST(
         (SELECT MAX(updated_at) FROM lesson_progress WHERE user_id = $1),
         (SELECT MAX(taken_at)   FROM quiz_results    WHERE user_id = $1)
       )                                                          AS last_active`,
    [userId],
  );

  const r = rows[0];
  return {
    coursesStarted: Number(r.courses_started),
    lessonsCompleted: Number(r.lessons_completed),
    quizzesPassed: Number(r.quizzes_passed),
    lastActiveAt: r.last_active?.toISOString() ?? null,
  };
}

export async function adminUpdate(userId, fields) {
  const allowed = {
    name: "name",
    phone: "phone",
    avatar: "avatar",
    profile: "profile",
    status: "status",
  };
  const sets = [];
  const values = [userId];

  for (const [key, column] of Object.entries(allowed)) {
    if (fields[key] !== undefined) {
      values.push(key === "name" ? String(fields[key]).trim() : fields[key]);
      sets.push(`${column} = $${values.length}`);
      if (key === "avatar") sets.push("avatar_public_id = NULL");
    }
  }

  if (fields.role !== undefined) {
    values.push(fields.role);
    sets.push(`role_id = (SELECT id FROM roles WHERE name = $${values.length})`);
  }

  if (fields.status !== undefined || fields.role !== undefined) {
    sets.push("auth_version = auth_version + 1");
  }

  if (sets.length === 0) return findById(userId);

  await query(`UPDATE users SET ${sets.join(", ")} WHERE id = $1`, values);
  return findById(userId);
}

export async function softDelete(userId) {
  const { rowCount } = await query(
    `UPDATE users
        SET status = 'inactive', auth_version = auth_version + 1
      WHERE id = $1`,
    [userId],
  );
  return rowCount > 0;
}

export async function countActiveAdmins() {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS total
       FROM users u JOIN roles r ON r.id = u.role_id
      WHERE r.name = 'admin' AND u.status = 'active'`,
  );
  return rows[0].total;
}
