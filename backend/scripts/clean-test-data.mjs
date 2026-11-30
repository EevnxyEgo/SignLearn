#!/usr/bin/env node

import "../src/config/env.js";
import { query, withTransaction, closePool } from "../src/config/database.js";

const TEST_EMAIL = "%@signlearn.test";
const STAMP = "_____________";
const TEST_COURSE_TITLES = [`Konten Uji ${STAMP}`, `Kursus Uji Dashboard ${STAMP}`];

const apply = process.argv.includes("--yes");

async function survey() {
  const { rows: users } = await query("SELECT COUNT(*)::int AS n FROM users WHERE email LIKE $1", [
    TEST_EMAIL,
  ]);
  const { rows: courses } = await query(
    `SELECT COUNT(*)::int AS n FROM courses
      WHERE title LIKE $1 OR title LIKE $2`,
    TEST_COURSE_TITLES,
  );
  const { rows: lessons } = await query(
    `SELECT COUNT(*)::int AS n FROM lessons l JOIN courses c ON c.id = l.course_id
      WHERE c.title LIKE $1 OR c.title LIKE $2`,
    TEST_COURSE_TITLES,
  );
  const { rows: kept } = await query(
    "SELECT COUNT(*)::int AS n FROM users WHERE email NOT LIKE $1",
    [TEST_EMAIL],
  );
  const { rows: keptCourses } = await query(
    `SELECT COUNT(*)::int AS n FROM courses
      WHERE title NOT LIKE $1 AND title NOT LIKE $2`,
    TEST_COURSE_TITLES,
  );
  return {
    users: users[0].n,
    courses: courses[0].n,
    lessons: lessons[0].n,
    keptUsers: kept[0].n,
    keptCourses: keptCourses[0].n,
  };
}

async function main() {
  const before = await survey();

  console.info("\nAkan dihapus:");
  console.info(`  akun uji (@signlearn.test) .......... ${before.users}`);
  console.info(`  kursus uji .......................... ${before.courses}`);
  console.info(`  pelajaran di dalamnya (cascade) ..... ${before.lessons}`);
  console.info("\nDipertahankan:");
  console.info(`  akun asli ........................... ${before.keptUsers}`);
  console.info(`  kursus asli ......................... ${before.keptCourses}`);

  if (!before.users && !before.courses) {
    console.info("\nDatabase sudah bersih.\n");
    return;
  }

  if (!apply) {
    console.info("\nTidak ada yang dihapus. Tambahkan --yes untuk benar-benar membersihkan.\n");
    return;
  }

  await withTransaction(async (client) => {
    await client.query("DELETE FROM users WHERE email LIKE $1", [TEST_EMAIL]);
    await client.query(
      `DELETE FROM courses WHERE title LIKE $1 OR title LIKE $2`,
      TEST_COURSE_TITLES,
    );
  });

  const after = await survey();
  console.info("\nSelesai. Sisa sekarang:");
  console.info(`  akun uji ............................ ${after.users}`);
  console.info(`  kursus uji .......................... ${after.courses}`);
  console.info(`  akun asli (tidak tersentuh) ......... ${after.keptUsers}`);
  console.info(`  kursus asli (tidak tersentuh) ....... ${after.keptCourses}\n`);
}

main()
  .catch((error) => {
    console.error(`\nGagal membersihkan: ${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(closePool);
