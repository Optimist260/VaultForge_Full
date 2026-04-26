import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

final geofenceGuardProvider = Provider((ref) => GeofenceGuardService());

class GeofenceGuardService {
  // Target coordinates (Pune, India)
  final double targetLat = 18.5204;
  final double targetLon = 73.8567;
  final double maxRadiusMeters = 100.0;

  Future<bool> isWithinRange() async {
    bool serviceEnabled;
    LocationPermission permission;

    // Check if location services are enabled
    serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      // Prompt user to enable location services
      await Geolocator.openLocationSettings();
      return false;
    }

    permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) {
        return false;
      }
    }

    if (permission == LocationPermission.deniedForever) {
      return false;
    }

    // Robust retry logic for weak GPS signal
    int retryCount = 0;
    const int maxRetries = 2;

    while (retryCount <= maxRetries) {
      try {
        final Position position = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
          timeLimit: const Duration(seconds: 15),
        );

        final double distance = Geolocator.distanceBetween(
          position.latitude,
          position.longitude,
          targetLat,
          targetLon,
        );

        return distance <= maxRadiusMeters;
      } catch (e) {
        retryCount++;
        if (retryCount > maxRetries) {
          // Hard-block after 2 retries (3 total attempts)
          return false;
        }
        // Brief delay before retrying to allow signal stabilization
        await Future.delayed(const Duration(seconds: 2));
      }
    }

    return false;
  }
}
