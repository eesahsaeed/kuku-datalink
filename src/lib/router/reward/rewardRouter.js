const express = require('express');
const rewardRouter = express.Router();

const { authMiddleware } = require('../../middleware/index.js');

const Reward = require("../../schema/RewardSchema")

rewardRouter.get('/get-free-slot', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Check if the user already has a locked slot that is not completed
    const existingSlot = await Reward.findOne({
      locked: userId,
      used: false,
      $or: [
        { completed: '' },
        { completed: null },
        { completed: { $exists: false } },
      ],
    }).sort({ createdAt: 1 });

    if (existingSlot) {
      // Re-assign the same slot instead of giving a new one
      return res.status(200).json({
        success: true,
        data: existingSlot,
        message: 'Existing incomplete slot reassigned',
      });
    }

    // 2. No existing incomplete slot → find a new free one
    const freeSlot = await Reward.findOne({ used: false, free: true }).sort({
      createdAt: 1,
    });

    if (!freeSlot) {
      return res.status(404).json({
        success: false,
        message: 'No free reward slots available',
      });
    }

    // Lock it to the current user
    freeSlot.locked = userId;
    freeSlot.free = false;

    await freeSlot.save();

    res.status(200).json({
      success: true,
      data: freeSlot,
      message: 'New free slot locked',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: 'Failed to claim reward plan',
      error: err.message,
    });
  }
});

rewardRouter.post('/plan/purchase', authMiddleware, async (req, res) => {

});

module.exports = rewardRouter;
