import mongoose from 'mongoose';

const analysisSchema = new mongoose.Schema({
  totalExpenses: {
    type: Number,
    required: true
  },
  totalIncome: {
    type: Number,
    required: true
  },
  categoryBreakdown: {
    type: Map,
    of: {
      amount: Number,
      percentage: Number,
      count: Number
    }
  },
  monthlyTrends: [{
    month: String,
    expenses: Number,
    income: Number
  }],
  topExpenses: [{
    description: String,
    amount: Number,
    date: Date,
    category: String
  }],
  savingsRate: Number,
  averageMonthlyExpense: Number
}, {
  timestamps: true
});

export const Analysis = mongoose.model('Analysis', analysisSchema);