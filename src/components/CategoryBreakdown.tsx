import React from 'react';
import { PieChart } from 'lucide-react';

interface CategoryData {
  [key: string]: {
    amount: number;
    percentage: number;
    count: number;
  };
}

interface CategoryBreakdownProps {
  data: CategoryData;
}

const CategoryBreakdown: React.FC<CategoryBreakdownProps> = ({ data }) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const categories = Object.entries(data)
    .sort(([, a], [, b]) => b.amount - a.amount)
    .slice(0, 8);

  const colors = [
    'bg-blue-500',
    'bg-green-500',
    'bg-yellow-500',
    'bg-purple-500',
    'bg-red-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-orange-500'
  ];

  return (
    <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
      <div className="flex items-center space-x-3 mb-6">
        <PieChart className="h-6 w-6 text-blue-600" />
        <h3 className="text-lg font-semibold text-gray-900">Expense Categories</h3>
      </div>
      
      <div className="space-y-4">
        {categories.map(([category, info], index) => (
          <div key={category} className="flex items-center space-x-4">
            <div className={`w-4 h-4 rounded-full ${colors[index]}`}></div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-900">{category}</span>
                <span className="text-sm text-gray-600">{info.percentage.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex-1 bg-gray-200 rounded-full h-2 mr-4">
                  <div
                    className={`h-2 rounded-full ${colors[index]}`}
                    style={{ width: `${Math.min(info.percentage, 100)}%` }}
                  ></div>
                </div>
                <span className="text-sm font-semibold text-gray-900">
                  {formatCurrency(info.amount)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {info.count} transaction{info.count !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CategoryBreakdown;