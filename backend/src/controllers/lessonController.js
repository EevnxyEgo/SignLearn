import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/apiResponse.js";
import * as lessonService from "../services/lessonService.js";
import { pickDefined } from "../utils/pick.js";
import { LESSON_FIELDS, LESSON_UPDATE_FIELDS } from "../validators/lessonValidator.js";

const courseIdFrom = (req) => req.params.courseId ?? req.body.courseId;

export const listByCourse = asyncHandler(async (req, res) => {
  const result = await lessonService.listByCourse(
    req.params.courseId,
    { page: req.query.page, limit: req.query.limit },
    req.user,
  );
  success(res, result, "Daftar pelajaran berhasil diambil.");
});

export const getByCourseAndId = asyncHandler(async (req, res) => {
  const result = await lessonService.getByCourseAndId(
    req.params.courseId,
    req.params.lessonId,
    req.user,
  );
  success(res, result, "Pelajaran berhasil diambil.");
});

export const getById = asyncHandler(async (req, res) => {
  const result = await lessonService.getById(req.params.id, req.user);
  success(res, result, "Pelajaran berhasil diambil.");
});

export const create = asyncHandler(async (req, res) => {
  const lesson = await lessonService.create(
    courseIdFrom(req),
    pickDefined(req.body, LESSON_FIELDS),
  );
  created(res, { lesson }, "Pelajaran berhasil dibuat.");
});

export const update = asyncHandler(async (req, res) => {
  const lessonId = req.params.lessonId ?? req.params.id;
  const lesson = await lessonService.update(lessonId, pickDefined(req.body, LESSON_UPDATE_FIELDS));
  success(res, { lesson }, "Pelajaran berhasil diperbarui.");
});

export const remove = asyncHandler(async (req, res) => {
  await lessonService.remove(req.params.lessonId ?? req.params.id);
  success(res, null, "Pelajaran berhasil dihapus.");
});

export const reorder = asyncHandler(async (req, res) => {
  const items = await lessonService.reorder(req.params.courseId, req.body.order);
  success(res, { items }, "Urutan pelajaran berhasil diperbarui.");
});
