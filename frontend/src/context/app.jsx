import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as authService from "../services/authService";
import * as courseService from "../services/courseService";
import * as progressService from "../services/progressService";
import * as quizService from "../services/quizService";
import * as userService from "../services/userService";
import * as subscriptionService from "../services/subscriptionService";
import { bootstrapSession, onAuthFailure, normalizeError } from "../services/api";
import { mergeCourseAccess, toUiCourse, toUiUser } from "./appMappers";

const AppContext = createContext(null);

function toFailure(error) {
  const { message, code, errors } = normalizeError(error);
  return { success: false, message, code, errors };
}

export function AppProvider({ children }) {
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [progress, setProgress] = useState(null);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [selectedCourse, setSelectedCourseDetail] = useState(null);
  const [quizScore, setQuizScore] = useState(null);
  const [quizPassed, setQuizPassed] = useState(null);
  const [subscriptionState, setSubscriptionState] = useState(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);

  const loadLearnerData = useCallback(async () => {
    const [courseList, dash, prog] = await Promise.all([
      courseService.getCourses({ limit: 100 }).catch(() => ({ items: [] })),
      progressService.getDashboard().catch(() => null),
      progressService.getUserProgress().catch(() => null),
    ]);
    setCourses((courseList?.items ?? []).map(toUiCourse));
    setDashboard(dash);
    setProgress(prog);
  }, []);

  const loadAdminData = useCallback(async () => {
    const [courseList, userList] = await Promise.all([
      courseService.getCourses({ limit: 100 }).catch(() => ({ items: [] })),
      userService.getUsers({ limit: 100 }).catch(() => ({ items: [] })),
    ]);
    setCourses((courseList?.items ?? []).map(toUiCourse));
    setUsers(userList?.items ?? []);
  }, []);

  const refreshSubscription = useCallback(async () => {
    setSubscriptionLoading(true);
    try {
      const result = await subscriptionService.getSubscription();
      setSubscriptionState(result);
      return result;
    } catch {
      setSubscriptionState({ isPremium: false, subscription: null, plans: [] });
      return null;
    } finally {
      setSubscriptionLoading(false);
    }
  }, []);

  const beginSession = useCallback(
    async (user) => {
      setCurrentUser(toUiUser(user));
      if (user.role === "admin") await loadAdminData();
      else await Promise.all([loadLearnerData(), refreshSubscription()]);
    },
    [loadAdminData, loadLearnerData, refreshSubscription],
  );

  const clearSession = useCallback(() => {
    setCurrentUser(null);
    setCourses([]);
    setUsers([]);
    setDashboard(null);
    setProgress(null);
    setSubscriptionState(null);
    navigate("/login");
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const user = await bootstrapSession();
      if (cancelled) return;

      if (user) await beginSession(user);
      if (!cancelled) setBooting(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [beginSession]);

  useEffect(() => {
    onAuthFailure(clearSession);
  }, [clearSession]);

  const login = useCallback(
    async (email, password, remember = false) => {
      try {
        const user = await authService.login(email, password, remember);
        await beginSession(user);
        navigate(user.role === "admin" ? "/admin/dashboard" : "/dashboard");
        return { success: true, message: "" };
      } catch (error) {
        return toFailure(error);
      }
    },
    [beginSession, navigate],
  );

  const register = useCallback(
    async (data) => {
      try {
        const result = await authService.register(data);
        if (result.verificationRequired) {
          return { success: true, ...result };
        }
        await beginSession(result.user);
        return { success: true, verificationRequired: false, message: "" };
      } catch (error) {
        return toFailure(error);
      }
    },
    [beginSession],
  );

  const verifyEmail = useCallback(
    async (email, code) => {
      try {
        const user = await authService.verifyEmail(email, code);
        await beginSession(user);
        navigate("/dashboard");
        return { success: true, user };
      } catch (error) {
        return toFailure(error);
      }
    },
    [beginSession, navigate],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    clearSession();
  }, [clearSession]);

  const updateProfile = useCallback(async (data) => {
    try {
      const avatar = data.avatar ?? data.profile?.avatar;
      const phone = data.phone ?? data.profile?.phone;
      const user = await userService.updateProfile({
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
        ...(data.profileType !== undefined ? { profile: data.profileType } : {}),
      });

      setCurrentUser((previous) =>
        toUiUser({
          ...previous,
          ...user,
          ...(phone !== undefined ? { phone } : {}),
          ...(avatar !== undefined ? { avatar } : {}),
        }),
      );
      return { success: true, message: "" };
    } catch (error) {
      return toFailure(error);
    }
  }, []);

  const uploadProfileAvatar = useCallback(async (file) => {
    try {
      const user = await userService.uploadProfileAvatar(file);
      setCurrentUser((previous) => toUiUser({ ...previous, ...user }));
      return { success: true, user };
    } catch (error) {
      return toFailure(error);
    }
  }, []);

  const updateUserSettings = useCallback((settings) => {
    setCurrentUser((prev) => (prev ? { ...prev, settings } : prev));
  }, []);

  const selectCourse = useCallback(
    async (courseId) => {
      setSelectedCourseId(courseId);
      if (!courseId) {
        setSelectedCourseDetail(null);
        return;
      }

      const detail = await courseService.getCourseById(courseId).catch(() => null);

      const access =
        currentUser?.role === "user"
          ? await progressService.getCourseAccess(courseId).catch(() => [])
          : [];

      setSelectedCourseDetail(mergeCourseAccess(detail, access));
    },
    [currentUser],
  );

  const selectLesson = useCallback((lessonId) => {
    setSelectedLessonId(lessonId);
  }, []);

  const startLesson = useCallback(
    async (lessonId) => {
      // Marking a lesson as started is best-effort; the lesson stays usable if it fails.
      const started = await progressService
        .updateLessonProgress(lessonId, "in_progress")
        .then(() => true)
        .catch(() => false);
      if (started) await loadLearnerData();
    },
    [loadLearnerData],
  );

  const completeLesson = useCallback(
    async (lessonId) => {
      try {
        await progressService.updateLessonProgress(lessonId, "completed");
        await loadLearnerData();
        if (selectedCourseId) await selectCourse(selectedCourseId);
        return { success: true };
      } catch (error) {
        return toFailure(error);
      }
    },
    [loadLearnerData, selectCourse, selectedCourseId],
  );

  const submitQuiz = useCallback(
    async (courseId, quizId, sessionId, answers, durationSeconds) => {
      try {
        const result = await quizService.submitQuiz(
          courseId,
          quizId,
          sessionId,
          answers,
          durationSeconds,
        );
        setQuizScore(result.score);
        setQuizPassed(result.passed);
        await loadLearnerData();
        return { success: true, result };
      } catch (error) {
        return toFailure(error);
      }
    },
    [loadLearnerData],
  );

  const setQuizResult = useCallback((score, passed = null) => {
    setQuizScore(score);
    setQuizPassed(passed);
  }, []);

  const stats = useMemo(
    () => dashboard?.summary ?? progress?.summary ?? null,
    [dashboard, progress],
  );

  const quizHistory = useMemo(() => dashboard?.recentQuizzes ?? [], [dashboard]);

  const badges = useMemo(() => dashboard?.badges ?? progress?.badges ?? [], [dashboard, progress]);

  const value = useMemo(
    () => ({
      currentUser,
      booting,
      users,
      courses,
      quizHistory,
      badges,
      stats,
      dashboard,
      progress,
      selectedCourseId,
      selectedLessonId,
      selectedCourse,
      quizScore,
      quizPassed,
      subscriptionState,
      subscriptionLoading,
      isPremium: Boolean(subscriptionState?.isPremium),
      navigate,
      login,
      logout,
      register,
      verifyEmail,
      updateProfile,
      uploadProfileAvatar,
      updateUserSettings,
      startLesson,
      completeLesson,
      submitQuiz,
      setSelectedCourse: selectCourse,
      setSelectedLesson: selectLesson,
      setQuizResult,
      refresh: loadLearnerData,
      refreshSubscription,
    }),
    [
      currentUser,
      booting,
      users,
      courses,
      quizHistory,
      badges,
      stats,
      dashboard,
      progress,
      selectedCourseId,
      selectedLessonId,
      selectedCourse,
      quizScore,
      quizPassed,
      subscriptionState,
      subscriptionLoading,
      navigate,
      login,
      logout,
      register,
      verifyEmail,
      updateProfile,
      uploadProfileAvatar,
      updateUserSettings,
      startLesson,
      completeLesson,
      submitQuiz,
      selectCourse,
      selectLesson,
      setQuizResult,
      loadLearnerData,
      refreshSubscription,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
