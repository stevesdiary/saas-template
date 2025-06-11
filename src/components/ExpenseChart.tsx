import React, { useRef, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { BarChart3 } from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend);

interface CategoryData {
  [key: string]: {
    amount: number;
    percentage: number;
    count: number;
  };
}

interface ExpenseChartProps {
  data: CategoryData;
}

const ExpenseChart: React.FC<ExpenseChartProps> = ({ data }) => {
  const categories = Object.entries(data)
    .sort(([, a], [, b]) => b.amount - a.amount)
    .slice(0, 8);

  const chartData = {
    labels: categories.map(([category]) => category),
    datasets: [
      {
        data: categories.map(([, info]) => info.amount),
        backgroundColor: [
          '#3B82F6', // Blue
          '#10B981', // Green
          '#F59E0B', // Yellow
          '#8B5CF6', // Purple
          '#EF4444', // Red
          '#EC4899', // Pink
          '#6366F1', // Indigo
          '#F97316', // Orange
        ],
        borderColor: [
          '#2563EB',
          '#059669',
          '#D97706',
          '#7C3AED',
          '#DC2626',
          '#DB2777',
          '#4F46E5',
          '#EA580C',
        ],
        borderWidth: 2,
        hoverBorderWidth: 3,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          padding: 20,
          usePointStyle: true,
          font: {
            size: 12,
          },
        },
      },
      tooltip: {
        callbacks: {
          label: function(context: any) {
            const value = context.parsed;
            const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return `${context.label}: $${value.toLocaleString()} (${percentage}%)`;
          },
        },
      },
    },
    cutout: '60%',
  };

  return (
    <div className="bg-white/60 backdrop-blur-sm rounded-xl p-6 border border-gray-200/50">
      <div className="flex items-center space-x-3 mb-6">
        <BarChart3 className="h-6 w-6 text-blue-600" />
        <h3 className="text-lg font-semibold text-gray-900">Expense Distribution</h3>
      </div>
      
      <div className="h-80">
        <Doughnut data={chartData} options={options} />
      </div>
    </div>
  );
};

export default ExpenseChart;