import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:local_auth/local_auth.dart';

/// Riverpod 3 Notifier to manage Authentication State
class AuthStatusNotifier extends Notifier<bool> {
  @override
  bool build() => false;

  void setAuthenticated(bool value) {
    state = value;
  }
}

final authStateProvider = NotifierProvider<AuthStatusNotifier, bool>(() {
  return AuthStatusNotifier();
});

class BiometricAuthService {
  final LocalAuthentication _auth = LocalAuthentication();

  Future<bool> authenticate() async {
    try {
      final bool canAuthenticateWithBiometrics = await _auth.canCheckBiometrics;
      final bool canAuthenticate = canAuthenticateWithBiometrics || await _auth.isDeviceSupported();

      if (!canAuthenticate) {
        throw 'Hardware error: Biometrics not supported on this device.';
      }

      // Requirement: 10s timeout to prevent blank screen hang
      final bool didAuthenticate = await _auth.authenticate(
        localizedReason: 'VaultForge: Biometric Approval Required for Edge Node Access',
        options: const AuthenticationOptions(
          biometricOnly: false, // Requirement: Temporarily false to test PIN fallback
          stickyAuth: true,
          useErrorDialogs: true,
        ),
      ).timeout(const Duration(seconds: 10), onTimeout: () {
        // Requirement: Specific error message for timeout (likely MIUI permission issue)
        throw '[SYS] Biometric Timeout: Check MIUI Pop-up Permissions';
      });
      
      return didAuthenticate;
    } catch (e) {
      rethrow;
    }
  }
}

final biometricServiceProvider = Provider((ref) => BiometricAuthService());
