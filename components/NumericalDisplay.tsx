import React from 'react';
import { COLORS } from '../constants';

interface NumericalDisplayProps {
  leftPeak: number | null;
  rightPeak: number | null;
  stableSum: number;
}

const StatCard: React.FC<{ label: string; value: string; unit: string; color?: string; }> = ({ label, value, unit, color }) => (
    <div className="p-4 bg-slate-900/50 rounded-lg text-center">
        <p className="text-sm text-slate-400">{label}</p>
        <p className="text-3xl font-bold" style={{ color: color || '#e2e8f0' }}>
            {value}
            <span className="text-lg font-normal text-slate-400 ml-1">{unit}</span>
        </p>
    </div>
);

const NumericalDisplay: React.FC<NumericalDisplayProps> = ({ leftPeak, rightPeak, stableSum }) => {
    const showStableSum = stableSum > 0;

    return (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard 
                label="Left Peak" 
                value={leftPeak?.toFixed(1) ?? '0.0'} 
                unit="kg"
                color={COLORS.left}
            />
             <StatCard 
                label="Stable Sum" 
                value={showStableSum ? stableSum.toFixed(1) : '0.0'} 
                unit="kg"
            />
            <StatCard 
                label="Right Peak" 
                value={rightPeak?.toFixed(1) ?? '0.0'} 
                unit="kg"
                color={COLORS.right}
            />
        </div>
    );
};

export default NumericalDisplay;
