
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
// FIX: Import 'DeviceSide' to resolve compilation error.
import { DataPoint, Stats, ConnectionStatus, EstimatorType, DeviceSide } from '../types';
import { BLE_SERVICE_UUID, BLE_DATA_POINT_CHARACTERISTIC_UUID, BLE_CONTROL_POINT_CHARACTERISTIC_UUID, EWMA_ALPHA, ANALYSIS_WINDOW_S, WARMUP_WINDOW_S } from '../constants';
import { calculateRobustMean } from '../utils/mathHelpers';

// FIX: Add minimal Web Bluetooth API type definitions to resolve compilation errors.
declare global {
  interface Navigator {
    bluetooth: {
      requestDevice(options?: any): Promise<BluetoothDevice>;
    };
  }
}

interface BluetoothDevice {
  gatt?: BluetoothRemoteGATTServer;
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
}

interface BluetoothRemoteGATTServer {
  connect(): Promise<BluetoothRemoteGATTServer>;
  getPrimaryService(service: string): Promise<BluetoothRemoteGATTService>;
  disconnect(): void;
  readonly connected: boolean;
}

interface BluetoothRemoteGATTService {
  getCharacteristic(characteristic: string): Promise<BluetoothRemoteGATTCharacteristic>;
}

interface BluetoothRemoteGATTCharacteristic {
  value?: DataView;
  startNotifications(): Promise<void>;
  stopNotifications(): Promise<void>;
  writeValue(value: BufferSource): Promise<void>;
  addEventListener(type: 'characteristicvaluechanged', listener: (event: Event) => void): void;
  removeEventListener(type: 'characteristicvaluechanged', listener: (event: Event) => void): void;
}

export function useTindeq(side: DeviceSide, estimator: EstimatorType) {
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [smoothedData, setSmoothedData] = useState<DataPoint[]>([]);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);

  const deviceRef = useRef<BluetoothDevice | null>(null);
  const dataPointCharRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const controlPointCharRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  
  const lastSmoothedValueRef = useRef<number | null>(null);
  const isProcessingRef = useRef(false);
  const dataBufferRef = useRef<DataPoint[]>([]);
  // FIX: Initialize useRef with null to provide an argument, resolving the compilation error.
  const animationFrameIdRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  
  // Command queue to prevent GATT race conditions
  const commandQueueRef = useRef<(() => Promise<void>)[]>([]);
  const isWritingCommandRef = useRef(false);

  const stats = useMemo<Stats>(() => {
    if (smoothedData.length < 10) {
      return { robustMean: 0, median: 0, mad: 0, validSamples: 0, totalSamples: 0 };
    }

    const lastPoint = smoothedData[smoothedData.length - 1];
    const windowStartTime = lastPoint.time - ANALYSIS_WINDOW_S;
    const analysisData = smoothedData.filter(p => p.time >= windowStartTime && p.time <= lastPoint.time - WARMUP_WINDOW_S);

    if (analysisData.length <= 10) {
      return { robustMean: 0, median: 0, mad: 0, validSamples: 0, totalSamples: 0 };
    }
    
    const { mean, median, mad, validSamples, totalSamples } = calculateRobustMean(analysisData, estimator);
    return { robustMean: mean, median, mad, validSamples, totalSamples };
  }, [smoothedData, estimator]);

  const handleNotifications = useCallback((event: Event) => {
      const target = event.target as unknown as BluetoothRemoteGATTCharacteristic;
      const value = target.value;
      if (!value) return;

      const respCode = value.getUint8(0);
      // const length = value.getUint8(1); // Optional: use for validation

      switch(respCode) {
        case 0x01: { // Weight sample
          if (!isProcessingRef.current) return;
          const force = value.getFloat32(2, true); // little-endian
          const timestamp_us = value.getUint32(6, true); // little-endian
          
          const absoluteTime = timestamp_us / 1_000_000;
          if (startTimeRef.current === null) {
            startTimeRef.current = absoluteTime;
          }
          const time = absoluteTime - startTimeRef.current;

          const smoothedForce = lastSmoothedValueRef.current === null 
            ? force
            : EWMA_ALPHA * force + (1 - EWMA_ALPHA) * lastSmoothedValueRef.current;
          lastSmoothedValueRef.current = smoothedForce;
          
          dataBufferRef.current.push({ time, force: smoothedForce });
          break;
        }
        case 0x00: { // Battery voltage
          const battery_mv = value.getUint32(2, true);
          setBatteryLevel(battery_mv);
          break;
        }
        case 0x04: { // Low power warning
            console.warn(`[${side}] Low power warning received. Device may shut down.`);
            break;
        }
      }
  }, [side]);

  const reset = useCallback(() => {
    // FIX: Check against null to correctly handle animation frame ID 0 and align with the ref's new type.
    if (animationFrameIdRef.current !== null) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }
    setSmoothedData([]);
    dataBufferRef.current = [];
    lastSmoothedValueRef.current = null;
    isProcessingRef.current = false;
    startTimeRef.current = null;
  }, []);

  const onDisconnected = useCallback(() => {
    if(deviceRef.current) {
        deviceRef.current.removeEventListener('gattserverdisconnected', onDisconnected);
    }
    setStatus(ConnectionStatus.DISCONNECTED);
    setBatteryLevel(null);
    dataPointCharRef.current = null;
    controlPointCharRef.current = null;
    deviceRef.current = null;
    // Clear any pending commands on disconnect
    commandQueueRef.current = [];
    isWritingCommandRef.current = false;
    reset();
  }, [reset]);
  
  const processCommandQueue = useCallback(async () => {
    if (isWritingCommandRef.current || commandQueueRef.current.length === 0) {
        return;
    }
    isWritingCommandRef.current = true;
    const command = commandQueueRef.current.shift();

    if (command) {
        try {
            await command();
        } catch (error) {
            console.error(`[${side}] Error executing queued command:`, error);
        } finally {
            isWritingCommandRef.current = false;
            processCommandQueue(); // Process next command
        }
    } else {
        isWritingCommandRef.current = false;
    }
  }, [side]);

  const writeCommand = useCallback((opcode: number): Promise<void> => {
    return new Promise((resolve, reject) => {
      const commandFn = async () => {
        if (!controlPointCharRef.current) {
          const errorMsg = `[${side}] Control point characteristic not available for command 0x${opcode.toString(16)}.`;
          console.error(errorMsg);
          return reject(new Error(errorMsg));
        }
        try {
          const command = new Uint8Array([opcode, 0x00]);
          await controlPointCharRef.current.writeValue(command);
          resolve();
        } catch (error) {
          console.error(`[${side}] Failed to write command 0x${opcode.toString(16)}:`, error);
          reject(error);
        }
      };
      
      commandQueueRef.current.push(commandFn);
      processCommandQueue();
    });
  }, [side, processCommandQueue]);
  
  const startProcessing = useCallback(async () => {
    if (!controlPointCharRef.current) {
        console.error(`[${side}] Control point characteristic not available.`);
        return;
    }
    reset();
    isProcessingRef.current = true;

    const renderLoop = () => {
        if (!isProcessingRef.current) return;
  
        if (dataBufferRef.current.length > 0) {
          const batch = dataBufferRef.current;
          dataBufferRef.current = [];
          setSmoothedData(prev => [...prev, ...batch]);
        }
  
        animationFrameIdRef.current = requestAnimationFrame(renderLoop);
      };
    animationFrameIdRef.current = requestAnimationFrame(renderLoop);

    try {
        await writeCommand(0x65); // Start measurement
    } catch (error) {
        console.error(`[${side}] Error starting processing:`, error);
        isProcessingRef.current = false;
    }
  }, [side, reset, writeCommand]);

  const stopProcessing = useCallback(async () => {
    isProcessingRef.current = false;
    // FIX: Check against null to correctly handle animation frame ID 0 and align with the ref's new type.
    if (animationFrameIdRef.current !== null) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }
    // Process any remaining points in the buffer
    if (dataBufferRef.current.length > 0) {
        const batch = dataBufferRef.current;
        dataBufferRef.current = [];
        setSmoothedData(prev => [...prev, ...batch]);
    }

    if (!controlPointCharRef.current) {
        return;
    }
    try {
        await writeCommand(0x66); // Stop measurement
    } catch (error) {
        // Ignore errors on stop, device might have disconnected already
    }
  }, [writeCommand]);

  const disconnect = useCallback(async () => {
    if (isProcessingRef.current) {
        await stopProcessing();
    }
    if (dataPointCharRef.current && deviceRef.current?.gatt?.connected) {
        try {
            await dataPointCharRef.current.stopNotifications();
            dataPointCharRef.current.removeEventListener('characteristicvaluechanged', handleNotifications);
        } catch (error) {
            console.warn(`[${side}] Harmless error during notification cleanup:`, error);
        }
    }
    if (deviceRef.current && deviceRef.current.gatt?.connected) {
      deviceRef.current.gatt.disconnect();
    } else {
      // If not connected, force state update
      onDisconnected();
    }
  }, [stopProcessing, onDisconnected, handleNotifications, side]);

  const connect = useCallback(async (device: BluetoothDevice) => {
    try {
      setStatus(ConnectionStatus.CONNECTING);

      if (!device.gatt) throw new Error("GATT server not available");
      if (deviceRef.current) await disconnect();

      deviceRef.current = device;
      device.addEventListener('gattserverdisconnected', onDisconnected);

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_SERVICE_UUID);
      const dataChar = await service.getCharacteristic(BLE_DATA_POINT_CHARACTERISTIC_UUID);
      const controlChar = await service.getCharacteristic(BLE_CONTROL_POINT_CHARACTERISTIC_UUID);
      
      dataPointCharRef.current = dataChar;
      controlPointCharRef.current = controlChar;
      
      // Start notifications immediately after connecting.
      // The device may require this before accepting commands.
      await dataChar.startNotifications();
      dataChar.addEventListener('characteristicvaluechanged', handleNotifications);

      setStatus(ConnectionStatus.CONNECTED);

      // A small delay can prevent race conditions where the device isn't ready.
      await new Promise(resolve => setTimeout(resolve, 100));
      
      await writeCommand(0x6F); // Sample battery voltage on connect
    } catch (error) {
      console.error(`[${side}] Connection failed:`, error);
      setStatus(ConnectionStatus.ERROR);
      if (deviceRef.current?.gatt?.connected) {
        deviceRef.current.gatt.disconnect();
      } else {
        onDisconnected(); // Cleanup on failure
      }
    }
  }, [side, onDisconnected, disconnect, writeCommand, handleNotifications]);
  
  const tare = useCallback(() => writeCommand(0x64), [writeCommand]);

  return { status, data: smoothedData, stats, batteryLevel, connect, disconnect, startProcessing, stopProcessing, reset, isProcessing: isProcessingRef, tare };
}