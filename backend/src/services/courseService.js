import * as courseRepo from "../repositories/courseRepository.js";
import * as lessonRepo from "../repositories/lessonRepository.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate, meta, MAX_LIMIT } from "../utils/pagination.js";
import { destroyImageBestEffort } from "./cloudinaryService.js";

async function requireCourse(id) {
  const course = await courseRepo.findById(id);
  if (!course) throw ApiError.notFound("Kursus tidak ditemukan.");
  return course;
}

export async function list(filters = {}, options = {}, viewer = null) {
  const { page, limit, offset } = paginate(options);
  const total = await courseRepo.count(filters);

  const opts = { limit, offset, sortBy: options.sortBy, sortDir: options.sortDir };
  const items =
    viewer?.id && viewer.role === "user"
      ? await courseRepo.findAllWithProgress(viewer.id, filters, opts)
      : await courseRepo.findAll(filters, opts);

  return { items, pagination: meta(page, limit, total) };
}

export async function getById(id, viewer = null) {
  const isLearner = viewer?.id && viewer.role === "user";

  const course = isLearner
    ? await courseRepo.findByIdWithProgress(id, viewer.id)
    : await courseRepo.findById(id);

  if (!course) throw ApiError.notFound("Kursus tidak ditemukan.");

  const [lessons, quizzes] = await Promise.all([
    isLearner
      ? lessonRepo.findByCourseWithProgress(id, viewer.id, { limit: MAX_LIMIT, offset: 0 })
      : lessonRepo.findByCourse(id, { limit: MAX_LIMIT, offset: 0 }),
    courseRepo.findQuizzes(id),
  ]);

  return { course, lessons, quizzes };
}

export async function listCategories() {
  return courseRepo.listCategories();
}

export async function create(data) {
  return courseRepo.create(data);
}

export async function update(id, data) {
  await requireCourse(id);
  const patch = { ...data };
  const previousThumbnail =
    patch.thumbnail !== undefined ? await courseRepo.findThumbnailMedia(id) : null;

  if (previousThumbnail && patch.thumbnail === previousThumbnail.url) delete patch.thumbnail;
  const course = await courseRepo.update(id, patch);
  if (previousThumbnail?.publicId && patch.thumbnail !== undefined) {
    await destroyImageBestEffort(previousThumbnail.publicId);
  }
  return course;
}

export async function remove(id) {
  await requireCourse(id);
  const thumbnail = await courseRepo.findThumbnailMedia(id);

  if (await courseRepo.hasCompletions(id)) {
    throw ApiError.conflict(
      "Kursus ini sudah dipelajari sebagian pengguna. " +
        "Kunci kursus (isLocked) alih-alih menghapusnya agar riwayat belajar mereka tidak hilang.",
    );
  }

  const deleted = await courseRepo.remove(id);
  if (!deleted) throw ApiError.notFound("Kursus tidak ditemukan.");
  await destroyImageBestEffort(thumbnail?.publicId);
}
