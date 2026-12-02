import cors from "cors";
import express, {
  type Application,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { initDB } from "./config/db";
import errorHandler from "./middleware/error.middleware";
import { authRoute } from "./modules/auth/auth.route";
import { bookingRoute } from "./modules/booking/booking.route";
import { eventRoute } from "./modules/event/event.route";
import { AppError } from "./utils/AppError";

const app: Application = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running",
    data: null,
  });
});

// Make sure tables exist before any API request (works on serverless cold starts too)
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await initDB();
    next();
  } catch (error) {
    next(error);
  }
});


app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);

// 404 for unknown routes
app.use((req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`));
});

// Centralized error handler (must be last)
app.use(errorHandler);

export default app;