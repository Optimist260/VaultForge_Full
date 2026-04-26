import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/telemetry_service.dart';
import '../services/command_service.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final telemetryState = ref.watch(telemetryStreamProvider);

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        title: const Text('VaultForge Node Active', style: TextStyle(color: Colors.greenAccent)),
        backgroundColor: Colors.grey[900],
      ),
      body: Column(
        children: [
          // --- TOP: THE LIVE TERMINAL LOGS ---
          Expanded(
            child: telemetryState.when(
              data: (logMessage) => Container(
                padding: const EdgeInsets.all(16.0),
                alignment: Alignment.topLeft,
                child: Text(
                  '> ${logMessage.payload}',
                  style: const TextStyle(color: Colors.greenAccent, fontSize: 16, fontFamily: 'monospace'),
                ),
              ),
              loading: () => const Center(child: CircularProgressIndicator(color: Colors.greenAccent)),
              error: (err, stack) => Center(child: Text('[ERR] $err', style: const TextStyle(color: Colors.redAccent))),
            ),
          ),

          // --- BOTTOM: THE CONTROL DECK ---
          Container(
            padding: const EdgeInsets.all(16.0),
            color: Colors.grey[900],
            child: SafeArea(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  // BUTTON 1: PING HUB
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.black,
                      foregroundColor: Colors.greenAccent,
                      side: const BorderSide(color: Colors.greenAccent),
                    ),
                    icon: const Icon(Icons.cell_tower),
                    label: const Text('Ping Hub'),
                    onPressed: () {
                      ref.read(commandServiceProvider).sendCommand('ping');
                    },
                  ),
                  // BUTTON 2: LOCK DESKTOP
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.red[900],
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.lock),
                    label: const Text('LOCK PC'),
                    onPressed: () {
                      ref.read(commandServiceProvider).sendCommand('lock_screen');
                    },
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}