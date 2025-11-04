import { DataPoint, EstimatorType } from '../types';
import { HAMPEL_THRESHOLD_MAD_MULTIPLIER, MIN_VALID_SAMPLES_PERCENTAGE, TRIMMED_MEAN_PERCENTAGE, HUBER_K, HUBER_MAX_ITERATIONS, HUBER_TOLERANCE } from '../constants';

function getMedian(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function getMAD(numbers: number[], median: number): number {
  if (numbers.length === 0) return 0;
  const deviations = numbers.map(x => Math.abs(x - median));
  return getMedian(deviations);
}

function getTrimmedMean(numbers: number[], percentage: number): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const trimCount = Math.floor(sorted.length * percentage);
  const trimmed = sorted.slice(trimCount, sorted.length - trimCount);
  if (trimmed.length === 0) return getMedian(numbers); // Fallback for small arrays
  const sum = trimmed.reduce((acc, val) => acc + val, 0);
  return sum / trimmed.length;
}

function getHuberMean(numbers: number[]): number {
  if (numbers.length === 0) return 0;

  const median = getMedian(numbers);
  const mad = getMAD(numbers, median);

  if (mad === 0) return median;
  
  const MAD_TO_SD_FACTOR = 1.4826;
  const scale = mad * MAD_TO_SD_FACTOR;

  let currentLocation = median;

  for (let i = 0; i < HUBER_MAX_ITERATIONS; i++) {
    let numerator = 0;
    let denominator = 0;

    for (const x of numbers) {
      const residual = (x - currentLocation) / scale;
      const weight = Math.abs(residual) <= HUBER_K ? 1 : HUBER_K / Math.abs(residual);
      numerator += weight * x;
      denominator += weight;
    }

    if (denominator === 0) return currentLocation;

    const nextLocation = numerator / denominator;

    if (Math.abs(nextLocation - currentLocation) < HUBER_TOLERANCE) {
      return nextLocation;
    }
    currentLocation = nextLocation;
  }
  
  return currentLocation;
}

// Hampel-type censoring
export function applyHampelFilter(data: DataPoint[]): { validDataPoints: DataPoint[]; median: number; mad: number } {
  if (data.length === 0) return { validDataPoints: [], median: 0, mad: 0 };
  
  const forces = data.map(d => d.force);
  const median = getMedian(forces);
  const mad = getMAD(forces, median);
  
  const MAD_TO_SD_FACTOR = 1.4826;
  const threshold = HAMPEL_THRESHOLD_MAD_MULTIPLIER * MAD_TO_SD_FACTOR * mad;

  const validDataPoints = data.filter(d => Math.abs(d.force - median) <= threshold);
  
  return { validDataPoints, median, mad };
}

export function calculateRobustMean(data: DataPoint[], estimator: EstimatorType): { mean: number, median: number, mad: number, validSamples: number, totalSamples: number } {
  const { validDataPoints, median, mad } = applyHampelFilter(data);

  const validPercentage = validDataPoints.length / data.length;
  const forces = validDataPoints.map(d => d.force);

  let robustMean: number;
  if (validPercentage < MIN_VALID_SAMPLES_PERCENTAGE) {
    robustMean = median;
  } else {
    switch (estimator) {
        case EstimatorType.HUBER:
            robustMean = getHuberMean(forces);
            break;
        case EstimatorType.TRIMMED_MEAN:
        default:
            robustMean = getTrimmedMean(forces, TRIMMED_MEAN_PERCENTAGE);
            break;
    }
  }

  return {
    mean: robustMean,
    median,
    mad,
    validSamples: validDataPoints.length,
    totalSamples: data.length
  };
}