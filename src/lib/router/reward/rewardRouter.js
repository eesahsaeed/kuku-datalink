const express = require('express');
const mongoose = require('mongoose');
const rewardRouter = express.Router();

const { authMiddleware } = require('../../middleware/index.js');

const User = require('../../schema/UserSchema');
const Reward = require('../../schema/RewardSchema');

const SLOT_TTL_MS = 2 * 60 * 1000; // 2 minutes

function extractDeviceId(req) {
  const raw =
    req.headers['x-device-id'] ||
    req.body?.deviceId ||
    req.query?.deviceId ||
    '';
  const cleaned = String(raw).trim();

  if (!cleaned || cleaned.includes(':')) {
    return '';
  }

  return cleaned;
}

function buildLockKey(userId, deviceId) {
  return `${String(userId).trim()}:${String(deviceId).trim()}`;
}

async function releaseExpiredSlots() {
  const now = new Date();

  return Reward.updateMany(
    {
      used: false,
      expiresAt: { $lte: now },
    },
    {
      $set: {
        free: true,
        locked: null,
        lockedAt: null,
        expiresAt: null,
        completed: '',
      },
    }
  );
}

rewardRouter.get('/get-free-slot', authMiddleware, async (req, res) => {
  try {
    const userId = String(req.user?._id || req.user?.id || '');
    const deviceId = extractDeviceId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    if (!deviceId) {
      return res.status(400).json({
        success: false,
        message: 'Valid deviceId is required',
      });
    }

    await releaseExpiredSlots();

    const now = new Date();
    const lockKey = buildLockKey(userId, deviceId);

    // 1. Check if this user + device already has an active, unexpired locked slot
    const existingSlot = await Reward.findOne({
      locked: lockKey,
      used: false,
      expiresAt: { $gt: now },
      $or: [
        { completed: '' },
        { completed: null },
        { completed: { $exists: false } },
      ],
    }).sort({ createdAt: 1 });

    if (existingSlot) {
      return res.status(200).json({
        success: true,
        data: existingSlot,
        message: 'Existing active slot reassigned for this device',
      });
    }

    // 2. Otherwise lock a new free slot for this user + device for 2 minutes
    const freeSlot = await Reward.findOneAndUpdate(
      {
        used: false,
        free: true,
        $or: [{ locked: null }, { locked: '' }, { locked: { $exists: false } }],
      },
      {
        $set: {
          free: false,
          locked: lockKey,
          lockedAt: now,
          expiresAt: new Date(now.getTime() + SLOT_TTL_MS),
          completed: '',
        },
      },
      {
        sort: { createdAt: 1 },
        new: true,
      }
    );

    if (!freeSlot) {
      return res.status(404).json({
        success: false,
        message: 'No free reward slots available',
      });
    }

    return res.status(200).json({
      success: true,
      data: freeSlot,
      message: 'New free slot locked for 2 minutes',
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: 'Failed to claim reward plan',
      error: err.message,
    });
  }
});

rewardRouter.post('/release-slot', authMiddleware, async (req, res) => {
  try {
    const userId = String(req.user?._id || req.user?.id || '');
    const deviceId = extractDeviceId(req);
    const { slotId } = req.body || {};

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    if (!deviceId) {
      return res.status(400).json({
        success: false,
        message: 'Valid deviceId is required',
      });
    }

    const lockKey = buildLockKey(userId, deviceId);
    const filter = {
      locked: lockKey,
      used: false,
    };

    if (slotId) {
      if (!mongoose.Types.ObjectId.isValid(slotId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid slotId',
        });
      }
      filter._id = slotId;
    }

    const releasedSlot = await Reward.findOneAndUpdate(
      filter,
      {
        $set: {
          free: true,
          locked: null,
          lockedAt: null,
          expiresAt: null,
          completed: '',
        },
      },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      data: releasedSlot,
      message: releasedSlot ? 'Slot released' : 'No active slot to release',
    });
  } catch (err) {
    console.error('Error releasing reward slot:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to release reward slot',
      error: err.message,
    });
  }
});

rewardRouter.get('/points', authMiddleware, async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const user = await User.findById(userId).select(
      'rewards.points rewards.totalEarned'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const points = Number(user.rewards?.points ?? 0);

    return res.status(200).json({
      success: true,
      data: {
        points,
        totalEarned: Number(user.rewards?.totalEarned ?? 0),
      },
    });
  } catch (error) {
    console.error('Error fetching reward points:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve reward points',
    });
  }
});

rewardRouter.post('/claim-slot', authMiddleware, async (req, res) => {
  try {
    const userId = String(req.user?._id || req.user?.id || '');
    const deviceId = extractDeviceId(req);
    const { slotId } = req.body || {};

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    if (!deviceId) {
      return res.status(400).json({
        success: false,
        message: 'Valid deviceId is required',
      });
    }

    if (!slotId || !mongoose.Types.ObjectId.isValid(slotId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid slotId is required',
      });
    }

    await releaseExpiredSlots();

    const now = new Date();
    const lockKey = buildLockKey(userId, deviceId);

    // Atomically claim only if locked by this exact userId:deviceId, unused, and unexpired
    const claimedSlot = await Reward.findOneAndUpdate(
      {
        _id: slotId,
        locked: lockKey,
        used: false,
        expiresAt: { $gt: now },
      },
      {
        $set: {
          used: true,
          free: false,
          locked: null,
          lockedAt: null,
          expiresAt: null,
          completed: now.toISOString(),
          usedAt: now,
          usedBy: userId,
        },
      },
      { new: true }
    );

    if (!claimedSlot) {
      return res.status(400).json({
        success: false,
        message:
          'Reward slot is expired, already used, or not locked by this device',
      });
    }

    const pointsToAdd = Number(claimedSlot.points) || 0;

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $inc: {
          'rewards.points': pointsToAdd,
          'rewards.totalEarned': pointsToAdd,
        },
        $set: {
          'rewards.lastVideoRewardAt': now,
        },
      },
      { new: true, select: 'rewards.points rewards.totalEarned' }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Reward points claimed successfully',
      data: {
        earnedPoints: pointsToAdd,
        points: Number(updatedUser.rewards?.points ?? 0),
        totalEarned: Number(updatedUser.rewards?.totalEarned ?? 0),
        slotId: claimedSlot._id,
      },
    });
  } catch (err) {
    console.error('Error claiming reward slot:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to claim reward points',
      error: err.message,
    });
  }
});

rewardRouter.releaseExpiredSlots = releaseExpiredSlots;

module.exports = rewardRouter;
