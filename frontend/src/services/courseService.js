import { request } from "./api";
import { uploadImage } from "./mediaService";

export async function getCourses(params = {}) {
  return request({ url: "/courses", params });
}

export async function getCourseById(courseId) {
  return request({ url: `/courses/${courseId}` });
}

export async function getCategories() {
  const payload = await request({ url: "/courses/categories" });
  return payload.items;
}

export async function createCourse(data) {
  const payload = await request({ method: "post", url: "/courses", data });
  return payload.course;
}

export async function updateCourse(courseId, data) {
  const payload = await request({ method: "put", url: `/courses/${courseId}`, data });
  return payload.course;
}

export async function uploadCourseThumbnail(courseId, file) {
  const payload = await uploadImage(`/courses/${courseId}/thumbnail`, file);
  return payload.course;
}

export async function deleteCourse(courseId) {
  return request({ method: "delete", url: `/courses/${courseId}` });
}
