import { tryCatch } from "../utils/tryCatch.js";
import { AuthenticatedRequest } from "../middlewares/auth.js";
import ErrorHandler from "../utils/errorHandler.js";
import { sql } from "../utils/db.js";
import { instance } from "../index.js";
import crypto from "crypto";

const amount = 11900; // INR in paise

export const checkOut = tryCatch(async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    throw new ErrorHandler(401, "No valid User");
  }

  const user_id = req.user.user_id;

  const [user] = await sql`SELECT subscription FROM users WHERE user_id = ${user_id}`;

  const subTime = user?.subscription
    ? new Date(user.subscription).getTime()
    : 0;

  const now = Date.now();

  const isSubscribed = subTime > now;

  if (isSubscribed) {
    throw new ErrorHandler(400, "You already have a subscription");
  }

  const options = {
    amount,
    currency: "INR",
    notes: {
      user_id: user_id.toString(),
    },
  };

  const order = await instance.orders.create(options);

  await sql`INSERT INTO subscription_orders (order_id, user_id) VALUES (${order.id}, ${user_id})`;
  res.status(201).json({
    order,
  });
});

export const paymentVerification = tryCatch(
  async (req: AuthenticatedRequest, res) => {
    const user = req.user;

    if (!user) throw new ErrorHandler(401, "Authentication required");
    const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature } = req.body ?? {};
    if (typeof order !== "string" || typeof payment !== "string" || typeof signature !== "string" ||
        !/^[a-f0-9]{64}$/.test(signature)) throw new ErrorHandler(400, "Invalid payment details");

    const expected = crypto.createHmac("sha256", process.env.Razorpay_Secret!)
      .update(order + "|" + payment).digest();
    if (!crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"))) {
      throw new ErrorHandler(400, "Payment verification failed");
    }

    const receipt = await instance.payments.fetch(payment);
    if (receipt.order_id !== order || receipt.status !== "captured" ||
        receipt.currency !== "INR" || Number(receipt.amount) !== amount) {
      throw new ErrorHandler(409, "Payment has not been captured for this subscription");
    }

    const [updatedUser] = await sql`
      WITH paid AS (
        UPDATE subscription_orders SET payment_id = ${payment}, paid_at = now()
        WHERE order_id = ${order} AND user_id = ${user.user_id} AND paid_at IS NULL
        RETURNING user_id
      )
      UPDATE users u SET subscription = greatest(u.subscription, now()) + interval '30 days'
      FROM paid WHERE u.user_id = paid.user_id
      RETURNING u.user_id, u.name, u.email, u.subscription
    `;
    if (!updatedUser) throw new ErrorHandler(409, "Order unavailable or already processed");
    res.json({ message: "Subscription purchased successfully", updatedUser });
  }
);
