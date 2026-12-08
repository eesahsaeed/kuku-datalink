const mongoose = require('mongoose');

const RewardSchema = new mongoose.Schema(
  {
    points: {
      type: Number,
      required: true,
      default: 0,
    },
    free: {
      type: Boolean,
      default: true,
      index: true,
    },
    locked: {
      type: String,
      default: null,
      index: true,
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    used: {
      type: Boolean,
      default: false,
      index: true,
    },
    completed: {
      type: String,
      default: '',
    },
    usedAt: {
      type: Date,
      default: null,
    },
    usedBy: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.models.Reward || mongoose.model('Reward', RewardSchema);