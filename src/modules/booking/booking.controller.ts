import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import { bookingService } from "./booking.service";

const createBooking = async (req: Request, res: Response) =>{
  const result = await bookingService.createBookingIntoDB(req.user!.id, req.body);

  sendResponse(res, {
    statusCode: 201,
    message: "Tickets booked successfully",
    data: result,
  });
};

const getUserBookings = async (req: Request, res: Response) => {

  const result = await bookingService.getUserBookingsFromDB(req.user!.id);
  sendResponse(res, {


    statusCode: 200,
    message: "Bookings retrieved successfully",
    data: result,
  });
};

const cancelBooking = async (req: Request, res: Response) => 
  {
  const result = await bookingService.cancelBookingIntoDB(
    Number(req.params.id),
    req.user!.id,
  );


  sendResponse(res, {
statusCode: 200,
   
message: "Booking cancelled successfully",
    data: result,
  });
};

export const bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking,
};