import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'services/biometric_auth_service.dart';

// IMPORTANT: We are importing the real dashboard file now!
import 'features/dashboard_screen.dart'; 

void main() {
  runApp(
    const ProviderScope(
      child: VaultForgeApp(),
    ),
  );
}

class VaultForgeApp extends StatelessWidget {
  const VaultForgeApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'VaultForge Mobile Node',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: Colors.black,
        primaryColor: const Color(0xFF39FF14),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF39FF14),
          onPrimary: Colors.black,
          surface: Colors.black,
        ),
        fontFamily: 'Courier',
      ),
      home: const StartupGate(),
    );
  }
}

class StartupGate extends ConsumerStatefulWidget {
  const StartupGate({super.key});

  @override
  ConsumerState<StartupGate> createState() => _StartupGateState();
}

class _StartupGateState extends ConsumerState<StartupGate> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _handleAuthentication());
  }

  Future<void> _handleAuthentication() async {
    final authService = ref.read(biometricServiceProvider);
    try {
      final success = await authService.authenticate();
      if (success) {
        ref.read(authStateProvider.notifier).setAuthenticated(true);
        if (mounted) {
          // This now points to features/dashboard_screen.dart!
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(builder: (_) => const DashboardScreen()), 
          );
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Authentication Required'), backgroundColor: Colors.red),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Security Alert: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: Colors.black,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(color: Color(0xFF39FF14)),
            SizedBox(height: 20),
            Text(
              'INITIALIZING SECURE NODE...',
              style: TextStyle(color: Color(0xFF39FF14), letterSpacing: 2),
            ),
          ],
        ),
      ),
    );
  }
}