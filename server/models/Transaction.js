import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: [
      'Food & Dining',
      'Transportation',
      'Utilities',
      'Entertainment',
      'Shopping',
      'Healthcare',
      'Transfer',
      'Income',
      'Investment',
      'Other'
    ]
  },
  type: {
    type: String,
    enum: ['debit', 'credit'],
    required: true
  },
  balance: Number
}, {
  timestamps: true
});

export const Transaction = mongoose.model('Transaction', transactionSchema);