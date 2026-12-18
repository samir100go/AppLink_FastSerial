// All booking addresses, under /api/booking: who may call them (the website), reading JSON, and one way of
// answering problems. The two offers (Part 2): offers, Plus, pre-book only, member bookings, booking status.
// The old ৳2 booking (sign-in + pay) stays until the screens switch to the offers.
import express, { Router } from "express";
import { allowWebsite, answerProblems, BookingProblem } from "./http.js";
import { memberRoutes } from "./member.js";
import { offerRoutes } from "./offers.js";
import { paymentRoutes } from "./payment.js";
import { plusRoutes } from "./plus.js";
import { prebookRoutes } from "./prebook.js";
import { signInRoutes } from "./signIn.js";
import { statusRoutes } from "./status.js";

export const bookingRoutes = Router();
bookingRoutes.use(allowWebsite);
bookingRoutes.use(express.json({ limit: "10kb" }));
bookingRoutes.use(offerRoutes);
bookingRoutes.use(plusRoutes);
bookingRoutes.use(prebookRoutes);
bookingRoutes.use(memberRoutes);
bookingRoutes.use(statusRoutes);
bookingRoutes.use(signInRoutes);
bookingRoutes.use(paymentRoutes);
// Anything else under /api/booking is unknown.
bookingRoutes.use(() => {
  throw new BookingProblem(404, "not_found");
});
bookingRoutes.use(answerProblems);
