// All booking addresses, under /api/booking: who may call them (the website), reading JSON,
// the sign-in addresses (step 4), the payment addresses (step 5), and one way of answering problems.
import express, { Router } from "express";
import { allowWebsite, answerProblems, BookingProblem } from "./http.js";
import { paymentRoutes } from "./payment.js";
import { signInRoutes } from "./signIn.js";

export const bookingRoutes = Router();
bookingRoutes.use(allowWebsite);
bookingRoutes.use(express.json({ limit: "10kb" }));
bookingRoutes.use(signInRoutes);
bookingRoutes.use(paymentRoutes);
// Anything else under /api/booking is unknown.
bookingRoutes.use(() => {
  throw new BookingProblem(404, "not_found");
});
bookingRoutes.use(answerProblems);
