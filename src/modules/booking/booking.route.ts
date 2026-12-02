import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import validate from "../../middleware/validate.middleware";
import { idParamSchema } from "../../utils/common.validation";
import { bookingController } from "./booking.controller";
import { createBookingSchema } from "./booking.validation";

const router = Router();

// /api/v1/bookings  (any authenticated user)
router.post("/", auth(), validate(createBookingSchema), bookingController.createBooking);
router.get("/", auth(), bookingController.getUserBookings);
router.patch(
  "/:id/cancel",
  auth(),
  validate(idParamSchema, "params"),
  bookingController.cancelBooking,
);

export const bookingRoute = router;