import { DeviceSide } from './types';

export const COLORS: Record<DeviceSide, string> = {
  left: '#f97316', // orange-500
  right: '#22d3ee', // cyan-400
};

export const DEVICE_NAMES: Record<DeviceSide, string> = {
  left: 'Tindeq_Left',
  right: 'Tindeq_Right',
};

// Tindeq Progressor BLE Protocol UUIDs
export const BLE_SERVICE_UUID = '7e4e1701-1ea6-40c9-9dcc-13d34ffead57';
export const BLE_DATA_POINT_CHARACTERISTIC_UUID = '7e4e1702-1ea6-40c9-9dcc-13d34ffead57';
export const BLE_CONTROL_POINT_CHARACTERISTIC_UUID = '7e4e1703-1ea6-40c9-9dcc-13d34ffead57';

// Signal processing parameters
export const EWMA_ALPHA = 0.2; // Exponential smoothing factor
export const ANALYSIS_WINDOW_S = 5; // 5-second analysis window
export const WARMUP_WINDOW_S = 1; // Omit first second of the window
export const HAMPEL_THRESHOLD_MAD_MULTIPLIER = 3; // Threshold for outlier detection
export const MIN_VALID_SAMPLES_PERCENTAGE = 0.8;
export const TRIMMED_MEAN_PERCENTAGE = 0.15;

// Huber M-Estimator parameters
export const HUBER_K = 1.345; // Corresponds to 95% efficiency on a normal distribution
export const HUBER_MAX_ITERATIONS = 50;
export const HUBER_TOLERANCE = 1e-6;