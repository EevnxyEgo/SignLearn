import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/apiResponse.js";
import * as aiService from "../services/aiService.js";

export const generateSubtitles = asyncHandler(async (req, res) => {
  const result = await aiService.generateSubtitles(req.params.lessonId);
  success(res, result, "Subtitle berhasil dibuat.");
});

export const generateQuiz = asyncHandler(async (req, res) => {
  const result = await aiService.generateQuiz(req.params.lessonId);
  success(res, result, "Kuis berhasil dibuat.");
});
