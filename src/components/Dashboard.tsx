import React from 'react';
import { TrendingUp, TrendingDown, DollarSign, PieChart, Target, Calendar } from 'lucide-react';
import ExpenseChart from './ExpenseChart';
import CategoryBreakdown from './CategoryBreakdown';
import MonthlyTrends from './MonthlyTrends';

interface AnalysisData {
  totalExpenses: number;
  totalIncome: number;
  categoryBreakdown: Record<string, { amount: number; percentage: number; count: number }>;
  monthlyTrends: Array<{ month: string; expenses: number; income: number }>;
  topExpenses: Array<{ description: string; amount: number; date: string; category: string }>;
  savingsRate: number;
  averageMonthlyExpense: number;
}

interface DashboardProps {
  data: AnalysisData | null;
}

const Dashboard: React.FC<DashboardProps> = ({ data }) => {
  if (!data) {
    return (
      <div className="text-center py-12">
        <PieChart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Available</h3>
        <p className="text-gray-500">Upload a bank statement to see your expense analysis</p>
      </div>
    );
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  const netIncome = data.totalIncome - data.totalExpenses;

  return (
    <div className="space-y-8">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Expenses</p>
              <p className="text-2xl font-bold text-red-600">{formatCurrency(data.totalExpenses)}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-full">
              <TrendingDown className="h-6 w-6 text-red-600" />
            </div>
          </div>
        </div>

        <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Income</p>
              <p className="text-2xl font-bold text-green-600">{formatCurrency(data.totalIncome)}</p>
            </div>
            <div className="p-3 bg-green-100 rounded-full">
              <TrendingUp className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Net Income</p>
              <p className={`text-2xl font-bold ${netIncome >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(netIncome)}
              </p>
            </div>
            <div className={`p-3 rounded-full ${netIncome >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
              <DollarSign className={`h-6 w-6 ${netIncome >= 0 ? 'text-green-600' : 'text-red-600'}`} />
            </div>
          </div>
        </div>

        <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Savings Rate</p>
              <p className={`text-2xl font-bold ${data.savingsRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatPercentage(data.savingsRate)}
              </p>
            </div>
            <div className={`p-3 rounded-full ${data.savingsRate >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
              <Target className={`h-6 w-6 ${data.savingsRate >= 0 ? 'text-green-600' : 'text-red-600'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <CategoryBreakdown data={data.categoryBreakdown} />
        <ExpenseChart data={data.categoryBreakdown} />
      </div>

      {/* Monthly Trends */}
      <MonthlyTrends data={data.monthlyTrends} />

      {/* Top Expenses */}
      <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
        <div className="flex items-center space-x-3 mb-6">
          <Calendar className="h-6 w-6 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Top Expenses</h3>
        </div>
        
        <div className="space-y-4">
          {data.topExpenses.slice(0, 8).map((expense, index) => (
            <div key={index} className="flex items-center justify-between p-4 bg-white/40 rounded-lg border border-gray-200/30">
              <div className="flex-1">
                <p className="font-medium text-gray-900 truncate">{expense.description}</p>
                <div className="flex items-center space-x-4 mt-1">
                  <span className="text-xs text-gray-500">
                    {new Date(expense.date).toLocaleDateString()}
                  </span>
                  <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                    {expense.category}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold text-red-600">{formatCurrency(expense.amount)}</p>
                <p className="text-xs text-gray-500">#{index + 1}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;