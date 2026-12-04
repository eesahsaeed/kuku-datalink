const mongoose = require('mongoose');

const { Schema, model } = mongoose;

// 1. Define the Schema
const rewardSchema = new Schema(
  {
    used: {
      type: Boolean,
      required: true,
      default: false
    },
    free: {
      type: Boolean,
      required: true,
      default: true
    },
    locked: {
      type: String
    },
    completed: {
      type: String
    },
    points: {
      type: Number,
      required: true
    }
  },
  {
    // Automatically adds `createdAt` and `updatedAt` fields
    timestamps: true,
  }
);

// 2. Compile and export the Model
const Reward = model('Reward', rewardSchema);

module.exports = Reward;
