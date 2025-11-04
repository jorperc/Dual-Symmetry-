
export type DeviceSide = 'left' | 'right';

export interface DataPoint {
  time: number; // in seconds, relative to start
  force: number; // in kg
}

export interface Stats {
  robustMean: number;
  median: number;
  mad: number;
  validSamples: number;
  totalSamples: number;
}

export enum ConnectionStatus {
  DISCONNECTED = 'Disconnected',
  CONNECTING = 'Connecting...',
  CONNECTED = 'Connected',
  ERROR = 'Error',
}

export enum EstimatorType {
    TRIMMED_MEAN = 'Trimmed Mean (15%)',
    HUBER = 'Huber M-Estimator',
}

export interface SavedTest {
    id: number;
    username: string;
    date: string; // ISO string
    leftData: DataPoint[];
    rightData: DataPoint[];
    leftStats: Stats;
    rightStats: Stats;
    asymmetry: { percentage: number, direction: string };
    estimator: EstimatorType;
}

export type NewTest = Omit<SavedTest, 'id'>;

export interface MarkerPoint {
    peak: DataPoint | null;
    fiveSec: DataPoint | null;
}
