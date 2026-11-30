import { query } from "../config/database.js";

export async function insert(
  { userId, tokenHash, familyId, expiresAt, rememberMe = false, userAgent, ipAddress },
  client,
) {
  const run = client ? client.query.bind(client) : query;
  const { rows } = await run(
    `INSERT INTO refresh_tokens
       (user_id, token_hash, family_id, expires_at, remember_me, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [
      userId,
      tokenHash,
      familyId,
      expiresAt,
      Boolean(rememberMe),
      userAgent?.slice(0, 255) ?? null,
      ipAddress ?? null,
    ],
  );
  return String(rows[0].id);
}

export async function findByHash(tokenHash) {
  const { rows } = await query(
    `SELECT id, user_id, token_hash, family_id, expires_at, remember_me,
            rotated_at, revoked_at, created_at
       FROM refresh_tokens
      WHERE token_hash = $1
      LIMIT 1`,
    [tokenHash],
  );
  if (!rows[0]) return null;

  const r = rows[0];
  return {
    id: String(r.id),
    userId: String(r.user_id),
    familyId: r.family_id,
    expiresAt: r.expires_at,
    rotatedAt: r.rotated_at,
    revokedAt: r.revoked_at,
    createdAt: r.created_at,
    rememberMe: Boolean(r.remember_me),
    isActive: !r.rotated_at && !r.revoked_at && r.expires_at > new Date(),
  };
}

export async function markRotated(id, client) {
  const run = client ? client.query.bind(client) : query;
  await run(`UPDATE refresh_tokens SET rotated_at = NOW() WHERE id = $1`, [id]);
}

export async function revokeFamily(familyId, client) {
  const run = client ? client.query.bind(client) : query;
  const { rowCount } = await run(
    `UPDATE refresh_tokens
        SET revoked_at = NOW()
      WHERE family_id = $1 AND revoked_at IS NULL`,
    [familyId],
  );
  return rowCount;
}

export async function revokeAllForUser(userId, client) {
  const run = client ? client.query.bind(client) : query;
  const { rowCount } = await run(
    `UPDATE refresh_tokens
        SET revoked_at = NOW()
      WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
  return rowCount;
}

export async function revokeByHash(tokenHash) {
  const { rowCount } = await query(
    `UPDATE refresh_tokens
        SET revoked_at = NOW()
      WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash],
  );
  return rowCount;
}

export async function purgeExpired(retentionDays = 30) {
  const { rowCount } = await query(
    `DELETE FROM refresh_tokens
      WHERE expires_at < NOW() - ($1 || ' days')::INTERVAL`,
    [String(retentionDays)],
  );
  return rowCount;
}

export async function listActiveForUser(userId) {
  const { rows } = await query(
    `SELECT id, user_agent, ip_address, remember_me, created_at, expires_at
       FROM refresh_tokens
      WHERE user_id = $1
        AND revoked_at IS NULL
        AND rotated_at IS NULL
        AND expires_at > NOW()
      ORDER BY created_at DESC`,
    [userId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    userAgent: r.user_agent,
    ipAddress: r.ip_address,
    rememberMe: Boolean(r.remember_me),
    createdAt: r.created_at.toISOString(),
    expiresAt: r.expires_at.toISOString(),
  }));
}
