import readline from "node:readline/promises";
import { withTransaction, closePool, testConnection, query } from "../config/database.js";
import { COURSE_CATALOGUE, insertCatalogue } from "./courseCatalogue.js";

async function summarize() {
  const { rows } = await query(`
    SELECT (SELECT COUNT(*) FROM courses)::int         AS courses,
           (SELECT COUNT(*) FROM lessons)::int         AS lessons,
           (SELECT COUNT(*) FROM quizzes)::int         AS quizzes,
           (SELECT COUNT(*) FROM quiz_questions)::int  AS questions,
           (SELECT COUNT(*) FROM lesson_progress)::int AS progress,
           (SELECT COUNT(*) FROM quiz_results)::int    AS results
  `);
  return rows[0];
}

async function confirm(before) {
  if (process.argv.includes("--yes")) return true;
  if (!process.stdin.isTTY) {
    console.error(
      "  ✗ Tidak ada terminal interaktif. Ulangi dengan flag --yes bila memang disengaja.",
    );
    return false;
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `\n  Ketik "HAPUS" untuk menimpa ${before.courses} kursus ` +
      `beserta ${before.progress} progres dan ${before.results} hasil kuis: `,
  );
  rl.close();
  return answer.trim() === "HAPUS";
}

async function main() {
  await testConnection();

  const before = await summarize();
  console.log("\n  Isi saat ini:");
  console.log(
    `    kursus ${before.courses} · pelajaran ${before.lessons} · kuis ${before.quizzes} · soal ${before.questions}`,
  );
  console.log(
    `    progres belajar ${before.progress} · hasil kuis ${before.results}   <- ikut terhapus`,
  );
  console.log(`\n  Akan diganti dengan ${COURSE_CATALOGUE.length} kursus dari courseCatalogue.js.`);

  if (!(await confirm(before))) {
    console.log("\n  Dibatalkan. Tidak ada yang diubah.");
    return;
  }

  await withTransaction(async (client) => {
    await client.query(`DELETE FROM courses`);
    await insertCatalogue(client);
  });

  const after = await summarize();
  console.log("\n  ✓ Selesai:");
  console.log(
    `    kursus ${after.courses} · pelajaran ${after.lessons} · kuis ${after.quizzes} · soal ${after.questions}`,
  );
}

main()
  .catch((error) => {
    console.error("\n  ✗ Gagal:", error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
