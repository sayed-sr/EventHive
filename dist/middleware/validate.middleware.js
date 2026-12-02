import { AppError } from "../utils/AppError";
const validate = (schema, source = "body") => (req, _res, next) => {
    const input = source === "body" ? (req.body ?? {}) : req[source];
    const result = schema.safeParse(input);
    if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
            field: issue.path.map(String).join(".") || source,
            message: issue.message,
        }));
        throw new AppError(400, "Validation Error", errors);
    }
    // Express 5: req.query / req.params are read-only, only replace the body
    if (source === "body") {
        req.body = result.data;
    }
    next();
};
export default validate;
