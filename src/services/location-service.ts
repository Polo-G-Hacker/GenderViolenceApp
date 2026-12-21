/**
 * "Use my current location": finds the user's city and neighbourhood.
 * The GPS position is used once, on the phone, to look up the area name.
 * It is never stored and never sent to the SafeVoice server: only the area names are.
 */
import * as Location from 'expo-location';

export type Area = { city: string; neighbourhood: string };

export class LocationError extends Error {}

export async function detectArea(): Promise<Area> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new LocationError('Location permission was not given. You can choose your area manually.');
  }

  let position: Location.LocationObject;
  try {
    position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  } catch {
    throw new LocationError('We could not find your position. Check that location is on, or choose manually.');
  }

  const [place] = await Location.reverseGeocodeAsync({
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  }).catch(() => []);

  const city = place?.city ?? place?.subregion ?? '';
  const neighbourhood = place?.district ?? place?.name ?? '';
  if (!city) {
    throw new LocationError('We could not recognise your area. Please choose it manually.');
  }
  return { city, neighbourhood };
}
