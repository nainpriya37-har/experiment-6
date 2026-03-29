const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");

const User = require("../models/User");
const Transaction = require("../models/Transaction");

// Transfer Money with Transaction
router.post("/transfer", async (req, res) => {
  const { fromId, toId, amount } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const sender = await User.findById(fromId).session(session);
    const receiver = await User.findById(toId).session(session);

    if (!sender || !receiver) {
      throw new Error("User not found");
    }

    if (sender.balance < amount) {
      throw new Error("Insufficient Balance");
    }

    // Debit sender
    sender.balance -= amount;
    await sender.save({ session });

    // Credit receiver
    receiver.balance += amount;
    await receiver.save({ session });

    // Log transaction
    await Transaction.create(
      [{
        fromUser: sender.name,
        toUser: receiver.name,
        amount,
        status: "SUCCESS"
      }],
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    res.json({ msg: "Transaction Successful" });

  } catch (error) {
    // Rollback
    await session.abortTransaction();
    session.endSession();

    // Log failed transaction
    await Transaction.create({
      fromUser: fromId,
      toUser: toId,
      amount,
      status: "FAILED"
    });

    res.status(400).json({ msg: error.message });
  }
});

module.exports = router;