import React, { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, ReferenceDot, Label } from 'recharts';
import { DataPoint, Stats, MarkerPoint } from '../types';
import { COLORS } from '../constants';

interface ForceChartProps {
  leftData: DataPoint[];
  rightData: DataPoint[];
  leftStats: Stats;
  rightStats: Stats;
  markers: {
    left: MarkerPoint;
    right: MarkerPoint;
  };
}

const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-800/80 backdrop-blur-sm border border-slate-700 p-3 rounded-lg shadow-lg">
          <p className="label text-sm text-slate-300">{`Time: ${label.toFixed(2)}s`}</p>
          {payload.map((pld: any) => (
            pld.value !== undefined && (
                <p key={pld.dataKey} style={{ color: pld.color }} className="font-semibold">
                {pld.name}: {pld.value.toFixed(2)} kg
                </p>
            )
          ))}
        </div>
      );
    }
    return null;
  };

const MarkerLabel: React.FC<{ value: string; color: string; position: 'top' | 'bottom' }> = ({ value, color, position }) => (
    <text
        dy={position === 'top' ? -10 : 20}
        fill={color}
        fontSize="12px"
        fontWeight="bold"
        textAnchor="middle"
        style={{ paintOrder: 'stroke', stroke: '#1e293b', strokeWidth: '3px', strokeLinecap: 'butt', strokeLinejoin: 'miter' }}
    >
        {value}
    </text>
);
  

const ForceChart: React.FC<ForceChartProps> = ({ leftData, rightData, leftStats, rightStats, markers }) => {
  // Memoize the expensive data combination logic to prevent re-calculation on every render.
  // This version uses a two-pointer merge with last-value-carry-forward to handle
  // asynchronous data streams and create continuous lines for the chart.
  const combinedData = useMemo(() => {
    const result: ({ time: number; leftForce?: number; rightForce?: number })[] = [];
    let i = 0; // pointer for leftData
    let j = 0; // pointer for rightData
    let lastLeftForce: number | undefined = undefined;
    let lastRightForce: number | undefined = undefined;

    while (i < leftData.length || j < rightData.length) {
      const leftPoint = leftData[i];
      const rightPoint = rightData[j];

      const leftTime = leftPoint?.time ?? Infinity;
      const rightTime = rightPoint?.time ?? Infinity;

      if (leftTime < rightTime) {
        lastLeftForce = leftPoint.force;
        result.push({
          time: leftTime,
          leftForce: lastLeftForce,
          rightForce: lastRightForce, // Carry forward
        });
        i++;
      } else if (rightTime < leftTime) {
        lastRightForce = rightPoint.force;
        result.push({
          time: rightTime,
          leftForce: lastLeftForce, // Carry forward
          rightForce: lastRightForce,
        });
        j++;
      } else if (leftTime !== Infinity) { // Times are equal
        lastLeftForce = leftPoint.force;
        lastRightForce = rightPoint.force;
        result.push({
          time: leftTime,
          leftForce: lastLeftForce,
          rightForce: lastRightForce,
        });
        i++;
        j++;
      } else {
        break; // Both are done
      }
    }
    return result;
  }, [leftData, rightData]);

  const chartBgColor = '#1e293b'; // bg-slate-800

  return (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart data={combinedData} margin={{ top: 20, right: 20, left: -10, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis 
          dataKey="time" 
          type="number" 
          domain={['dataMin', 'dataMax']} 
          tickFormatter={(tick) => `${tick.toFixed(1)}s`}
          stroke="#94a3b8"
          tick={{ fill: '#94a3b8', fontSize: 12 }}
        />
        <YAxis 
          label={{ value: 'Force (kg)', angle: -90, position: 'insideLeft', fill: '#94a3b8' }} 
          stroke="#94a3b8" 
          tick={{ fill: '#94a3b8', fontSize: 12 }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ color: '#e2e8f0' }} />
        <Line type="monotone" dataKey="leftForce" name="Left" stroke={COLORS.left} dot={false} strokeWidth={3} isAnimationActive={false} connectNulls={true} />
        <Line type="monotone" dataKey="rightForce" name="Right" stroke={COLORS.right} dot={false} strokeWidth={3} isAnimationActive={false} connectNulls={true} />
        
        {leftStats.robustMean > 0 && (
          <ReferenceLine y={leftStats.robustMean} stroke={COLORS.left} strokeDasharray="4 4" strokeWidth={2}>
             <_Recharts_Label value={`L: ${leftStats.robustMean.toFixed(1)} kg`} position="right" fill={COLORS.left} />
          </ReferenceLine>
        )}
        {rightStats.robustMean > 0 && (
          <ReferenceLine y={rightStats.robustMean} stroke={COLORS.right} strokeDasharray="4 4" strokeWidth={2}>
            <_Recharts_Label value={`R: ${rightStats.robustMean.toFixed(1)} kg`} position="right" fill={COLORS.right} />
          </ReferenceLine>
        )}

        {/* Left Markers */}
        {markers.left.peak && (
          <ReferenceDot x={markers.left.peak.time} y={markers.left.peak.force} r={6} fill={COLORS.left} stroke={chartBgColor} strokeWidth={2} isFront
            label={<MarkerLabel value={`Peak: ${markers.left.peak.force.toFixed(1)}`} color={COLORS.left} position="top" />}
           />
        )}
        {markers.left.fiveSec && (
          <ReferenceDot x={markers.left.fiveSec.time} y={markers.left.fiveSec.force} r={6} fill={COLORS.left} stroke={chartBgColor} strokeWidth={2} isFront
            label={<MarkerLabel value={`5s: ${markers.left.fiveSec.force.toFixed(1)}`} color={COLORS.left} position="bottom" />}
          />
        )}

        {/* Right Markers */}
        {markers.right.peak && (
          <ReferenceDot x={markers.right.peak.time} y={markers.right.peak.force} r={6} fill={COLORS.right} stroke={chartBgColor} strokeWidth={2} isFront
            label={<MarkerLabel value={`Peak: ${markers.right.peak.force.toFixed(1)}`} color={COLORS.right} position="top" />}
          />
        )}
        {markers.right.fiveSec && (
          <ReferenceDot x={markers.right.fiveSec.time} y={markers.right.fiveSec.force} r={6} fill={COLORS.right} stroke={chartBgColor} strokeWidth={2} isFront
            label={<MarkerLabel value={`5s: ${markers.right.fiveSec.force.toFixed(1)}`} color={COLORS.right} position="bottom" />}
          />
        )}

      </LineChart>
    </ResponsiveContainer>
  );
};

// Recharts doesn't export the Label component props correctly, this is a workaround
const _Recharts_Label: React.FC<any> = (props) => {
    const { x, y, value, fill } = props;
    return <text x={x} y={y} dy={-8} dx={8} fill={fill} fontSize={14} fontWeight="bold" textAnchor="start">{value}</text>;
}


export default ForceChart;