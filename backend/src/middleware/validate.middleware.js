import { ApiError } from "../utils/ApiError.js";

export function validate(validator) {
  return (req, _res, next) => {
    const errors = validator(req.body, req.params, req.query);

    if (Array.isArray(errors) && errors.length > 0) {
      return next(ApiError.validation("Data yang dikirim tidak valid.", errors));
    }
    return next();
  };
}
