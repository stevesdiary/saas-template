import fs from 'fs';
import csv from 'csv-parser';
import pdfParse from 'pdf-parse';
import { Transaction } from '../models/Transaction.js';
import { Analysis } from '../models/Analysis.js';

// Category patterns for automatic categorization
const categoryPatterns = {
  'Food & Dining': [
    /restaurant/i, /cafe/i, /pizza/i, /burger/i, /food/i, /dining/i,
    /uber eats/i, /doordash/i, /grubhub/i, /zomato/i, /swiggy/i,
    /mcdonalds/i, /kfc/i, /subway/i, /starbucks/i, /dunkin/i
  ],
  'Transportation': [
    /uber/i, /lyft/i, /taxi/i, /gas/i, /fuel/i, /petrol/i,
    /parking/i, /metro/i, /bus/i, /train/i, /airline/i, /flight/i
  ],
  'Utilities': [
    /electric/i, /water/i, /gas bill/i, /internet/i, /phone/i,
    /cable/i, /utility/i, /power/i, /heating/i, /mobile/i
  ],
  'Entertainment': [
    /netflix/i, /spotify/i, /movie/i, /cinema/i, /theater/i,
    /gaming/i, /entertainment/i, /music/i, /streaming/i
  ],
  'Shopping': [
    /amazon/i, /walmart/i, /target/i, /shopping/i, /store/i,
    /mall/i, /clothing/i, /fashion/i, /retail/i
  ],
  'Healthcare': [
    /pharmacy/i, /hospital/i, /doctor/i, /medical/i, /health/i,
    /dental/i, /clinic/i, /medicine/i
  ],
  'Transfer': [
    /transfer/i, /atm/i, /withdrawal/i, /deposit/i, /wire/i,
    /send money/i, /payment/i
  ],
  'Investment': [
    /investment/i, /stock/i, /mutual fund/i, /trading/i, /broker/i,
    /dividend/i, /portfolio/i
  ]
};

function categorizeTransaction(description) {
  const desc = description.toLowerCase();
  
  for (const [category, patterns] of Object.entries(categoryPatterns)) {
    if (patterns.some(pattern => pattern.test(desc))) {
      return category;
    }
  }
  
  return 'Other';
}

function parseAmount(amountStr) {
  if (!amountStr) return 0;
  
  // Remove currency symbols, commas, and spaces
  const cleaned = amountStr.toString().replace(/[$,\s]/g, '');
  
  // Handle parentheses as negative (common in banking)
  if (cleaned.includes('(') && cleaned.includes(')')) {
    return -Math.abs(parseFloat(cleaned.replace(/[()]/g, '')));
  }
  
  return parseFloat(cleaned) || 0;
}

function parseDate(dateStr) {
  if (!dateStr) return new Date();
  
  // Try different date formats
  const formats = [
    /(\d{1,2})\/(\d{1,2})\/(\d{4})/,  // MM/DD/YYYY
    /(\d{4})-(\d{1,2})-(\d{1,2})/,    // YYYY-MM-DD
    /(\d{1,2})-(\d{1,2})-(\d{4})/     // DD-MM-YYYY
  ];
  
  for (const format of formats) {
    const match = dateStr.match(format);
    if (match) {
      if (format === formats[0]) {
        // MM/DD/YYYY
        return new Date(match[3], match[1] - 1, match[2]);
      } else if (format === formats[1]) {
        // YYYY-MM-DD
        return new Date(match[1], match[2] - 1, match[3]);
      } else {
        // DD-MM-YYYY
        return new Date(match[3], match[2] - 1, match[1]);
      }
    }
  }
  
  return new Date(dateStr);
}

async function parseCSV(filePath) {
  return new Promise((resolve, reject) => {
    const transactions = [];
    
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Handle different CSV formats
          const date = parseDate(row.Date || row.date || row.DATE);
          const description = row.Description || row.description || row.DESC || row.Merchant || '';
          const amount = parseAmount(row.Amount || row.amount || row.AMOUNT || row.Debit || row.Credit);
          
          if (description && amount !== 0) {
            const type = amount < 0 ? 'debit' : 'credit';
            const category = type === 'credit' ? 'Income' : categorizeTransaction(description);
            
            transactions.push({
              date,
              description: description.trim(),
              amount: Math.abs(amount),
              category,
              type,
              balance: parseAmount(row.Balance || row.balance || 0)
            });
          }
        } catch (error) {
          console.error('Error parsing CSV row:', error);
        }
      })
      .on('end', () => {
        resolve(transactions);
      })
      .on('error', reject);
  });
}

async function parsePDF(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    const text = data.text;
    
    const transactions = [];
    const lines = text.split('\n');
    
    // Common PDF statement patterns
    const transactionPattern = /(\d{1,2}\/\d{1,2}\/\d{4})\s+(.+?)\s+([\d,.-]+)\s*([\d,.-]+)?/;
    
    for (const line of lines) {
      const match = line.match(transactionPattern);
      if (match) {
        try {
          const date = parseDate(match[1]);
          const description = match[2].trim();
          const amount = parseAmount(match[3]);
          
          if (description && amount !== 0) {
            const type = amount < 0 ? 'debit' : 'credit';
            const category = type === 'credit' ? 'Income' : categorizeTransaction(description);
            
            transactions.push({
              date,
              description,
              amount: Math.abs(amount),
              category,
              type,
              balance: match[4] ? parseAmount(match[4]) : 0
            });
          }
        } catch (error) {
          console.error('Error parsing PDF line:', error);
        }
      }
    }
    
    return transactions;
  } catch (error) {
    throw new Error(`Failed to parse PDF: ${error.message}`);
  }
}

async function generateAnalysis(transactions) {
  const expenses = transactions.filter(t => t.type === 'debit');
  const income = transactions.filter(t => t.type === 'credit');
  
  const totalExpenses = expenses.reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);
  
  // Category breakdown
  const categoryBreakdown = {};
  expenses.forEach(transaction => {
    if (!categoryBreakdown[transaction.category]) {
      categoryBreakdown[transaction.category] = {
        amount: 0,
        count: 0,
        percentage: 0
      };
    }
    categoryBreakdown[transaction.category].amount += transaction.amount;
    categoryBreakdown[transaction.category].count += 1;
  });
  
  // Calculate percentages
  Object.keys(categoryBreakdown).forEach(category => {
    categoryBreakdown[category].percentage = 
      (categoryBreakdown[category].amount / totalExpenses) * 100;
  });
  
  // Monthly trends
  const monthlyData = {};
  transactions.forEach(transaction => {
    const monthKey = `${transaction.date.getFullYear()}-${String(transaction.date.getMonth() + 1).padStart(2, '0')}`;
    if (!monthlyData[monthKey]) {
      monthlyData[monthKey] = { expenses: 0, income: 0 };
    }
    
    if (transaction.type === 'debit') {
      monthlyData[monthKey].expenses += transaction.amount;
    } else {
      monthlyData[monthKey].income += transaction.amount;
    }
  });
  
  const monthlyTrends = Object.entries(monthlyData)
    .map(([month, data]) => ({ month, ...data }))
    .sort((a, b) => a.month.localeCompare(b.month));
  
  // Top expenses
  const topExpenses = expenses
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10)
    .map(t => ({
      description: t.description,
      amount: t.amount,
      date: t.date,
      category: t.category
    }));
  
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
  const averageMonthlyExpense = monthlyTrends.length > 0 
    ? monthlyTrends.reduce((sum, m) => sum + m.expenses, 0) / monthlyTrends.length 
    : totalExpenses;
  
  return {
    totalExpenses,
    totalIncome,
    categoryBreakdown,
    monthlyTrends,
    topExpenses,
    savingsRate,
    averageMonthlyExpense
  };
}

export async function analyzeExpenses(filePath, mimeType) {
  try {
    let transactions = [];
    
    if (mimeType === 'text/csv' || filePath.endsWith('.csv')) {
      transactions = await parseCSV(filePath);
    } else if (mimeType === 'application/pdf' || filePath.endsWith('.pdf')) {
      transactions = await parsePDF(filePath);
    } else {
      throw new Error('Unsupported file format');
    }
    
    if (transactions.length === 0) {
      throw new Error('No transactions found in the file');
    }
    
    // Save transactions to database
    await Transaction.deleteMany({}); // Clear existing data
    await Transaction.insertMany(transactions);
    
    // Generate and save analysis
    const analysisData = await generateAnalysis(transactions);
    await Analysis.deleteMany({}); // Clear existing analysis
    await Analysis.create(analysisData);
    
    return {
      transactionCount: transactions.length,
      analysis: analysisData
    };
  } catch (error) {
    console.error('Analysis error:', error);
    throw error;
  }
}