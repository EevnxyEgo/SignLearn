export const QUIZ_SESSION_SIZE = 5;

// How an adaptive session is composed once the learner has history.
// Any shortfall is filled from the remaining pool.
export const SESSION_MIX = Object.freeze({ weak: 3, review: 1, unseen: 1 });
