import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'services/biometric_auth_service.dart';
import 'services/telemetry_service.dart';
import 'models/log_message.dart';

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
    // Requirement: Trigger biometric prompt after the first frame
    WidgetsBinding.instance.addPostFrameCallback((_) => _handleAuthentication());
  }

  Future<void> _handleAuthentication() async {
    final authService = ref.read(biometricServiceProvider);
    try {
      final success = await authService.authenticate();
      if (success) {
        ref.read(authStateProvider.notifier).setAuthenticated(true);
        if (mounted) {
          // Requirement: Navigate to Dashboard on success
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(builder: (_) => const DashboardScreen()),
          );
        }
      } else {
        // Stay on loading screen or show error if user cancels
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
    // Requirement: Show LoadingScreen by default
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

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'VAULTFORGE DASHBOARD',
          style: TextStyle(
            color: Color(0xFF39FF14),
            fontWeight: FontWeight.bold,
            letterSpacing: 2,
          ),
        ),
        backgroundColor: Colors.black,
        elevation: 0,
        centerTitle: true,
      ),
      body: const TerminalView(),
    );
  }
}

class TerminalView extends ConsumerStatefulWidget {
  const TerminalView({super.key});

  @override
  ConsumerState<TerminalView> createState() => _TerminalViewState();
}

class _TerminalViewState extends ConsumerState<TerminalView> {
  final List<LogMessage> _logs = [];
  final ScrollController _scrollController = ScrollController();

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AsyncValue<LogMessage>>(telemetryStreamProvider, (previous, next) {
      next.whenData((log) {
        setState(() {
          _logs.add(log);
        });
        WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());
      });
    });

    return Container(
      padding: const EdgeInsets.all(12.0),
      color: Colors.black,
      child: ListView.builder(
        controller: _scrollController,
        shrinkWrap: true,
        itemCount: _logs.length,
        itemBuilder: (context, index) {
          final log = _logs[index];
          return Padding(
            padding: const EdgeInsets.symmetric(vertical: 2.0),
            child: RichText(
              text: TextSpan(
                style: const TextStyle(fontFamily: 'Courier', fontSize: 13),
                children: [
                  TextSpan(
                    text: _getPrefix(log.type),
                    style: TextStyle(color: _getLogColor(log.type), fontWeight: FontWeight.bold),
                  ),
                  const TextSpan(text: ' '),
                  TextSpan(text: log.payload, style: const TextStyle(color: Colors.white)),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  String _getPrefix(LogType type) {
    switch (type) {
      case LogType.system: return '[SYS]';
      case LogType.build: return '[BLD]';
      case LogType.error: return '[ERR]';
      default: return '[???]';
    }
  }

  Color _getLogColor(LogType type) {
    switch (type) {
      case LogType.system: return Colors.blueAccent;
      case LogType.build: return const Color(0xFF39FF14);
      case LogType.error: return Colors.redAccent;
      default: return Colors.grey;
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }
}
