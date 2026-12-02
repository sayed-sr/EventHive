import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import validate from "../../middleware/validate.middleware";
import { USER_ROLE } from "../../types";
import { idParamSchema } from "../../utils/common.validation";
import { eventController } from "./event.controller";
import { createEventSchema, updateEventSchema } from "./event.validation";

const router = Router();

// /api/v1/events
router.get("/", eventController.getAllEvents);
router.get("/:id", validate(idParamSchema, "params"), eventController.getSingleEvent);

router.post(
  "/",
  auth(USER_ROLE.organizer),
  validate(createEventSchema),
  eventController.createEvent,
);

router.patch(
  "/:id",
  auth(USER_ROLE.organizer),
  validate(idParamSchema, "params"),
  validate(updateEventSchema),
  eventController.updateEvent,
);

router.delete(
  "/:id",
  auth(USER_ROLE.organizer),
  validate(idParamSchema, "params"),
  eventController.deleteEvent,
);

export const eventRoute = router;