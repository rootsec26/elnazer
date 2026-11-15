import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { DollarSign, TrendingUp, CreditCard, ArrowUpRight, Calendar, User } from "lucide-react";

interface FinancialStats {
  total_revenue: number;
  monthly_revenue: number;
  total_transactions: number;
}

interface EarningsRow {
  id: string;
  user_id: string;
  amount: number;
  type: string;
  description: string | null;
  created_at: string;
  user_email?: string;
}

export function FinancialDashboard() {
  const [stats, setStats] = useState<FinancialStats | null>(null);
  const [earnings, setEarnings] = useState<EarningsRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFinancialData();
  }, []);

  const loadFinancialData = async () => {
    setLoading(true);
    try {
      const { data: statsData, error: statsError } = await supabase
        .rpc("get_financial_dashboard_stats");

      if (!statsError && statsData) {
        setStats(statsData);
      }

      const { data: earningsData, error: earningsError } = await supabase
        .from("earnings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (!earningsError && earningsData) {
        setEarnings(earningsData);
      }
    } catch (err) {
      console.error("Error loading financial data:", err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number | undefined | null) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "EGP",
      minimumFractionDigits: 2,
    }).format(amount || 0);
  };

  const formatDate = (dateStr: string | undefined | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <DollarSign className="w-6 h-6 text-emerald-500" />
          Financial Dashboard
        </h2>
        <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
          Revenue overview and transaction history
        </p>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0B1530] rounded-xl border border-slate-100 dark:border-white/10 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <DollarSign className="w-5 h-5 text-emerald-600" />
            </div>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Total Revenue</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-1">
            {stats ? formatCurrency(stats.total_revenue) : "—"}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B1530] rounded-xl border border-slate-100 dark:border-white/10 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-lg">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Monthly Revenue</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-1">
            {stats ? formatCurrency(stats.monthly_revenue) : "—"}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B1530] rounded-xl border border-slate-100 dark:border-white/10 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 rounded-lg">
              <CreditCard className="w-5 h-5 text-indigo-600" />
            </div>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Total Transactions</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-1">
            {stats ? (stats.total_transactions || 0).toLocaleString() : "—"}
          </p>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-white dark:bg-[#0B1530] rounded-xl border border-slate-100 dark:border-white/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
            Recent Transactions
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-white/[0.04]">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Transaction
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-5 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-5 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Date
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {earnings.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-400 dark:text-slate-500">
                    No transactions found
                  </td>
                </tr>
              ) : (
                earnings.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-slate-100 dark:bg-white/[0.07] rounded-full">
                          <User className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-800 dark:text-slate-100">
                            {row.description || "Transaction"}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            {row.user_id ? row.user_id.substring(0, 8) + "..." : "—"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-400">
                        {row.type || "—"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className="font-semibold text-emerald-600">
                        +{formatCurrency(row.amount)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-slate-400 dark:text-slate-500">
                      {formatDate(row.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
