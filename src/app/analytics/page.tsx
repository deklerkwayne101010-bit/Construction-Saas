'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Clock,
  CheckCircle,
  AlertCircle,
  BarChart3,
  PieChart as PieChartIcon,
  Calendar,
  Download
} from 'lucide-react';

interface KPIMetrics {
  pipelineConversion: {
    totalQuotes: number;
    wonQuotes: number;
    conversionRate: number;
    totalValue: number;
    wonValue: number;
  };
  costVariance: {
    totalBudget: number;
    totalActual: number;
    variance: number;
    variancePercent: number;
  };
  jobDuration: {
    averageDuration: number;
    minDuration: number;
    maxDuration: number;
    totalProjects: number;
  };
  costSplits: {
    splits: Array<{
      category: string;
      amount: number;
      percentage: number;
    }>;
    total: number;
  };
  onTimeCompletion: {
    onTimeRate: number;
    totalCompleted: number;
  };
  receivablesAging: {
    current: number;
    thirtyDays: number;
    sixtyDays: number;
    ninetyDays: number;
    total: number;
  };
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export default function AnalyticsDashboard() {
  const { data: session } = useSession();
  const [kpiData, setKpiData] = useState<KPIMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    fetchKPIData();
  }, [dateRange]);

  const fetchKPIData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        companyId: '1', // This should come from user context
        ...dateRange
      });

      const response = await fetch(`/api/analytics?${params}`);
      if (response.ok) {
        const data = await response.json();
        setKpiData(data);
      }
    } catch (error) {
      console.error('Error fetching KPI data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg">Loading analytics...</div>
      </div>
    );
  }

  if (!kpiData) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-red-500">Failed to load analytics data</div>
      </div>
    );
  }

  const costSplitData = kpiData.costSplits.splits.map(item => ({
    name: item.category,
    value: item.amount,
    percentage: item.percentage
  }));

  const receivablesData = [
    { name: 'Current (0-30 days)', value: kpiData.receivablesAging.current, color: '#00C49F' },
    { name: '31-60 days', value: kpiData.receivablesAging.thirtyDays, color: '#FFBB28' },
    { name: '61-90 days', value: kpiData.receivablesAging.sixtyDays, color: '#FF8042' },
    { name: '90+ days', value: kpiData.receivablesAging.ninetyDays, color: '#FF4444' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
          <p className="text-muted-foreground">Comprehensive insights into your construction business</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Calendar className="w-4 h-4 mr-2" />
            Date Range
          </Button>
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pipeline Conversion</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpiData.pipelineConversion.conversionRate}%</div>
            <p className="text-xs text-muted-foreground">
              {kpiData.pipelineConversion.wonQuotes} of {kpiData.pipelineConversion.totalQuotes} quotes won
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cost Variance</CardTitle>
            {kpiData.costVariance.variancePercent >= 0 ? (
              <TrendingUp className="h-4 w-4 text-red-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-green-500" />
            )}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {kpiData.costVariance.variancePercent >= 0 ? '+' : ''}
              {kpiData.costVariance.variancePercent}%
            </div>
            <p className="text-xs text-muted-foreground">
              R{kpiData.costVariance.variance.toLocaleString()} variance
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Job Duration</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpiData.jobDuration.averageDuration} days</div>
            <p className="text-xs text-muted-foreground">
              {kpiData.jobDuration.totalProjects} completed projects
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">On-Time Completion</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpiData.onTimeCompletion.onTimeRate}%</div>
            <p className="text-xs text-muted-foreground">
              {kpiData.onTimeCompletion.totalCompleted} projects completed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <Tabs defaultValue="cost-analysis" className="space-y-4">
        <TabsList>
          <TabsTrigger value="cost-analysis">Cost Analysis</TabsTrigger>
          <TabsTrigger value="receivables">Receivables</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
        </TabsList>

        <TabsContent value="cost-analysis" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Cost Breakdown by Category</CardTitle>
                <CardDescription>
                  Distribution of costs across labor, materials, and overheads
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={costSplitData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percentage }) => `${name}: ${percentage}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {costSplitData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any) => [`R${value.toLocaleString()}`, 'Amount']} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Budget vs Actual Costs</CardTitle>
                <CardDescription>
                  Comparison of budgeted vs actual project costs
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Total Budget</span>
                    <span className="text-sm">R{kpiData.costVariance.totalBudget.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Total Actual</span>
                    <span className="text-sm">R{kpiData.costVariance.totalActual.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Variance</span>
                    <Badge variant={kpiData.costVariance.variance >= 0 ? "destructive" : "default"}>
                      {kpiData.costVariance.variance >= 0 ? '+' : ''}
                      R{kpiData.costVariance.variance.toLocaleString()}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="receivables" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Receivables Aging</CardTitle>
              <CardDescription>
                Outstanding payments by aging buckets
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={receivablesData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value: any) => [`R${value.toLocaleString()}`, 'Amount']} />
                  <Bar dataKey="value" fill="#8884d8">
                    {receivablesData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pipeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Performance</CardTitle>
              <CardDescription>
                Quotes generated and conversion rates
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {kpiData.pipelineConversion.totalQuotes}
                  </div>
                  <div className="text-sm text-muted-foreground">Total Quotes</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {kpiData.pipelineConversion.wonQuotes}
                  </div>
                  <div className="text-sm text-muted-foreground">Won Quotes</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    R{kpiData.pipelineConversion.wonValue.toLocaleString()}
                  </div>
                  <div className="text-sm text-muted-foreground">Won Value</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}