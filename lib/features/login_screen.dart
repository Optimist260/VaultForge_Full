import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/biometric_auth_service.dart';
import 'dashboard_screen.dart';

class LoginScreen extends ConsumerWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.fingerprint,
              size: 100,
              color: Color(0xFF39FF14),
            ),
            const SizedBox(height: 30),
            const Text(
              'VAULTFORGE SECURE ACCESS',
              style: TextStyle(
                color: Color(0xFF39FF14),
                fontSize: 18,
                fontWeight: FontWeight.bold,
                letterSpacing: 2,
              ),
            ),
            const SizedBox(height: 50),
            ElevatedButton(
              onPressed: () async {
                final authService = ref.read(biometricServiceProvider);
                try {
                  final success = await authService.authenticate();
                  if (success) {
                    ref.read(authStateProvider.notifier).setAuthenticated(true);
                    if (context.mounted) {
                      Navigator.of(context).pushReplacement(
                        MaterialPageRoute(builder: (_) => const DashboardScreen()),
                      );
                    }
                  } else {
                    _logError(ref, 'Auth Cancelled: User did not complete biometric check.');
                  }
                } catch (e) {
                  _logError(ref, 'Security Alert: $e');
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(e.toString()), backgroundColor: Colors.red),
                    );
                  }
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF39FF14),
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 40, vertical: 20),
                textStyle: const TextStyle(fontWeight: FontWeight.bold),
              ),
              child: const Text('SECURE LOGIN'),
            ),
          ],
        ),
      ),
    );
  }

  void _logError(WidgetRef ref, String message) {
    debugPrint('[ERR] $message');
  }
}
