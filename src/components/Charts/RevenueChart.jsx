import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const RevenueChart = ({ data = [] }) => {
  // Format "2026-11" to "Nov"
  const formattedData = data.map(item => {
    const [year, month] = item.month.split('-');
    const date = new Date(year, month - 1);
    return {
      name: date.toLocaleString('default', { month: 'short' }),
      revenue: parseFloat(item.revenue),
    };
  });

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formattedData}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} />
          <YAxis axisLine={false} tickLine={false} />
          <Tooltip formatter={(value) => `₹${value.toLocaleString()}`} />
          <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={3} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default RevenueChart;