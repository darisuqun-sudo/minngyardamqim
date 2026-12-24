import type { BudgetGoal, FinanceTransaction } from '../types';
import { localDay, storedLocalDay } from './workspaceDates';

export const financeCategories = ['salary','freelance','software','living','food','learning','other'] as const;
const categories = new Set<string>(financeCategories);
const decimalCents = (text: string): number|null => {
  const value=text.trim().replace(',','.');
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return null;
  const [whole,fraction='']=value.split('.');
  const cents=Number((whole||'0')+fraction.padEnd(2,'0'));
  return Number.isSafeInteger(cents)?cents:null;
};
const centsFor = (amount: number): bigint | null => {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  const cents=decimalCents(String(amount));
  if (cents===null || Math.round(amount*100)!==cents || cents/100!==amount) return null;
  return BigInt(cents);
};
export function usdFromCents(cents: bigint, grouping = false): string {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const integer = grouping ? (absolute / 100n).toLocaleString('en-US') : (absolute / 100n).toString();
  return (negative ? '-' : '') + integer + '.' + (absolute % 100n).toString().padStart(2, '0');
}
export function parseUsdAmount(text:string): number | null {
  const cents=decimalCents(text);
  if(cents===null||cents<1)return null;
  const amount=cents/100;
  return centsFor(amount)===BigInt(cents)?amount:null;
}
export function summarizeFinance(transactions: FinanceTransaction[], budgetGoals: BudgetGoal[], today=localDay()) {
  let income = 0n, expense = 0n, invalid = 0;
  const month = today.slice(0,7);
  const monthExpenses = new Map<string,bigint>();
  const grouped = new Map<string,{category: string; type: 'income'|'expense'; cents: bigint}>();
  for (const tx of transactions) {
    const cents = centsFor(tx.amount);
    if (cents === null || cents === 0n || !['income','expense'].includes(tx.type)) { invalid++; continue; }
    const category = categories.has(tx.category) ? tx.category : 'other';
    if (tx.type === 'income') income += cents;
    else {
      expense += cents;
      const date=storedLocalDay(tx.date);
      if (date.startsWith(month+'-') && date<=today) {
        const timestamp=Date.parse(date+'T00:00:00Z');
        if(Number.isFinite(timestamp)&&new Date(timestamp).toISOString().slice(0,10)===date) monthExpenses.set(tx.category,(monthExpenses.get(tx.category)||0n)+cents);
      }
    }
    const key = tx.type + ':' + category;
    const row = grouped.get(key);
    if (row) row.cents += cents;
    else grouped.set(key,{type:tx.type,category,cents});
  }
  // Only category totals, not individual records, dates, identifiers or personal
  // title/note text. Even imported custom categories are normalized.
  const goals = budgetGoals.map(goal=>({
    goal, limit:centsFor(goal.monthlyLimit), spent:monthExpenses.get(goal.category)||0n,
  }));
  // Unknown/custom legacy categories may contain personal text; keep those
  // goals local, and never trust a cached historical spent amount as current.
  const safeGoals=goals.flatMap(({goal,limit,spent})=>limit!==null&&limit>0n&&categories.has(goal.category)
    ? [{category:goal.category,monthlyLimit:usdFromCents(limit),spent:usdFromCents(spent),period:month}] : []);
  return {income,expense,net:income-expense,invalid,month,goals,request: {
    transactions: Array.from(grouped.values(), r => ({category:r.category,type:r.type,amount:usdFromCents(r.cents)})),
    budgetGoals: safeGoals,
  }};
}
