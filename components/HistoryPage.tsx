import React from 'react';
import { SavedTest } from '../types';
import { COLORS } from '../constants';

interface HistoryPageProps {
  tests: SavedTest[];
  currentUser: string;
  onSelectTest: (test: SavedTest) => void;
  onDeleteTest: (id: number) => void;
  onGoBack: () => void;
}

const groupTestsByDate = (tests: SavedTest[]): { [key: string]: SavedTest[] } => {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
  
    const isSameDay = (d1: Date, d2: Date) => 
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();

    return tests.reduce((acc, test) => {
      const testDate = new Date(test.date);
      let key: string;

      if (isSameDay(testDate, today)) {
        key = 'Today';
      } else if (isSameDay(testDate, yesterday)) {
        key = 'Yesterday';
      } else {
        key = testDate.toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
      }
      
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(test);
      return acc;
    }, {} as { [key: string]: SavedTest[] });
};
  
const HistoryPage: React.FC<HistoryPageProps> = ({ tests, currentUser, onSelectTest, onDeleteTest, onGoBack }) => {
    const grouped_tests = groupTestsByDate(tests);

    return (
        <main className="mt-8">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-slate-200">
                    Test History for <span className="text-cyan-400">{currentUser}</span>
                </h2>
                <button onClick={onGoBack} className="px-4 py-2 text-sm font-semibold rounded-md transition-colors bg-slate-700 text-slate-200 hover:bg-slate-600">
                    &larr; Back to Lab
                </button>
            </div>

            {tests.length === 0 ? (
                <div className="text-center py-16 bg-slate-800 rounded-xl shadow-lg border border-slate-700">
                    <p className="text-slate-400">You haven't saved any tests yet.</p>
                    <p className="text-sm text-slate-500 mt-2">Complete a test and click "Save Test" to see your history here.</p>
                </div>
            ) : (
                <div className="space-y-8">
                    {Object.entries(grouped_tests).map(([date, dateTests]) => (
                        <div key={date}>
                            <h3 className="text-lg font-semibold text-slate-400 pb-2 border-b border-slate-700 mb-4">{date}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {dateTests.map(test => (
                                    <div key={test.id} className="bg-slate-800 rounded-xl shadow-lg border border-slate-700 overflow-hidden transition-all hover:shadow-xl hover:border-cyan-500/50 group">
                                        <div className="p-4">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-semibold text-slate-200">{new Date(test.date).toLocaleTimeString()}</p>
                                                    <p className="text-xs text-slate-500">{test.estimator}</p>
                                                </div>
                                                <button 
                                                    onClick={(e) => { e.stopPropagation(); onDeleteTest(test.id); }} 
                                                    className="p-1.5 text-slate-500 hover:text-red-400 rounded-full hover:bg-red-500/20 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    aria-label="Delete test"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            </div>
                                            <div className="mt-4 flex justify-around text-center border-t border-slate-700 pt-4">
                                                <div style={{color: COLORS.left}}>
                                                    <p className="text-xs">Left</p>
                                                    <p className="text-2xl font-bold">{test.leftStats.robustMean.toFixed(1)}<span className="text-sm font-normal text-slate-400"> kg</span></p>
                                                </div>
                                                <div style={{color: COLORS.right}}>
                                                    <p className="text-xs">Right</p>
                                                    <p className="text-2xl font-bold">{test.rightStats.robustMean.toFixed(1)}<span className="text-sm font-normal text-slate-400"> kg</span></p>
                                                </div>
                                            </div>
                                            <div className="mt-3 text-center">
                                                <p className="text-xs text-slate-500">Asymmetry</p>
                                                <p className="font-bold text-lg text-slate-200">{test.asymmetry.percentage.toFixed(1)}% <span className="font-semibold text-sm text-slate-400">{test.asymmetry.direction}</span></p>
                                            </div>
                                        </div>
                                        <button onClick={() => onSelectTest(test)} className="w-full text-center bg-slate-700/50 group-hover:bg-blue-600 group-hover:text-white py-2.5 text-sm font-semibold text-blue-400 transition-colors">
                                            View Details
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </main>
    );
};

export default HistoryPage;