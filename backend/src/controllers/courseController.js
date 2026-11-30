import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/apiResponse.js";
import * as courseService from "../services/courseService.js";
import * as mediaService from "../services/mediaService.js";

export const getAllCourses = asyncHandler(async (req, res) => {
  const result = await courseService.list(
    { q: req.query.q, category: req.query.category, level: req.query.level },
    {
      page: req.query.page,
      limit: req.query.limit,
      sortBy: req.query.sortBy,
      sortDir: req.query.sortDir,
    },
    req.user,
  );
  success(res, result, "Daftar kursus berhasil diambil.");
});

export const getCategories = asyncHandler(async (_req, res) => {
  const items = await courseService.listCategories();
  success(res, { items }, "Daftar kategori berhasil diambil.");
});

export const getCourseById = asyncHandler(async (req, res) => {
  const result = await courseService.getById(req.params.id, req.user);
  success(res, result, "Kursus berhasil diambil.");
});

export const createCourse = asyncHandler(async (req, res) => {
  const course = await courseService.create({
    title: req.body.title,
    titleEn: req.body.titleEn,
    category: req.body.category,
    level: req.body.level,
    description: req.body.description,
    thumbnail: req.body.thumbnail,
    estimatedHours: req.body.estimatedHours,
    isLocked: req.body.isLocked,
    sortOrder: req.body.sortOrder,
  });
  created(res, { course }, "Kursus berhasil dibuat.");
});

export const updateCourse = asyncHandler(async (req, res) => {
  const patch = {};
  for (const key of [
    "title",
    "titleEn",
    "category",
    "level",
    "description",
    "thumbnail",
    "estimatedHours",
    "isLocked",
    "sortOrder",
  ]) {
    if (req.body[key] !== undefined) patch[key] = req.body[key];
  }

  const course = await courseService.update(req.params.id, patch);
  success(res, { course }, "Kursus berhasil diperbarui.");
});

export const uploadThumbnail = asyncHandler(async (req, res) => {
  const { resource: course, asset } = await mediaService.replaceCourseThumbnail(
    req.params.id,
    req.file,
  );
  success(res, { course, asset }, "Thumbnail kursus berhasil diunggah.");
});

export const deleteCourse = asyncHandler(async (req, res) => {
  await courseService.remove(req.params.id);
  success(res, null, "Kursus berhasil dihapus.");
});
