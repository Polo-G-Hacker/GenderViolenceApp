/**
 * Who is "this device" for "Recent sign-ins": a random id made once per installation
 * (saved on the phone) and the phone's model name, e.g. "TECNO Spark 20".
 * The id is not the phone's serial number and says nothing about where the phone is.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export type ThisDevice = { id: string; name: string };

const KEY = 'safevoice.deviceId';

function randomId() {
  const part = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${part()}${part()}`;
}

function deviceName() {
  if (Platform.OS === 'web') return 'Web browser';
  const brand = Device.manufacturer ?? Device.brand ?? '';
  const model = Device.modelName ?? '';
  if (!model) return brand || (Platform.OS === 'ios' ? 'iPhone' : 'Android phone');
  return model.toLowerCase().startsWith(brand.toLowerCase()) ? model : `${brand} ${model}`.trim();
}

let cached: ThisDevice | null = null;

export async function getThisDevice(): Promise<ThisDevice> {
  if (cached) return cached;
  let id = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!id) {
    id = randomId();
    await AsyncStorage.setItem(KEY, id).catch(() => {});
  }
  cached = { id, name: deviceName() };
  return cached;
}
