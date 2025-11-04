import React, { useState, useMemo, useCallback, useEffect } from 'react';
import ForceChart from './components/ForceChart';
import HistoryPage from './components/HistoryPage';
import NumericalDisplay from './components/NumericalDisplay';
import { useTindeq } from './hooks/useTindeq';
import { ConnectionStatus, DeviceSide, Stats, EstimatorType, SavedTest, NewTest, DataPoint, MarkerPoint } from './types';
import { COLORS, BLE_SERVICE_UUID } from './constants';
import { initDB, saveTest, getTestsForUser, deleteTest, getAllUsernames } from './utils/db';

const logoSrc = "data:image/svg+xml,%3Csvg id='logo' width='512' height='512' viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg' version='1.1'%3E%3Cpath d='M399.21 209.64a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v67.55a13.39 13.39 0 0 1-13.39 13.39ZM243.68 209.64a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v67.55a13.39 13.39 0 0 1-13.39 13.39ZM112.79 209.64a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v67.55a13.39 13.39 0 0 1-13.39 13.39Z' fill='%23f97316'/%3E%3Cpath d='M443.34 329.5a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v187.41a13.39 13.39 0 0 1-13.39 13.39ZM287.81 329.5a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v187.41a13.39 13.39 0 0 1-13.39 13.39ZM156.92 329.5a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v187.41a13.39 13.39 0 0 1-13.39 13.39ZM68.66 329.5a13.39 13.39 0 0 1-13.39-13.39V128.7a13.39 13.39 0 0 1 13.39-13.39h0a13.39 13.39 0 0 1 13.39 13.39v187.41a13.39 13.39 0 0 1-13.39 13.39Z' fill='%2322d3ee'/%3E%3Cpath d='M443.23 388.5H68.66a50.59 50.59 0 0 1-50.59-50.59V186.27a50.59 50.59 0 0 1 50.59-50.59h374.57a50.59 50.59 0 0 1 50.59 50.59v151.64a50.59 50.59 0 0 1-50.59 50.59ZM68.66 159.07a27.2 27.2 0 0 0-27.2 27.2v151.64a27.2 27.2 0 0 0 27.2 27.2h374.57a27.2 27.2 0 0 0 27.2-27.2V186.27a27.2 27.2 0 0 0-27.2-27.2Z' fill='%2394a3b8'/%3E%3C/svg%3E";

const Header: React.FC = () => (
    <header className="flex justify-between items-center pb-4 border-b border-slate-700">
      <div className="flex items-center space-x-4">
        <img src={logoSrc} alt="Tindeq Logo" className="h-10 w-10" />
        <h1 className="text-3xl font-bold text-slate-100 tracking-tight">GRIP SYMMETRY LAB</h1>
      </div>
      <a href="https://github.com/Tindeq/asymmetry-web-app" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-slate-200 transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.91 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
      </a>
    </header>
);

const CollapsibleSection: React.FC<{ title: string; children: React.ReactNode; defaultOpen?: boolean }> = ({ title, children, defaultOpen = true }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
  
    return (
      <div className="bg-slate-800 rounded-xl shadow-lg border border-slate-700">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex justify-between items-center p-4 font-semibold text-slate-200 bg-slate-700/50 rounded-t-xl"
        >
          <span>{title}</span>
          <svg
            className={`w-5 h-5 transition-transform text-slate-400 ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {isOpen && (
          <div className="border-t border-slate-700">
            {children}
          </div>
        )}
      </div>
    );
};

const UserPanel: React.FC<{
    currentUser: string | null;
    onSetUser: (username: string) => void;
    allUsers: string[];
    testCount: number;
    onViewHistory: () => void;
  }> = ({ currentUser, onSetUser, allUsers, testCount, onViewHistory }) => {
    const [usernameInput, setUsernameInput] = useState(currentUser || '');
    
    useEffect(() => {
      // Sync input with external changes to currentUser (e.g., on initial load from localStorage)
      setUsernameInput(currentUser || '');
    }, [currentUser]);

    const handleUserAction = () => {
      const trimmedUsername = usernameInput.trim();
      // Only trigger the change if the name is valid and different from the current user
      if (trimmedUsername && trimmedUsername !== currentUser) {
        onSetUser(trimmedUsername);
      }
    };
    
    const hasPendingChange = usernameInput.trim() && usernameInput.trim() !== (currentUser || '');
  
    return (
      <CollapsibleSection title="User Profile">
        <div className="p-4 space-y-4">
          <label htmlFor="username" className="block text-sm font-medium text-slate-400">Select or Create User</label>
          <div className="flex space-x-2">
            <input
              id="username"
              type="text"
              list="users-list"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              onBlur={handleUserAction} // Automatically set user on blur if changed
              onKeyDown={(e) => { if (e.key === 'Enter') handleUserAction(); }} // And on Enter
              placeholder="Enter name..."
              className="flex-grow p-2.5 bg-slate-700 border border-slate-600 rounded-md shadow-sm focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-slate-100"
            />
            <datalist id="users-list">
              {allUsers.map(user => <option key={user} value={user} />)}
            </datalist>
            <button
              onClick={handleUserAction}
              disabled={!usernameInput.trim()}
              className={`px-5 py-2.5 text-sm font-semibold rounded-md transition-colors active:scale-95 transform disabled:bg-slate-600 disabled:cursor-not-allowed ${
                hasPendingChange ? 'bg-green-600 text-white hover:bg-green-500' : 'bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {currentUser ? 'Switch' : 'Set'}
            </button>
          </div>
          {currentUser && <p className="text-sm text-slate-400">Current User: <span className="font-semibold text-slate-200">{currentUser}</span></p>}
          {currentUser && (
            <button
                onClick={onViewHistory}
                disabled={testCount === 0}
                className="w-full mt-2 py-2.5 font-semibold rounded-md transition-all duration-100 ease-in-out active:scale-95 transform disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed bg-slate-600 text-white hover:bg-slate-500"
            >
                View History ({testCount})
            </button>
          )}
        </div>
      </CollapsibleSection>
    );
};

interface ControlPanelProps {
    leftStatus: ConnectionStatus;
    rightStatus: ConnectionStatus;
    leftBattery: number | null;
    rightBattery: number | null;
    onConnectLeft: () => void;
    onConnectRight: () => void;
    onDisconnectLeft: () => void;
    onDisconnectRight: () => void;
    isAcquiring: boolean;
    onStartStop: () => void;
    onTare: () => void;
    onReset: () => void;
    isStartable: boolean;
    hasData: boolean;
    onExport: () => void;
    isSaveable: boolean;
    onSave: () => void;
    isBluetoothAvailable: boolean;
}
  
const ControlPanel: React.FC<ControlPanelProps> = ({
    leftStatus, rightStatus, leftBattery, rightBattery, onConnectLeft, onConnectRight, onDisconnectLeft, onDisconnectRight,
    isAcquiring, onStartStop, onTare, onReset, isStartable, hasData, onExport, isSaveable, onSave,
    isBluetoothAvailable
}) => {
    const anyConnected = leftStatus === ConnectionStatus.CONNECTED || rightStatus === ConnectionStatus.CONNECTED;
    const bothConnected = leftStatus === ConnectionStatus.CONNECTED && rightStatus === ConnectionStatus.CONNECTED;

    const StatusIndicator: React.FC<{ side: DeviceSide, status: ConnectionStatus, battery: number | null }> = ({ side, status, battery }) => {
      const batteryPercent = battery ? Math.min(100, Math.max(0, Math.round(((battery - 3300) / (4200 - 3300)) * 100))) : null;

      return (
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: status === ConnectionStatus.CONNECTED ? '#4ade80' : (status === ConnectionStatus.CONNECTING ? '#facc15' : '#f87171') }}></span>
            <span className="font-semibold" style={{ color: COLORS[side] }}>{side.charAt(0).toUpperCase() + side.slice(1)}</span>
            {batteryPercent !== null && (
              <span className="text-xs text-slate-400 font-mono">({batteryPercent}%)</span>
            )}
          </div>
          <span className="text-sm text-slate-400 font-mono">{status}</span>
        </div>
      );
    };
  
    return (
      <CollapsibleSection title="Controls">
        <div className="p-4 space-y-4">
          <div className="p-3 bg-slate-900/50 rounded-lg space-y-2">
            <StatusIndicator side="right" status={rightStatus} battery={rightBattery} />
            <StatusIndicator side="left" status={leftStatus} battery={leftBattery} />
          </div>

          {!isBluetoothAvailable && (
            <div className="p-3 bg-red-900/50 text-red-300 rounded-lg text-sm text-center" role="alert">
                Web Bluetooth is not supported. Please use Chrome on desktop or Android.
            </div>
          )}

          {isBluetoothAvailable && !bothConnected && (
            <div className="grid grid-cols-2 gap-3">
              {leftStatus !== ConnectionStatus.CONNECTED ? (
                <button onClick={onConnectLeft} className="w-full py-2.5 font-bold text-white rounded-lg transition-all duration-100 ease-in-out active:scale-95 transform bg-blue-600 hover:bg-blue-500">Connect Left</button>
              ) : <div />}
              {rightStatus !== ConnectionStatus.CONNECTED ? (
                <button onClick={onConnectRight} className="w-full py-2.5 font-bold text-white rounded-lg transition-all duration-100 ease-in-out active:scale-95 transform bg-blue-600 hover:bg-blue-500">Connect Right</button>
              ) : <div />}
            </div>
          )}

          {anyConnected && (
            <div className="grid grid-cols-2 gap-3">
              {leftStatus === ConnectionStatus.CONNECTED ? 
                <button onClick={onDisconnectLeft} className="w-full py-2 text-xs font-semibold rounded-md transition-colors bg-red-500/20 text-red-300 hover:bg-red-500/40">Disconnect Left</button> 
                : <div></div>}
              {rightStatus === ConnectionStatus.CONNECTED ? 
                <button onClick={onDisconnectRight} className="w-full py-2 text-xs font-semibold rounded-md transition-colors bg-red-500/20 text-red-300 hover:bg-red-500/40">Disconnect Right</button> 
                : <div></div>}
            </div>
          )}
          
          <hr className="border-slate-700" />
          
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={onStartStop}
              disabled={!isStartable}
              className={`col-span-2 w-full py-2.5 font-bold text-white rounded-lg transition-all duration-100 ease-in-out active:scale-95 transform ${!isStartable ? 'bg-slate-600 cursor-not-allowed' : isAcquiring ? 'bg-red-600 hover:bg-red-500' : 'bg-green-600 hover:bg-green-500'}`}
            >
              {isAcquiring ? 'Stop' : 'Start'} Test
            </button>
            <button
              onClick={onTare}
              disabled={!anyConnected || isAcquiring}
              className={`w-full py-2.5 font-semibold text-slate-800 rounded-lg transition-all duration-100 ease-in-out active:scale-95 transform ${(!anyConnected || isAcquiring) ? 'bg-slate-600 text-slate-400 cursor-not-allowed' : 'bg-amber-400 hover:bg-amber-300'}`}
            >
              Tare
            </button>
          </div>
          <button
              onClick={onReset}
              className="w-full py-2.5 font-semibold text-slate-200 bg-slate-700 rounded-lg hover:bg-slate-600 transition-all duration-100 ease-in-out active:scale-95 transform"
            >
              Reset Data
            </button>
  
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onSave}
              disabled={!isSaveable}
              className={`w-full py-2.5 font-semibold rounded-lg transition-all duration-100 ease-in-out active:scale-95 transform ${isSaveable ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
            >
              Save Test
            </button>
            <button
              onClick={onExport}
              disabled={!hasData}
              className={`w-full py-2.5 font-semibold rounded-lg transition-all duration-100 ease-in-out active:scale-95 transform ${hasData ? 'bg-slate-600 text-white hover:bg-slate-500' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
            >
              Export CSV
            </button>
          </div>
        </div>
      </CollapsibleSection>
    );
};

const StatsDisplay: React.FC<{
    leftStats: Stats;
    rightStats: Stats;
    asymmetry: { percentage: number, direction: string };
  }> = ({ leftStats, rightStats, asymmetry }) => {
    const StatRow: React.FC<{ label: string, leftValue: string | number, rightValue: string | number }> = ({ label, leftValue, rightValue }) => (
      <div className="flex justify-between text-sm py-2.5 border-b border-slate-700 last:border-b-0">
        <span className="text-slate-400">{label}</span>
        <div className="flex space-x-4 font-mono text-right w-44 justify-end">
          <span className="w-20" style={{ color: COLORS.left }}>{leftValue}</span>
          <span className="w-20" style={{ color: COLORS.right }}>{rightValue}</span>
        </div>
      </div>
    );
    
    return (
      <div className="p-4 space-y-4">
        <div className="text-center p-4 bg-slate-900/50 rounded-lg">
          <p className="text-sm text-slate-400">Asymmetry</p>
          <p className="text-4xl font-bold text-slate-100">{asymmetry.percentage.toFixed(1)}%</p>
          <p className="text-sm font-semibold text-slate-300">{asymmetry.direction}</p>
        </div>
  
        <div>
          <div className="flex justify-between text-sm font-semibold mb-1 px-1">
            <span className="text-slate-200">Metric</span>
            <div className="flex space-x-4 w-44 justify-end">
              <span className="w-20 text-right" style={{ color: COLORS.left }}>Left</span>
              <span className="w-20 text-right" style={{ color: COLORS.right }}>Right</span>
            </div>
          </div>
          <StatRow label="Mean Force (kg)" leftValue={leftStats.robustMean.toFixed(1)} rightValue={rightStats.robustMean.toFixed(1)} />
          <StatRow label="Median (kg)" leftValue={leftStats.median.toFixed(1)} rightValue={rightStats.median.toFixed(1)} />
          <StatRow label="MAD (kg)" leftValue={leftStats.mad.toFixed(2)} rightValue={rightStats.mad.toFixed(2)} />
          <StatRow label="Valid Samples" leftValue={`${leftStats.validSamples}/${leftStats.totalSamples}`} rightValue={`${rightStats.validSamples}/${rightStats.totalSamples}`} />
        </div>
      </div>
    );
};

const TestHistory: React.FC<{
    tests: SavedTest[];
    selectedTestId?: number;
    onSelectTest: (test: SavedTest) => void;
    onDeleteTest: (id: number) => void;
  }> = ({ tests, selectedTestId, onSelectTest, onDeleteTest }) => {
    return (
      <CollapsibleSection title="Test History" defaultOpen={false}>
          <div className="p-4">
              {tests.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-4">No saved tests for this user.</p>
              ) : (
                  <ul className="space-y-2 max-h-60 overflow-y-auto">
                      {tests.slice(0, 5).map(test => ( // Show 5 most recent tests in sidebar
                          <li key={test.id} className={`flex justify-between items-center p-2 rounded-lg transition-colors ${selectedTestId === test.id ? 'bg-blue-600/30' : 'bg-slate-700 hover:bg-slate-600/50'}`}>
                              <button onClick={() => onSelectTest(test)} className="text-left flex-grow">
                                  <span className="font-semibold text-sm text-slate-200">{new Date(test.date).toLocaleString()}</span>
                                  <div className="text-xs text-slate-400">
                                      L: {test.leftStats.robustMean.toFixed(1)}kg | R: {test.rightStats.robustMean.toFixed(1)}kg | Asym: {test.asymmetry.percentage.toFixed(1)}%
                                  </div>
                              </button>
                              <button 
                                  onClick={(e) => { e.stopPropagation(); onDeleteTest(test.id); }} 
                                  className="ml-2 p-1.5 text-red-400 hover:text-red-300 rounded-full hover:bg-red-500/20"
                                  aria-label="Delete test"
                              >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                              </button>
                          </li>
                      ))}
                  </ul>
              )}
          </div>
      </CollapsibleSection>
    );
};

const App: React.FC = () => {
  const [view, setView] = useState<'lab' | 'history'>('lab');
  const [isAcquiring, setIsAcquiring] = useState(false);
  const [estimator, setEstimator] = useState<EstimatorType>(EstimatorType.TRIMMED_MEAN);
  
  const leftDevice = useTindeq('left', estimator);
  const rightDevice = useTindeq('right', estimator);

  const [currentUser, setCurrentUser] = useState<string | null>(() => localStorage.getItem('tindeq-user'));
  const [dbReady, setDbReady] = useState(false);
  const [savedTests, setSavedTests] = useState<SavedTest[]>([]);
  const [allUsers, setAllUsers] = useState<string[]>([]);
  const [selectedTest, setSelectedTest] = useState<SavedTest | null>(null);
  const [isBluetoothAvailable, setIsBluetoothAvailable] = useState(false);

  const liveAsymmetry = useMemo(() => {
    const { robustMean: leftMean } = leftDevice.stats;
    const { robustMean: rightMean } = rightDevice.stats;

    if (leftMean <= 0 && rightMean <= 0) {
      return { percentage: 0, direction: '-' };
    }
    
    if (leftMean > 0 && rightMean <= 0) {
        return { percentage: 100, direction: 'Left Only' };
    }

    if (rightMean > 0 && leftMean <= 0) {
        return { percentage: 100, direction: 'Right Only' };
    }

    const stronger = Math.max(leftMean, rightMean);
    const weaker = Math.min(leftMean, rightMean);

    const percentage = ((stronger - weaker) / stronger) * 100;
    const direction = leftMean > rightMean ? 'L > R' : 'R > L';

    return { percentage, direction };
  }, [leftDevice.stats, rightDevice.stats]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.bluetooth) {
        setIsBluetoothAvailable(true);
    }
    initDB().then(ready => {
        setDbReady(ready);
        if (ready) {
            getAllUsernames().then(setAllUsers);
        }
    });
  }, []);

  useEffect(() => {
    if (dbReady && currentUser) {
      getTestsForUser(currentUser).then(setSavedTests);
    } else {
      setSavedTests([]);
    }
  }, [currentUser, dbReady]);

  const handleSetUser = (username: string) => {
    const newUser = username.trim();
    if (newUser) {
      localStorage.setItem('tindeq-user', newUser);
      setCurrentUser(newUser);
    } else {
      localStorage.removeItem('tindeq-user');
      setCurrentUser(null);
    }
    setSelectedTest(null);
  };
  
  const handleConnectDevice = async (side: DeviceSide) => {
    if (!isBluetoothAvailable) {
        console.error("Connect button clicked, but Web Bluetooth is not available.");
        return;
    }
    try {
        console.log(`Please select the ${side.toUpperCase()} Tindeq device.`);
        const bleDevice = await navigator.bluetooth.requestDevice({
            filters: [{ services: [BLE_SERVICE_UUID] }],
        });
        if (side === 'left') {
            await leftDevice.connect(bleDevice);
        } else {
            await rightDevice.connect(bleDevice);
        }
    } catch (error) {
        if (error instanceof Error && error.name === 'NotFoundError') {
            console.log(`[${side}] Device selection cancelled by user.`);
        } else {
            console.error(`Device connection (${side}) failed:`, error);
        }
    }
};

const handleStartStop = async () => {
    if (isAcquiring) {
      await Promise.all([leftDevice.stopProcessing(), rightDevice.stopProcessing()]);
      setIsAcquiring(false);
    } else {
      setSelectedTest(null); // Switch back to live view
      const startPromises = [];
      if (leftDevice.status === ConnectionStatus.CONNECTED) {
        startPromises.push(leftDevice.startProcessing());
      }
      if (rightDevice.status === ConnectionStatus.CONNECTED) {
        startPromises.push(rightDevice.startProcessing());
      }
      if (startPromises.length > 0) {
        await Promise.all(startPromises);
        setIsAcquiring(true);
      }
    }
  };
  
  const handleReset = useCallback(() => {
      if (isAcquiring) {
        handleStartStop(); // Stop first
      }
      leftDevice.reset();
      rightDevice.reset();
      setSelectedTest(null);
  }, [isAcquiring, leftDevice, rightDevice, handleStartStop]);

  const handleTare = useCallback(() => {
    if (!isAcquiring) {
        if (leftDevice.status === ConnectionStatus.CONNECTED) leftDevice.tare();
        if (rightDevice.status === ConnectionStatus.CONNECTED) rightDevice.tare();
    }
  }, [isAcquiring, leftDevice.status, rightDevice.status]);
  
  const handleSaveTest = async () => {
    if (!currentUser || (leftDevice.data.length === 0 && rightDevice.data.length === 0) || isAcquiring) {
        return;
    }
    const newTest: NewTest = {
        username: currentUser,
        date: new Date().toISOString(),
        leftData: leftDevice.data,
        rightData: rightDevice.data,
        leftStats: leftDevice.stats,
        rightStats: rightDevice.stats,
        asymmetry: liveAsymmetry,
        estimator: estimator,
    };
    await saveTest(newTest);
    if (!allUsers.includes(currentUser)) {
        setAllUsers(prev => [...prev, currentUser].sort());
    }
    // Refresh list and reset current test
    getTestsForUser(currentUser).then(setSavedTests);
    handleReset();
  };

  const handleDeleteTest = async (id: number) => {
    if (!currentUser) return;
    await deleteTest(id);
    if (selectedTest?.id === id) {
        setSelectedTest(null);
    }
    getTestsForUser(currentUser).then(setSavedTests);
  };
  
  const handleSelectTest = (test: SavedTest) => {
    if (isAcquiring) {
        handleStartStop(); // Stop acquisition before viewing a test
    }
    setSelectedTest(test);
    setView('lab'); // Switch back to the lab view
  };
  
  const exportToCSV = useCallback(() => {
    const dataToExport = selectedTest || { leftData: leftDevice.data, rightData: rightDevice.data };
    if (dataToExport.leftData.length === 0 && dataToExport.rightData.length === 0) return;

    const mergedData: { [timeKey: string]: { time: number; left?: number; right?: number } } = {};
    
    const processSide = (data: typeof dataToExport.leftData, side: 'left' | 'right') => {
        data.forEach(d => {
            const timeKey = d.time.toFixed(3); // Group by millisecond
            if (!mergedData[timeKey]) mergedData[timeKey] = { time: d.time };
            mergedData[timeKey][side] = d.force;
        });
    };
    
    processSide(dataToExport.leftData, 'left');
    processSide(dataToExport.rightData, 'right');

    const sortedTimes = Object.keys(mergedData).sort((a, b) => parseFloat(a) - parseFloat(b));

    const headers = "time_s,force_left_kg,force_right_kg";
    const rows = sortedTimes.map(timeKey => {
      const row = mergedData[timeKey];
      const time = parseFloat(timeKey).toFixed(4);
      const leftForce = row.left?.toFixed(4) ?? '';
      const rightForce = row.right?.toFixed(4) ?? '';
      return `${time},${leftForce},${rightForce}`;
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const dateSuffix = selectedTest ? new Date(selectedTest.date).toISOString() : new Date().toISOString();
    link.setAttribute("download", `tindeq_asymmetry_data_${dateSuffix}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [leftDevice.data, rightDevice.data, selectedTest]);

  const displayData = selectedTest ? {
      leftData: selectedTest.leftData,
      rightData: selectedTest.rightData,
      leftStats: selectedTest.leftStats,
      rightStats: selectedTest.rightStats,
      asymmetry: selectedTest.asymmetry,
  } : {
      leftData: leftDevice.data,
      rightData: rightDevice.data,
      leftStats: leftDevice.stats,
      rightStats: rightDevice.stats,
      asymmetry: liveAsymmetry,
  };

  const markers = useMemo(() => {
    const findPeak = (data: DataPoint[]): DataPoint | null => {
        if (data.length < 5) return null; // Ignore trivial peaks
        return data.reduce((max, p) => p.force > max.force ? p : max, data[0]);
    };

    const findForceAtTime = (data: DataPoint[], timeInSeconds: number): DataPoint | null => {
        if (data.length === 0) return null;
        
        let closestPoint: DataPoint | null = null;
        let minDiff = Infinity;

        for (const p of data) {
            const diff = Math.abs(p.time - timeInSeconds);
            if (diff < minDiff) {
                minDiff = diff;
                closestPoint = p;
            }
        }
        
        // Only mark if a point exists within 250ms of the target time
        return (closestPoint && minDiff < 0.25) ? closestPoint : null;
    };

    return {
        left: {
            peak: findPeak(displayData.leftData),
            fiveSec: findForceAtTime(displayData.leftData, 5)
        },
        right: {
            peak: findPeak(displayData.rightData),
            fiveSec: findForceAtTime(displayData.rightData, 5)
        }
    };
}, [displayData.leftData, displayData.rightData]);

  const leftPeak = markers.left.peak?.force ?? null;
  const rightPeak = markers.right.peak?.force ?? null;
  
  const stableSum = (displayData.leftStats.robustMean > 0 && displayData.rightStats.robustMean > 0) 
    ? displayData.leftStats.robustMean + displayData.rightStats.robustMean 
    : 0;

  const chartTitle = selectedTest 
    ? `Saved Test: ${new Date(selectedTest.date).toLocaleString()}` 
    : 'Real-Time Force Curve';

  const hasData = displayData.leftData.length > 0 || displayData.rightData.length > 0;
  const anyConnected = leftDevice.status === ConnectionStatus.CONNECTED || rightDevice.status === ConnectionStatus.CONNECTED;

  return (
    <div className="min-h-screen text-slate-200 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <Header />
        
        {view === 'lab' ? (
          <main className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
              <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold text-slate-200">{chartTitle}</h2>
                  {selectedTest && (
                      <button onClick={() => setSelectedTest(null)} className="px-4 py-1.5 text-sm font-semibold rounded-md transition-colors bg-slate-700 text-slate-200 hover:bg-slate-600">
                          Back to Live
                      </button>
                  )}
              </div>
              <ForceChart 
                leftData={displayData.leftData} 
                rightData={displayData.rightData}
                leftStats={displayData.leftStats}
                rightStats={displayData.rightStats}
                markers={markers}
              />
              <NumericalDisplay
                leftPeak={leftPeak}
                rightPeak={rightPeak}
                stableSum={stableSum}
              />
            </div>

            <div className="space-y-8">
              <UserPanel 
                currentUser={currentUser} 
                onSetUser={handleSetUser}
                allUsers={allUsers}
                testCount={savedTests.length} 
                onViewHistory={() => setView('history')}
              />
              <ControlPanel 
                leftStatus={leftDevice.status}
                rightStatus={rightDevice.status}
                leftBattery={leftDevice.batteryLevel}
                rightBattery={rightDevice.batteryLevel}
                onConnectLeft={() => handleConnectDevice('left')}
                onConnectRight={() => handleConnectDevice('right')}
                onDisconnectLeft={leftDevice.disconnect}
                onDisconnectRight={rightDevice.disconnect}
                isAcquiring={isAcquiring}
                onStartStop={handleStartStop}
                onTare={handleTare}
                onReset={handleReset}
                isStartable={anyConnected}
                hasData={hasData}
                onExport={exportToCSV}
                isSaveable={!isAcquiring && hasData && !!currentUser && !selectedTest}
                onSave={handleSaveTest}
                isBluetoothAvailable={isBluetoothAvailable}
              />
              <CollapsibleSection title="Statistics">
                <StatsDisplay leftStats={displayData.leftStats} rightStats={displayData.rightStats} asymmetry={displayData.asymmetry} />
              </CollapsibleSection>
              
              {currentUser && <TestHistory tests={savedTests} selectedTestId={selectedTest?.id} onSelectTest={handleSelectTest} onDeleteTest={handleDeleteTest} />}

              <CollapsibleSection title="Configuration" defaultOpen={false}>
                  <div className="space-y-3 p-4">
                      <label className="block text-sm font-medium text-slate-400">Robust Estimator</label>
                      <select 
                          value={estimator} 
                          onChange={(e) => setEstimator(e.target.value as EstimatorType)}
                          className="w-full p-2.5 bg-slate-700 border border-slate-600 rounded-md shadow-sm focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-slate-100"
                          disabled={isAcquiring || !!selectedTest}
                      >
                          <option value={EstimatorType.TRIMMED_MEAN}>{EstimatorType.TRIMMED_MEAN}</option>
                          <option value={EstimatorType.HUBER}>{EstimatorType.HUBER}</option>
                      </select>
                  </div>
              </CollapsibleSection>
            </div>
          </main>
        ) : (
          <HistoryPage 
            tests={savedTests}
            currentUser={currentUser || 'Guest'}
            onSelectTest={handleSelectTest}
            onDeleteTest={handleDeleteTest}
            onGoBack={() => setView('lab')}
          />
        )}
      </div>
    </div>
  );
};

export default App;
